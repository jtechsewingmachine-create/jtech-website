package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

// F-19: WhatsApp acknowledgement and staff alert (D-057). Nothing leaves the test process.

type sent struct {
	to string
	m  Message
}

type fakeSender struct {
	mu   sync.Mutex
	msgs []sent
}

func (f *fakeSender) Send(_ context.Context, to string, m Message) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.msgs = append(f.msgs, sent{to, m})
	return nil
}

func notifyServer(staff string) (*server, *fakeSender) {
	s, _ := newTestServer()
	fs := &fakeSender{}
	s.notify = &notifier{sender: fs, staffTo: staff, timeout: time.Second}
	s.background = func(f func()) { f() } // inline, so the test sees the messages
	return s, fs
}

func ptr(s string) *string { return &s }

func TestReplyLanguagesFromPIN(t *testing.T) {
	cases := []struct {
		pin, town, locale string
		want              string
	}{
		{"580020", "", "en-IN", "en+kn"},     // Hubballi
		{"560001", "", "en-IN", "en+kn"},     // Bengaluru
		{"591307", "", "en-IN", "en+kn"},     // Belagavi district
		{"110001", "", "en-IN", "en+hi"},     // Delhi
		{"226001", "", "en-IN", "en+hi"},     // Lucknow
		{"302001", "", "en-IN", "en+hi"},     // Jaipur
		{"800001", "", "en-IN", "en+hi"},     // Patna
		{"462001", "", "en-IN", "en+hi"},     // Bhopal
		{"411001", "", "en-IN", "en"},        // Pune: Marathi, not asked for
		{"600001", "", "en-IN", "en"},        // Chennai
		{"400001", "", "kn-IN", "en+kn"},     // Mumbai PIN, but the buyer used the site in Kannada
		{"110001", "", "kn-IN", "en+hi"},     // the PIN's state decides first
		{"", "Hubli", "en-IN", "en+kn"},      // known Karnataka town
		{"", "  dharwad ", "en-IN", "en+kn"}, // spacing and case
		{"", "ಹುಬ್ಬಳ್ಳಿ", "en-IN", "en+kn"},  // Kannada name
		{"", "Pune", "en-IN", "en"},
		{"", "Pune", "kn-IN", "en+kn"},
	}
	for _, c := range cases {
		var pin, town *string
		if c.pin != "" {
			pin = ptr(c.pin)
		}
		if c.town != "" {
			town = ptr(c.town)
		}
		if got := strings.Join(replyLanguages(pin, town, c.locale), "+"); got != c.want {
			t.Errorf("pin=%q town=%q locale=%s: got %s, want %s", c.pin, c.town, c.locale, got, c.want)
		}
	}
}

func TestAckSentOnceInEnglishAndKannadaForKarnatakaPIN(t *testing.T) {
	s, fs := notifyServer("919000000099")
	body := v2Body(func(m map[string]any) { m["place"] = map[string]any{"pin": "580020"}; m["intent"] = "video" })
	rec := post(s, body, withKey(keyA))
	if rec.Code != http.StatusCreated {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
	ref := receiptOf(t, rec).Reference
	// An identical resend replays the receipt and must not message anyone again.
	if again := post(s, body, withKey(keyA)); again.Code != http.StatusOK {
		t.Fatalf("replay status %d", again.Code)
	}
	if len(fs.msgs) != 2 {
		t.Fatalf("want ack + staff alert once, got %d messages", len(fs.msgs))
	}
	ack, staff := fs.msgs[0], fs.msgs[1]
	if ack.to != "91"+testMobile {
		t.Errorf("ack to %s", ack.to)
	}
	if ack.m.Template != "jtech_request_received_en_kn" {
		t.Errorf("template %s", ack.m.Template)
	}
	for _, want := range []string{"Jtech embroidery machine – video demo", "Reference: " + ref, "Jtech ಎಂಬ್ರಾಯ್ಡರಿ ಮಷಿನ್ – ವೀಡಿಯೊ ಡೆಮೋ", "automatic message"} {
		if !strings.Contains(ack.m.Text, want) {
			t.Errorf("ack text lacks %q:\n%s", want, ack.m.Text)
		}
	}
	if strings.Index(ack.m.Text, "Hello from Jtech") > strings.Index(ack.m.Text, "ನಮಸ್ಕಾರ") {
		t.Error("English must come first")
	}
	if want := []string{"Jtech embroidery machine – video demo", ref, "Jtech ಎಂಬ್ರಾಯ್ಡರಿ ಮಷಿನ್ – ವೀಡಿಯೊ ಡೆಮೋ"}; strings.Join(ack.m.Params, "|") != strings.Join(want, "|") {
		t.Errorf("params %q", ack.m.Params)
	}
	if staff.to != "919000000099" || staff.m.Template != "jtech_staff_new_request" {
		t.Errorf("staff alert to=%s template=%s", staff.to, staff.m.Template)
	}
	for _, want := range []string{ref, "PIN 580020", "Reply by: WhatsApp", "en+kn", "+91 " + testMobile} {
		if !strings.Contains(staff.m.Text, want) {
			t.Errorf("staff text lacks %q:\n%s", want, staff.m.Text)
		}
	}
}

func TestHindiStateGetsEnglishAndHindi(t *testing.T) {
	s, fs := notifyServer("")
	rec := post(s, v2Body(func(m map[string]any) { m["place"] = map[string]any{"pin": "110001"} }), withKey(keyA))
	if rec.Code != http.StatusCreated {
		t.Fatalf("status %d", rec.Code)
	}
	if len(fs.msgs) != 1 { // no STAFF_WHATSAPP: ack only
		t.Fatalf("got %d messages", len(fs.msgs))
	}
	m := fs.msgs[0].m
	if m.Template != "jtech_request_received_en_hi" || !strings.Contains(m.Text, "डिलीवरी सहित लिखित कीमत") || strings.Contains(m.Text, "ನಮಸ್ಕಾರ") {
		t.Errorf("unexpected ack %s:\n%s", m.Template, m.Text)
	}
}

func TestCallChoiceGetsNoWhatsAppButStaffAreAlerted(t *testing.T) {
	s, fs := notifyServer("919000000099")
	rec := post(s, v2Body(func(m map[string]any) { m["reply"] = "call" }), withKey(keyA))
	if rec.Code != http.StatusCreated {
		t.Fatalf("status %d", rec.Code)
	}
	if len(fs.msgs) != 1 || fs.msgs[0].to != "919000000099" || !strings.Contains(fs.msgs[0].m.Text, "Reply by: phone call") {
		t.Fatalf("want staff alert only, got %+v", fs.msgs)
	}
}

func TestRefusedRequestSendsNothing(t *testing.T) {
	s, fs := notifyServer("919000000099")
	rec := post(s, v2Body(func(m map[string]any) { m["phone"] = "123" }), withKey(keyA))
	if rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("status %d", rec.Code)
	}
	if len(fs.msgs) != 0 {
		t.Fatalf("sent %d messages for a refused request", len(fs.msgs))
	}
}

