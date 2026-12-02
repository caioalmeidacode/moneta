package store

import (
	"crypto/rand"
	"encoding/hex"
)

func newID() string {
	b := make([]byte, 6)
	rand.Read(b)
	return hex.EncodeToString(b)
}
