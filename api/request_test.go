package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

// Tests for request API v2 (D-046). Case IDs refer to the handoff's acceptance register (acceptance.csv).
// Phone numbers are format-valid synthetic values; nothing is ever sent anywhere.

const testMobile = "9000000001"

func v2Body(mutate ...func(m map[string]any)) string {
	m := map[string]any{
		"intent":        "price",
		"productId":     "embroidery",
		"locale":        "en-IN",
		"place":         map[string]any{"town": "Pune"},
		"phone":         testMobile,
		"reply":         "wa",
		"recipient":     map[string]any{"type": "jtech"},
		"noticeVersion": "response-en-v1",
	}
	for _, f := range mutate {
		f(m)
	}
	b, _ := json.Marshal(m)
	return string(b)
}

func withKey(k string) func(*http.Request) {
	return func(r *http.Request) { r.Header.Set("Idempotency-Key", k) }
}

const keyA = "k_AAAAAAAAAAAAAAAAAAAAAA"
const keyB = "k_BBBBBBBBBBBBBBBBBBBBBB"

func receiptOf(t *testing.T, rec *httptest.ResponseRecorder) Receipt {
	t.Helper()
	var r Receipt
	if err := json.Unmarshal(rec.Body.Bytes(), &r); err != nil {
		t.Fatalf("receipt: %v: %s", err, rec.Body.String())
	}
	return r
}

func errorsOf(t *testing.T, rec *httptest.ResponseRecorder) map[string]string {
	t.Helper()
	var b struct {
		Errors map[string]string `json:"errors"`
	}
	json.Unmarshal(rec.Body.Bytes(), &b)
	return b.Errors
}

// Q01/Q05: a direct price request from another state is stored once; the receipt names J-Tech and WhatsApp only.
func TestRequestDirectPrice(t *testing.T) {
	s, st := newTestServer()
	rec := post(s, v2Body(), withKey(keyA))
	if rec.Code != 201 || st.memRequests.count() != 1 || st.count() != 0 {
		t.Fatalf("status %d v2 rows %d legacy rows %d: %s", rec.Code, st.memRequests.count(), st.count(), rec.Body.String())
	}
	r := receiptOf(t, rec)
	if r.State != "received" || r.Recipient != "jtech" || r.Reply != "wa" || !strings.HasPrefix(r.Reference, "JT-") || len(r.Reference) != 12 {
		t.Fatalf("receipt %+v", r)
	}
	if strings.Contains(rec.Body.String(), testMobile) || strings.Contains(rec.Body.String(), "Pune") {
		t.Fatalf("receipt echoes private details: %s", rec.Body.String())
	}
	row := st.memRequests.rows[0]
	if *row.PlaceTown != "Pune" || row.PlacePIN != nil || row.Phone != testMobile || row.NoticeVer != "response-en-v1" || row.KeyHash == keyA {
		t.Fatalf("row %+v", row)
	}
}

