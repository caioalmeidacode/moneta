@echo off
cd /d "%~dp0"
if not exist cmd\saldo\rsrc_windows_amd64.syso go run tools/winres/main.go
set CGO_ENABLED=0
go build -trimpath -ldflags "-s -w -H windowsgui" -o dist\Saldo.exe ./cmd/saldo
if errorlevel 1 (
  echo.
  echo Falha na compilacao.
  pause
  exit /b 1
)
echo.
echo Pronto: dist\Saldo.exe
pause
