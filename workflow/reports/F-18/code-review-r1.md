# Code Reviewer Report — F-18: Release evidence — Round 1

## Verdict
PASS WITH ISSUES
(0 Critical, 0 High, 3 Medium, 3 Low. No product code changed.)

## What I checked
- Read the handoff and `tests/qa/F-18-release.spec.ts` in full, plus the `git diff HEAD` (only `workflow/FEATURES.md` changed apart from new files).
- Ran `cd web && npx playwright test ../tests/qa/F-18-release.spec.ts`: 21 passed, 6 skipped (the viewport and zoom tests skip on mobile and webkit by design). No flakiness seen in one run.
- Confirmed the selectors exist (`.route-grid`, `.help-tasks` in `app/support/page.tsx` and `globals.css`), the `visitOff` message text in `lib/messages.ts:143`, and that `lang=kn` cookie renders `<html lang="kn">` on the production-like server.
- Did not run `npm run verify` (no product or script change). I did not read dev_ref or the private return folder, as instructed. No private figures appear in the spec.
- The `tests/qa/F-18-qa.spec.ts` file is untracked and belongs to QA; not reviewed here.

## Issues
| ID | Severity | Location | Problem | Evidence / repro steps | Suggested fix | Doc reference |
|----|----------|----------|---------|------------------------|---------------|---------------|
| CR-1 | Medium | `tests/qa/F-18-release.spec.ts:37-44` | The Kannada half of U01 never asserts that Kannada rendered. If the cookie name, domain or `url` handling regressed, the `kn` test would silently re-run the English sweep and still pass, so the evidence for "both languages" could be false. | `kn()` only adds a cookie. Nothing checks `html[lang]`. (It works today: `curl -H 'Cookie: lang=kn'` returns `<html lang="kn">`.) | Inside the route loop (or once per width) add `await expect(page.locator("html")).toHaveAttribute("lang", lang)`. | Handoff U01 (both languages) |
| CR-2 | Medium | `tests/qa/F-18-release.spec.ts:87-96` | The reduced-motion check can pass vacuously. `getAnimations()` is read right after `goto` resolves, with no control showing the same pages animate without the preference, and no interaction (hover, menu open, scroll reveal) that would start a transition. A page with no load-time animation passes this test whether or not it honours `prefers-reduced-motion`. | No `reducedMotion: "no-preference"` comparison; the assertion is `running === 0` only. | Either add a control context that shows at least one running animation or transition on a known element, or reword the claim and the register entry to "no animation running at load" and keep the CSS-level check (`@media (prefers-reduced-motion)` rules) as separate evidence. | Handoff U07 |
| CR-3 | Medium | `tests/qa/F-18-release.spec.ts:138-139` | The JSON-LD price check passes with zero blocks. The handoff says the loop "runs over real blocks", but nothing asserts `ld.length > 0`. If the structured data were dropped, the check would still go green. | `for (const block of ld)` over a possibly empty array. | Add `expect(ld.length).toBeGreaterThan(0)` before the loop, and ideally assert that one block is the Product/WebPage type expected on that route. | Handoff D01, C01/R05 |
| CR-4 | Low | `tests/qa/F-18-release.spec.ts:48-60` | The 200% zoom test claims "main action reachable" but only checks no overflow and that `main h1` is visible. `toBeInViewport` after `scrollIntoViewIfNeeded` is nearly always true. The comment about "reachable by keyboard" is not tested (no Tab). | Lines 56-60. | Rename to what it proves, or focus the button via keyboard and assert `toBeFocused`. | Handoff U01 |
| CR-5 | Low | `tests/qa/F-18-release.spec.ts:98-109` | The Back test says "and choice the visitor left" but no choice or form state is made or checked; it only checks URL history. The final regex `new RegExp(`${BASE}/?$`)` leaves `.` unescaped (harmless). | Lines 98-108. | Reword the title, or add a real choice (for example a selected option on the enquiry form) and assert it is kept after Back. | Handoff U07 |
| CR-6 | Low | `tests/qa/F-18-release.spec.ts:77-85` | The third-party check listens on one page and ignores `ws:`/`data:` and anything that fails before the request event. Fine for HTTP hosts. Also `u.host !== "127.0.0.1:3100"` hard-codes the port instead of using the config's base URL. | Lines 79-83. | Derive the host from `new URL(BASE).host`. Optional. | Handoff U04 |

## Fixed since last round (Round 2+ only)
Not applicable (Round 1).

## Notes for the Builder
- The C01 script check is sound: it asserts at least one script was fetched, and the `TST-` pattern is anchored to a word boundary and a following character. The limit that lazy chunks are covered only by the private scan is stated honestly in the handoff.
- U04 "action visible" is scoped to `main` and the selector list includes `.machine-card`, `.route-grid a`, `.help-tasks a`, `a.btn`. It only needs the first match to be visible, so a route whose only match is a decorative button would pass. It is acceptable for a release smoke check.
- U01 duplicates some responsive coverage in earlier feature specs, but the 14-route by 5-width by 2-language sweep is new evidence and ran in about 4 seconds, so there is little flakiness risk.
- Honesty of the register claims: U01 (widths) and C01/R05 (public half) are fairly evidenced once CR-1 and CR-3 are fixed. U04 is fairly evidenced. U07 is the weakest (CR-2, CR-5), so describe it as "partial" in the private register until fixed.

## Builder triage (Round 1)
| ID | Decision | What changed |
|----|----------|--------------|
| CR-1 | Fixed | The U01 sweep asserts `<html lang>` equals the language under test on every route. |
| CR-2 | Fixed | The check runs with and without the preference: nothing animates on load in either case (rule 15). The control: a machine card lifts on hover without the preference (transform not `none`) and stays still with it. Mobile skips this, because hover needs a pointer. |
| CR-3 | Fixed | Asserts at least one JSON-LD block before the price loop. |
| CR-4 | Fixed | The zoom test now tabs until "Check my request" has focus, then checks that it is in the viewport. |
| CR-5 | Fixed | Renamed. After Back, the page's own link is visible and usable again. |
| CR-6 | Fixed | The host comes from `BASE`, and the listener is on the browser context. |
