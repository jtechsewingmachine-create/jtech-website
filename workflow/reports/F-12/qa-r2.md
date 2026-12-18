# QA report F-12 + F-13, Round 2

Verdict: **PASS**. 0 Critical, 0 High, 0 Medium, 0 Low open.

## Round-1 issues
| ID | Status | Evidence |
|---|---|---|
| QA-1 open redirect (tab in `back`) | Fixed | Tests QA-1 and QA-1b pass on desktop, mobile, webkit |
| QA-2 500 on newline/CR/non-Latin1 `back` | Fixed | All 5 tests pass |
| QA-3 prototype-chain `intent` | Fixed | QA-3 test passes on all 3 projects |
| QA-4 referer fallback host | Fixed | Builder's referer test passes on all 3 projects |

## Regression
- `cd web && npx playwright test`: 925 passed, 13 skipped, 1 failed. The failure was F-04-F-05-qa "two tabs: each tab keeps its own context" on desktop, a 30 s timeout under load. It passed 3/3 on re-run alone, so I count it as a flaky test, not a regression. It is unrelated to F-12.
- Not re-verified by hand: the Secure cookie over https (no https locally) and the x-forwarded-host path on Vercel. The tests cover the Host header only.
- UI changes (tags, footer/header responsive, Kannada weight) caused no failures in the layout, keyboard or a11y tests.

## Run
`cd web && npx playwright test ../tests/qa/F-12-qa.spec.ts`

No new tests were needed.
