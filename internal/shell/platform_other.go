//go:build !windows

package shell

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
)

func opener() string {
	if runtime.GOOS == "darwin" {
		return "open"
	}
	return "xdg-open"
}

func OpenPath(p string) { exec.Command(opener(), p).Start() }

func openURL(u string) { exec.Command(opener(), u).Start() }

func OpenWindow(root, url string) {
	for _, b := range []string{"microsoft-edge", "google-chrome", "chromium", "chromium-browser", "brave-browser"} {
		if p, err := exec.LookPath(b); err == nil {
			cmd := exec.Command(p, "--app="+url, "--user-data-dir="+filepath.Join(root, "webview"),
				"--window-size=1240,820", "--no-first-run", "--no-default-browser-check")
			if cmd.Start() == nil {
				go cmd.Wait()
				return
			}
		}
	}
	openURL(url)
}

func Fatal(msg string) {
	fmt.Fprintln(os.Stderr, msg)
	os.Exit(1)
}

func StartIconFixer() {}
