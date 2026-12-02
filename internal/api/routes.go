package api

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"

	"saldo/internal/server"
	"saldo/internal/shell"
	"saldo/internal/store"
)

func Register(mux *http.ServeMux, token, version, root string, data *store.Store, events *server.Hub) {
	guard := func(h http.HandlerFunc) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			t := r.Header.Get("X-Saldo")
			if t == "" {
				t = r.URL.Query().Get("t")
			}
			if t != token {
				http.Error(w, "forbidden", 403)
				return
			}
			h(w, r)
		}
	}
	handle := func(pattern string, h http.HandlerFunc) { mux.HandleFunc(pattern, guard(h)) }

	mux.HandleFunc("GET /api/ping", func(w http.ResponseWriter, r *http.Request) { w.Write([]byte("saldo")) })

	handle("GET /api/events", func(w http.ResponseWriter, r *http.Request) {
		fl, ok := w.(http.Flusher)
		if !ok {
			http.Error(w, "stream unsupported", 500)
			return
		}
		w.Header().Set("Content-Type", "text/event-stream")
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("Connection", "keep-alive")
		events.Join()
		defer events.Leave()
		fmt.Fprintf(w, "retry: 1500\n\n")
		fl.Flush()
		tick := time.NewTicker(15 * time.Second)
		defer tick.Stop()
		for {
			select {
			case <-r.Context().Done():
				return
			case <-tick.C:
				w.Write([]byte(": ping\n\n"))
				fl.Flush()
			}
		}
	})

	handle("GET /api/state", func(w http.ResponseWriter, r *http.Request) {
		months, err := data.Snapshot()
		if err != nil {
			server.WriteError(w, err)
			return
		}
		server.WriteJSON(w, map[string]any{
			"version": version,
			"dataDir": root,
			"months":  json.RawMessage(months),
		})
	})

	handle("PUT /api/months/{key}", func(w http.ResponseWriter, r *http.Request) {
		var m store.Month
		defer r.Body.Close()
		if err := json.NewDecoder(io.LimitReader(r.Body, 2<<20)).Decode(&m); err != nil {
			server.WriteError(w, err)
			return
		}
		key := r.PathValue("key")
		if err := data.PutMonth(key, m); err != nil {
			server.WriteError(w, err)
			return
		}
		server.WriteJSON(w, map[string]bool{"ok": true})
	})

	handle("POST /api/open-data", func(w http.ResponseWriter, r *http.Request) {
		data.Flush()
		shell.OpenPath(root)
		server.WriteJSON(w, map[string]bool{"ok": true})
	})
}
