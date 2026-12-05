package shell

import (
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"time"

	"moneta/internal/jsonfile"
)

func DataRoot() string {
	if d := os.Getenv("MONETA_DATA"); d != "" {
		return d
	}
	return defaultRoot("Moneta", ".moneta")
}

func defaultRoot(name, hidden string) string {
	if runtime.GOOS == "windows" {
		if ad := os.Getenv("APPDATA"); ad != "" {
			return filepath.Join(ad, name)
		}
	}
	if home, err := os.UserHomeDir(); err == nil {
		return filepath.Join(home, hidden)
	}
	return "moneta-data"
}

func AdoptLegacyData(root string) {
	if os.Getenv("MONETA_DATA") != "" {
		return
	}
	if _, err := os.Stat(root); err == nil {
		return
	}
	legacy := defaultRoot("Saldo", ".saldo")
	if st, err := os.Stat(legacy); err == nil && st.IsDir() {
		os.MkdirAll(filepath.Dir(root), 0o755)
		os.Rename(legacy, root)
	}
}

type Session struct {
	Port  int    `json:"port"`
	Token string `json:"token"`
}

func ReuseRunningInstance(root string, noWindow bool) bool {
	var prev Session
	if jsonfile.Read(filepath.Join(root, "session.json"), &prev) != nil || prev.Port <= 0 {
		return false
	}
	c := http.Client{Timeout: 800 * time.Millisecond}
	resp, err := c.Get(fmt.Sprintf("http://127.0.0.1:%d/api/ping", prev.Port))
	if err != nil {
		return false
	}
	resp.Body.Close()
	if resp.StatusCode != 200 {
		return false
	}
	if !noWindow {
		OpenWindow(root, fmt.Sprintf("http://127.0.0.1:%d/?t=%s", prev.Port, prev.Token))
	}
	return true
}
