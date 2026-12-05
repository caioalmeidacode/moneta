package main

import (
	"crypto/rand"
	"encoding/hex"
	"flag"
	"fmt"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"saldo/internal/api"
	"saldo/internal/jsonfile"
	"saldo/internal/server"
	"saldo/internal/shell"
	"saldo/internal/store"
	"saldo/web"
)

const appVersion = "1.0.0-alpha.1"

func main() {
	noWindow := flag.Bool("no-window", false, "não abrir janela (apenas servidor)")
	dataFlag := flag.String("data", "", "pasta de dados")
	portFlag := flag.Int("port", 0, "porta fixa")
	flag.Parse()

	root := shell.DataRoot()
	if *dataFlag != "" {
		root = *dataFlag
	}
	os.MkdirAll(root, 0o755)

	if shell.ReuseRunningInstance(root, *noWindow) {
		return
	}

	data, err := store.Open(root)
	if err != nil {
		shell.Fatal("Não foi possível abrir a pasta de dados:\n" + err.Error())
	}

	tb := make([]byte, 16)
	rand.Read(tb)
	token := hex.EncodeToString(tb)

	mux := http.NewServeMux()
	events := &server.Hub{}
	api.Register(mux, token, appVersion, root, data, events)
	files := http.FileServer(http.FS(web.Files))
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if strings.HasSuffix(r.URL.Path, ".woff2") {
			w.Header().Set("Cache-Control", "public, max-age=31536000")
		} else {
			w.Header().Set("Cache-Control", "no-cache")
		}
		files.ServeHTTP(w, r)
	})

	ln, err := server.Listen(*portFlag)
	if err != nil {
		shell.Fatal("Não foi possível iniciar o servidor local:\n" + err.Error())
	}
	port := ln.Addr().(*net.TCPAddr).Port
	jsonfile.Write(filepath.Join(root, "session.json"), shell.Session{Port: port, Token: token})

	srv := &http.Server{Handler: mux, ReadHeaderTimeout: 10 * time.Second}
	go srv.Serve(ln)

	url := fmt.Sprintf("http://127.0.0.1:%d/?t=%s", port, token)
	if *noWindow {
		fmt.Println("Saldo rodando em", url)
		select {}
	}

	shell.OpenWindow(root, url)
	shell.StartIconFixer()
	waitUntilIdle(data, events)
	os.Remove(filepath.Join(root, "session.json"))
}

func waitUntilIdle(data *store.Store, events *server.Hub) {
	start := time.Now()
	for {
		time.Sleep(2 * time.Second)
		ever, idle, count := events.Status()
		if count > 0 {
			continue
		}
		if !ever && time.Since(start) < 90*time.Second {
			continue
		}
		if ever && idle < 6*time.Second {
			continue
		}
		data.Flush()
		return
	}
}
