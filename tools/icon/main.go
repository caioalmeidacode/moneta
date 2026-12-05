package main

import (
	"bytes"
	"encoding/binary"
	"fmt"
	"image"
	"image/png"
	"math"
	"os"
	"strings"
)

type pt struct{ x, y float64 }

func f(v float64) string { return fmt.Sprintf("%.2f", v) }

var (
	center = pt{119, 128}
	rx     = 50.0
	ry     = 82.0
	depth  = 17.0
	tilt   = -16.0
	reeds  = 34
	ring   = 0.8
)

func local(p pt) (float64, float64) {
	s, c := math.Sincos(-tilt * math.Pi / 180)
	dx, dy := p.x-center.x, p.y-center.y
	return dx*c - dy*s, dx*s + dy*c
}

func half(v, r float64) float64 {
	k := 1 - (v/r)*(v/r)
	if k <= 0 {
		return 0
	}
	return math.Sqrt(k)
}

func inFace(u, v, scale float64) bool {
	a, b := rx*scale, ry*scale
	return (u/a)*(u/a)+(v/b)*(v/b) <= 1
}

func inRim(u, v float64) bool {
	if math.Abs(v) > ry {
		return false
	}
	w := rx * half(v, ry)
	return u >= -w && u <= depth+w
}

func star() []pt {
	var out []pt
	for i := 0; i < 10; i++ {
		r := ry * 0.44
		if i%2 == 1 {
			r = ry * 0.19
		}
		a := math.Pi*float64(i)/5 - math.Pi/2
		out = append(out, pt{r * math.Cos(a), r*math.Sin(a) + ry*0.03})
	}
	return out
}

