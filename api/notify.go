package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"regexp"
	"strings"
	"time"
)

// WhatsApp notifications for request API v2 (F-19, D-057).
//
// After a request is stored (201 only, never on a replay), two messages are composed:
//   - to the buyer, only if they chose WhatsApp as the reply channel (their opt-in): an automatic
//     acknowledgement in English plus the regional language for their PIN code;
//   - to staff (STAFF_WHATSAPP): a short alert with the reference, so a person picks the request up.
//
// Until the owner has a WhatsApp Business (Cloud API) account (PENDING P-05), the mock sender only logs.
// Sending runs in the background and never changes the buyer's receipt: the request is already stored.

// Message is one outgoing WhatsApp message: the full text (what the mock logs and the tests check) and the
// approved template plus parameters the Cloud API needs for a business-initiated message.
type Message struct {
	Text     string
	Template string   // e.g. jtech_request_received_en_kn
	Params   []string // template body parameters, in order
}

// WhatsAppSender delivers one message. to is an Indian mobile in E.164 digits without '+', e.g. 919812345678.
type WhatsAppSender interface {
	Send(ctx context.Context, to string, m Message) error
}

type notifier struct {
	sender  WhatsAppSender
	staffTo string // E.164 digits; empty = no staff alert
	timeout time.Duration
	// perPhone caps acknowledgements to one number (the number is typed by the submitter and not verified,
	// so this bounds messages to a third party). nil = no cap (tests).
	perPhone *rateLimiter
}

// requestStored composes and sends both messages. Safe to call on a nil notifier.
func (n *notifier) requestStored(r StoredRequest) {
	if n == nil || n.sender == nil {
		return
	}
	langs := replyLanguages(r.PlacePIN, r.PlaceTown, r.Locale)
	// Each send has its own timeout, so a hung buyer send never starves the staff alert (F-19 QA-1).
	send := func(to string, m Message, what string) {
		ctx, cancel := context.WithTimeout(context.Background(), n.timeout)
		defer cancel()
		if err := n.sender.Send(ctx, to, m); err != nil {
			log.Printf("whatsapp %s failed: ref=%s err=%s", what, r.Reference, redactErr(err))
		}
	}
	if r.Reply == "wa" && n.ackAllowed(r.Phone) {
		send("91"+r.Phone, customerAck(r, langs), "ack")
	}
	if n.staffTo != "" {
		send(n.staffTo, staffAlert(r, langs), "staff alert")
	}
}

// longDigits matches phone numbers and Meta phone-number IDs, which must never reach the logs (F-19 QA-2).
var longDigits = regexp.MustCompile(`[0-9]{6,}`)

func redactErr(err error) string {
	return longDigits.ReplaceAllStringFunc(err.Error(), maskNumber)
}

func (n *notifier) ackAllowed(phone string) bool {
	if n.perPhone == nil {
		return true
	}
	ok, _ := n.perPhone.allow(phone)
	if !ok {
		log.Print("whatsapp ack skipped: per-number limit") // staff are still alerted
	}
	return ok
}

// ---- Language choice (owner, 2026-12-19) ----

// replyLanguages returns the languages of the automatic reply: English always, plus one regional language.
// The PIN code decides first: a Karnataka PIN adds Kannada, a PIN in a Hindi-speaking state adds Hindi.
// Without a PIN, a known Karnataka town adds Kannada. If neither decides, a buyer who used the site in
// Kannada gets Kannada too. The IP address is never used.
func replyLanguages(pin, town *string, locale string) []string {
	if pin != nil && len(*pin) == 6 {
		switch stateLanguageForPIN(*pin) {
		case "kn":
			return []string{"en", "kn"}
		case "hi":
			return []string{"en", "hi"}
		}
	} else if town != nil && karnatakaTowns[normTown(*town)] {
		return []string{"en", "kn"}
	}
	if locale == "kn-IN" {
		return []string{"en", "kn"}
	}
	return []string{"en"}
}

