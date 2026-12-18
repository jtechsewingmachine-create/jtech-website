package main

import (
	"net/http"
	"strings"
	"testing"
	"time"
)

// F-16: named-shop recipient behind NAMED_SHOPS (acceptance S01, S02, S03 against synthetic codes).

const testSecret = "s3cret"

func namedServer(on bool) (*server, *memoryStore) {
	s, st := newTestServer()
	s.namedShops, s.proxySecret = on, testSecret
	s.limiter = newRateLimiter(1000, time.Minute)
	return s, st
}

func viaProxy(check string) func(*http.Request) {
	return func(r *http.Request) {
		r.Header.Set("X-Proxy-Secret", testSecret)
		if check != "" {
			r.Header.Set("X-Recipient-Check", check)
		}
	}
}

func named(id string, rev int, share map[string]any) func(map[string]any) {
	return func(m map[string]any) {
		m["recipient"] = map[string]any{"type": "named_shop", "id": id, "revision": rev}
		if share != nil {
			m["shopShare"] = share
		}
	}
}

func share(id string, rev int) map[string]any {
	return map[string]any{"granted": true, "shopId": id, "revision": rev, "purpose": "price", "noticeVersion": "response-en-v1"}
}

func TestNamedShopOffIsUnavailable(t *testing.T) {
	s, st := namedServer(false)
	rec := post(s, v2Body(named("TST-DHW", 1, share("TST-DHW", 1))), withKey(keyA), viaProxy("ok TST-DHW@1"))
	if rec.Code != 422 || errorsOf(t, rec)["recipient"] != "unavailable" || st.memRequests.count() != 0 {
		t.Fatalf("%d %s", rec.Code, rec.Body.String())
	}
}

func TestNamedShopAccepted(t *testing.T) {
	s, st := namedServer(true)
	rec := post(s, v2Body(named("TST-DHW", 2, share("TST-DHW", 2))), withKey(keyA), viaProxy("ok TST-DHW@2"))
	if rec.Code != 201 || receiptOf(t, rec).Recipient != "named_shop" {
		t.Fatalf("%d %s", rec.Code, rec.Body.String())
	}
	row := st.memRequests.rows[0]
	if *row.RecipientShop != "TST-DHW" || *row.RecipientShopRev != 2 || *row.ShareNotice != "response-en-v1" || row.ShareGrantedAt == nil {
		t.Fatalf("row %+v", row)
	}
}

// S02: missing or mismatched permission is refused even when the page is bypassed.
func TestNamedShopPermissionRequired(t *testing.T) {
	s, st := namedServer(true)
	cases := map[string]map[string]any{
		"missing":       nil,
		"not granted":   {"granted": false, "shopId": "TST-DHW", "revision": 1, "purpose": "price", "noticeVersion": "response-en-v1"},
		"other shop":    share("TST-OTHER", 1),
		"old revision":  share("TST-DHW", 0),
		"other purpose": {"granted": true, "shopId": "TST-DHW", "revision": 1, "purpose": "video", "noticeVersion": "response-en-v1"},
		"other notice":  {"granted": true, "shopId": "TST-DHW", "revision": 1, "purpose": "price", "noticeVersion": "response-kn-v1"},
	}
	for name, sh := range cases {
		rec := post(s, v2Body(named("TST-DHW", 1, sh)), withKey("k_"+strings.ReplaceAll(name, " ", "_")+"_xxxxxxxxxxxxxxxxxx"), viaProxy("ok TST-DHW@1"))
		if rec.Code != 422 || errorsOf(t, rec)["shopShare"] != "required" {
			t.Errorf("%s: %d %s", name, rec.Code, rec.Body.String())
		}
	}
	rec := post(s, v2Body(named("TST-DHW", 1, map[string]any{"granted": true, "extra": 1})), withKey(keyB), viaProxy("ok TST-DHW@1"))
	if rec.Code != 422 || errorsOf(t, rec)["shopShare"] != "invalid" {
		t.Errorf("unknown field: %d %s", rec.Code, rec.Body.String())
	}
	if st.memRequests.count() != 0 {
		t.Fatalf("saved %d", st.memRequests.count())
	}
}

// S03: a shop paused or changed since the page loaded (or a check not from the proxy) gives 409; nothing saved.
func TestNamedShopChangedOrUnverified(t *testing.T) {
	s, st := namedServer(true)
	for i, mut := range []func(*http.Request){
		viaProxy("changed"),
		viaProxy("ok TST-DHW@3"), // proxy saw a newer revision
		viaProxy(""),
		// A browser that copies a valid-looking check but has no proxy secret, or a wrong one: refused.
		func(r *http.Request) { r.Header.Set("X-Recipient-Check", "ok TST-DHW@1") },
		func(r *http.Request) {
			r.Header.Set("X-Proxy-Secret", "wrong")
			r.Header.Set("X-Recipient-Check", "ok TST-DHW@1")
		},
	} {
		rec := post(s, v2Body(named("TST-DHW", 1, share("TST-DHW", 1))), withKey("k_case"+string(rune('A'+i))+"_xxxxxxxxxxxxxxxxxx"), mut)
		if i >= 3 { // with a secret configured, a request without the right one never reaches validation
			if rec.Code != http.StatusForbidden {
				t.Errorf("bad secret: %d", rec.Code)
			}
			continue
		}
		if rec.Code != 409 || rec.Body.String() == "" {
			t.Errorf("case %d: %d %s", i, rec.Code, rec.Body.String())
		}
	}
	if st.memRequests.count() != 0 {
		t.Fatalf("saved %d", st.memRequests.count())
	}
}

// A resend of a committed named-shop request still gets its receipt after the shop is paused (SERVICES §3 step 2).
func TestNamedShopReplayAfterPause(t *testing.T) {
	s, _ := namedServer(true)
	body := v2Body(named("TST-DHW", 1, share("TST-DHW", 1)))
	first := post(s, body, withKey(keyA), viaProxy("ok TST-DHW@1"))
	again := post(s, body, withKey(keyA), viaProxy("changed"))
	if first.Code != 201 || again.Code != 200 || receiptOf(t, again).Reference != receiptOf(t, first).Reference {
		t.Fatalf("%d %d %s", first.Code, again.Code, again.Body.String())
	}
}

func TestNamedShopOnlyForPrice(t *testing.T) {
	s, _ := namedServer(true)
	rec := post(s, v2Body(named("TST-DHW", 1, share("TST-DHW", 1)), func(m map[string]any) { m["intent"] = "video" }), withKey(keyA), viaProxy("ok TST-DHW@1"))
	if rec.Code != 422 || errorsOf(t, rec)["recipient"] != "unavailable" {
		t.Fatalf("%d %s", rec.Code, rec.Body.String())
	}
}
