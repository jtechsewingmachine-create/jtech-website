# QA Tester Report — F-12 + F-13: Shell v2, English/Kannada, new home, embroidery page — Round 1

## Verdict
PASS WITH ISSUES (no Critical or High open in the current working tree).
One Critical-class finding (open redirect) and two 500s were reproduced against the first build of this round. The working tree changed while I was testing (`lib/i18n.ts` `safeReturnPath` rewritten, `/language` gained a referer fallback and a Secure cookie flag). I rebuilt and re-ran: those are now fixed and their tests pass. They are listed so the fix is on record and the tests stay as regression guards.

## What I checked
- Happy flow from the handoff (home, embroidery page, #demo, #included, switch to Kannada and back, English-only notice on /machines).
- `/language`: odd `back` values (tab, newline, CRLF, vertical tab, `//`, `/\`, `///`, `/%2F/`, `javascript:`, full URLs, Kannada and euro characters, 5,000 and 100,000 characters, duplicate params), unknown or wrong-case `to`, POST, noindex header, cookie flags.
- Cookie tampering: `lang=xx`, `KN`, `kn%00`, empty, `kn,en`, script string, 3 KB value, 20 KB raw header.
- Switching with JS disabled; back and forward after switching; client-side nav keeps the switch href current; hash on `#demo`.
- Kannada at 320/360/390 px on 7 pages (no horizontal overflow); header controls not clipped at 320 px; 404 in Kannada (real 404, lang kn, English-marked body).
- Keyboard: header tab order and focus indicators, `#demo` and `#included` focus on the heading, repeated same-hash click, "Back to the machine", sticky header not covering the heading.
- No-price rule in Playwright (text, HTML, JSON-LD, itemprop) on home, embroidery and embroidery-work in English and Kannada, plus every JS chunk of the embroidery page. No competitor, rating or warranty wording.
- Enquiry bridge: price and video asks, double-click submit (1 POST), 10 odd query combinations, typed text preserved, Kannada marking.
- Sitemap, noindex on `/embroidery-work`, trailing slash and case variants, no cache mixing between English and Kannada requests.
- Regression: full suite plus `npm run verify` (0 errors).
- Not covered: real Vercel/Render behaviour (Secure cookie over real TLS, real host in `req.url`), real device rendering, screen readers, and Kannada text quality (needs a native speaker, D-045).

## Issues
| ID | Severity | Location | Problem | Evidence / repro steps | Suggested fix | Doc reference |
|----|----------|----------|---------|------------------------|---------------|---------------|
| QA-1 | Critical, **fixed in working tree, verified** | `web/lib/i18n.ts` `safeReturnPath` (old version), `web/app/language/route.ts` | Open redirect. A tab inside `back` passed the `//` check, so `Location` was `/<TAB>/evil.example/x`. Browsers strip tabs, so Chrome went to `http://evil.example/x`. | `GET /language?to=kn&back=%2F%09%2Fevil.example%2Fx` returned 303 with a raw tab in `Location`. Chromium then requested `http://evil.example/x` (`ERR_NAME_NOT_RESOLVED`). Tests QA-1 and QA-1b. | Done: reject control characters and whitespace, then re-parse against the origin. | Handoff "Where I'd look hardest" |
| QA-2 | High, **fixed in working tree, verified** | `web/app/language/route.ts` (old version) | `back` with a newline, CR/LF, vertical tab, non-Latin1 characters (Kannada, euro) returned **500**. `Headers` threw on an invalid `Location`. | `curl -i '/language?to=kn&back=%2F%0A%2Fevil'` gave 500. Same for `%2F%E0%B2%95` and `/machines%E2%82%AC`. A Kannada-path link with unicode would break the switch. 5 tests, all pass now. | Done: all of these fall back to `/`. Consider percent-encoding non-ASCII instead, so the user keeps their page. | none |
| QA-3 | Low | `web/app/enquiry/page.tsx` (`EMBROIDERY_ASKS[rawIntent]`) | Prototype-chain keys count as known intents. `intent=constructor` (also `__proto__`, `toString`, `hasOwnProperty`, `valueOf`) with `product=embroidery` is treated as an embroidery ask. The summary shows "...embroidery machine: . Add your town..." with an empty ask. The intent becomes "Machine enquiry" and the message stays empty. No crash and no injection. | Open `/enquiry?intent=constructor&product=embroidery`. Test QA-3 fails on all 3 projects. | Use `Object.hasOwn(EMBROIDERY_ASKS, rawIntent)` or a `Map`. | handoff: "an unknown intent changes nothing" |
| QA-4 | Medium | `web/app/language/route.ts` `refererPath` | The no-JS referer fallback never matches locally. It compares the Referer host with `new URL(req.url).host`. Next reports `req.url` as `localhost:3100` while the browser and Playwright use `127.0.0.1:3100`. The result is always `/`. Your own test "without back=, it returns to a same-site referer only" fails on all 3 projects. | `curl -i -H 'Referer: http://127.0.0.1:3100/support?a=1' '/language?to=kn'` gives `Location: /`. With `Referer: http://localhost:3100/...` it works. On Vercel the host may match, so I cannot confirm production. | Compare against the `Host` or `x-forwarded-host` header. Or make the test use `localhost`. Either way, make the suite green. | handoff "works without JavaScript" |
| QA-5 | Low | `/language` and any page, Node server limit | An oversized `back` (about 100 KB) or `lang` cookie (about 20 KB) gets **431 from the Node server** before any app code runs. | `curl '/language?to=kn&back=/aaaa...(100k)'` gives 431. This is platform behaviour. A 5,000-character `back` is handled (303 to `/`). | None needed. Noted only. | none |

## Fixed since last round
Round 1. Not applicable. QA-1 and QA-2 were fixed in the tree during the round (see Verdict).

## Notes for the Builder
- Tests: `cd web && npx playwright test ../tests/qa/F-12-qa.spec.ts` gives 189 passed, 2 skipped (WebKit keyboard) and 3 failed on the pre-fix-test run. After a WebKit-noise filter, only QA-3 fails (3 projects).
- Full suite on the current tree (rebuilt): **920 passed, 13 skipped, 6 failed**. The 6 failures are QA-3 (3 projects) and QA-4, your own referer test (3 projects). `npm run verify`: 0 errors, 0 warnings.
- Only `<html lang>` and the h1 are checked together after back/forward. Both stay consistent (the page reloads from the server), so no bug there.
- Everything else I attacked held up: cookie tampering falls back to English, the no-JS switch works, there is no price or Product schema in HTML or chunks in either language, no overflow at 320/360/390 px in Kannada, hash focus works, the sitemap lists the embroidery page and omits `/embroidery-work`, and Kannada and English responses are not mixed.
- The sitemap index lists `http://localhost:3000/...` as its base URL in this test environment. This is probably an environment setting, not a bug. Check `SITE_URL` before deploy.

## Builder triage (round 1)
- QA-1, QA-2: fixed (CR-1 rewrite), verified by QA on the rebuilt tree.
- QA-3 fixed: `Object.hasOwn(EMBROIDERY_ASKS, rawIntent)`.
- QA-4 fixed: Referer host is compared with `x-forwarded-host` ?? `Host`, not `req.url`'s host. The builder's referer test now passes on all 3 projects.
- QA-5: no action (Node's 431 header limit runs before app code; correct behaviour).
- Sitemap base `http://localhost:3000` locally: `SITE_URL` is set on Vercel (pre-existing, unchanged).
