# Code review F-11 (Request API v2), Round 1

Verdict: PASS WITH ISSUES (0 Critical, 0 High, 1 Medium, 3 Low)

Checks run: `go vet` clean; `go test -race -count=1 ./...` pass; `npm run verify` pass (0 errors, 0 warnings); `npx playwright test F-11` 18/18 pass. No gate script or web/CLAUDE.md rule touched. Decisions D-042..D-047 logged. No secrets, no personal data in logs or error bodies. Migration not applied (confirmed, file only).

## Issues

| ID | Sev | Where | Problem |
|---|---|---|---|
| CR-1 | Medium | api/request_handler.go (validateFor runs before FindRequest) | Replay lookup happens after full validation. A resend of an already committed request gets 422 instead of its receipt if rules changed meanwhile: `noticeVersions` bumped by F-14 on deploy (notice:outdated), or VISIT_REQUESTS switched off (intent:unavailable). SERVICES §3 step 2: look up a committed request first; "repeated receipt reads must stay safe even if eligibility subsequently changes" (C09). A buyer whose acknowledgement was lost across a deploy would be told nothing arrived. Fix: after key and JSON checks, look up by key hash first; if found, compare the fingerprint of the cleaned request, where an unvalidatable body counts as mismatch (409), and skip validation; otherwise validate. Add a test that replays after changing noticeVersions/visitEnabled. |
| CR-2 | Low | supabase/migrations/20261218000000_create_enquiry_requests.sql, `enquiry_requests_sales_product` | `intent = 'help' or product_id = 'embroidery'` passes when product_id is NULL (SQL check semantics), so the backstop does not enforce "price/video/visit need a product". Use `product_id is not distinct from 'embroidery'` or `(product_id = 'embroidery') is true`. Go is authoritative, so backstop only. |
| CR-3 | Low | api/request_handler.go, duplicate-key branch | If the concurrent-copy lookup returns (nil, nil) the loop breaks with err == nil and logs `request save failed: <nil>`, returning 503. Behaviour is safe; log message is misleading. Set a real error. |
| CR-4 | Low | api/request_handler.go (unknown-field detection), api/main.go (`st.(RequestStore)`) | Unknown fields are detected by matching the stdlib error text `json: unknown field` (brittle across Go versions, though tests cover it). `st.(RequestStore)` is an unchecked assertion that panics at start if a future Store lacks it; use the comma-ok form with log.Fatal. |

## Notes for the Builder
- Ordering of limiter, key, replay and 429 otherwise matches the design: replay wins over 429, invalid bodies do not reveal validation while throttled, and the concurrency path leans on the unique constraint. Good.
- Fingerprint covers every stored field plus the key; key stored only hashed. PostgREST 409 mapping by constraint name matches the migration names. Reference alphabet, SQL regex and Go agree.
- Notice versions are placeholders (already in Known limitations); F-14 must bump them together with CR-1's fix in place.
- Honeypot returns an explicit 422 `rejected`, consistent with "no fake sent state".
