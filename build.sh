#!/bin/sh
set -e
cd "$(dirname "$0")"
[ -f cmd/moneta/rsrc_windows_amd64.syso ] || go run tools/winres/main.go
CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w -H windowsgui" -o dist/Moneta.exe ./cmd/moneta
go run ./tools/sign -existing dist/Moneta.exe
echo "Pronto: dist/Moneta.exe"
