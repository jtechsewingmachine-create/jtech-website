# Handoff — F-16: Shop introduction and named-shop requests

## Summary
- **Shop links:** a shop's QR or link (`/machines/embroidery?shop=CODE`, also `/?shop=CODE`) now asks "Did this shop help you?". The code is checked on the server first.
  - A valid, active shop shows "{name} · {code}. A scan alone shares no personal information." with "Yes, remember this shop" / "Continue without a shop".
  - An unknown, paused, retired or malformed code shows "We couldn't find this shop code" with "Continue without a shop". It never shows a business name.
- **Confirmed shop:** it is kept in this tab only and fills "Shop that helped you" (`qr_confirmed`), with the note "From the shop code you scanned…".
  - Editing it makes it the visitor's own text (`manual`). Clearing it forgets it.
  - A receipt, Cancel or Home clears it.
  - On another device the visitor types the name or code by hand (S07).
  - The scanned shop never becomes the recipient (D06).
- **Named shops (`NAMED_SHOPS=on` on web and API; off in production):**
  - An agreed shop's card on `/locations` offers "Ask this shop for a price", which opens `&recipient=CODE`.
  - The form shows "Who should reply?": Jtech directly, or Jtech and that shop.
  - Choosing the shop shows what it gets (mobile number, town, this request) and an unticked permission box. Switching recipient clears the box.
  - Review shows "Jtech and {shop}" and "Shared with {shop}". The receipt names both.
- **Checks on every send:**
  - The proxy checks the shop against the directory.
  - The API refuses a paused or changed shop with 409. The page keeps the details, removes the shop option and offers Jtech (S03).
  - Missing or mismatched permission gets 422 (S02).
  - A resend of a committed request still gets its receipt.

## Docs this implements
- Handoff (private): UX "Shop-originated entry · intro", "Price, demo and contact" (Form: Permission to share); SERVICES §2 (shop introduction), §3 (`recipient`, `shopShare`, 409 `recipient_changed`), §4 (four decisions kept independent); decisions D06, P01; acceptance S01, S02, S03, S06, S07, S10.
- Repo: `workflow/FEATURES.md` F-16; D-054; CH-004; PENDING P-01, P-14.

## Files changed
- **API:**
  - `api/request.go`: `ShopShare` and `validateOpts` types; `validateNamedShop`; new stored columns (omitted on direct requests).
  - `api/request_handler.go`: trusted `X-Recipient-Check`; 409 `recipient_changed`; grant time.
  - `api/main.go`: `NAMED_SHOPS` switch.
  - `api/named_shop_test.go` (new).
- **Database:** `supabase/migrations/20261218010000_enquiry_requests_named_shop.sql` (new, **not applied**).
- **Web:**
  - `web/app/api/enquiries/route.ts`: `recipientCheck()` against the directory.
  - `web/lib/shops.ts`: `revision`, `named`, `namedShopsOn`, `namedShop`, `introShop`, `SHOP_CODE`.
  - `web/lib/request.ts`: `Draft` gains `introSource`, `to`, `share`; `ShopChoice`; payload with `named_shop` + `shopShare`; `changed` result; intro storage (`jt-intro`).
  - `web/components/RequestComposer.tsx`: intro prefill and hint, "Who should reply?" and the permission box, review rows, receipt text, the changed state.
  - `web/components/ShopIntro.tsx` (new, server) and `web/components/ShopIntroPrompt.tsx` (new, client).
  - `web/app/page.tsx`, `web/app/machines/embroidery/page.tsx`: `?shop=` prompt.
  - `web/app/enquiry/page.tsx`: `&recipient=` with a server check.
  - `web/app/locations/page.tsx`: "Ask this shop for a price".
  - `web/lib/messages.ts`: `intro` block and `req` strings (en/kn).
  - `web/app/globals.css`: prompt and permission styles.
  - `web/playwright.config.ts`: fixture servers with `NAMED_SHOPS=on`.
- **Tests:** `tests/fixtures/shops.json` (new fixture partner `TST-DHW`, revision 2; paused shop marked named), `tests/qa/F-16-shop-intro.spec.ts` (new), and F-15 counts updated (4 active fixtures).

## How to run it
```
cd api && go test ./...
cd web && npx playwright test ../tests/qa/F-16-shop-intro.spec.ts
# manual with fixtures + named shops: API on 8092 with NAMED_SHOPS=on PROXY_SECRET=s; web with
#   SHOP_FIXTURES=../tests/fixtures/shops.json NAMED_SHOPS=on API_ORIGIN=http://127.0.0.1:8092 PROXY_SECRET=s npx next start -p 3200
```