// stateLanguageForPIN maps the first two digits of an Indian PIN code (India Post sorting districts) to the
// state language the owner asked for: "kn" for Karnataka (56–59), "hi" for the Hindi-speaking states, else "".
// Hindi: Delhi 11, Haryana 12–13, Himachal Pradesh 17, Uttar Pradesh and Uttarakhand 20–28,
// Rajasthan 30–34, Madhya Pradesh 45–48, Chhattisgarh 49, Bihar and Jharkhand 80–85.
func stateLanguageForPIN(pin string) string {
	p := (int(pin[0]-'0'))*10 + int(pin[1]-'0')
	switch {
	case p >= 56 && p <= 59:
		return "kn"
	case p == 11, p == 12, p == 13, p == 17,
		p >= 20 && p <= 28, p >= 30 && p <= 34, p >= 45 && p <= 49, p >= 80 && p <= 85:
		return "hi"
	}
	return ""
}

func normTown(s string) string { return strings.ToLower(strings.Join(strings.Fields(s), " ")) }

// karnatakaTowns: district headquarters and larger towns, with common English spellings and Kannada names.
var karnatakaTowns = func() map[string]bool {
	m := map[string]bool{}
	for _, t := range []string{
		"hubballi", "hubli", "dharwad", "hubli-dharwad", "hubballi-dharwad", "bengaluru", "bangalore", "mysuru", "mysore",
		"belagavi", "belgaum", "mangaluru", "mangalore", "kalaburagi", "gulbarga", "davanagere", "davangere",
		"ballari", "bellary", "vijayapura", "bijapur", "shivamogga", "shimoga", "tumakuru", "tumkur", "udupi",
		"gadag", "haveri", "bagalkot", "bagalkote", "koppal", "raichur", "bidar", "yadgir", "chitradurga",
		"hassan", "mandya", "chikkamagaluru", "chikmagalur", "kolar", "chikkaballapur", "ramanagara", "karwar",
		"sirsi", "hosapete", "hospet", "gokak", "ranebennur", "chamarajanagar", "madikeri", "kodagu",
		"ಹುಬ್ಬಳ್ಳಿ", "ಧಾರವಾಡ", "ಬೆಂಗಳೂರು", "ಮೈಸೂರು", "ಬೆಳಗಾವಿ", "ಮಂಗಳೂರು", "ಕಲಬುರಗಿ", "ದಾವಣಗೆರೆ", "ಬಳ್ಳಾರಿ",
		"ವಿಜಯಪುರ", "ಶಿವಮೊಗ್ಗ", "ತುಮಕೂರು", "ಉಡುಪಿ", "ಗದಗ", "ಹಾವೇರಿ", "ಬಾಗಲಕೋಟೆ", "ಕೊಪ್ಪಳ", "ರಾಯಚೂರು", "ಬೀದರ್",
	} {
		m[t] = true
	}
	return m
}()

// ---- Message text (drafts: Kannada and Hindi need a native reviewer, PENDING P-09) ----

type langText struct {
	products map[string]string // product id → name; "" = no product
	needs    map[string]string // intent → what was asked
	body     string            // %s = product – need, %s = reference
}

