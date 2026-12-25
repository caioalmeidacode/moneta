# Moneta

Minimal monthly expense tracker for Windows. One screen per month: expense blocks with itemized entries, income list, balance and a six-month history.

## Features

| Area | Details |
| --- | --- |
| Blocks | Name, note, total and paid/pending status; drag to reorder, duplicate, remove with undo |
| Items | Value and description per entry; the unitemized part of the total shows as `other`; a block with no total uses the sum of its items |
| Income | Any number of entries per month |
| Amounts | Shown as `1,250.90`; typing accepts `1250.90`, `1,250.90` and `1.250,90` |
| Summary | Balance (income − expenses), committed percentage, paid and pending totals |
| Months | Previous/next (`Ctrl+←` / `Ctrl+→`), month picker, copy a previous month with or without values |
| History | Income and expenses of the last six months |

## Requirements

| | |
| --- | --- |
| Build | Go 1.22+ (standard library only) |
| Run | Windows 10/11 with Microsoft Edge (Chrome or Brave as fallback) |

## Build

```
build.bat
```

```
sh build.sh
```

Output: `dist/Moneta.exe`. Windows resources (icon, version info, manifest) live in `cmd/moneta/rsrc_windows_amd64.syso`. Regenerate the icon set, then the resources:

```
go run tools/icon/main.go
go run tools/winres/main.go
```

## Signing

`build.bat` signs the executable as `carnaleffigy` with a certificate of its own, created by the first build on the machine and shared by every app. `build.sh` signs only where the key exists.

| Path | Content |
| --- | --- |
| `%APPDATA%\carnaleffigy\signing.key` | Private key, encrypted for the Windows user (DPAPI); never leaves the machine |
| `%APPDATA%\carnaleffigy\carnaleffigy.cer` | Public certificate |

`tools\sign\trust.bat` installs the certificate as trusted (administrator, once per PC). On another PC, copy the `.cer` there and drop it on `trust.bat`. Without that step Windows shows the publisher as unknown.

The version is fixed at `33.25.12.7` in `tools/winres/main.go`.

## Flags

| Flag | Default | Description |
| --- | --- | --- |
| `-data` | `%APPDATA%\Moneta` | Data folder |
| `-port` | `47625` | Fixed local port |
| `-no-window` | `false` | Run the server without opening a window |

## Data

`%APPDATA%\Moneta` (`MONETA_DATA` overrides it). Data from `%APPDATA%\Saldo` is adopted on first start.

| Path | Content |
| --- | --- |
| `data.json` | All months; values stored in cents |
| `webview/` | Window profile |
| `session.json` | Port and token of the running instance |

## Layout

| Path | Purpose |
| --- | --- |
| `cmd/moneta/` | Entry point: flags, wiring, window lifetime; Windows resources (`rsrc_windows_amd64.syso`) |
| `internal/api/` | HTTP routes of the interface |
| `internal/store/` | Months, entries and validation; saved to `data.json` |
| `internal/server/` | Local listener, JSON responses and the event stream hub |
| `internal/shell/` | Data folder, running instance, app window, icon and dialogs; `platform_*.go` per system |
| `internal/jsonfile/` | Atomic JSON file reads and writes |
| `web/` | Embedded interface; `house.css` is the style shared by every app (type, buttons, panels, bars), `app.css` the layout of this one |
| `assets/` | Icon sources |
| `tools/icon/` | Icon generator: `assets/icon.svg`, `assets/moneta.ico`, `web/img` |
| `tools/winres/` | Windows resource generator |
| `tools/sign/` | Authenticode signer and the certificate installer (`trust.bat`) |

## License

Fonts: Geist, Geist Mono and Geist Pixel, SIL Open Font License (`web/fonts/LICENSE.txt`).