// C03: each missing or invalid field gets a stable code; nothing is stored; input is never echoed.
func TestRequestValidation(t *testing.T) {
	cases := []struct {
		name  string
		body  string
		field string
		code  string
	}{
		{"no place", v2Body(func(m map[string]any) { m["place"] = map[string]any{} }), "place", "required"},
		{"town and pin", v2Body(func(m map[string]any) { m["place"] = map[string]any{"town": "Hubli", "pin": "580020"} }), "place", "format"},
		{"5-digit pin", v2Body(func(m map[string]any) { m["place"] = map[string]any{"pin": "58002"} }), "place", "format"},
		{"pin leading zero", v2Body(func(m map[string]any) { m["place"] = map[string]any{"pin": "080020"} }), "place", "format"},
		{"digits as town", v2Body(func(m map[string]any) { m["place"] = map[string]any{"town": "58002"} }), "place", "format"},
		{"town too long", v2Body(func(m map[string]any) { m["place"] = map[string]any{"town": strings.Repeat("a", 56)} }), "place", "format"},
		{"no phone", v2Body(func(m map[string]any) { m["phone"] = " " }), "phone", "required"},
		{"landline", v2Body(func(m map[string]any) { m["phone"] = "2345678901" }), "phone", "format"},
		{"9 digits", v2Body(func(m map[string]any) { m["phone"] = "900000000" }), "phone", "format"},
		{"no reply", v2Body(func(m map[string]any) { delete(m, "reply") }), "reply", "required"},
		{"reply sms", v2Body(func(m map[string]any) { m["reply"] = "sms" }), "reply", "invalid"},
		{"intent order", v2Body(func(m map[string]any) { m["intent"] = "order" }), "intent", "invalid"},
		{"visit off", v2Body(func(m map[string]any) { m["intent"] = "visit" }), "intent", "unavailable"},
		{"price no product", v2Body(func(m map[string]any) { delete(m, "productId") }), "product", "required"},
		{"price household", v2Body(func(m map[string]any) { m["productId"] = "stylish-stitcher" }), "product", "invalid"},
		{"unknown product", v2Body(func(m map[string]any) { m["productId"] = "demo-model-2" }), "product", "invalid"},
		{"variant on embroidery", v2Body(func(m map[string]any) { m["variant"] = "set" }), "variant", "invalid"},
		{"locale fr", v2Body(func(m map[string]any) { m["locale"] = "fr-FR" }), "locale", "invalid"},
		{"old notice", v2Body(func(m map[string]any) { m["noticeVersion"] = "response-en-v0" }), "notice", "outdated"},
		{"kn notice on en", v2Body(func(m map[string]any) { m["noticeVersion"] = "response-kn-v1" }), "notice", "outdated"},
		{"named shop off", v2Body(func(m map[string]any) {
			m["recipient"] = map[string]any{"type": "named_shop", "id": "FIXTURE-B", "revision": 2, "selectionToken": "x"}
		}), "recipient", "unavailable"},
		{"recipient blank", v2Body(func(m map[string]any) { m["recipient"] = map[string]any{} }), "recipient", "invalid"},
		{"share on direct", v2Body(func(m map[string]any) { m["shopShare"] = map[string]any{"accepted": true} }), "shopShare", "invalid"},
		{"intro bad source", v2Body(func(m map[string]any) { m["introduction"] = map[string]any{"source": "scan", "nameOrCode": "A"} }), "introduction", "format"},
		{"intro too long", v2Body(func(m map[string]any) {
			m["introduction"] = map[string]any{"source": "manual", "nameOrCode": strings.Repeat("x", 56)}
		}), "introduction", "format"},
		{"note on price", v2Body(func(m map[string]any) { m["note"] = "hello" }), "note", "invalid"},
		{"topic on price", v2Body(func(m map[string]any) { m["topic"] = "repair" }), "topic", "invalid"},
		{"help no topic", v2Body(func(m map[string]any) { m["intent"] = "help"; delete(m, "productId") }), "topic", "required"},
		{"help note too long", v2Body(func(m map[string]any) {
			m["intent"], m["topic"], m["note"] = "help", "supply", strings.Repeat("ಅ", 301)
		}), "note", "too_long"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			s, st := newTestServer()
			rec := post(s, c.body, withKey(keyA))
			if rec.Code != 422 || st.memRequests.count() != 0 {
				t.Fatalf("status %d rows %d: %s", rec.Code, st.memRequests.count(), rec.Body.String())
			}
			if got := errorsOf(t, rec)[c.field]; got != c.code {
				t.Fatalf("errors %v, want %s=%s", errorsOf(t, rec), c.field, c.code)
			}
			for _, leak := range []string{"Hubli", "58002", "2345678901", "900000000", "FIXTURE", "hello"} {
				if strings.Contains(rec.Body.String(), leak) {
					t.Fatalf("error echoes input %q: %s", leak, rec.Body.String())
				}
			}
		})
	}
}

