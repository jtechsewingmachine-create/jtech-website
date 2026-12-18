# Handoff — F-11: Request API v2

## Summary
Server side of the handoff's guest requests (delivered price, video demo, Hubballi visit, other help), built before any UI so every later slice posts to a real endpoint. A POST to `/api/enquiries` carrying an `Idempotency-Key` header uses the new contract: validated, normalised, stored once in a new table, and answered with a minimal receipt (random public reference). Resending the same key and payload returns the same receipt; the same key with changed details is refused. Without the header the legacy form contract works exactly as before.

## Docs this implements
- Private handoff v1.0 (outside the repo, D-042): `02-Build/SERVICES.md` §2 records, §3 contract (submission body, "What actually happens when Send is tapped", failure table), §4 case states; `02-Build/acceptance.csv` C03, C04, C07–C11, C13; `01-Decisions/DECISIONS.md` D03, D04, D05, D06, D12, production clarifications 2–3.
- Project decisions: D-042 (handoff adopted), D-044 (staff work list = protected table), D-046 (v2 beside legacy), D-039 (no notifications yet).
- Coding rules: root `CLAUDE.md` content rules; `workflow/ENGINEERING.md` HLD (business rules in Go, Next is a thin proxy); D-032/D-034 (REST to Supabase, proxy secret).

## Files changed
- `api/request.go` — new: v2 types, `validateRequest` (stable error codes), Kannada-digit and +91 normalisation, town rule from the reviewed preview, key hash, payload fingerprint, reference generator.
- `api/request_handler.go` — new: `createRequest` (limiter → key check → strict JSON with unknown fields refused → honeypot → validation → replay lookup → insert with unique key → 201/200/409/422/429/503).
- `api/store.go` — `RequestStore` interface; Supabase implementation (insert, unique-violation mapping by constraint name, lookup by key hash); in-memory implementation with failure injection for tests; `memoryStore` embeds it.
- `api/main.go` — `server` gains `requests` and `visitEnabled` (`VISIT_REQUESTS=on`); v2 dispatch when the header is present.
- `api/main_test.go` — test server wires the request store.
- `api/request_test.go` — new: 15 test functions (validation table of 29 cases, normalisation, concurrency, replay/conflict, failure before commit, lost acknowledgement, lookup failure, rate limit keeps recovery, proxy secret, fingerprint, Supabase store against a fake PostgREST).
- `api/.env.example` — documents `VISIT_REQUESTS=off`.
- `supabase/migrations/20261218000000_create_enquiry_requests.sql` — new additive table `public.enquiry_requests` with CHECK constraints mirroring Go, named unique constraints, staff register columns, RLS on / no browser privileges, 90-day cron. **Not applied to the live project.**
- `web/app/api/enquiries/route.ts` — forwards `Idempotency-Key` to the API.
- `tests/qa/F-11-request-api.spec.ts` — new: v2 through the real proxy and Go API.
- `workflow/FEATURES.md`, `DECISIONS.md` (D-042…D-047), `ENGINEERING.md` (inputs, route map, CH-002).

## How to run it
- Node on this machine needs a shim (Homebrew simdjson mismatch): `export PATH=/private/tmp/claude-501/s/860267852908/scratchpad/bin:$PATH` (or `brew upgrade node`).
- `cd api && go test -race ./...` · `cd web && npm run verify && npx playwright test F-11`
- Manual: `cd api && go run .` then
  `curl -s -XPOST localhost:8080/api/enquiries -H 'Content-Type: application/json' -H 'Idempotency-Key: k_AAAAAAAAAAAAAAAAAAAAAA' -d '{"intent":"price","productId":"embroidery","locale":"en-IN","place":{"town":"Pune"},"phone":"9000000001","reply":"wa","recipient":{"type":"jtech"},"noticeVersion":"response-en-v1"}'`
  → 201 `{"reference":"JT-….","state":"received","recipient":"jtech","reply":"wa"}`; same command again → 200, same reference.

## Happy flow
1. Page (F-14) generates one random key per reviewed draft and POSTs the body with it.
2. API validates, stores one row (`status = received`), returns 201 with the reference.
3. Connection drops after commit → page resends the identical body and key → 200 with the same reference; no second row.
4. Staff open `enquiry_requests` in the Supabase dashboard, filter `status = received`, set assignee/status (D-044).

