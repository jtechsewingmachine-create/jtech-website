package main

import (
	"bytes"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"regexp"
	"strconv"
	"strings"
	"unicode"
	"unicode/utf8"
)

// Request API v2 (D-046): guest requests for a delivered price, a video demo, a Hubballi visit or other help.
// Contract: private handoff v1.0, SERVICES.md §3. The web page mirrors these rules; the database
// (supabase/migrations/20261218000000_create_enquiry_requests.sql) is the last line of validation.

const (
	townMin      = 2
	townMax      = 55 // blueprint limit
	introMax     = 55
	noteMax      = 300
	idemKeyMin   = 20 // ~120 bits for a base64url or UUID key
	idemKeyMax   = 128
	referenceLen = 8
)

// noticeVersions is the reply notice shown beside "Send request", per locale. A page showing older wording
// gets 422 notice:outdated and must show the current text before sending again.
var noticeVersions = map[string]string{"en-IN": "response-en-v1", "kn-IN": "response-kn-v1"}

var requestIntents = map[string]bool{"price": true, "video": true, "visit": true, "help": true}

// salesIntents only make sense for the large embroidery machine (private quote, D03).
var salesIntents = map[string]bool{"price": true, "video": true, "visit": true}

const embroideryProduct = "embroidery"

// requestProducts are public product IDs a request may name. Omitted = "I'm not sure".
var requestProducts = map[string]bool{embroideryProduct: true, "stylish-stitcher": true, "traditional": true}

// variants apply only to the traditional machine: the head alone or the full set (handoff D08).
var variants = map[string]bool{"head": true, "set": true}

var helpTopics = map[string]bool{
	"household": true, "repair": true, "supply": true, "lessons": true, "design": true, "trade": true, "other": true,
}

var (
	mobilePattern  = regexp.MustCompile(`^(?:\+?91|0)?([6-9]\d{9})$`)
	pinPattern     = regexp.MustCompile(`^[1-9]\d{5}$`)
	idemKeyPattern = regexp.MustCompile(`^[A-Za-z0-9_-]+$`)
)

// RequestV2 is the JSON body. Unknown fields are rejected, so a caller cannot set status, assignee, price
// or anything else the server owns.
type RequestV2 struct {
	Intent       string           `json:"intent"`
	ProductID    string           `json:"productId,omitempty"`
	Variant      string           `json:"variant,omitempty"`
	Locale       string           `json:"locale"`
	Place        Place            `json:"place"`
	Phone        string           `json:"phone"`
	Reply        string           `json:"reply"`
	Recipient    Recipient        `json:"recipient"`
	Introduction *Introduction    `json:"introduction,omitempty"`
	Topic        string           `json:"topic,omitempty"`
	Note         string           `json:"note,omitempty"`
	NoticeVer    string           `json:"noticeVersion"`
	ShopShare    *json.RawMessage `json:"shopShare,omitempty"` // named-shop permission; must be absent on direct requests
	Website      string           `json:"website,omitempty"`   // honeypot
}

type Place struct {
	Town string `json:"town,omitempty"`
	PIN  string `json:"pin,omitempty"`
}

// Recipient: "jtech", or one "named_shop" (F-16) when NAMED_SHOPS=on. A named shop is accepted only when the
// web proxy has just checked it against the shop directory (X-Recipient-Check) and the buyer's permission
// names that same shop and revision. Off, a named shop gets recipient:unavailable.
type Recipient struct {
	Type           string `json:"type"`
	ID             string `json:"id,omitempty"`
	Revision       int    `json:"revision,omitempty"`
	SelectionToken string `json:"selectionToken,omitempty"`
}

// ShopShare is the buyer's explicit permission for J-Tech to share this request with one named shop
// (handoff SERVICES §3 `shopShare`): tied to the shop, its revision, the purpose and the notice they read.
type ShopShare struct {
	Granted       bool   `json:"granted"`
	ShopID        string `json:"shopId"`
	Revision      int    `json:"revision"`
	Purpose       string `json:"purpose"`
	NoticeVersion string `json:"noticeVersion"`
}

// validateOpts carries the server switches and the proxy's directory check into validation.
type validateOpts struct {
	visitEnabled bool
	namedShops   bool
	// recipientCheck is the trusted proxy's verdict for a named shop: "ok <id>@<revision>" or "changed".
	recipientCheck string
}

type Introduction struct {
	Source     string `json:"source"`
	NameOrCode string `json:"nameOrCode"`
}

