package main

import (
	"bytes"
	"context"
	"errors"
	"io"
	"log"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"
)

// F-19 QA round 1: attempts to break the WhatsApp notifier. No real message is ever sent.

func captureLog(t *testing.T) *bytes.Buffer {
	var b bytes.Buffer
	log.SetOutput(&b)
	t.Cleanup(func() { log.SetOutput(os.Stderr) })
	return &b
}

func TestQAPINBoundaries(t *testing.T) {
	cases := map[string]string{
		"550000": "", "559999": "", "560000": "kn", "599999": "kn", "600000": "",
		"100000": "", "110000": "hi", "120000": "hi", "139999": "hi", "140000": "", "170000": "hi", "180000": "",
		"200000": "hi", "289999": "hi", "290000": "", "300000": "hi", "349999": "hi", "350000": "",
		"440000": "", "450000": "hi", "499999": "hi", "500000": "", "790000": "", "800000": "hi", "859999": "hi", "860000": "",
		"682001": "", "700001": "", "781001": "",
	}
	for pin, want := range cases {
		if got := stateLanguageForPIN(pin); got != want {
			t.Errorf("PIN %s: got %q want %q", pin, got, want)
		}
	}
}

func TestQAReplyLanguagesEdge(t *testing.T) {
	// A 6-char but unmapped PIN must not fall to the town branch (town nil) and must still honour the locale.
	if got := strings.Join(replyLanguages(ptr("411001"), nil, "kn-IN"), "+"); got != "en+kn" {
		t.Error(got)
	}
	// Empty-string pointers (as the validator produces for the unused field) must not panic.
	if got := strings.Join(replyLanguages(ptr(""), ptr("Hubli"), "en-IN"), "+"); got != "en+kn" {
		t.Errorf("empty pin + Hubli: %s", got)
	}
	if got := strings.Join(replyLanguages(ptr(""), ptr(""), "en-IN"), "+"); got != "en" {
		t.Error(got)
	}
	// Towns with look-alike names must not match.
	for _, tn := range []string{"Hubballi123", "Bangalore Road, Pune", "Mysore Pak", ""} {
		if got := strings.Join(replyLanguages(nil, ptr(tn), "en-IN"), "+"); got != "en" {
			t.Errorf("town %q matched: %s", tn, got)
		}
	}
	// Non-6-digit PIN pointer must not panic.
	_ = replyLanguages(ptr("12"), nil, "en-IN")
}

func TestQAHandlerOptInAndPersonalData(t *testing.T) {
	buf := captureLog(t)
	s, fs := notifyServer("919000000099")
	rec := post(s, v2Body(func(m map[string]any) { m["reply"] = "call"; m["place"] = map[string]any{"pin": "560001"} }), withKey(keyA))
	if rec.Code != 201 {
		t.Fatal(rec.Code)
	}
	for _, m := range fs.msgs {
		if m.to == "91"+testMobile {
			t.Error("buyer who chose call got a WhatsApp message")
		}
	}
	if strings.Contains(buf.String(), testMobile) || strings.Contains(buf.String(), "919000000099") {
		t.Errorf("phone number in logs:\n%s", buf)
	}
}

func TestQAConcurrentSameKeyNotifiesOnce(t *testing.T) {
	s, fs := notifyServer("919000000099")
	body := v2Body()
	var wg sync.WaitGroup
	for i := 0; i < 12; i++ {
		wg.Add(1)
		go func() { defer wg.Done(); post(s, body, withKey(keyB)) }()
	}
	wg.Wait()
	fs.mu.Lock()
	defer fs.mu.Unlock()
	if len(fs.msgs) != 2 {
		t.Fatalf("12 concurrent identical sends produced %d messages, want 2 (one ack + one alert)", len(fs.msgs))
	}
}

func TestQAChangedPayloadSameKeySendsNothingNew(t *testing.T) {
	s, fs := notifyServer("919000000099")
	post(s, v2Body(), withKey(keyA))
	rec := post(s, v2Body(func(m map[string]any) { m["phone"] = "9876543210" }), withKey(keyA))
	if rec.Code == 201 {
		t.Fatalf("status %d", rec.Code)
	}
	if len(fs.msgs) != 2 {
		t.Fatalf("got %d messages", len(fs.msgs))
	}
}

