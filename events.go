package main

import (
	"sync"
	"time"
)

type Hub struct {
	mu       sync.Mutex
	clients  int
	ever     bool
	lastSeen time.Time
}

var hub = &Hub{}

func (h *Hub) Join() {
	h.mu.Lock()
	h.clients++
	h.ever = true
	h.mu.Unlock()
}

func (h *Hub) Leave() {
	h.mu.Lock()
	h.clients--
	h.lastSeen = time.Now()
	h.mu.Unlock()
}

func (h *Hub) Status() (ever bool, idle time.Duration, count int) {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.ever, time.Since(h.lastSeen), h.clients
}
