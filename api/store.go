package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"sync"
	"time"
)

// Store saves an enquiry. Implementations must not log personal data.
type Store interface {
	Save(ctx context.Context, e Enquiry) error
}

// supabaseStore writes through Supabase's REST API with the server-side secret key.
// The table has RLS on and no policies, so only this key can write (and nothing can read from a browser).
type supabaseStore struct {
	url    string // https://<ref>.supabase.co
	key    string
	client *http.Client
}

func newSupabaseStore(url, key string) *supabaseStore {
	return &supabaseStore{url: strings.TrimRight(url, "/"), key: key, client: &http.Client{Timeout: 5 * time.Second}}
}

func (s *supabaseStore) Save(ctx context.Context, e Enquiry) error {
	body, err := json.Marshal(e)
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, s.url+"/rest/v1/enquiries", bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Prefer", "return=minimal")
	req.Header.Set("apikey", s.key)
	// Legacy service_role keys are JWTs and also go in Authorization; new sb_secret_ keys only need apikey.
	if strings.Count(s.key, ".") == 2 {
		req.Header.Set("Authorization", "Bearer "+s.key)
	}
	res, err := s.client.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	io.Copy(io.Discard, io.LimitReader(res.Body, 64<<10)) // drain so the connection is reused
	if res.StatusCode != http.StatusCreated && res.StatusCode != http.StatusNoContent {
		return fmt.Errorf("supabase insert: status %d", res.StatusCode)
	}
	return nil
}

// memoryStore keeps enquiries in memory. Used for local development and tests only.
type memoryStore struct {
	mu    sync.Mutex
	items []Enquiry
	fail  bool
	memRequests
}

func (m *memoryStore) Save(_ context.Context, e Enquiry) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.fail {
		return fmt.Errorf("memory store: forced failure")
	}
	m.items = append(m.items, e)
	return nil
}

func (m *memoryStore) count() int {
	m.mu.Lock()
	defer m.mu.Unlock()
	return len(m.items)
}

// ---- Request API v2 storage (D-044, D-046) ----

var (
	errDuplicateKey = errors.New("idempotency key already used")
	errDuplicateRef = errors.New("reference already used")
)

// StoredRequest is one row of public.enquiry_requests. Status, assignee and version take their defaults.
type StoredRequest struct {
	CleanRequest
	Reference   string `json:"reference"`
	KeyHash     string `json:"idem_key_hash"`
	Fingerprint string `json:"fingerprint"`
}

// priorAttempt is what a replay needs: enough to return the same receipt or refuse a changed request.
type priorAttempt struct {
	Reference   string `json:"reference"`
	Fingerprint string `json:"fingerprint"`
	Reply       string `json:"reply"`
	Recipient   string `json:"recipient_type"`
}

// RequestStore persists a request exactly once per idempotency key. The uniqueness of idem_key_hash in
// the store (not a check-then-insert in Go) is what makes concurrent identical sends produce one case.
type RequestStore interface {
	InsertRequest(ctx context.Context, r StoredRequest) error // errDuplicateKey, errDuplicateRef
	FindRequest(ctx context.Context, keyHash string) (*priorAttempt, error)
}

func (s *supabaseStore) do(req *http.Request) (*http.Response, error) {
	req.Header.Set("apikey", s.key)
	if strings.Count(s.key, ".") == 2 {
		req.Header.Set("Authorization", "Bearer "+s.key)
	}
	return s.client.Do(req)
}

func (s *supabaseStore) InsertRequest(ctx context.Context, r StoredRequest) error {
	body, err := json.Marshal(r)
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, s.url+"/rest/v1/enquiry_requests", bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Prefer", "return=minimal")
	res, err := s.do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(res.Body, 64<<10))
	switch res.StatusCode {
	case http.StatusCreated, http.StatusNoContent:
		return nil
	case http.StatusConflict:
		// PostgREST reports unique violations as 409 with code 23505 and the constraint name.
		var pg struct {
			Code    string `json:"code"`
			Message string `json:"message"`
		}
		json.Unmarshal(raw, &pg)
		if pg.Code == "23505" && strings.Contains(pg.Message, "enquiry_requests_idem_key_unique") {
			return errDuplicateKey
		}
		if pg.Code == "23505" && strings.Contains(pg.Message, "enquiry_requests_reference_unique") {
			return errDuplicateRef
		}
	}
	return fmt.Errorf("supabase insert request: status %d", res.StatusCode) // body not logged: may echo values
}

func (s *supabaseStore) FindRequest(ctx context.Context, keyHash string) (*priorAttempt, error) {
	q := s.url + "/rest/v1/enquiry_requests?select=reference,fingerprint,reply,recipient_type&limit=1&idem_key_hash=eq." + keyHash
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, q, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", "application/json")
	res, err := s.do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		io.Copy(io.Discard, io.LimitReader(res.Body, 64<<10))
		return nil, fmt.Errorf("supabase find request: status %d", res.StatusCode)
	}
	var rows []priorAttempt
	if err := json.NewDecoder(io.LimitReader(res.Body, 64<<10)).Decode(&rows); err != nil {
		return nil, err
	}
	if len(rows) == 0 {
		return nil, nil
	}
	return &rows[0], nil
}

// memRequests is the in-memory request table for development and tests.
type memRequests struct {
	mu       sync.Mutex
	rows     []StoredRequest
	failNext int  // fail this many inserts before succeeding (tests: error before commit)
	lostAck  bool // commit, then report failure (tests: timeout after commit)
	findFail bool
}

func (m *memRequests) InsertRequest(_ context.Context, r StoredRequest) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.failNext > 0 {
		m.failNext--
		return fmt.Errorf("memory store: forced failure")
	}
	for _, x := range m.rows {
		if x.KeyHash == r.KeyHash {
			return errDuplicateKey
		}
		if x.Reference == r.Reference {
			return errDuplicateRef
		}
	}
	m.rows = append(m.rows, r)
	if m.lostAck {
		m.lostAck = false
		return fmt.Errorf("memory store: acknowledgement lost after commit")
	}
	return nil
}

func (m *memRequests) FindRequest(_ context.Context, keyHash string) (*priorAttempt, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.findFail {
		return nil, fmt.Errorf("memory store: forced lookup failure")
	}
	for _, x := range m.rows {
		if x.KeyHash == keyHash {
			return &priorAttempt{Reference: x.Reference, Fingerprint: x.Fingerprint, Reply: x.Reply, Recipient: x.Recipient}, nil
		}
	}
	return nil, nil
}

func (m *memRequests) count() int {
	m.mu.Lock()
	defer m.mu.Unlock()
	return len(m.rows)
}