## Happy flows
1. **Scan, confirm, ask Jtech:**
   1. `/machines/embroidery?shop=TST-SEW` asks "Did this shop help you?". Choose "Yes, remember this shop".
   2. "Ask for price with delivery": "Shop that helped you" is pre-filled.
   3. Send: Jtech only, introduction `qr_confirmed`.
2. **Named shop:**
   1. `/locations?place=Dharwad` → "Ask this shop for a price" on Fixture Partner Shop.
   2. Tick the permission → review "Jtech and Fixture Partner Shop" → receipt "Jtech or Fixture Partner Shop checks your request…".

## Pages / screens touched (for ui-checker)
- `/?shop=TST-SEW`, `/machines/embroidery?shop=TST-SEW` (found → saved), `/?shop=ZZZ9` (unknown). The prompt sits above the page content.
- `/enquiry?intent=price&product=embroidery&recipient=TST-DHW` (fixtures + named on): edit with permission (unticked, error, ticked), review, receipt, the "changed" state.
- The request form with a scanned shop (pre-fill and note).
- At 320/390/1440, English and Kannada.

## API / data changes
- v2 contract, additive:
  - `recipient {type: "named_shop", id, revision}` and `shopShare {granted, shopId, revision, purpose: "price", noticeVersion}`, accepted only with `NAMED_SHOPS=on` and the proxy's check;
  - 409 `{error: "recipient_changed"}`;
  - 422 `{errors: {shopShare: "required"|"invalid"}}`.
- Stored columns: `recipient_shop_id`, `recipient_shop_revision`, `share_notice_version`, `share_granted_at` (direct requests omit them).
- Browser: sessionStorage `jt-intro` (`{code, name}`), tab only.

## Known limitations
- Off in production: no shops, no agreements and no sharing wording yet (P-11, P-14).
- No partner view, no notification to the named shop, and no staff tooling for disputes or commissions (S04, S05, S08, S09 are operations; P-14).
- The `#CODE` form of the preview's link is not supported; only `?shop=`.
- "Who should reply?" is offered only when the visitor came from a shop's own price link, not after scanning (scanning never selects a recipient).

## Where I'd look hardest
- **Introducer vs recipient:** keep them independent everywhere. The payload's `introduction` and `recipient` must never be derived from each other.
- **Ordering:** the proxy check runs at every send, and Go applies it after the idempotency lookup (replay after pause → 200).
- **Forged headers:** a browser-supplied `X-Recipient-Check` must never pass. The proxy builds headers fresh, and Go reads the header only from a request with the proxy secret.
- **Permission lifecycle:** the box resets on a recipient change. A language switch on review rebuilds the attempt with the new notice version in both `noticeVersion` and `shopShare`.
- **Shared phone:** `jt-intro` is cleared on receipt, cancel, home and Clear.

## Review rounds
**Round 1:**
- Code review: PASS, 1 Medium, 1 Low.
- QA: PASS WITH ISSUES, 1 Medium, 1 Low.
- UI: PASS WITH ISSUES, 3 Medium, 4 Low.

No Critical or High issues, so there was no Round 2 (CLAUDE.md step 9). Fixes after Round 1:
- **CR-1:** `/api/api` (the Go binary) is in `.gitignore`.
- **CR-2:** `Draft.shareFor` ("CODE@rev") binds the reply choice and the tick to one shop and revision. On resume, a mismatch goes back to "Jtech directly" with the box unticked, and a stored review step goes back to the form.
- **CR notes:**
  - The route.ts import moved below the doc comment.
  - Go case added: a valid check header without the secret gets 403.
- **QA-1:** declining a later scan, or dismissing an unknown code, no longer erases a shop confirmed earlier. It forgets only that same shop.
- **QA-2:** function replacers in every server-side `{placeholder}` fill. A typed town on `/locations` with `$&` is shown as typed.
- **QA note:** `?recipient=` is upper-cased like `?shop=`.
- **UI-1:** a `recipient` link to a shop that is paused, retired or unknown shows a note: "That shop can't take requests on the website right now…". The note names nothing from the URL.
- **UI-2:** after a 409 the form drops `recipient` from the address (`router.replace`, form state kept). "Who will reply?" then says Jtech, and the notice still names the shop.
- **UI-3:** shorter "You choose: Jtech, or Jtech and {shop}" on its own row. Kept: the shop radio is pre-selected, because the visitor pressed "Ask this shop"; the permission stays unticked.
- **UI-5:** spacing of a plain notice in the error summary.
- **UI-4, UI-6:** moved to POLISH.
- **UI-7:** accepted.

New tests:
- `CR-2: …`
- `UI-1: …`
- S03 also checks the address and the summary.
- QA's `F-16-qa.spec.ts` is kept in the suite.