// C04: Kannada digits, a pasted +91 and separators normalise; Kannada town spelling is kept as typed.
func TestRequestNormalisation(t *testing.T) {
	cases := []struct {
		name  string
		body  string
		check func(StoredRequest) bool
	}{
		{"kannada pin", v2Body(func(m map[string]any) { m["place"] = map[string]any{"pin": "೫೮೦೦೨೦"} }),
			func(r StoredRequest) bool { return *r.PlacePIN == "580020" && r.PlaceTown == nil }},
		{"kannada town", v2Body(func(m map[string]any) { m["place"] = map[string]any{"town": "  ಹುಬ್ಬಳ್ಳಿ  "} }),
			func(r StoredRequest) bool { return *r.PlaceTown == "ಹುಬ್ಬಳ್ಳಿ" }},
		{"town spaces", v2Body(func(m map[string]any) { m["place"] = map[string]any{"town": "New   Delhi"} }),
			func(r StoredRequest) bool { return *r.PlaceTown == "New Delhi" }},
		{"pasted +91", v2Body(func(m map[string]any) { m["phone"] = "+91 90000-00001" }),
			func(r StoredRequest) bool { return r.Phone == testMobile }},
		{"kannada phone digits", v2Body(func(m map[string]any) { m["phone"] = "೯೦೦೦೦ ೦೦೦೦೧" }),
			func(r StoredRequest) bool { return r.Phone == testMobile }},
		{"kannada locale", v2Body(func(m map[string]any) { m["locale"], m["noticeVersion"] = "kn-IN", "response-kn-v1" }),
			func(r StoredRequest) bool { return r.Locale == "kn-IN" }},
		{"introduction kept", v2Body(func(m map[string]any) {
			m["introduction"] = map[string]any{"source": "manual", "nameOrCode": " Some  shop "}
		}), func(r StoredRequest) bool { return *r.IntroSource == "manual" && *r.IntroText == "Some shop" }},
		{"help household variant", v2Body(func(m map[string]any) {
			m["intent"], m["topic"], m["productId"], m["variant"] = "help", "household", "traditional", "set"
		}), func(r StoredRequest) bool { return *r.Variant == "set" && *r.Topic == "household" }},
		{"video", v2Body(func(m map[string]any) { m["intent"], m["reply"] = "video", "call" }),
			func(r StoredRequest) bool { return r.Intent == "video" && r.Reply == "call" }},
		{"help unsure model", v2Body(func(m map[string]any) {
			m["intent"], m["topic"], m["note"] = "help", "repair", "Machine skips stitches"
			delete(m, "productId")
		}), func(r StoredRequest) bool { return r.ProductID == nil && *r.Note == "Machine skips stitches" }},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			s, st := newTestServer()
			rec := post(s, c.body, withKey(keyA))
			if rec.Code != 201 || st.memRequests.count() != 1 || !c.check(st.memRequests.rows[0]) {
				t.Fatalf("status %d rows %d: %s", rec.Code, st.memRequests.count(), rec.Body.String())
			}
		})
	}
}

// Visit requests are accepted only when the switch is on (verified, staffed demo site).
func TestRequestVisitSwitch(t *testing.T) {
	s, st := newTestServer()
	s.visitEnabled = true
	if rec := post(s, v2Body(func(m map[string]any) { m["intent"] = "visit" }), withKey(keyA)); rec.Code != 201 || st.memRequests.count() != 1 {
		t.Fatalf("status %d: %s", rec.Code, rec.Body.String())
	}
}