type errSender struct {
	mu    sync.Mutex
	calls []string
}

func (e *errSender) Send(_ context.Context, to string, _ Message) error {
	e.mu.Lock()
	e.calls = append(e.calls, to)
	e.mu.Unlock()
	return errors.New("boom " + to) // an error that echoes the number
}

func TestQAAckFailureStillAlertsStaffAndLogsNoNumber(t *testing.T) {
	buf := captureLog(t)
	es := &errSender{}
	n := &notifier{sender: es, staffTo: "919000000099", timeout: time.Second}
	r := StoredRequest{Reference: "JT-ABCD-EFGH", CleanRequest: CleanRequest{Intent: "price", ProductID: ptr("embroidery"), Reply: "wa", Phone: testMobile, PlacePIN: ptr("580020")}}
	n.requestStored(r)
	if len(es.calls) != 2 {
		t.Fatalf("calls %v", es.calls)
	}
	// QA-2 fixed: long digit runs in sender errors are masked before logging.
	if strings.Contains(buf.String(), testMobile) || strings.Contains(buf.String(), "9000000099") {
		t.Errorf("a number reached the log:\n%s", buf)
	}
}

type slowSender struct {
	mu    sync.Mutex
	calls []string
}

func (s *slowSender) Send(ctx context.Context, to string, _ Message) error {
	s.mu.Lock()
	s.calls = append(s.calls, to)
	s.mu.Unlock()
	if to == "91"+testMobile { // the buyer: hang until the deadline (builder: exact match; staff 9190000… shared the old prefix)
		<-ctx.Done()
		return ctx.Err()
	}
	return ctx.Err()
}

// A hung buyer send uses up the one shared timeout, so the staff alert is attempted with an expired context.
func TestQAHungBuyerSendDoesNotStarveStaffAlert(t *testing.T) {
	captureLog(t)
	ss := &slowSender{}
	n := &notifier{sender: ss, staffTo: "919000000099", timeout: 200 * time.Millisecond}
	r := StoredRequest{Reference: "JT-ABCD-EFGH", CleanRequest: CleanRequest{Intent: "price", ProductID: ptr("embroidery"), Reply: "wa", Phone: testMobile}}
	buf := captureLog(t)
	n.requestStored(r)
	if strings.Contains(buf.String(), "staff alert failed") {
		t.Errorf("staff alert failed because the buyer send used the whole shared timeout:\n%s", buf)
	}
}

func TestQACloudSenderPayloadUnicodeAndTimeout(t *testing.T) {
	var body string
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		body = string(b)
	}))
	defer ts.Close()
	c := cloudSender{endpoint: ts.URL, token: "tok", lang: "en", client: ts.Client()}
	m := customerAck(StoredRequest{Reference: "JT-ABCD-EFGH", CleanRequest: CleanRequest{Intent: "price", ProductID: ptr("embroidery"), Reply: "wa", Phone: testMobile}}, []string{"en", "kn"})
	if err := c.Send(context.Background(), "91"+testMobile, m); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(body, "ಎಂಬ್ರಾಯ್ಡರಿ") || strings.Contains(body, `\u0c8e`) == false && false {
		t.Errorf("kannada missing: %s", body)
	}
	if strings.Contains(body, "tok") {
		t.Error("token in body")
	}
	// A slow server must not hold the sender past the context deadline.
	slow := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { time.Sleep(2 * time.Second) }))
	defer slow.Close()
	c.endpoint, c.client = slow.URL, slow.Client()
	ctx, cancel := context.WithTimeout(context.Background(), 150*time.Millisecond)
	defer cancel()
	start := time.Now()
	err := c.Send(ctx, "91"+testMobile, m)
	if err == nil || time.Since(start) > time.Second {
		t.Errorf("err=%v after %v", err, time.Since(start))
	}
	if err != nil && strings.Contains(err.Error(), "tok") {
		t.Errorf("token leaked in error: %v", err)
	}
	if err != nil && strings.Contains(err.Error(), testMobile) {
		t.Errorf("number leaked in error: %v", err)
	}
}

