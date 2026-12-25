package web

import (
	"embed"
	"io/fs"
)

//go:embed app.css app.js fonts house.css img index.html
var raw embed.FS

var Files fs.FS = stampedFS{raw}
