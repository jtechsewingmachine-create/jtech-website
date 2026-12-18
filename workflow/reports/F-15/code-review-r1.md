# Code Reviewer Report — F-15: Find a shop — Round 1

## Verdict
PASS WITH ISSUES (0 Critical, 0 High, 0 Medium, 2 Low)

## What I checked
- Handoff, D-047/D-049/D-053, CH-003, and the private handoff sections (UX "List, map and no match", acceptance Q04, Q05, M01, M03). Nothing private was copied.
- `web/lib/shops.ts`, `web/app/locations/page.tsx`, the F-15 parts of `enquiry/page.tsx`, `machines/embroidery/page.tsx`, `RouteFocus.tsx`, `layout.tsx`, `routes.ts`, `playwright.config.ts`.
- Build and gates: `npm run verify` passed (build, check-render 0 errors, 0 warnings). `tsc --noEmit` is clean. `go vet ./...` is clean. The F-15 and F-08 Playwright specs passed (79 passed, 10 skipped, 0 failed). `next lint` is not usable with this Next 16 setup (it reads "lint" as a directory), so the linter was not run separately. `verify` covers the project's gates.
- Not checked: visual layout (ui-checker's job) and the Render and Vercel runtime environment.

## Issues
| ID | Severity | Location | Problem | Evidence / repro steps | Suggested fix | Doc reference |
|----|----------|----------|---------|------------------------|---------------|---------------|
| CR-1 | Low | `web/lib/shops.ts:152` vs `web/app/locations/page.tsx:~215` | The two places that decide whether a visit is offered disagree. `ShopCard` shows the visit action only when `l.visit && capabilities.includes("demo")`. `visitSite()` and `firstVisitSite()` check only `l.visit`. A listing with `visit: true` and no `demo` capability gets no card action, but it does open the visit form by URL and the machine page's visit card. | Add a fixture with `visit: true` and `capabilities: ["price"]`. The machine page offers "visit" while its list card does not. | Put the rule in one helper in `shops.ts` (for example `canVisit(l)`) and use it in all three places. | UX "Demo": capabilities are separate and never inferred |
| CR-2 | Low | `web/app/locations/page.tsx` `DirectLinks` (non-sales branch) | When `need` is repair, supplies, home or training, the direct help link is `HELP` with no town. The "none" state keeps the typed town for sales routes but drops it here. | Search "Pune" with need=repair, then click "Ask for help". The town is not carried. | Acceptable for now, because help moves to v2 in F-17. Carry `place` when F-17 lands, and note it in the handoff. | Q05, M03 "Keep the town" |

## Fixed since last round (Round 2+ only)
Not applicable (Round 1).

## Notes for the Builder
- Design match is good. In-app directory, aliases, separate `none`, `failed` and `invalid` states, GET form without JavaScript, no GPS, and no map are all as the LLD says. D-053 and CH-003 cover the deviations: no area picker for repeated place names, no map yet. The map omission is covered by P-13.
- Failed vs none are never collapsed. Fixtures are never read when `VERCEL_ENV=production`. The production-bundle test covers fixture leakage. The embroidery page is dynamic (`ƒ`), so fixtures and visit sites are read at request time, not frozen at build.
- `?place=` and `?site=` are untrusted. They are length-capped, rendered through React, and URL-encoded when put into links. I found no injection path.
- `RouteFocus`: in React Strict Mode (dev only), the `first` ref guard runs the effect twice on mount and may focus `<main>` on the first load. Production is unaffected. This is optional to tidy.
- `lookupShops` re-reads the fixture file on every call, and the embroidery page calls it twice. Fine for the test-only path, since production uses the in-memory list.

## Builder triage (round 1)
- CR-1 (Low): fixed. `isVisitSite()` in `web/lib/shops.ts` is the one rule (active + `visit` + `demo` capability), used by the list, `visitSite` and `firstVisitSite`.
- CR-2 (Low): deferred to F-17. Help requests move to v2 there and will carry the place; logged in POLISH.