## Pages / screens touched (for ui-checker)
- None. API and data only.

## API / data changes
- `POST /api/enquiries` + `Idempotency-Key` (20–128 chars `[A-Za-z0-9_-]`): body `{intent, productId?, variant?, locale, place:{town}|{pin}, phone, reply, recipient:{type}, introduction?:{source,nameOrCode}, topic?, note?, noticeVersion, website?}`.
  - 201 new receipt · 200 identical replay · 409 `attempt_conflict` · 422 `{errors:{field:code}}` · 429 (but a known key still gets its 200 receipt) · 400 bad key/JSON · 413 · 415 · 403 without proxy secret · 503 `could_not_confirm` (page must replay before offering anything else).
  - Codes: place required|format · phone required|format · reply required|invalid · intent invalid|unavailable · product required|invalid · variant invalid · locale invalid · notice outdated · recipient invalid|unavailable · shopShare invalid · introduction format · topic required|invalid · note invalid|format|too_long · request unexpected_field|rejected.
  - Rules: price/video/visit need `productId = embroidery`; visit needs `VISIT_REQUESTS=on`; `named_shop` always `unavailable` (F-16); topic/note only on `help`; v2 phone = Indian mobile (6–9), legacy keeps D-027.
- Table `public.enquiry_requests` (see migration). Key stored only as `sha256("idem\0"+key)`; fingerprint = `sha256("fp\0"+key+"\0"+canonical JSON of the cleaned request)`.

## Known limitations
- Migration not applied to Supabase (blocked without the owner's explicit go-ahead). Deploying this API before applying it leaves legacy working and makes v2 answer 503; no page uses v2 yet.
- No notifications to staff (D-039); no staff page (D-044). Launch dependency.
- No Unicode NFC normalisation of town names (standard library only); the town is stored as typed apart from trimmed/collapsed spaces.
- Notice versions are placeholders until F-14 writes the actual reply notice text in both languages.
- Rate limiter is per instance and in memory (unchanged shortcut from F-07).

## Where I'd look hardest
- `createRequest` ordering: limiter vs replay vs validation; the duplicate-key race path; 503 vs 200 when the lookup or the insert fails.
- Whether the fingerprint covers exactly the fields that should make a resend "the same request".
- PostgREST 409 parsing by constraint name (`enquiry_requests_idem_key_unique`, `enquiry_requests_reference_unique`), and that no response or log can echo a phone or town.
- Migration constraints vs Go rules (e.g. town rule is only length in SQL; the DB is a backstop, Go is authoritative).

## Review round 1 — fixes (2026-12-18)
Reports: `workflow/reports/F-11/code-review-r1.md`, `workflow/reports/F-11/qa-r1.md`. 0 Critical, 0 High; all Medium and Low fixed, so no round 2 is needed.
- CR-1 / QA-1 (Medium): the key is now looked up **before** validation. The fingerprint covers the decoded body as sent (not the cleaned one), so a resend gets its stored receipt even after the notice wording or the visit switch changes. Test: `TestRequestReplayAfterRulesChange`.
- QA-2 (Low): town rule allows ZWNJ/ZWJ (U+200C/U+200D) after a letter (Kannada spelling). Test: `TestRequestTownWithJoiners` and QA's `QA-F11-1`.
- QA-4 (Low): while throttled every refusal before the lookup is a plain 429. Test: `TestRequestThrottledRefusalsAre429`. A changed replay with a known key still answers 409 (only the key holder can learn that).
- CR-2 / QA-3 (Low): `enquiry_requests_sales_product` uses `is not distinct from`, so a NULL product no longer slips through. Re-checked in a throwaway local Postgres.
- CR-3 (Low): the race path logs why it returns 503 (`errors.Join`), never `<nil>`.
- CR-4 (Low): checked type assertion with `log.Fatal` in `main.go`. The unknown-field match on the message text stays (encoding/json has no typed error); a test pins it.
- Gates after fixes: `go vet` clean, `go test -race -count=1` ok, `npm run verify` 0 errors, Playwright 680 passed / 16 skipped.
