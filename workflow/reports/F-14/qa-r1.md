# QA report — F-14 Request form v2 — Round 1

Verdict: PASS WITH ISSUES (no Critical or High; 2 Medium, 2 Low). Happy flow (Q01, Q03, Q06) and C03–C10 hold under attack.

Run: `cd web && npx playwright test ../tests/qa/F-14-qa.spec.ts` (3 projects, 51 tests each). Result: 143 passed, 13 failed (all 13 are the 4 open issues below x3 browsers, plus 1 WebKit-only engine flake on Back after success, which passed on desktop and mobile).
The working tree changed while I tested (the receipt now has ContactFallback with +91 63619 56388; CR-5 now allows format characters in the shop name). Results are for the tree as of the final run.

## Issues

| ID | Severity | Summary |
|---|---|---|
| QA-1 | Medium | A long unbroken place or shop name makes the whole page overflow sideways at 320 px (English and Kannada) |
| QA-2 | Medium | Permanent client/proxy errors (403, 400, 413, 415 and any non-200/201/409/422/429 answer) are shown as "We're checking if your request arrived" |
| QA-3 | Low | The unconfirmed screen has only "Check again": no way to leave or cancel |
| QA-4 | Low | Tampered sessionStorage (review step with an attempt lacking `payload`) crashes the page ("This page couldn't load") |

### QA-1 Medium — horizontal scroll at 320 px with long names
Repro: viewport 320x640, open `/enquiry?intent=price&product=embroidery`, place `AAAA…` (55 chars), shop `SSSS…` (55 chars), phone 9876543210, Call me, "Check my request". Expected (handoff UX, 320 px requirement): no horizontal scroll. Actual: `scrollWidth` is 660 to 755 against 320 wide; the h1, lede and context card all widen (the grid track grows to the unbroken string in the review `dd`). Kannada: 6x "ಹುಬ್ಬಳ್ಳಿ" place plus 11x "ಅಂಗಡಿ" shop gives 639 wide. The same happens with a normal place and only a long shop. Tests: "320px English…" and "320px Kannada…" (fail on all 3 projects). Fix idea: `overflow-wrap:anywhere` and `min-width:0` on `.req-summary dd` and its grid parent.

### QA-2 Medium — permanent errors look like a lost acknowledgement
Repro: review, then make POST /api/enquiries answer 403 `{"error":"forbidden"}` (also 400/413/415). Expected: a plain "could not be sent, nothing was saved" (the `failed` message exists in messages.ts but is never used) and a way to change or retry. Actual: "We're checking if your request arrived." stays after the automatic re-check and every "Check again", although the server clearly refused it. `sendRequest` maps every unrecognised status to `unknown`. Only network errors, 5xx, 408 and unreadable 2xx should be unknown. Test: "permanent 4xx…" (fails all 3 projects).

### QA-3 Low — no exit from the unconfirmed screen
Repro: make POST return 500, Send, wait for the re-check. Only "Check again" exists; the text says "If you leave now…". Editing being blocked is by design (C08), but a visitor has no Cancel or home action there (only the site header). Test: "while unconfirmed there is a way out…" (fails all 3).

### QA-4 Low — tampered storage crash
Repro: on the form set `sessionStorage["jt-request"]` to `{"intent":"price","step":"review","draft":{},"attempt":{"key":"x"}}`, open `...&resume=1`. Actual: "This page couldn't load" (pageerror: Cannot read properties of undefined (reading 'locale')). Self-inflicted only, but `loadStored` should validate the shape and fall back to an empty form. Test: "review step with an attempt missing its payload…" (fails all 3).

## Observations (no action required, or builder's call)
- Bidi override U+202E is accepted in the shop name and stored (CR-5 allows format characters). Shown reversed in review. Low risk.
- Back from the review step leaves the page (review is not its own history entry); Forward restores it. Acceptable.
- Cancel and Home use `router.replace`: after cancel the form entry is replaced, storage cleared, no phone in any URL on Back/Forward.

## What I checked and found solid
- Happy flow price and video via the machine page: unchanged (builder's spec passes).
- Failures: 500, 502 HTML, 200 with bad JSON, 201 without reference, 204 all give the unconfirmed state, never a receipt or raw error. One automatic re-check only, with the same key and identical body. Triple tap on Send during a slow server gives exactly one POST. 409 returns to edit with the draft kept and a new key on the next attempt. 422 with only unknown fields shows the generic message. 429 keeps review and Send works again.
- Language switch while unconfirmed resends the original en-IN body and `response-en-v1`. Switching on errors, review and receipt keeps the data and the same reference.
- Privacy: no phone, place or shop in any URL across review, success, cancel, Back and Forward. The stored receipt holds none of them. Another intent's draft or receipt with `resume=1` is not shown. Storage blocked: form still checks and sends. A duplicated tab (copied storage) resending gives one reference.
- Input: emoji, SQL and script towns rejected with no request; RTL town, Kannada ZWJ town, Kannada digits and PIN, padded spaces, 55-char town accepted by both client and API; 0xxxxx PIN, 5-digit PIN, a phone starting with 5, 1-char town and 200-char town rejected. `<script>` in the shop is rendered as text. A U+0007 shop is rejected.
- Tampered receipt with HTML renders as text; garbage JSON and wrong types fall back to an empty form.
- Semantics: fieldset legend, `aria-describedby` targets exist, sending status announced, Send disabled while in flight.

## Not covered
- Real Supabase store and Q01's "staff queue shows one enquiry" (in-memory only, no approval to touch Supabase).
- Real screen reader; real slow mobile networks (simulated with delays/aborts only).
- U05: not assessed beyond noting a contact block is now rendered.

## Builder notes
Spec: `tests/qa/F-14-qa.spec.ts`. Keep the passing tests as regression. The failing ones (QA-1..4) should pass after the fixes and must not be weakened.

## Builder triage (round 1)
- QA-1 fixed: review/context `dd` get `min-width:0` and `overflow-wrap:anywhere`.
- QA-2 fixed: 400/403/413/415 → "could not be sent and nothing was saved" with Send/Change (same as CR-2, plus 403).
- QA-3 fixed: the unconfirmed screen has "Go to the home page" (CR-2).
- QA-4 fixed: `loadStored` checks the shape of every field and falls back to the nearest safe step.
- Bidi override in the shop name: accepted on both sides by design (Go allows Cf; the API stores text only); not shown to anyone but the visitor and staff. No change.
- Full suite after fixes: F-08/F-14 specs 277 passed; F-08 keyboard journey updated for the v2 form.
