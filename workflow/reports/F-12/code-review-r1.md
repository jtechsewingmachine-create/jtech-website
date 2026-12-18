# Code review F-12 + F-13, Round 1

Verdict: FAIL (1 High, 2 Medium, 2 Low). `npm run verify`: 0 errors, builds clean.

## Issues
| ID | Severity | Where | Problem | Fix |
|----|----------|-------|---------|-----|
| CR-1 | High | web/lib/i18n.ts safeReturnPath (l.34-36), web/app/language/route.ts | Open redirect. `/language?to=kn&back=%2F%09%2Fevil.com` passes the check (starts with "/", not "//" or "/\"). The raw tab goes into the Location header (I confirmed `new Headers({Location:"/\t/evil.com"})` accepts it). Browsers strip tab/newline when parsing Location, so it resolves to `//evil.com` (`new URL("/\t/evil.com","https://a.com/")` gives `https://evil.com/`). `%0A` instead makes `Headers` throw, which is an unhandled 500. Breaks the "same-site path only" claim (D-045, handoff focus). | Reject any control character or whitespace (`/[\u0000-\u001f\u007f\s]/`) and any backslash. Better: resolve with `new URL(raw, "https://x.invalid")`, require origin to match, and return only pathname+search+hash. Wrap in try/catch and fall back to "/". Add a Playwright/unit test for `%09`, `%0A`, `%5C`, `/%2F`. |
| CR-2 | Medium | web/app/language/route.ts:19 | Cookie has no `Secure` on the https site. Not HttpOnly is fine (no secret), but add `Secure` when the request is https. | Append `; Secure` if `url.protocol === "https:"` (or `x-forwarded-proto`). |
| CR-3 | Medium | web/app/layout.tsx:44-47 (fallbackSwitch) | Suspense fallback hard-codes `back=%2F`, so if the fallback is ever the one that is clicked (before hydration/JS off with streaming) the visitor is sent home instead of staying on the page. It also lacks `hrefLang`/`lang` that the real link has, so server and client markup differ. Handoff says they should match. | Make the fallback consistent (add `lang`/`hrefLang`), or compute back from a header-derived path; at minimum document it. |
| CR-4 | Low | web/app/enquiry/page.tsx:15-20,41-46 (D-049 bridge) | Bridge text is English-only inside EnglishOnly, acceptable, but `product` param is only checked for the literal "embroidery" and `intent` is shared with legacy intents; fine. The pre-written message ends with a colon that the visitor must complete, and the form does not focus the message field, so users may submit the colon-only text. | Make F-14 remove it as planned; optionally focus the textarea. |
| CR-5 | Low | web/app/not-found.tsx | JSX inside `<EnglishOnly>` is not re-indented (diff shows `<article>` at old indent). Cosmetic, formatting only. | Run formatter. |

## Checked and fine
- lang attributes: `<html lang={locale}>`, EnglishOnly wraps untranslated content with `lang="en"`; switch link has `lang`/`hrefLang` of target.
- /language sends 303, `no-store`, `X-Robots-Tag: noindex`; unknown `to` sets no cookie; cookie value limited by `isLocale`.
- Registry: `/machines/embroidery` (indexable, child of /machines, breadcrumb schema only, no Product/Offer) and `/embroidery-work` (noindex, utility). No price text or schema on the new pages; check-render passes.
- Deleted video/poster files have no remaining references (build passes).
- Embroidery page anchors `#demo`, `#included` use FocusOnHash; hash links target real ids.

## Notes for the Builder
- Every page is dynamic because of the cookie (already in POLISH).
- I could not run the Playwright suite or a dead-CSS scan reliably; the handoff reports 721 passed. Worth a quick manual unused-class check on globals.css.

## Builder triage (round 1)
- CR-1 fixed: `safeReturnPath` rejects control characters, whitespace and backslashes, then parses with `new URL` against a fixed origin and keeps only path, query and hash; oversized values return "/". Tests for `%09`, `%0A`, `\`, `/%2F`, 600 chars.
- CR-2 fixed: `Secure` added when the request is https (`x-forwarded-proto` on Vercel). Test.
- CR-3 fixed: shared `LanguageLink` renders both the client switch and the server fallback; the fallback has no `back` and `/language` returns to a same-host Referer (Host header, see QA-4). Test.
- CR-4 fixed: the pre-written price message is a full sentence.
- CR-5 fixed: re-indented.
