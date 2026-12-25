package store

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"

	"moneta/internal/jsonfile"
)

const (
	maxNameLen  = 80
	maxNoteLen  = 400
	maxEntries  = 200
	maxCents    = 1_000_000_000_00
	saveDelay   = 400 * time.Millisecond
	dataVersion = 1
)

var monthKey = regexp.MustCompile(`^\d{4}-(0[1-9]|1[0-2])$`)

type Entry struct {
	ID    string `json:"id"`
	Label string `json:"label"`
	Value int64  `json:"value"`
}

type Block struct {
	ID    string  `json:"id"`
	Name  string  `json:"name"`
	Note  string  `json:"note"`
	Total int64   `json:"total"`
	Paid  bool    `json:"paid"`
	Items []Entry `json:"items"`
}

type Month struct {
	Incomes []Entry `json:"incomes"`
	Blocks  []Block `json:"blocks"`
}

type Data struct {
	Version int               `json:"version"`
	Months  map[string]*Month `json:"months"`
}

type Store struct {
	mu    sync.Mutex
	path  string
	data  Data
	timer *time.Timer
}

func Open(root string) (*Store, error) {
	s := &Store{path: filepath.Join(root, "data.json")}
	err := jsonfile.Read(s.path, &s.data)
	switch {
	case errors.Is(err, os.ErrNotExist):
		s.data = Data{Version: dataVersion, Months: map[string]*Month{currentMonthKey(): starterMonth()}}
		if err := jsonfile.Write(s.path, s.data); err != nil {
			return nil, err
		}
	case err != nil:
		backup := s.path + ".corrupt-" + time.Now().Format("20060102-150405")
		os.Rename(s.path, backup)
		return nil, fmt.Errorf("data.json is invalid, moved to %s: %w", filepath.Base(backup), err)
	}
	if s.data.Months == nil {
		s.data.Months = map[string]*Month{}
	}
	s.data.Version = dataVersion
	return s, nil
}

func currentMonthKey() string {
	return time.Now().Format("2006-01")
}

func starterMonth() *Month {
	names := []string{"Internet", "University", "Jiu-Jitsu and Judo", "Nubank card", "Itaú card", "Extras"}
	m := &Month{Incomes: []Entry{{ID: newID(), Label: "Salary", Value: 2400_00}}}
	for _, n := range names {
		b := Block{ID: newID(), Name: n, Items: []Entry{}}
		if n == "Extras" {
			b.Note = "Phone installments · 2/18"
		}
		m.Blocks = append(m.Blocks, b)
	}
	return m
}

func (s *Store) Snapshot() ([]byte, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return json.Marshal(s.data.Months)
}

func (s *Store) PutMonth(key string, m Month) error {
	if !monthKey.MatchString(key) {
		return errors.New("invalid month")
	}
	if err := sanitizeMonth(&m); err != nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(m.Blocks) == 0 && len(m.Incomes) == 0 {
		delete(s.data.Months, key)
	} else {
		s.data.Months[key] = &m
	}
	s.scheduleSave()
	return nil
}

func (s *Store) scheduleSave() {
	if s.timer != nil {
		s.timer.Stop()
	}
	s.timer = time.AfterFunc(saveDelay, s.Flush)
}

func (s *Store) Flush() {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.timer != nil {
		s.timer.Stop()
		s.timer = nil
	}
	jsonfile.Write(s.path, s.data)
}

func sanitizeMonth(m *Month) error {
	if len(m.Incomes) > maxEntries || len(m.Blocks) > maxEntries {
		return errors.New("too many entries")
	}
	if m.Incomes == nil {
		m.Incomes = []Entry{}
	}
	if m.Blocks == nil {
		m.Blocks = []Block{}
	}
	for i := range m.Incomes {
		if err := sanitizeEntry(&m.Incomes[i]); err != nil {
			return err
		}
	}
	for i := range m.Blocks {
		b := &m.Blocks[i]
		if len(b.Items) > maxEntries {
			return errors.New("too many entries")
		}
		if b.ID == "" {
			b.ID = newID()
		}
		b.Name = clip(b.Name, maxNameLen)
		b.Note = clip(b.Note, maxNoteLen)
		if !validCents(b.Total) {
			return errors.New("invalid amount")
		}
		if b.Items == nil {
			b.Items = []Entry{}
		}
		for j := range b.Items {
			if err := sanitizeEntry(&b.Items[j]); err != nil {
				return err
			}
		}
	}
	return nil
}

func sanitizeEntry(e *Entry) error {
	if e.ID == "" {
		e.ID = newID()
	}
	e.Label = clip(e.Label, maxNameLen)
	if !validCents(e.Value) {
		return errors.New("invalid amount")
	}
	return nil
}

func validCents(v int64) bool { return v >= 0 && v <= maxCents }

func clip(s string, n int) string {
	s = strings.TrimSpace(s)
	r := []rune(s)
	if len(r) > n {
		return string(r[:n])
	}
	return s
}
