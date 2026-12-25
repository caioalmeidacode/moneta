# Moneta

Monthly account book for Windows. One ruled page per month: income, accounts with their detail, a running balance and the totals at the foot. Amounts in R$.

## Features

| Area | Details |
| --- | --- |
| Tabs | The twelve months of a year with what is left in each; `Ctrl+←` / `Ctrl+→` turn the page; a blank month can carry over the previous one, with or without amounts |
| Accounts | Name, note, amount and paid mark; `Enter` moves down the column; drag to reorder, duplicate, remove with undo |
| Detail | Entries inside an account; the part of the amount without an entry shows as `not detailed`; an account with no amount uses the sum of its detail |
| Income | Any number of entries per month |
| Left | Balance after each line; negative values are inverted, so the line where the money ends stands out |
| Foot | Paid, still to pay, committed percentage, in, out and left |
| Numbers | Typed as `1,234.56` or `1.234,56` |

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
| `web/` | Embedded interface |
| `assets/` | Icon sources |
| `tools/icon/` | Icon generator: `assets/icon.svg`, `assets/moneta.ico`, `web/img` |
| `tools/winres/` | Windows resource generator |
| `tools/sign/` | Authenticode signer and the certificate installer (`trust.bat`) |

## License

Font: Source Serif, SIL Open Font License (`web/fonts/LICENSE.txt`).