// CleanRequest is the validated, normalised request: what is stored and what the fingerprint covers.
type CleanRequest struct {
	Intent    string  `json:"intent"`
	ProductID *string `json:"product_id"`
	Variant   *string `json:"variant"`
	Locale    string  `json:"locale"`
	PlaceTown *string `json:"place_town"`
	PlacePIN  *string `json:"place_pin"`
	Phone     string  `json:"phone"`
	Reply     string  `json:"reply"`
	Recipient string  `json:"recipient_type"`
	// Named-shop requests only (F-16); omitted otherwise, so a direct request's row is unchanged.
	RecipientShop    *string `json:"recipient_shop_id,omitempty"`
	RecipientShopRev *int    `json:"recipient_shop_revision,omitempty"`
	ShareNotice      *string `json:"share_notice_version,omitempty"`
	ShareGrantedAt   *string `json:"share_granted_at,omitempty"`
	IntroSource      *string `json:"introduction_source"`
	IntroText        *string `json:"introduction_text"`
	Topic            *string `json:"help_topic"`
	Note             *string `json:"note"`
	NoticeVer        string  `json:"notice_version"`
}

// Receipt is everything a guest ever gets back: no phone, place or other request details.
type Receipt struct {
	Reference string `json:"reference"`
	State     string `json:"state"`
	Recipient string `json:"recipient"`
	Reply     string `json:"reply"`
}

func strPtr(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

// asciiDigits converts Kannada digits (U+0CE6–U+0CEF) to ASCII, so "೫೮೦೦೦೧" is the PIN 580001.
func asciiDigits(s string) string {
	return strings.Map(func(r rune) rune {
		if r >= '೦' && r <= '೯' {
			return '0' + (r - '೦')
		}
		return r
	}, s)
}

// normaliseMobile accepts separators, a pasted +91/91/0 and Kannada digits; returns the 10-digit mobile.
func normaliseMobile(raw string) (string, bool) {
	stripped := strings.Map(func(r rune) rune {
		if unicode.IsSpace(r) || r == '-' || r == '(' || r == ')' || r == '.' {
			return -1
		}
		return r
	}, asciiDigits(raw))
	m := mobilePattern.FindStringSubmatch(stripped)
	if m == nil {
		return "", false
	}
	return m[1], true
}

// collapseSpaces trims and turns any run of whitespace into one space.
func collapseSpaces(s string) string { return strings.Join(strings.Fields(s), " ") }

// validTown: starts with a letter, then letters, combining marks (Kannada vowel signs), spaces and . ' ’ -.
// Same rule as the reviewed phone preview. The buyer's spelling is kept as typed.
func validTown(s string) bool {
	n := utf8.RuneCountInString(s)
	if n < townMin || n > townMax {
		return false
	}
	for i, r := range s {
		switch {
		case unicode.IsLetter(r):
		case i == 0:
			return false
		// ZWNJ/ZWJ (U+200C/U+200D) are part of normal Kannada spelling, e.g. "ಕ್\u200dಷ".
		case unicode.Is(unicode.M, r), r == '\u200c', r == '\u200d', r == ' ', r == '.', r == '\'', r == '’', r == '-':
		default:
			return false
		}
	}
	return true
}

func validateRequest(req RequestV2, o validateOpts) (CleanRequest, map[string]string) {
	visitEnabled := o.visitEnabled
	errs := map[string]string{}
	c := CleanRequest{}

	switch {
	case !requestIntents[req.Intent]:
		errs["intent"] = "invalid"
	case req.Intent == "visit" && !visitEnabled:
		errs["intent"] = "unavailable" // no verified, staffed demo site yet
	}
	c.Intent = req.Intent

	switch {
	case req.ProductID == "":
		if salesIntents[req.Intent] {
			errs["product"] = "required"
		}
	case !requestProducts[req.ProductID]:
		errs["product"] = "invalid"
	case salesIntents[req.Intent] && req.ProductID != embroideryProduct:
		errs["product"] = "invalid"
	}
	c.ProductID = strPtr(req.ProductID)

	if req.Variant != "" && (!variants[req.Variant] || req.ProductID != "traditional") {
		errs["variant"] = "invalid"
	}
	c.Variant = strPtr(req.Variant)

	want, ok := noticeVersions[req.Locale]
	if !ok {
		errs["locale"] = "invalid"
	} else if req.NoticeVer != want {
		errs["notice"] = "outdated"
	}
	c.Locale, c.NoticeVer = req.Locale, req.NoticeVer

	town, pin := collapseSpaces(req.Place.Town), strings.TrimSpace(asciiDigits(req.Place.PIN))
	switch {
	case town == "" && pin == "":
		errs["place"] = "required"
	case town != "" && pin != "":
		errs["place"] = "format"
	case pin != "" && !pinPattern.MatchString(pin):
		errs["place"] = "format"
	case town != "" && !validTown(town):
		errs["place"] = "format"
	}
	c.PlaceTown, c.PlacePIN = strPtr(town), strPtr(pin)

	if strings.TrimSpace(req.Phone) == "" {
		errs["phone"] = "required"
	} else if p, ok := normaliseMobile(req.Phone); !ok {
		errs["phone"] = "format"
	} else {
		c.Phone = p
	}

	switch req.Reply {
	case "call", "wa":
	case "":
		errs["reply"] = "required"
	default:
		errs["reply"] = "invalid"
	}
	c.Reply = req.Reply

	switch req.Recipient.Type {
	case "jtech":
	case "named_shop":
		validateNamedShop(req, o, errs, &c)
	default:
		errs["recipient"] = "invalid"
	}
	c.Recipient = req.Recipient.Type
	if req.ShopShare != nil && req.Recipient.Type == "jtech" {
		errs["shopShare"] = "invalid" // a direct request carries no shop permission at all
	}

	if in := req.Introduction; in != nil {
		text := collapseSpaces(in.NameOrCode)
		n := utf8.RuneCountInString(text)
		if (in.Source != "qr_confirmed" && in.Source != "manual") || n < 1 || n > introMax || hasControl(text, false) {
			errs["introduction"] = "format"
		}
		c.IntroSource, c.IntroText = strPtr(in.Source), strPtr(text)
	}

	if req.Intent == "help" {
		if req.Topic == "" {
			errs["topic"] = "required"
		} else if !helpTopics[req.Topic] {
			errs["topic"] = "invalid"
		}
	} else if req.Topic != "" {
		errs["topic"] = "invalid"
	}
	c.Topic = strPtr(req.Topic)

	note := strings.TrimSpace(req.Note)
	switch {
	case note == "":
	case req.Intent != "help":
		errs["note"] = "invalid" // price and demo forms have no free text
	case !utf8.ValidString(note) || hasControl(note, true):
		errs["note"] = "format"
	case utf8.RuneCountInString(note) > noteMax:
		errs["note"] = "too_long"
	}
	c.Note = strPtr(note)

	if len(errs) > 0 {
		return CleanRequest{}, errs
	}
	return c, nil
}

// validateNamedShop: switch on, a price request, the shop just confirmed by the proxy at this revision, and
// a permission that names the same shop, revision, purpose and notice. Anything else shares nothing.
func validateNamedShop(req RequestV2, o validateOpts, errs map[string]string, c *CleanRequest) {
	r := req.Recipient
	switch {
	case !o.namedShops:
		errs["recipient"] = "unavailable" // behind NAMED_SHOPS; never accepted while off
		return
	case req.Intent != "price":
		errs["recipient"] = "unavailable" // video and visit requests go to J-Tech (handoff SERVICES §3)
		return
	case !shopCodePattern.MatchString(r.ID) || r.Revision < 1:
		errs["recipient"] = "invalid"
		return
	case o.recipientCheck != "ok "+r.ID+"@"+strconv.Itoa(r.Revision):
		errs["recipient"] = "changed" // paused, retired, edited or unknown: the handler answers 409
		return
	}
	var share ShopShare
	if req.ShopShare == nil {
		errs["shopShare"] = "required"
		return
	}
	dec := json.NewDecoder(bytes.NewReader(*req.ShopShare))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&share); err != nil {
		errs["shopShare"] = "invalid"
		return
	}
	if !share.Granted || share.ShopID != r.ID || share.Revision != r.Revision || share.Purpose != "price" || share.NoticeVersion != req.NoticeVer {
		errs["shopShare"] = "required" // missing, or given for another shop, revision, purpose or notice
		return
	}
	rev := r.Revision
	c.RecipientShop, c.RecipientShopRev, c.ShareNotice = strPtr(r.ID), &rev, strPtr(share.NoticeVersion)
}

