package web

import "embed"

//go:embed app.css app.js fonts img index.html
var Files embed.FS
