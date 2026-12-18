# QA Report — F-18: Release evidence — Round 1

## Verdict
PASS WITH ISSUES (no Critical or High; 2 Low)

## What I checked
Production-like server (3100, no fixtures). Ran `cd web && npx playwright test ../tests/qa/F-18-release.spec.ts ../tests/qa/F-18-qa.spec.ts`: 47 passed, 7 skipped (the builder's sweeps skip on mobile/webkit by design), 0 failed.

My extra tests (`tests/qa/F-18-qa.spec.ts`, 8 tests, all pass in desktop, mobile and webkit):
- Unknown URLs return 404: /nope, bad machine slug, extra path segments, encoded traversal, /kn, missing static file, /machines/demo-model-1.
- /machines/demo-model-2 and -3 return 301 to /machines/traditional, query kept. Both are gone from the sitemap, feed, /machines and /.
- No `TST-` code in 12 pages, 5 feed/robots/sitemap URLs, RSC payloads, or any file under `.next/static` and `.next/server/app`. This covers lazy chunks that the builder's script-only check misses.
- No rupee, Rs, INR or Kannada-rupee text on /, /machines, /machines/embroidery or /embroidery-work in English and Kannada. No price, offers, Offer or aggregateRating in the embroidery JSON-LD, and no price microdata, og:price or product:price. No price in the embroidery feed entry.
- No horizontal overflow at 320 and 360 with 300-character hostile query values and an XSS string, on the 404 page, and on every sitemap URL plus /enquiry/confirmation at 320 in Kannada.
- Reduced motion, in English and Kannada, on 12 routes plus the 404: no running animations after load, scroll and Tab, and no playing video.
- No third-party request in Kannada across all routes plus the 404, and no external host in script, link, img, iframe or video tags in served HTML.

Not covered: real devices, screen readers, a Kannada speaker, and the private-figure scan (outside the repo, and I was told not to read it). I did not run the full suite.

## Issues
| ID | Severity | Location | Problem | Evidence / repro steps | Suggested fix | Doc reference |
|----|----------|----------|---------|------------------------|---------------|---------------|
| QA-1 | Low | `web/app/machines/[slug]` `generateMetadata` | An unknown machine slug returns the correct 404, but the server logs an uncaught error each time: `No route registered for "/machines/does-not-exist". Add it to lib/routes.ts before creating the page.` Anyone can fill the production logs and error monitoring with these. | `curl -i http://127.0.0.1:3100/machines/does-not-exist` returns 404. The Playwright WebServer output shows the stack and a digest. The same happens for `/machines/demo-model-1`. | Call `notFound()` before the route lookup when the slug is unknown. | `web/CLAUDE.md` (404 for unknown URLs) |
| QA-2 | Low | `next.config.ts` redirects | `/machines/demo-model-2/` (trailing slash) takes two hops: 308 to `/machines/demo-model-2`, then 301 to `/machines/traditional`. It does end at the right place. | `curl -sI http://127.0.0.1:3100/machines/demo-model-2/` returns 308 with location `/machines/demo-model-2`. | Optional: add a slash-tolerant source such as `/machines/demo-model-:n(2\|3)/`. | `web/CLAUDE.md` rule 6 |

## Notes for the Builder
- The canonical, og and sitemap URLs show `http://localhost:3000` when no site URL env is set. That is test-env only. Make sure production sets the site URL.
- The C01 test passes for real: the script set is non-empty, and my file-system sweep of all built static files also finds no `TST-`.
- Sitemap URLs sit under `/sitemaps/sitemap/0.xml`. That is the sitemap file itself, not a page, so I excluded XML from the overflow sweep.

## Builder triage (Round 1)
| ID | Decision | What changed |
|----|----------|--------------|
| QA-1 | Fixed | `generateMetadata` in `web/app/machines/[slug]/page.tsx` calls `notFound()` for an unknown slug before the registry lookup, so the server no longer logs an error. This also closes the F-12 POLISH entry. This is a change to finished-feature code, noted in the F-18 handoff. |
| QA-2 | POLISH | Two hops, both permanent, ending at the right page. Next's trailing-slash 308 runs before custom redirects; adding slash variants to `redirects()` is possible but not worth the extra rules now. |