// shopCodePattern: a stable public shop code (handoff SERVICES §2), e.g. "DH01" or "TST-HUB".
var shopCodePattern = regexp.MustCompile(`^[A-Z0-9][A-Z0-9-]{1,23}$`)

func validIdemKey(k string) bool {
	return len(k) >= idemKeyMin && len(k) <= idemKeyMax && idemKeyPattern.MatchString(k)
}

func sha256Hex(b []byte) string {
	sum := sha256.Sum256(b)
	return hex.EncodeToString(sum[:])
}

// keyHash is what is stored for the Idempotency-Key: the key itself never reaches the database.
func keyHash(key string) string { return sha256Hex([]byte("idem\x00" + key)) }

// fingerprint ties the request as sent to its key. It is computed from the decoded body, not the validated
// one, so a resend can be matched to its stored receipt before validation runs: if the rules change between
// the first send and a resend (new notice wording, a switch turned off), the buyer still gets the receipt.
// Without the key (held only by the sender's browser) it cannot be used to guess the phone or place.
func fingerprint(key string, req RequestV2) string {
	req.Website = ""          // honeypot is never part of the request
	b, _ := json.Marshal(req) // struct field order is fixed, so this is canonical
	return sha256Hex(append([]byte("fp\x00"+key+"\x00"), b...))
}

// referenceAlphabet is Crockford base32 without I, L, O, U: easy to read aloud and type.
const referenceAlphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"

// newReference returns e.g. "JT-7K3M-Q9XA": 40 random bits. It locates a case for a person; it grants no access.
func newReference() string {
	b := make([]byte, referenceLen)
	rand.Read(b)
	out := make([]byte, referenceLen)
	for i := range b {
		out[i] = referenceAlphabet[int(b[i])%len(referenceAlphabet)] // 256 % 32 == 0: no bias
	}
	return "JT-" + string(out[:4]) + "-" + string(out[4:])
}
