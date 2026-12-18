# QA Report — F-11: Request API v2 — Round 1

## Verdict
PASS WITH ISSUES (0 Critical, 0 High, 1 Medium, 3 Low)

## What I checked
- Happy flow from the handoff: 201 then same-key replay 200 with the same reference, directly against `go run .` (in-memory) and through the Next proxy.
- Acceptance targets C03, C04, C07, C08, C09, C10, C11 and C13 at API level. Concurrency: 40 parallel identical sends gave one 201, 39 x 200 and one reference. 10 parallel sends with the same key and two different payloads gave 1 x 201, 4 x 200 and 5 x 409.
- Validation: about 80 probes covering empty, null, array and wrong-type bodies, PIN and town edge cases, Kannada digits and towns, +91/0 prefixes, fullwidth digits, notes at 300/301 characters, control characters, invalid UTF-8, unknown and nested unknown fields, honeypot, named_shop, shopShare, introduction, trailing JSON, oversize body, content types, bad, empty and long keys, duplicate headers, and GET/PUT/DELETE.
- Injection strings (`' OR 1=1 --`, `<script>`) in town and note: the town is rejected with `place:format`. The note is stored as text and never echoed.
- Rate limit (limit set to 4): a known-key replay still gets 200 or 409 when limited, and new requests get 429. Logs contain only `intent` and `locale`, with no phone or town.
- Legacy path with no header still returns 201 `{ok:true}`. Full regression: `go test -race -count=1 ./...` passes and `go vet` is clean. The full Playwright suite gave 653 passed and 16 skipped, none failed.
- Migration applied to a throwaway local Postgres 18 (cron and roles stubbed): it applies. Duplicate key and duplicate reference give the named constraints, which is what the Go parser keys on. The reference alphabet, one_place and RLS checks work. `anon` gets "permission denied".
- Not covered: the real Supabase and PostgREST 409 body, because I was told not to touch it. Only the fake PostgREST in the Go tests covers it. The Vercel IP path, the "error before commit" and "lost ack" cases against a real store (the builder's Go tests cover them with injection), and the UI, which does not exist yet.

## Issues
| ID | Severity | Location | Problem | Evidence / repro steps | Suggested fix | Doc reference |
|----|----------|----------|---------|------------------------|---------------|---------------|
| QA-1 | Medium | `api/request_handler.go` (validate before replay lookup) | An identical resend of a stored request is re-validated first. If the notice version, locale or visit setting changes between the first send and the resend, the buyer gets 422 `notice:outdated` or `intent:unavailable` instead of the stored receipt. After a lost acknowledgement, a deploy that bumps the notice text means the buyer is told to re-send, and the new send creates a second case. This breaks "same attempt retrieves the same reference". It is not reproducible today because there is a single notice version, but it will happen on the first notice wording change (F-14). | Reasoning from code order (limiter, key, JSON, honeypot, validate, then FindRequest). A known key with a stale `noticeVersion` returns 422 before the lookup. Suggest a test where the store holds a row and the server's notice version differs. | Look up the key first. If a row exists, compare the fingerprint, which already covers the notice version, and return 200 or 409. Validate only for new keys. | SERVICES §3 replay; C09 |
| QA-2 | Low | `api/request.go` `validTown` | The town rule rejects format characters (Cf), so a Kannada town typed with ZWJ or ZWNJ (U+200D, U+200C), such as "ಕ್‍ಷ", gets 422 `place:format`. Without the joiner it is accepted. C04 says "keep local spelling". | `tests/qa/F-11-qa-request-api.spec.ts` "QA-F11-1" currently FAILS (422, expected 201). The curl equivalent returns `{"errors":{"place":"format"}}`. | Allow U+200C and U+200D after a letter or mark. | C04 |
| QA-3 | Low | `supabase/migrations/20261218000000_create_enquiry_requests.sql` `enquiry_requests_sales_product` | `check (intent = 'help' or product_id = 'embroidery')` passes for a NULL product_id, because the check evaluates to NULL. The DB therefore accepts a price, video or visit request with no product. The migration claims to mirror Go as a backstop. | Throwaway Postgres: inserting `intent='price'` with `product_id` NULL succeeded. | Use `intent = 'help' or product_id is not distinct from 'embroidery'`, or add `product_id is not null`. | Migration header comment |
| QA-4 | Low | `api/request_handler.go` | The 429 versus 422 order is inconsistent. When rate limited, valid, invalid and bad-key sends return 429, but a bad content type, the honeypot and unknown fields still return 415 or 422. A replay with changed valid details returns 409 instead of 429. None of this leaks data. The only effect is that a throttled buyer may see a field error rather than "try later". | Limit 4, then 5 sends: 415, 422 and 422 were returned on the over-limit calls. | Optional: apply the limiter check once, before the body checks, except for a known-key replay. | C13 |

## Fixed since last round (Round 2+ only)
N/A, this is Round 1.

## Notes for the Builder
- Tests: `export PATH=/private/tmp/claude-501/s/860267852908/scratchpad/bin:$PATH; cd web && npx playwright test F-11`. The new file is `tests/qa/F-11-qa-request-api.spec.ts`. On the desktop project it gave 14 passed and 1 failed, and the failure is the intentional QA-2 evidence test. Do not weaken it. Fix the town rule.
- Test "QA-F11-2" only checks that an identical replay returns 200. It is not evidence for QA-1, which needs a Go-level test with a server whose notice version differs.
- Observed and acceptable: field names match case-insensitively (`PHONE` works) and duplicate JSON keys use the last value. A `null` body returns the same 422 as `{}`. A phone sent as a JSON number returns a generic 400 `invalid JSON`. Invalid UTF-8 in a note is stored as U+FFFD. An empty `Idempotency-Key:` header correctly selects v2 and returns 400, so it never falls to legacy.
- Postgres check-violation errors include the whole failing row (phone, town). The store does not log response bodies, so there is no leak today. Keep it that way.
