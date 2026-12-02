package shell

import (
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"time"

	"saldo/internal/jsonfile"
)

func DataRoot() string {
	if d := os.Getenv("SALDO_DATA"); d != "" {
		return d
	}
	if runtime.GOOS == "windows" {
		if ad := os.Getenv("APPDATA"); ad != "" {
			return filepath.Join(ad, "Saldo")
		}
	}
	if home, err := os.UserHomeDir(); err == nil {
		return filepath.Join(home, ".saldo")
	}
	return "saldo-data"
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
