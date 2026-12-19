# Code Reviewer Report — F-19: Owner answers (WhatsApp mock, example photo, schema phone) — Round 1

## Verdict
PASS WITH ISSUES (0 Critical, 0 High, 2 Medium, 3 Low)

## What I checked
- Full diff vs HEAD plus new files (api/notify.go, notify_test.go, WHATSAPP.md, the photo).
- `cd api && go vet ./...` clean; `go test -count=1 ./...` ok; `gofmt -l` clean.
- Goroutine safety, PIN mapping, opt-in rule, logging of personal data, photo alt text and caption.
- Stale references to removed keys (`tags.art`, `StitchArt`, `photoPending`, `artLabel`): none found.
- NOT checked: `npm run verify`, `tsc` and `check:routes` could not run. The local node binary fails to start (missing libsimdjson dylib), so the SEO gates and the web type check are unverified by me. The Builder must confirm `npm run verify` passes. Playwright was not run, as instructed.

## Issues
| ID | Severity | Location | Problem | Evidence / repro steps | Suggested fix | Doc reference |
|----|----------|----------|---------|------------------------|---------------|---------------|
| CR-1 | Medium | `api/notify.go:217-225, 290` (text built at 205-209) | The mock prints the full message text whenever `APP_ENV != "production"` (fail-open). The staff alert text contains the buyer's full phone number (`Customer: +91 ...`) and PIN or town. If Render does not set `APP_ENV=production`, buyers' numbers go to the logs, contradicting the "never the number" comment and the handoff claim. | `showText: os.Getenv("APP_ENV") != "production"`; `staffAlert` Text includes `number`. | Make text logging opt-in (e.g. `WHATSAPP_MOCK_SHOW_TEXT=1`), or have the mock mask the number inside the text. Confirm in the handoff that Render sets APP_ENV. | Handoff "Logs" focus; existing "no personal data" log rule at `request_handler.go:115` |
| CR-2 | Medium | `api/notify.go:52-56`, `request_handler.go:119-127` | The acknowledgement goes to a number the submitter typed, with no ownership check, so someone can make Jtech message a third party. Opt-in is only the form choice. Mitigated by the rate limit (5 per 10 min per IP), and the content is harmless, but this is the Cloud API's classic spam/quality-rating risk. Nothing is sent today (mock), so it is not blocking. | No verification step. | Before enabling the real sender: keep rate limits, add a per-phone limit (the same number twice in a day), and add a consent line on the form. Record it in PENDING/WHATSAPP.md as a go-live condition. | CLAUDE.md content rules, WHATSAPP.md "Going live" |
| CR-3 | Low | `web/lib/messages.ts` (en `photoAlt`, kn `photoAlt`) | The alt text states "12 needles". That is a product spec not in the wireframe plan or owner facts. The photo shows about 12 needle positions, but nobody confirmed the count, and the product page is a "never invent facts" area. | `photoAlt: "Jtech embroidery machine with 12 needles and a touch screen on an arm..."` | Drop the count, or move it to "Awaiting confirmation" until the owner confirms. The rest of the alt (touch screen on an arm, red cloth, peacock, neckline, test patterns) matches the image. | CLAUDE.md content rules; web/CLAUDE.md 14 |
| CR-4 | Low | `api/notify.go:244-258, 277-286` | Template params carry free text (topic, town, shop name) and all templates, including the Kannada and Hindi bodies, are sent with one language code (`en`). Meta rejects params with newlines or long runs of spaces, and a Kannada body under an `en` template may be flagged. The error is logged without a body, so a failure would be hard to diagnose. | Unit tests use a local server only (handoff admits this). | Before go-live: collapse whitespace in params; register the Kannada and Hindi templates under their own language codes and pick the code per template. | WHATSAPP.md step 2 |
| CR-5 | Low | `web/app/machines/embroidery/page.tsx` (doc comment, ~line 17) | The doc-comment line was edited into one very long line. Cosmetic. | | Re-wrap. | |

## Fixed since last round
N/A (Round 1).

## Notes for the Builder
- Goroutine: sound. `row` is a value copy and the shared pointer fields are not mutated after validation. The context is separate with a 10 s timeout. The notification runs only after the 201 write, so replays (200) and concurrent losers send nothing. Unbounded goroutines are bounded in practice by the rate limiter. They are not drained on shutdown, so a message can be lost in a deploy; acceptable on a mock, so note it for go-live.
- PIN mapping checked against India Post zones: Karnataka 56-59, Delhi 11, Haryana 12-13, HP 17, UP/UK 20-28, Rajasthan 30-34, MP 45-48, Chhattisgarh 49, Bihar/Jharkhand 80-85 are all correct. Index access on `pin[0]` is safe because `pinPattern` validates six digits first. Town and PIN are mutually exclusive, so the `else if` is correct.
- Opt-in rule is right: WhatsApp acknowledgement only when `Reply == "wa"`; staff alert always.
- `cloudSender` errors carry no response body or token. Note that `client.Do` errors include the endpoint URL (the phone-number ID, not a secret). Fine.
- The photo: "Example photo" tag, caption ("The Jtech embroidery machine with stitched samples") and note ("An example photo; more photos will follow") are honest and do not over-claim. The photo shows the machine's own "J-tech Japanese Technology" label; that is real, but do not repeat "Japanese" in copy without the owner's confirmation. Metadata is stripped and the file is 104 KB, fine.
- The Organization `telephone` is shown on the request page, so rule 8 holds.
- The `knownModels` fix is correct and the cached-test remark is worth keeping in mind (use `-count=1`).

## Builder triage (2026-12-19)
- CR-1 (Medium): fixed. The text is printed only when `WHATSAPP_MOCK_SHOW_TEXT=on` and `APP_ENV` is not production, and mobile numbers in it are masked (`TestMockTextMasksNumbers`).
- CR-2 (Medium): fixed. The notifier caps acknowledgements at 3 per number per 24 h; staff are still alerted (`TestAckCappedPerNumberButStaffStillAlerted`). The consent line is a go-live step (WHATSAPP.md step 4).
- CR-3 (Low): fixed. "12 needles" was removed from the alt text (en and kn).
- CR-4 (Low): documented as go-live steps in WHATSAPP.md; nothing is sent until then.
- CR-5 (Low): fixed. The comment is wrapped.