var ackText = map[string]langText{
	"en": {
		products: map[string]string{"embroidery": "Jtech embroidery machine", "traditional": "Jtech traditional sewing machine", "stylish-stitcher": "Jtech Stylish Stitcher", "": "your sewing machine"},
		needs:    map[string]string{"price": "written price with delivery", "video": "video demo", "visit": "visit to see the machine", "help": "help"},
		body:     "Hello from Jtech. We have received your request: %s.\nReference: %s\nA person from Jtech will reply to you here on WhatsApp. Nothing is confirmed until they do.\n(This is an automatic message.)",
	},
	"kn": {
		products: map[string]string{"embroidery": "Jtech ಎಂಬ್ರಾಯ್ಡರಿ ಮಷಿನ್", "traditional": "Jtech ಸಾಂಪ್ರದಾಯಿಕ ಹೊಲಿಗೆ ಮಷಿನ್", "stylish-stitcher": "Jtech ಸ್ಟೈಲಿಶ್ ಸ್ಟಿಚರ್", "": "ನಿಮ್ಮ ಹೊಲಿಗೆ ಮಷಿನ್"},
		needs:    map[string]string{"price": "ಡೆಲಿವರಿ ಸೇರಿ ಲಿಖಿತ ಬೆಲೆ", "video": "ವೀಡಿಯೊ ಡೆಮೋ", "visit": "ಮಷಿನ್ ನೋಡಲು ಭೇಟಿ", "help": "ಸಹಾಯ"},
		body:     "ನಮಸ್ಕಾರ, ಇದು Jtech. ನಿಮ್ಮ ಕೋರಿಕೆ ನಮಗೆ ತಲುಪಿದೆ: %s.\nಉಲ್ಲೇಖ ಸಂಖ್ಯೆ: %s\nJtech ನವರು ಇಲ್ಲೇ WhatsApp ನಲ್ಲಿ ಉತ್ತರಿಸುತ್ತಾರೆ. ಅವರು ಉತ್ತರಿಸುವವರೆಗೆ ಏನೂ ಖಚಿತವಲ್ಲ.\n(ಇದು ಸ್ವಯಂಚಾಲಿತ ಸಂದೇಶ.)",
	},
	"hi": {
		products: map[string]string{"embroidery": "Jtech एम्ब्रॉयडरी मशीन", "traditional": "Jtech पारंपरिक सिलाई मशीन", "stylish-stitcher": "Jtech स्टाइलिश स्टिचर", "": "आपकी सिलाई मशीन"},
		needs:    map[string]string{"price": "डिलीवरी सहित लिखित कीमत", "video": "वीडियो डेमो", "visit": "मशीन देखने के लिए विज़िट", "help": "मदद"},
		body:     "नमस्ते, यह Jtech है। आपका अनुरोध हमें मिल गया है: %s।\nसंदर्भ संख्या: %s\nJtech की ओर से कोई व्यक्ति यहीं WhatsApp पर जवाब देगा। जवाब मिलने तक कुछ भी पक्का नहीं है।\n(यह एक स्वचालित संदेश है।)",
	},
}

// subject is "<product> – <need>" in one language, e.g. "Jtech embroidery machine – video demo".
func subject(lang string, r StoredRequest) string {
	t := ackText[lang]
	pid := ""
	if r.ProductID != nil {
		pid = *r.ProductID
	}
	name, ok := t.products[pid]
	if !ok {
		name = t.products[""]
	}
	return name + " – " + t.needs[r.Intent]
}

// customerAck is the buyer's automatic acknowledgement: English first, then the regional language, in one
// message. Template parameters: {{1}} English subject, {{2}} reference, {{3}} regional subject.
func customerAck(r StoredRequest, langs []string) Message {
	parts := make([]string, 0, len(langs))
	params := []string{subject("en", r), r.Reference}
	for _, l := range langs {
		parts = append(parts, fmt.Sprintf(ackText[l].body, subject(l, r), r.Reference))
		if l != "en" {
			params = append(params, subject(l, r))
		}
	}
	return Message{
		Text:     strings.Join(parts, "\n\n"),
		Template: "jtech_request_received_" + strings.Join(langs, "_"),
		Params:   params,
	}
}

// staffAlert tells staff a request arrived. Template jtech_staff_new_request: {{1}} reference,
// {{2}} summary, {{3}} reply channel, {{4}} customer languages, {{5}} customer number.
func staffAlert(r StoredRequest, langs []string) Message {
	summary := subject("en", r)
	if r.Variant != nil {
		summary += " (" + map[string]string{"head": "machine head", "set": "full set"}[*r.Variant] + ")"
	}
	if r.Topic != nil {
		summary += ", topic " + *r.Topic
	}
	place := ""
	if r.PlacePIN != nil {
		place = "PIN " + *r.PlacePIN
	} else if r.PlaceTown != nil {
		place = *r.PlaceTown
	}
	if place != "" {
		summary += ", " + place
	}
	if r.Recipient == "named_shop" && r.RecipientShop != nil {
		summary += ", also to shop " + *r.RecipientShop
	}
	reply := map[string]string{"wa": "WhatsApp", "call": "phone call"}[r.Reply]
	ls := strings.Join(langs, "+")
	number := "+91 " + r.Phone
	return Message{
		Text:     fmt.Sprintf("New Jtech request %s\n%s\nReply by: %s · Customer language: %s\nCustomer: %s\nOpen the request list in Supabase to assign it.", r.Reference, summary, reply, ls, number),
		Template: "jtech_staff_new_request",
		Params:   []string{r.Reference, summary, reply, ls, number},
	}
}

