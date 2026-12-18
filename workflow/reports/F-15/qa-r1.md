# QA Report — F-15: Find a shop — Round 1

## Verdict
PASS WITH ISSUES (no Critical or High; 1 Medium crash, 1 Medium honesty issue, 1 Low).

## What I checked
- Acceptance Q04, Q05, M01, M03 (private acceptance.csv, not copied): each verified by the Builder's spec and re-probed by mine. All behave as written.
- Search states list/match/none/failed/invalid on 3101 (fixtures) and 3100 (zero listings): aliases (Hubli, HUBLI, padded, Kannada name), Kannada digits and spaced PINs, paused listing hidden by town and PIN, injection / emoji / overlong / short PIN rejected with the field error, repeated and array params, unknown `need`, 20k-char query, bad encoding, double-click submit, back/forward, no JS.
- Failed vs none: "Failtown" in any case/spacing gives the failed state, Retry keeps town and need, direct routes remain, never collapses into "none".
- `&place=` prefill: English, Kannada, 300 chars (cut to 55), script injection inert, invalid prefill still validated at submit.
- Visit intent: verified site opens the visit form; paused, non-visit, wrong-case, trailing-space, empty, 500-char, injection and repeated `site` all fall back to the video form with the note; fixture code never works on production-like 3100.
- Embroidery page visit card and local-shops link: absent on 3100, present on 3101.
- Regression: full suite (3 projects) 1301 passed; the only non-F-15 failure, F-14 CR-1 (mobile), passed on rerun (flaky under load).
- Not covered: map (not built, P-13), real shops, real visit site, Render/Supabase failures (no listing API exists; failure is simulated by fixture only).

Run: `cd web && npx playwright test ../tests/qa/F-15-qa.spec.ts` (33 tests x 3 projects). Result: 3 tests (x3 projects) fail on purpose as evidence for QA-1 and QA-2; the rest pass. Passing tests are kept as regression.

## Issues
| ID | Severity | Location | Problem | Evidence / repro steps | Suggested fix | Doc reference |
|----|----------|----------|---------|------------------------|---------------|---------------|
| QA-1 | Medium | `web/lib/shops.ts` `TOWN_ALIASES[fold(...)]` in `standardTown` | A plain-object lookup reaches `Object.prototype`. `?place=constructor` makes `standardTown` return a function, then `fold()` throws `a.normalize is not a function`: `/locations` returns **500** whenever a listing exists (fixtures server). On the zero-listing server it returns 200 but takes the same path (renders a function as the town). Anyone can trigger it with a URL. | `curl -i "http://127.0.0.1:3101/locations?place=constructor"` gives 500; server log `TypeError: a.normalize is not a function`. Tests: "prototype-key town names > place=constructor on 3101", "odd query strings never 500". | Use `new Map` or `Object.hasOwn(TOWN_ALIASES, key)` / `Object.create(null)`. | Handoff "Where I'd look hardest": lookupShops alias fold |
| QA-2 | Medium | `web/lib/shops.ts` `lookupShops`, `web/app/locations/page.tsx` `none` case | A town search combined with a `need` filter says "No confirmed shop here yet" even when the town has confirmed shops that just lack that capability. `?place=Hubli&need=repair` (Hubballi has two shops) is told no shop exists in the town and is sent to a price/help route. Misleading about a fact the data contradicts. | Open `http://127.0.0.1:3101/locations?place=Hubli&need=repair`. Expected a "no shop for repair in Hubballi" wording (or listing the town's other shops); got the generic none heading. Test: "need filter with a town". | Distinguish "town has shops, none for this need" from "no shop in town": a different title, and offer to show all shops in the town. | UX "List, map and no match" (separate capabilities; do not fabricate); M03 |
| QA-3 | Low | `web/app/locations/page.tsx` none state with an alias | The typed town is shown standardised ("Bangalore" shows as "You searched: Bengaluru"), and `&place=` carries "Bengaluru", not what the visitor typed. Acceptable, but the visitor's own spelling is lost in the request text. | `/locations?place=Bangalore` on 3100. | Optional: keep the typed form in the request, show the standard form beside it. | Q05 (town survives) |

## Notes for the Builder
- WebKit shows "Fetch API cannot load ... due to access control checks" page errors for aborted RSC prefetches on rapid navigation. That is engine noise, not an app bug; my spec ignores it.
- No leak found: no stack traces in responses, reflected input is escaped, `site` and `place` are length-capped.
- Mobile 320 px and Kannada were covered by your own spec; I did not duplicate them.

## Builder triage (round 1)
- QA-1 (Medium): fixed. Town aliases are a `Map`, so "constructor", "__proto__" and similar return 200 on both servers. QA's tests pass.
- QA-2 (Medium): fixed. The `none` result carries `inTown`. A town with shops but none for this need shows "No confirmed shop here offers this yet" and a link to see the town's shops. QA's test passes; my spec asserts the new heading and link.
- QA-3 (Low): fixed. The status line and the request pre-fill keep the visitor's own spelling ("Bangalore", "Hubli"). Aliases are used only for matching, and the cards show each listing's own town.
- Regression note (F-14 CR-1 on mobile, flaky under load): it passes alone. Already logged in POLISH alongside the other load-flaky tests.