func TestQAMockLoggingModes(t *testing.T) {
	buf := captureLog(t)
	m := Message{Template: "t", Text: "Customer: +91 " + testMobile + " ref"}
	logSender{}.Send(context.Background(), "91"+testMobile, m)
	if strings.Contains(buf.String(), testMobile) || strings.Contains(buf.String(), "Customer:") {
		t.Errorf("default mock leaked:\n%s", buf)
	}
	buf.Reset()
	logSender{showText: true}.Send(context.Background(), "91"+testMobile, m)
	if strings.Contains(buf.String(), testMobile) {
		t.Errorf("text mode leaked number:\n%s", buf)
	}
}

func TestQANotifierFromEnv(t *testing.T) {
	captureLog(t)
	t.Setenv("WHATSAPP_TOKEN", "")
	t.Setenv("WHATSAPP_PHONE_NUMBER_ID", "")
	t.Setenv("WHATSAPP_MOCK_SHOW_TEXT", "on")
	t.Setenv("APP_ENV", "production")
	t.Setenv("STAFF_WHATSAPP", "+91 90000-00099")
	n := notifierFromEnv()
	if ls, ok := n.sender.(logSender); !ok || ls.showText {
		t.Errorf("production must not show text: %#v", n.sender)
	}
	if n.staffTo != "919000000099" {
		t.Errorf("staffTo %q", n.staffTo)
	}
	t.Setenv("WHATSAPP_TOKEN", "x")
	if _, ok := notifierFromEnv().sender.(logSender); !ok {
		t.Error("only token set: should stay on the mock")
	}
	t.Setenv("WHATSAPP_PHONE_NUMBER_ID", "123")
	if _, ok := notifierFromEnv().sender.(cloudSender); !ok {
		t.Error("both set: want cloud sender")
	}
}

func TestQAStaffNumberGarbage(t *testing.T) {
	captureLog(t)
	t.Setenv("WHATSAPP_TOKEN", "")
	t.Setenv("STAFF_WHATSAPP", "not a number")
	if n := notifierFromEnv(); n.staffTo != "" {
		t.Errorf("staffTo %q", n.staffTo)
	}
	// A short number like "12" would be sent to as-is.
	t.Setenv("STAFF_WHATSAPP", "12")
	if n := notifierFromEnv(); n.staffTo != "" {
		t.Logf("NOTE: staff number %q accepted without length check", n.staffTo)
	}
}

func TestQATemplateParamsHaveNoNewlinesOrTabs(t *testing.T) {
	s, fs := notifyServer("919000000099")
	town := "Pune\nHello\tthere"
	rec := post(s, v2Body(func(m map[string]any) { m["place"] = map[string]any{"town": town} }), withKey(keyA))
	for _, m := range fs.msgs {
		for _, p := range m.m.Params {
			if strings.ContainsAny(p, "\n\t") || strings.Contains(p, "    ") {
				t.Errorf("template param has newline/tab (Meta rejects): %q (status %d)", p, rec.Code)
			}
		}
	}
}

func TestQAFlood(t *testing.T) {
	// Many distinct requests to one number: acks capped at 3 (production wiring), staff alerted each time.
	s, fs := notifyServer("919000000099")
	s.notify.perPhone, s.limiter = newRateLimiter(3, 24*time.Hour), newRateLimiter(100, time.Hour)
	for i := 0; i < 6; i++ {
		key := "k_" + strings.Repeat(string(rune('A'+i)), 22)
		if rec := post(s, v2Body(func(m map[string]any) { m["place"] = map[string]any{"pin": "58002" + string(rune('0'+i))} }), withKey(key)); rec.Code != 201 {
			t.Fatalf("status %d: %s", rec.Code, rec.Body)
		}
	}
	acks, alerts := 0, 0
	for _, m := range fs.msgs {
		if m.to == "91"+testMobile {
			acks++
		} else {
			alerts++
		}
	}
	t.Logf("acks=%d alerts=%d", acks, alerts)
	if acks > 3 {
		t.Errorf("acks=%d", acks)
	}
}
