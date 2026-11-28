# Saldo

Minimal monthly expense tracker for Windows. One screen per month: expense blocks with itemized entries, income list, balance and a six-month history.

## Features

| Area | Details |
| --- | --- |
| Blocks | Name, note, total and paid/pending status; drag to reorder, duplicate, remove with undo |
| Items | Value and description per entry; the unitemized part of the total shows as `variados`; a block with no total uses the sum of its items |
| Income | Any number of entries per month |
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

Output: `dist/Saldo.exe`. Windows resources (icon, version info, manifest) live in `rsrc_windows_amd64.syso`; regenerate with:

```
go run tools/winres/main.go
```

## Flags

| Flag | Default | Description |
| --- | --- | --- |
| `-data` | `%APPDATA%\Saldo` | Data folder |
| `-port` | `47625` | Fixed local port |
| `-no-window` | `false` | Run the server without opening a window |

## Data

`%APPDATA%\Saldo`

| Path | Content |
| --- | --- |
| `data.json` | All months; values stored in cents |
| `webview/` | Window profile |
| `session.json` | Port and token of the running instance |

## Layout

| Path | Purpose |
| --- | --- |
| `main.go`, `api.go`, `events.go` | Local HTTP server, API and window lifetime |
| `store.go` | Months, entries and validation; saved to `data.json` |
| `platform_*.go` | Windows window, icon and shell integration |
| `web/` | Embedded interface |
| `assets/` | Icon source |
| `tools/winres/` | Windows resource generator |

## License

Fonts: Geist, SIL Open Font License (`web/fonts/LICENSE.txt`).
