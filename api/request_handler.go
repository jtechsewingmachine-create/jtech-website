package main

import (
	"encoding/json"
	"errors"
	"log"
	"mime"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// createRequest handles POST /api/enquiries carrying an Idempotency-Key (contract v2, D-046).
//
// Order (handoff SERVICES §3 step 2: look up a committed request before any new effect):
//  1. count the attempt against the rate limit;
//  2. check key, content type and JSON shape;
//  3. look up the key: a stored request answers 200 (same payload) or 409 (changed), with no re-validation,
//     so a resend still gets its receipt after the rules changed and even while rate limited;
//  4. only then refuse a throttled caller, validate, and insert. The store's unique key decides which of two
//     concurrent copies wins.
//
// While throttled, every refusal before step 3 is a plain 429, so a flood learns nothing about the rules.
func (s *server) createRequest(w http.ResponseWriter, r *http.Request) {
	allowed, retry := s.limiter.allow(s.clientIP(r)) // every attempt counts, as on the legacy path
	refuse := func(status int, body any) {
		if !allowed {
			w.Header().Set("Retry-After", strconv.Itoa(retry))
			writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": "too_many_requests"})
			return
		}
		writeJSON(w, status, body)
	}

	key := r.Header.Get("Idempotency-Key")
	if !validIdemKey(key) {
		refuse(http.StatusBadRequest, map[string]string{"error": "invalid_idempotency_key"})
		return
	}
	if ct, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type")); ct != "application/json" {
		refuse(http.StatusUnsupportedMediaType, map[string]string{"error": "content type must be application/json"})
		return
	}

	var req RequestV2
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBody))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&req); err != nil {
		var tooBig *http.MaxBytesError
		switch {
		case errors.As(err, &tooBig):
			refuse(http.StatusRequestEntityTooLarge, map[string]string{"error": "request too large"})
		// encoding/json has no typed error for this; the message prefix is stable since Go 1.10 and
		// TestRequestRejectsUntrustedInput fails if it ever changes.
		case strings.HasPrefix(err.Error(), "json: unknown field"):
			// e.g. status, assignee, price: the server owns those. The field name is not echoed back.
			refuse(http.StatusUnprocessableEntity, map[string]any{"errors": map[string]string{"request": "unexpected_field"}})
		default:
			refuse(http.StatusBadRequest, map[string]string{"error": "invalid JSON"})
		}
		return
	}
	if dec.More() {
		refuse(http.StatusBadRequest, map[string]string{"error": "invalid JSON"})
		return
	}
	if strings.TrimSpace(req.Website) != "" {
		// Honeypot: say plainly that nothing was sent. Never a fake receipt (handoff: no fake "sent" state).
		refuse(http.StatusUnprocessableEntity, map[string]any{"errors": map[string]string{"request": "rejected"}})
		return
	}

	kh, fp := keyHash(key), fingerprint(key, req)
	prior, err := s.requests.FindRequest(r.Context(), kh)
	if err != nil {
		log.Printf("request lookup failed: %v", err)
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "could_not_confirm"})
		return
	}
	if prior != nil {
		s.replay(w, prior, fp)
		return
	}

	opts := validateOpts{visitEnabled: s.visitEnabled, namedShops: s.namedShops}
	if s.fromProxy(r) {
		opts.recipientCheck = r.Header.Get("X-Recipient-Check") // set by the web proxy only, never by a browser
	}
	clean, errs := validateRequest(req, opts)
	if errs["recipient"] == "changed" {
		// The named shop was paused, changed or retired: share nothing, keep the request with the buyer (S03).
		refuse(http.StatusConflict, map[string]string{"error": "recipient_changed"})
		return
	}
	if errs != nil {
		refuse(http.StatusUnprocessableEntity, map[string]any{"errors": errs})
		return
	}
	if clean.RecipientShop != nil {
		now := time.Now().UTC().Format(time.RFC3339)
		clean.ShareGrantedAt = &now
	}
	if !allowed {
		refuse(0, nil)
		return
	}

	for attempt := 0; attempt < 3; attempt++ {
		ref := newReference()
		row := StoredRequest{CleanRequest: clean, Reference: ref, KeyHash: kh, Fingerprint: fp}
		err = s.requests.InsertRequest(r.Context(), row)
		switch {
		case err == nil:
			log.Printf("request saved: intent=%s locale=%s", clean.Intent, clean.Locale) // no personal data
			writeJSON(w, http.StatusCreated, Receipt{Reference: ref, State: "received", Recipient: clean.Recipient, Reply: clean.Reply})
			// Only a newly stored request notifies; a replay (200) or a concurrent loser never sends twice.
			if s.notify != nil {
				run := s.background
				if run == nil {
					run = func(f func()) { go f() }
				}
				run(func() { s.notify.requestStored(row) })
			}
			return
		case errors.Is(err, errDuplicateRef):
			continue // 1 in 2^40 per row: draw another reference
		case errors.Is(err, errDuplicateKey):
			// A concurrent copy with the same key committed first: answer exactly as a replay would.
			prior, ferr := s.requests.FindRequest(r.Context(), kh)
			if ferr == nil && prior != nil {
				s.replay(w, prior, fp)
				return
			}
			err = errors.Join(err, ferr, errors.New("winning copy not found"))
		}
		break
	}
	// Unknown whether it committed (e.g. a lost acknowledgement): the page replays the same key to find out.
	log.Printf("request save failed: %v", err)
	writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "could_not_confirm"})
}

// replay returns the stored receipt for an identical resend, or 409 when the same key carries changed details.
func (s *server) replay(w http.ResponseWriter, prior *priorAttempt, fp string) {
	if prior.Fingerprint != fp {
		writeJSON(w, http.StatusConflict, map[string]string{"error": "attempt_conflict"})
		return
	}
	writeJSON(w, http.StatusOK, Receipt{Reference: prior.Reference, State: "received", Recipient: prior.Recipient, Reply: prior.Reply})
}
