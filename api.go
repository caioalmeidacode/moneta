package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"
)

func newID() string {
	b := make([]byte, 6)
	rand.Read(b)
	return hex.EncodeToString(b)
}

func writeJSONResp(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	json.NewEncoder(w).Encode(v)
}

func writeErr(w http.ResponseWriter, err error) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(400)
	json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
}

func registerAPI(mux *http.ServeMux, token, root string) {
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
		hub.Join()
		defer hub.Leave()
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
		months, err := store.Snapshot()
		if err != nil {
			writeErr(w, err)
			return
		}
		writeJSONResp(w, map[string]any{
			"version": appVersion,
			"dataDir": root,
			"months":  json.RawMessage(months),
		})
	})

	handle("PUT /api/months/{key}", func(w http.ResponseWriter, r *http.Request) {
		var m Month
		defer r.Body.Close()
		if err := json.NewDecoder(io.LimitReader(r.Body, 2<<20)).Decode(&m); err != nil {
			writeErr(w, err)
			return
		}
		key := r.PathValue("key")
		if err := store.PutMonth(key, m); err != nil {
			writeErr(w, err)
			return
		}
		writeJSONResp(w, map[string]bool{"ok": true})
	})

	handle("POST /api/open-data", func(w http.ResponseWriter, r *http.Request) {
		store.Flush()
		openPath(root)
		writeJSONResp(w, map[string]bool{"ok": true})
	})
}