// ---- Senders ----

// logSender is the mock used until the WhatsApp Business account exists (PENDING P-05). It records that a
// message would have gone out. With WHATSAPP_MOCK_SHOW_TEXT=on (never in production) it also prints the
// text for review, with every mobile number in it masked.
type logSender struct{ showText bool }

var mobileInText = regexp.MustCompile(`[6-9][0-9]{9}`)

func (l logSender) Send(_ context.Context, to string, m Message) error {
	log.Printf("whatsapp (mock, not sent): to=%s template=%s", maskNumber(to), m.Template)
	if l.showText {
		log.Printf("whatsapp (mock) text:\n%s", mobileInText.ReplaceAllStringFunc(m.Text, maskNumber))
	}
	return nil
}

func maskNumber(to string) string {
	if len(to) <= 4 {
		return "****"
	}
	return strings.Repeat("*", len(to)-4) + to[len(to)-4:]
}

// cloudSender sends approved template messages through the WhatsApp Business Cloud API (Meta). It is used
// only when WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID are set; the templates must be approved first
// (names and texts: workflow/WHATSAPP.md).
type cloudSender struct {
	endpoint string // https://graph.facebook.com/<version>/<phone-number-id>/messages
	token    string
	lang     string // template language code registered in Meta, e.g. "en"
	client   *http.Client
}

func (c cloudSender) Send(ctx context.Context, to string, m Message) error {
	params := make([]map[string]string, len(m.Params))
	for i, p := range m.Params {
		params[i] = map[string]string{"type": "text", "text": p}
	}
	body, _ := json.Marshal(map[string]any{
		"messaging_product": "whatsapp",
		"to":                to,
		"type":              "template",
		"template": map[string]any{
			"name":       m.Template,
			"language":   map[string]string{"code": c.lang},
			"components": []any{map[string]any{"type": "body", "parameters": params}},
		},
	})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.endpoint, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+c.token)
	req.Header.Set("Content-Type", "application/json")
	resp, err := c.client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode/100 != 2 {
		return fmt.Errorf("whatsapp api status %d", resp.StatusCode) // body may echo the number: not logged
	}
	return nil
}

// notifierFromEnv picks the Cloud API sender when it is configured, else the logging mock.
func notifierFromEnv() *notifier {
	n := &notifier{timeout: 10 * time.Second, staffTo: digitsOnly(os.Getenv("STAFF_WHATSAPP")), perPhone: newRateLimiter(3, 24*time.Hour)}
	if n.staffTo != "" && !staffNumber.MatchString(n.staffTo) {
		log.Print("whatsapp: STAFF_WHATSAPP is not an Indian mobile (91 + 10 digits); staff alerts are off") // F-19 QA-3
		n.staffTo = ""
	}
	token, phoneID := os.Getenv("WHATSAPP_TOKEN"), os.Getenv("WHATSAPP_PHONE_NUMBER_ID")
	if token != "" && phoneID != "" {
		n.sender = cloudSender{
			endpoint: "https://graph.facebook.com/" + envOr("WHATSAPP_API_VERSION", "v21.0") + "/" + phoneID + "/messages",
			token:    token,
			lang:     envOr("WHATSAPP_TEMPLATE_LANG", "en"),
			client:   &http.Client{Timeout: 8 * time.Second},
		}
		log.Print("whatsapp: Cloud API sender on")
		return n
	}
	n.sender = logSender{showText: os.Getenv("WHATSAPP_MOCK_SHOW_TEXT") == "on" && os.Getenv("APP_ENV") != "production"}
	log.Print("whatsapp: mock sender (messages are logged, not sent; PENDING P-05)")
	return n
}

var staffNumber = regexp.MustCompile(`^91[6-9][0-9]{9}$`)

func digitsOnly(s string) string {
	var b strings.Builder
	for _, r := range s {
		if r >= '0' && r <= '9' {
			b.WriteRune(r)
		}
	}
	return b.String()
}
