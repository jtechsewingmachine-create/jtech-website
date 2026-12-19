# Code review F-20, Round 1

Verdict: PASS (0 Critical, 0 High, 2 Medium, 1 Low)

Build/gates: could not run. `node` fails to start in this environment (dyld: missing libsimdjson.33.dylib), so `npm run verify` and `tsc` did not run for the reviewer. The handoff reports verify at 0 errors. Builder should re-run verify after `brew reinstall simdjson` or similar. Playwright not run, as instructed.

## Code
Matches the handoff. `focusField` is correct: it falls back to the plain `#id` link when the element is missing, finds the legend for fieldset-grouped fields, and focuses with `preventScroll`. All `FIELD_ID` targets are real focusable inputs. `scroll-padding-top` exists (globals.css:44), so the sticky header is cleared. `data-ready={hydrated || undefined}` is correct. The selected-option CSS uses existing tokens. favicon.ico is a valid 16/32 ICO (`file` reports 3 icons). The new spec checks real behaviour, not just rendering. No debug logs, no gate scripts touched, no secrets.

## Issues

| ID | Sev | Where | Problem | Fix |
|----|-----|-------|---------|-----|
| CR-1 | Medium | workflow/STATUS.md section 2, row "WhatsApp alert to staff" ("Written for every request and logged"); same claim in workflow/PENDING.md P-04 | Inaccurate. api/notify.go:66 sends/logs a staff alert only `if n.staffTo != ""`, i.e. only when `STAFF_WHATSAPP` is set (api/notify_test.go:130 confirms "no STAFF_WHATSAPP: ack only"). Today nothing is composed or logged for staff. The owner relies on this page. | Say "Not composed until a staff number is set (step B); then written to the log, not sent." Correct P-04's Meanwhile text too. |
| CR-2 | Medium | workflow/STATUS.md section 2, row "Hubballi visit requests" -> "Step G" | Wrong cross-reference. Step G is photos and machine facts; visit questions (P-12) are in step H. Owner could chase the wrong step. | Change to "Step H". |
| CR-3 | Low | workflow/STATUS.md row "WhatsApp automatic reply" | Slightly overstated: "written for every request where the buyer chose WhatsApp" omits the per-number limit (3 per 24h, notify.go:62,77) and the language fallbacks (known Karnataka town, site language). Not misleading enough to block. | Optionally add "(max 3 per number per day)". |

## Accuracy check of STATUS.md vs PENDING.md / FEATURES.md
- Steps A-I map to P-05, P-04, P-09, P-18/19, P-10, P-06/15, P-11..17, F-10 correctly, other than CR-2.
- "About 1,750 checks" is consistent with the handoff (1738 passed).
- F-20 is `in-progress` in FEATURES.md, which is correct for now; mark it done at close.
- POLISH.md removals (F-06 QA, F-15 CR-2) are justified by F-15/F-17 history.

## Notes for the Builder
- `focusField` import in EnquiryForm.tsx sits between React and next imports; harmless.
- Handoff asks ui-checker to re-verify F-06 UI-1, F-06 UI-4 and F-14 UI. POLISH.md still lists them, which is right until they are checked.

## Builder triage (2026-12-19)
- CR-1 (Medium): fixed in STATUS.md and PENDING P-04. The staff alert is off until `STAFF_WHATSAPP` is set.
- CR-2 (Medium): fixed. Hubballi visits now point to step H.
- CR-3 (Low): fixed. The WhatsApp row mentions the limit of 3 per number per day.