func inPoly(p pt, poly []pt) bool {
	in := false
	for i, j := 0, len(poly)-1; i < len(poly); j, i = i, i+1 {
		a, b := poly[i], poly[j]
		if (a.y > p.y) != (b.y > p.y) && p.x < (b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x {
			in = !in
		}
	}
	return in
}

func reedRows() []float64 {
	var out []float64
	for i := 1; i < reeds; i++ {
		out = append(out, -ry*math.Cos(math.Pi*float64(i)/float64(reeds)))
	}
	return out
}

func shade(p pt) float64 {
	u, v := local(p)
	g := background(p)
	if math.Hypot((u-depth/2)/(rx+depth/2+12), v/(ry+12)) <= 1 {
		g = g*0.92 + 0.08
	}
	if inRim(u, v) {
		t := (v/ry + 1) / 2
		g = 0.78 - 0.42*t
		for _, r := range reedRows() {
			if math.Abs(v-r) <= 0.9 {
				g *= 0.55
			}
		}
	}
	if inFace(u, v, 1) {
		g = 1
		if !inFace(u, v, ring-0.035) && inFace(u, v, ring+0.035) {
			g = 0.68
		}
		if inPoly(pt{u / rx * ry, v}, star()) {
			g = 0.74
		}
	}
	return g
}

func background(p pt) float64 {
	if p.x < 3.072 || p.y < 3.072 || p.x > 252.928 || p.y > 252.928 {
		base := bg(p)
		return base*0.88 + 0.12
	}
	return bg(p)
}

func bg(p pt) float64 {
	d := math.Hypot((p.x-128)/256, (p.y-89.6)/256) / 0.75
	t := math.Min(1, d)
	return (28*(1-t) + 5*t) / 255
}

func render(size int) *image.NRGBA {
	img := image.NewNRGBA(image.Rect(0, 0, size, size))
	const ss = 6
	scale := 256 / float64(size)
	for y := 0; y < size; y++ {
		for x := 0; x < size; x++ {
			var g float64
			for sy := 0; sy < ss; sy++ {
				for sx := 0; sx < ss; sx++ {
					g += shade(pt{(float64(x) + (float64(sx)+0.5)/ss) * scale, (float64(y) + (float64(sy)+0.5)/ss) * scale})
				}
			}
			c := uint8(math.Round(math.Min(1, g/(ss*ss)) * 255))
			o := img.PixOffset(x, y)
			img.Pix[o], img.Pix[o+1], img.Pix[o+2], img.Pix[o+3] = c, c, c, 255
		}
	}
	return img
}

func coinSVG(stroke float64) string {
	var b strings.Builder
	fmt.Fprintf(&b, `<g transform="translate(%s %s) rotate(%s)">`, f(center.x), f(center.y), f(tilt))
	fmt.Fprintf(&b, `<path d="M0 %s L%s %s A%s %s 0 0 1 %s %s L0 %s Z" fill="url(#r)"/>`, f(-ry), f(depth), f(-ry), f(rx), f(ry), f(depth), f(ry), f(ry))
	b.WriteString(`<g stroke="#000" stroke-opacity="0.45" stroke-width="` + f(stroke) + `">`)
	for _, r := range reedRows() {
		fmt.Fprintf(&b, `<path d="M0 %s H%s"/>`, f(r), f(depth+rx*half(r, ry)))
	}
	b.WriteString(`</g>`)
	fmt.Fprintf(&b, `<ellipse rx="%s" ry="%s" fill="#fff"/>`, f(rx), f(ry))
	fmt.Fprintf(&b, `<ellipse rx="%s" ry="%s" fill="none" stroke="#000" stroke-opacity="0.32" stroke-width="%s"/>`, f(rx*ring), f(ry*ring), f(ry*0.07))
	var d strings.Builder
	for i, p := range star() {
		cmd := "L"
		if i == 0 {
			cmd = "M"
		}
		fmt.Fprintf(&d, "%s%s %s ", cmd, f(p.x*rx/ry), f(p.y))
	}
	fmt.Fprintf(&b, `<path d="%sZ" fill="#000" fill-opacity="0.26"/>`, d.String())
	b.WriteString(`</g>`)
	return b.String()
}

func svg() string {
	var b strings.Builder
	b.WriteString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256" shape-rendering="geometricPrecision">` + "\n")
	b.WriteString(`<defs><radialGradient id="g" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="#1c1c1c"/><stop offset="1" stop-color="#050505"/></radialGradient>` + "\n")
	fmt.Fprintf(&b, `<linearGradient id="r" gradientUnits="userSpaceOnUse" x1="0" y1="%s" x2="0" y2="%s"><stop offset="0" stop-color="#c7c7c7"/><stop offset="1" stop-color="#5c5c5c"/></linearGradient></defs>`+"\n", f(-ry), f(ry))
	b.WriteString(`<rect width="256" height="256" fill="url(#g)"/>` + "\n")
	b.WriteString(`<rect x="1.536" y="1.536" width="252.928" height="252.928" fill="none" stroke="#fff" stroke-opacity="0.12" stroke-width="3.072"/>` + "\n")
	fmt.Fprintf(&b, `<ellipse cx="0" cy="0" rx="%s" ry="%s" fill="#fff" fill-opacity="0.08" transform="translate(%s %s) rotate(%s) translate(%s 0)"/>`+"\n", f(rx+depth/2+12), f(ry+12), f(center.x), f(center.y), f(tilt), f(depth/2))
	b.WriteString(coinSVG(1.8) + "\n</svg>\n")
	return b.String()
}

func pngBytes(img image.Image) []byte {
	var b bytes.Buffer
	(&png.Encoder{CompressionLevel: png.BestCompression}).Encode(&b, img)
	return b.Bytes()
}

func ico(sizes []int) []byte {
	var head, body bytes.Buffer
	binary.Write(&head, binary.LittleEndian, []uint16{0, 1, uint16(len(sizes))})
	off := 6 + 16*len(sizes)
	for _, s := range sizes {
		data := pngBytes(render(s))
		dim := uint8(s)
		if s >= 256 {
			dim = 0
		}
		head.Write([]byte{dim, dim, 0, 0})
		binary.Write(&head, binary.LittleEndian, []uint16{1, 32})
		binary.Write(&head, binary.LittleEndian, []uint32{uint32(len(data)), uint32(off)})
		off += len(data)
		body.Write(data)
	}
	return append(head.Bytes(), body.Bytes()...)
}

func must(err error) {
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func main() {
	must(os.WriteFile("assets/icon.svg", []byte(svg()), 0o644))
	must(os.WriteFile("assets/moneta.ico", ico([]int{16, 20, 24, 32, 40, 48, 64, 96, 128, 256}), 0o644))
	must(os.WriteFile("web/img/favicon.ico", ico([]int{16, 24, 32, 48, 64}), 0o644))
	for _, s := range []int{16, 32, 48, 96, 256} {
		must(os.WriteFile(fmt.Sprintf("web/img/icon-%d.png", s), pngBytes(render(s)), 0o644))
	}
	fmt.Println("icon: assets/icon.svg, assets/moneta.ico, web/img")
}
