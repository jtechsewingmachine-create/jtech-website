# QA Tester Report — F-19: Owner answers (WhatsApp mock, example photo) — Round 1

## Verdict
PASS WITH ISSUES (0 Critical, 0 High, 1 Medium, 2 Low)

## What I checked
- Go (`api/notify_qa_test.go`, 13 tests): PIN boundaries for every Hindi/Kannada range edge; empty/odd PIN and town pointers; look-alike towns; opt-in (reply=call sends no buyer message); 12 concurrent same-key posts notify once; changed payload with same key sends nothing; refused/replayed sends nothing; per-number cap (3 acks, staff still alerted every time); ack failure still alerts staff; no phone number in logs; mock default and show-text modes mask numbers; `notifierFromEnv` (production disables text, token alone stays mock, both = cloud, staff number digits only); Cloud API payload with Kannada text, slow server honours the context deadline, no token or number in errors; template params with newline/tab from a town.
- Playwright (`tests/qa/F-19-qa.spec.ts`, 14 tests x desktop+mobile = 28): photo present, loaded, non-empty alt in the right language, "Example photo" / Kannada tag on `/`, `/machines`, `/machines/embroidery` with `lang=kn` and en; hero not lazy; no overflow at 320/390/768/1440; one h1 on first screen at 390; stitch illustration gone; webp served, <200 KB, no EXIF/GPS; Organization `telephone` = +916361956388.
- I viewed the photo: the alt text (touch screen on an arm, red cloth, peacock, neckline, test patterns) matches it.
- Not covered: real Meta delivery and templates (no account, and I must not send); live Supabase; WebKit project.

## Issues
| ID | Severity | Location | Problem | Evidence / repro steps | Suggested fix | Doc reference |
|----|----------|----------|---------|------------------------|---------------|---------------|
| QA-1 | Medium | `api/notify.go:53-65` | One 10 s timeout is shared by the buyer ack and the staff alert. If the buyer send hangs (Meta slow), the staff alert runs on an expired context and fails, so nobody picks up the request. | `cd api && go test -count=1 -run TestQAHungBuyerSendDoesNotStarveStaffAlert ./...` fails: log shows `staff alert failed ... context deadline exceeded`. | Send the staff alert first, or give each send its own `context.WithTimeout`. | D-057, WHATSAPP.md (staff alert is the safety net) |
| QA-2 | Low | `api/notify.go:63`, `:58` | Sender errors are logged verbatim. The real `cloudSender` strips the number, but `client.Do` errors (`url.Error`) include the endpoint URL with the phone-number-id; any other sender could echo a number. Test shows `err=boom 919000000001` logged. | `TestQAAckFailureStillAlertsStaffAndLogsNoNumber -v` | Log only a fixed error class, or run errors through `mobileInText` masking. | Handoff "Logs" |
| QA-3 | Low | `api/notify.go:313`, `web` photo | (a) `STAFF_WHATSAPP="12"` is accepted with no length check, so alerts would go to a bogus number silently. (b) The example photo shows the printed text "J-tech Japanese Technology" on the machine head; this is an origin claim not confirmed by the owner (CLAUDE.md: no invented facts). | Test log `NOTE: staff number "12" accepted`; view `/images/embroidery-machine-front.webp`. | (a) require 12 digits, warn otherwise. (b) Owner to confirm, or crop; the "Example photo" tag already softens it. | CLAUDE.md content rules |

## Notes for the Builder
- `TestQAHungBuyerSendDoesNotStarveStaffAlert` is intentionally failing and will fail `go test ./...` until QA-1 is fixed. All other Go tests pass; the full `go test -count=1 ./...` has only that one failure.
- Template params: a town with newline/tab is already normalised by the validator, so Meta's "no newlines in params" rule is safe today.
- Hindi PIN list leaves out Punjab, J&K, Gujarat, Maharashtra etc. as intended; boundaries pass.
- Run: `cd api && go test -count=1 -run TestQA ./...` (12 pass, 1 fail) and `cd web && npx playwright test ../tests/qa/F-19-qa.spec.ts --project=desktop --project=mobile` (28 pass).

## Builder triage (2026-12-19)
- QA-1 (Medium): fixed. Each send gets its own timeout. Builder response: `TestQAHungBuyerSendDoesNotStarveStaffAlert` also had a matching bug. Its "buyer" prefix `91900` matched the staff number `919000000099` too, so the staff send also hung. It now matches the exact buyer number, and it passes with the fix.
- QA-2 (Low): fixed. Sender errors go through `redactErr`, which masks runs of 6 or more digits (phone numbers, Meta phone-number IDs). `TestQAAckFailureStillAlertsStaffAndLogsNoNumber` now asserts that no number reaches the log.
- QA-3 (Low):
  - `STAFF_WHATSAPP` must be 91 plus a 10-digit mobile. Otherwise staff alerts are switched off, with a log line.
  - The physical label "Japanese Technology" in the photo was added to PENDING P-06 for the owner. The site text makes no origin claim.