func TestHelpRequestWithoutProduct(t *testing.T) {
	r := StoredRequest{Reference: "JT-ABCD-EFGH", CleanRequest: CleanRequest{Intent: "help", Topic: ptr("repair"), Reply: "wa", Phone: testMobile, PlaceTown: ptr("Pune")}}
	m := customerAck(r, []string{"en"})
	if !strings.Contains(m.Text, "your sewing machine – help") || m.Template != "jtech_request_received_en" || len(m.Params) != 2 {
		t.Errorf("%s %q\n%s", m.Template, m.Params, m.Text)
	}
	if st := staffAlert(r, []string{"en"}); !strings.Contains(st.Text, "topic repair, Pune") {
		t.Errorf("staff: %s", st.Text)
	}
}

func TestCloudSenderPostsTemplate(t *testing.T) {
	var got map[string]any
	var auth string
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		auth = r.Header.Get("Authorization")
		b, _ := io.ReadAll(r.Body)
		json.Unmarshal(b, &got)
		w.Write([]byte(`{"messages":[{"id":"wamid.x"}]}`))
	}))
	defer ts.Close()
	c := cloudSender{endpoint: ts.URL, token: "tok", lang: "en", client: ts.Client()}
	if err := c.Send(context.Background(), "919000000001", Message{Template: "jtech_request_received_en", Params: []string{"a", "b"}}); err != nil {
		t.Fatal(err)
	}
	if auth != "Bearer tok" || got["to"] != "919000000001" || got["type"] != "template" || got["messaging_product"] != "whatsapp" {
		t.Errorf("auth=%q body=%v", auth, got)
	}
	tpl := got["template"].(map[string]any)
	params := tpl["components"].([]any)[0].(map[string]any)["parameters"].([]any)
	if tpl["name"] != "jtech_request_received_en" || len(params) != 2 || params[1].(map[string]any)["text"] != "b" {
		t.Errorf("template %v", tpl)
	}

	fail := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(400) }))
	defer fail.Close()
	c.endpoint, c.client = fail.URL, fail.Client()
	if err := c.Send(context.Background(), "919000000001", Message{}); err == nil || strings.Contains(err.Error(), "919000000001") {
		t.Errorf("want an error without the number, got %v", err)
	}
}

func TestMaskNumber(t *testing.T) {
	if got := maskNumber("919000000001"); got != "********0001" {
		t.Error(got)
	}
}

func TestAckCappedPerNumberButStaffStillAlerted(t *testing.T) {
	fs := &fakeSender{}
	n := &notifier{sender: fs, staffTo: "919000000099", timeout: time.Second, perPhone: newRateLimiter(3, 24*time.Hour)}
	r := StoredRequest{Reference: "JT-ABCD-EFGH", CleanRequest: CleanRequest{Intent: "video", ProductID: ptr("embroidery"), Reply: "wa", Phone: testMobile, PlacePIN: ptr("580020"), Locale: "en-IN"}}
	for i := 0; i < 5; i++ {
		n.requestStored(r)
	}
	acks := 0
	for _, m := range fs.msgs {
		if m.to == "91"+testMobile {
			acks++
		}
	}
	if acks != 3 || len(fs.msgs) != 8 {
		t.Fatalf("acks=%d total=%d, want 3 acks + 5 staff alerts", acks, len(fs.msgs))
	}
}

func TestMockTextMasksNumbers(t *testing.T) {
	if got := mobileInText.ReplaceAllStringFunc("Customer: +91 9000000001", maskNumber); strings.Contains(got, "9000000001") || !strings.Contains(got, "0001") {
		t.Error(got)
	}
}