// C07: two simultaneous copies with the same key and payload give one case and the same reference.
func TestRequestConcurrentIdentical(t *testing.T) {
	s, st := newTestServer()
	s.limiter = newRateLimiter(100, time.Minute)
	body := v2Body()
	const n = 8
	refs := make([]string, n)
	codes := make([]int, n)
	var wg sync.WaitGroup
	for i := 0; i < n; i++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			rec := post(s, body, withKey(keyA))
			codes[i] = rec.Code
			refs[i] = receiptOf(t, rec).Reference
		}(i)
	}
	wg.Wait()
	created := 0
	for i := range codes {
		if codes[i] == 201 {
			created++
		} else if codes[i] != 200 {
			t.Fatalf("copy %d status %d", i, codes[i])
		}
		if refs[i] != refs[0] {
			t.Fatalf("references differ: %v", refs)
		}
	}
	if created != 1 || st.memRequests.count() != 1 {
		t.Fatalf("created %d rows %d", created, st.memRequests.count())
	}
}

// C09/C10: a replay returns the same receipt with 200; the same key with changed details is refused.
func TestRequestReplayAndConflict(t *testing.T) {
	s, st := newTestServer()
	first := receiptOf(t, post(s, v2Body(), withKey(keyA)))
	again := post(s, v2Body(), withKey(keyA))
	if again.Code != 200 || receiptOf(t, again) != first {
		t.Fatalf("replay %d %s", again.Code, again.Body.String())
	}
	changed := post(s, v2Body(func(m map[string]any) { m["reply"] = "call" }), withKey(keyA))
	if changed.Code != 409 || strings.Contains(changed.Body.String(), first.Reference) {
		t.Fatalf("changed replay %d %s", changed.Code, changed.Body.String())
	}
	if st.memRequests.count() != 1 {
		t.Fatalf("rows %d", st.memRequests.count())
	}
}

// C08: an error before commit gives no receipt; retrying the same key commits exactly once.
func TestRequestFailureBeforeCommit(t *testing.T) {
	s, st := newTestServer()
	st.memRequests.failNext = 1
	if rec := post(s, v2Body(), withKey(keyA)); rec.Code != 503 || strings.Contains(rec.Body.String(), "JT-") {
		t.Fatalf("status %d %s", rec.Code, rec.Body.String())
	}
	if rec := post(s, v2Body(), withKey(keyA)); rec.Code != 201 || st.memRequests.count() != 1 {
		t.Fatalf("retry %d rows %d", rec.Code, st.memRequests.count())
	}
}

// C09: the store commits but the acknowledgement is lost; the replay finds the stored request, no second case.
func TestRequestLostAcknowledgement(t *testing.T) {
	s, st := newTestServer()
	st.memRequests.lostAck = true
	if rec := post(s, v2Body(), withKey(keyA)); rec.Code != 503 {
		t.Fatalf("status %d", rec.Code)
	}
	rec := post(s, v2Body(), withKey(keyA))
	if rec.Code != 200 || st.memRequests.count() != 1 || receiptOf(t, rec).Reference != st.memRequests.rows[0].Reference {
		t.Fatalf("replay %d rows %d %s", rec.Code, st.memRequests.count(), rec.Body.String())
	}
}

// A failed lookup is "could not confirm", never a receipt and never a blind second insert.
func TestRequestLookupFailure(t *testing.T) {
	s, st := newTestServer()
	st.memRequests.findFail = true
	if rec := post(s, v2Body(), withKey(keyA)); rec.Code != 503 || st.memRequests.count() != 0 {
		t.Fatalf("status %d rows %d", rec.Code, st.memRequests.count())
	}
}

// C11: one family phone, a price request and a demo request: two separate cases, nothing merged.
func TestRequestSamePhoneTwoNeeds(t *testing.T) {
	s, st := newTestServer()
	a := post(s, v2Body(), withKey(keyA))
	b := post(s, v2Body(func(m map[string]any) { m["intent"] = "video" }), withKey(keyB))
	if a.Code != 201 || b.Code != 201 || st.memRequests.count() != 2 || receiptOf(t, a).Reference == receiptOf(t, b).Reference {
		t.Fatalf("%d %d rows %d", a.Code, b.Code, st.memRequests.count())
	}
}

// C13: server-owned fields, bad keys, oversize bodies and throttling all fail safely and store nothing.
func TestRequestRejectsUntrustedInput(t *testing.T) {
	for _, field := range []string{"status", "assignee", "price", "reference", "version"} {
		t.Run("field "+field, func(t *testing.T) {
			s, st := newTestServer()
			rec := post(s, v2Body(func(m map[string]any) { m[field] = "x" }), withKey(keyA))
			if rec.Code != 422 || errorsOf(t, rec)["request"] != "unexpected_field" || st.memRequests.count() != 0 || strings.Contains(rec.Body.String(), field) {
				t.Fatalf("status %d %s", rec.Code, rec.Body.String())
			}
		})
	}
	for _, k := range []string{"", "short", strings.Repeat("a", 129), "has space in it......", "bad/chars/aaaaaaaaaaaaa"} {
		s, st := newTestServer()
		if rec := post(s, v2Body(), withKey(k)); rec.Code != 400 || st.memRequests.count() != 0 {
			t.Fatalf("key %q: status %d", k, rec.Code)
		}
	}
	s, st := newTestServer()
	if rec := post(s, `{"intent":"`+strings.Repeat("a", 9000)+`"}`, withKey(keyA)); rec.Code != 413 {
		t.Fatalf("oversize %d", rec.Code)
	}
	if rec := post(s, v2Body()+`{}`, withKey(keyA)); rec.Code != 400 {
		t.Fatalf("trailing %d", rec.Code)
	}
	if rec := post(s, v2Body(), withKey(keyA), func(r *http.Request) { r.Header.Set("Content-Type", "text/plain") }); rec.Code != 415 {
		t.Fatalf("content type %d", rec.Code)
	}
	if rec := post(s, v2Body(func(m map[string]any) { m["website"] = "http://spam" }), withKey(keyA)); rec.Code != 422 || strings.Contains(rec.Body.String(), "JT-") {
		t.Fatalf("honeypot %d %s", rec.Code, rec.Body.String())
	}
	if st.memRequests.count() != 0 {
		t.Fatalf("rows %d", st.memRequests.count())
	}
}

// Throttled callers get 429, but a replay of a stored request still gets its receipt (recovery first).
func TestRequestRateLimitKeepsRecovery(t *testing.T) {
	s, st := newTestServer()
	s.limiter = newRateLimiter(1, time.Minute)
	first := post(s, v2Body(), withKey(keyA))
	if first.Code != 201 {
		t.Fatalf("first %d", first.Code)
	}
	if rec := post(s, v2Body(), withKey(keyB)); rec.Code != 429 || rec.Header().Get("Retry-After") == "" {
		t.Fatalf("new while limited %d", rec.Code)
	}
	if rec := post(s, v2Body(), withKey(keyA)); rec.Code != 200 || receiptOf(t, rec) != receiptOf(t, first) {
		t.Fatalf("replay while limited %d", rec.Code)
	}
	if rec := post(s, v2Body(func(m map[string]any) { m["phone"] = "1" }), withKey(keyB)); rec.Code != 429 {
		t.Fatalf("invalid while limited %d (must not reveal validation)", rec.Code)
	}
	if st.memRequests.count() != 1 {
		t.Fatalf("rows %d", st.memRequests.count())
	}
}

// Production: v2 requests need the proxy secret like legacy ones.
func TestRequestNeedsProxySecret(t *testing.T) {
	s, st := newTestServer()
	s.proxySecret = "s3cret"
	if rec := post(s, v2Body(), withKey(keyA)); rec.Code != 403 || st.memRequests.count() != 0 {
		t.Fatalf("status %d", rec.Code)
	}
	if rec := post(s, v2Body(), withKey(keyA), func(r *http.Request) { r.Header.Set("X-Proxy-Secret", "s3cret") }); rec.Code != 201 {
		t.Fatalf("with secret %d", rec.Code)
	}
}

// The fingerprint covers the request as sent and depends on the key; the key itself is never stored.
func TestFingerprintAndKeyHash(t *testing.T) {
	c := mustReq(v2Body())
	d := mustReq(v2Body(func(m map[string]any) { m["reply"] = "call" }))
	if fingerprint(keyA, c) == fingerprint(keyA, d) || fingerprint(keyA, c) == fingerprint(keyB, c) {
		t.Fatal("fingerprint ignores reply or key")
	}
	if keyHash(keyA) == keyA || len(keyHash(keyA)) != 64 || keyHash(keyA) == keyHash(keyB) {
		t.Fatal("key hash")
	}
	seen := map[string]bool{}
	for i := 0; i < 2000; i++ {
		r := newReference()
		if seen[r] || strings.ContainsAny(r[3:], "ILOU") {
			t.Fatalf("reference %s", r)
		}
		seen[r] = true
	}
}

func mustReq(body string) RequestV2 {
	var r RequestV2
	if err := json.Unmarshal([]byte(body), &r); err != nil {
		panic(err)
	}
	return r
}

// The Supabase store maps PostgREST's unique-violation responses to the sentinel errors the handler relies on.
func TestSupabaseRequestStore(t *testing.T) {
	var lastQuery, lastKey string
	insertStatus, insertBody := 201, ""
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		lastKey = r.Header.Get("apikey")
		switch r.Method {
		case http.MethodPost:
			w.WriteHeader(insertStatus)
			w.Write([]byte(insertBody))
		case http.MethodGet:
			lastQuery = r.URL.RawQuery
			if strings.Contains(r.URL.RawQuery, keyHash(keyA)) {
				w.Write([]byte(`[{"reference":"JT-AAAA-BBBB","fingerprint":"f","reply":"wa","recipient_type":"jtech"}]`))
				return
			}
			w.Write([]byte(`[]`))
		}
	}))
	defer srv.Close()
	st := newSupabaseStore(srv.URL, "sb_secret_test")
	ctx := t.Context()
	if err := st.InsertRequest(ctx, StoredRequest{}); err != nil || lastKey != "sb_secret_test" {
		t.Fatalf("insert: %v key %q", err, lastKey)
	}
	insertStatus = 409
	insertBody = `{"code":"23505","message":"duplicate key value violates unique constraint \"enquiry_requests_idem_key_unique\""}`
	if err := st.InsertRequest(ctx, StoredRequest{}); err != errDuplicateKey {
		t.Fatalf("dup key: %v", err)
	}
	insertBody = `{"code":"23505","message":"duplicate key value violates unique constraint \"enquiry_requests_reference_unique\""}`
	if err := st.InsertRequest(ctx, StoredRequest{}); err != errDuplicateRef {
		t.Fatalf("dup ref: %v", err)
	}
	insertStatus, insertBody = 400, `{"code":"23514","details":"Failing row contains (9000000001)"}`
	if err := st.InsertRequest(ctx, StoredRequest{}); err == nil || strings.Contains(err.Error(), "9000000001") {
		t.Fatalf("check violation must fail without echoing the row: %v", err)
	}
	p, err := st.FindRequest(ctx, keyHash(keyA))
	if err != nil || p == nil || p.Reference != "JT-AAAA-BBBB" || !strings.Contains(lastQuery, "idem_key_hash=eq."+keyHash(keyA)) {
		t.Fatalf("find: %+v %v %s", p, err, lastQuery)
	}
	if p, err := st.FindRequest(ctx, keyHash(keyB)); err != nil || p != nil {
		t.Fatalf("find missing: %+v %v", p, err)
	}
}

// CR-1/QA-1 (C09): a resend of a stored request gets its receipt even if the rules changed in between
// (new notice wording deployed, visits switched off). Re-validating it would tell the buyer nothing arrived.
func TestRequestReplayAfterRulesChange(t *testing.T) {
	s, st := newTestServer()
	s.visitEnabled = true
	visit := v2Body(func(m map[string]any) { m["intent"] = "visit" })
	first := receiptOf(t, post(s, visit, withKey(keyA)))
	price := v2Body()
	firstPrice := receiptOf(t, post(s, price, withKey(keyB)))

	s.visitEnabled = false
	noticeVersions["en-IN"] = "response-en-v2"
	defer func() { noticeVersions["en-IN"] = "response-en-v1" }()

	if rec := post(s, visit, withKey(keyA)); rec.Code != 200 || receiptOf(t, rec) != first {
		t.Fatalf("visit replay after switch-off: %d %s", rec.Code, rec.Body.String())
	}
	if rec := post(s, price, withKey(keyB)); rec.Code != 200 || receiptOf(t, rec) != firstPrice {
		t.Fatalf("replay after notice change: %d %s", rec.Code, rec.Body.String())
	}
	// A new request with the old wording is still refused.
	if rec := post(s, price, withKey("k_CCCCCCCCCCCCCCCCCCCCCC")); rec.Code != 422 || errorsOf(t, rec)["notice"] != "outdated" {
		t.Fatalf("new request with old notice: %d %s", rec.Code, rec.Body.String())
	}
	if st.memRequests.count() != 2 {
		t.Fatalf("rows %d", st.memRequests.count())
	}
}

// QA-2 (C04): Kannada spellings with ZWJ/ZWNJ are kept as typed.
func TestRequestTownWithJoiners(t *testing.T) {
	for _, town := range []string{"ಕ\u0ccd\u200dಷ", "ಕ\u0ccd\u200cಷೇತ್ರ"} {
		s, st := newTestServer()
		rec := post(s, v2Body(func(m map[string]any) { m["place"] = map[string]any{"town": town} }), withKey(keyA))
		if rec.Code != 201 || *st.memRequests.rows[0].PlaceTown != town {
			t.Fatalf("%q: %d %s", town, rec.Code, rec.Body.String())
		}
	}
	if validTown("\u200dಕಷ") {
		t.Fatal("a joiner cannot start a town")
	}
}

// QA-4: while throttled, any refusal is a plain 429 (no hint about which rule failed).
func TestRequestThrottledRefusalsAre429(t *testing.T) {
	s, _ := newTestServer()
	s.limiter = newRateLimiter(0, time.Minute)
	cases := map[string]func() *httptest.ResponseRecorder{
		"bad key": func() *httptest.ResponseRecorder { return post(s, v2Body(), withKey("short")) },
		"content type": func() *httptest.ResponseRecorder {
			return post(s, v2Body(), withKey(keyA), func(r *http.Request) { r.Header.Set("Content-Type", "text/plain") })
		},
		"unknown field": func() *httptest.ResponseRecorder {
			return post(s, v2Body(func(m map[string]any) { m["status"] = "x" }), withKey(keyA))
		},
		"honeypot": func() *httptest.ResponseRecorder {
			return post(s, v2Body(func(m map[string]any) { m["website"] = "x" }), withKey(keyA))
		},
		"bad json": func() *httptest.ResponseRecorder { return post(s, `{"intent":`, withKey(keyA)) },
		"invalid": func() *httptest.ResponseRecorder {
			return post(s, v2Body(func(m map[string]any) { m["phone"] = "1" }), withKey(keyA))
		},
		"valid new": func() *httptest.ResponseRecorder { return post(s, v2Body(), withKey(keyA)) },
	}
	for name, f := range cases {
		if rec := f(); rec.Code != 429 || rec.Header().Get("Retry-After") == "" {
			t.Fatalf("%s: %d %s", name, rec.Code, rec.Body.String())
		}
	}
}
