# Handoff — F-15: Find a shop

## Summary
`/locations` is now "Find a Jtech shop near you" (English and Kannada).
- **List first:** a town/PIN search and a "What do you need?" filter. The search is a plain GET form: no GPS, works without JavaScript, and the search stays in the URL.
- **Data source:** a server-only directory (`web/lib/shops.ts`). In production it has **zero** approved listings (owner data pending, P-11), so the page says "No shops are listed yet" and offers the direct price and video requests.
- **Search results**, each a distinct state:
  - shops found: `match`;
  - a valid town/PIN with no shop: `none`, "No confirmed shop here yet", with direct price / video / Change town;
  - the list could not load: `failed`, with retry and direct routes;
  - an invalid entry: `invalid`, an error tied to the field.
- **Town aliases:** "Hubli" and a few others map to one standard name (Hubballi).
- **Town carried forward:** the typed town is carried into the request (`&place=`) and pre-fills "Town, village or PIN code".
- **Visits:** `intent=visit` works only for a listing marked as a verified visit site (`visit: true`). It shows "Ask to see the machine in person" with a "Where" row, and the receipt says to wait for a confirmed time before travelling. Without such a site, the visit link shows the video form with a note.
- **Machine page:** the visit card and a "see confirmed local shops" link appear only when that data exists.
- **Fictional locations:** removed (D-047).
- **Also added:** `RouteFocus`. After a client-side page change, focus moves to `<main>`, so the next Tab starts at the top of the new page (Chromium sometimes sent it to the footer; this broke the F-08 keyboard journey).

## Docs this implements
- Handoff (private): `02-Build/UX-AND-ROUTES.md` §"List, map and no match", §"Price, demo and contact" (Demo, visit); `02-Build/SERVICES.md` §2 Location, §3 `GET /api/locations`; acceptance Q04, Q05, M01, M03.
- Repo: `workflow/FEATURES.md` F-15; D-047, D-049, D-053; `workflow/ENGINEERING.md` CH-003.

## Files changed
- `web/lib/shops.ts` (new):
  - Listing type, capabilities, the empty `APPROVED` list and town aliases;
  - `lookupShops(query, need)` returns `list | invalid | match | none | failed`;
  - `visitSite(code)` and `firstVisitSite()`;
  - fixtures through `SHOP_FIXTURES`, which is ignored on Vercel production.
- `web/app/locations/page.tsx`: rewritten (server component; search form, results states, shop cards, direct routes).
- `web/app/locations/layout.tsx`, `web/lib/locations.ts`: deleted (fictional data; the English-only marking is no longer needed).
- `web/app/enquiry/page.tsx`: `&place=` prefill; `intent=visit&site=` with a verified site, or the video form plus a note.
- `web/components/RequestComposer.tsx`: `initialPlace` and `where` props (a "Where" row on review).
- `web/lib/request.ts`: `SalesIntent` gains `visit`.
- `web/app/machines/embroidery/page.tsx`: data-driven visit card and local-shops link.
- `web/components/RouteFocus.tsx` (new), `web/app/layout.tsx`: focus moves to main on route change.
- `web/lib/messages.ts`: `shops` block (en/kn); `req` visit strings, `where`, `visitOff`; `emb.visit.openText/cta`, `emb.shopsLink`.
- `web/lib/routes.ts`: `/locations` row (title, description, targetQuery "jtech shop near me"; still `noindex`).
- `web/app/globals.css`: Find a shop styles.
- `web/playwright.config.ts`: second server pair (Next 3101 with fixtures, API 8091 with visits on).
- Tests:
  - new `tests/fixtures/shops.json` and `tests/qa/F-15-find-a-shop.spec.ts`;
  - fictional-location tests retired in `F-06-support-locations.spec.ts` and `F-06-qa.spec.ts`;
  - `/locations` dropped from the "pages without Kannada" list in `F-12-F-13-shell-home-embroidery.spec.ts`.

## How to run it
```
cd web && npx playwright test ../tests/qa/F-15-find-a-shop.spec.ts
# manual, production-like (no shops):  npx next start -p 3201
# manual, with fixtures:                 SHOP_FIXTURES=../tests/fixtures/shops.json npx next start -p 3200
```

## Happy flows
1. **No shops (production):**
   1. Header "Find a shop" opens `/locations`, which shows "No shops are listed yet" with "Ask Jtech for a price" / "Ask for a video demo".
   2. Search "Pune" shows "You searched: Pune" and "No confirmed shop here yet".
   3. "Ask Jtech for a price" opens the request form with the town Pune filled in.
2. **With fixtures:**
   1. `/locations` lists 3 cards (the paused one is hidden).
   2. "Hubli" shows 2 shops in Hubballi.
   3. On "Fixture Demo Site", "Ask to visit" leads to the visit form, then review ("Visit to see the machine", "Where: Fixture Demo Site…"), then the receipt "Please wait for a confirmed time before travelling".
3. **Failed lookup:** "Failtown" (fixtures) shows "We couldn't load the shop list" with "Try again".

## Pages / screens touched (for ui-checker)
- `/locations` in the list, none, invalid and failed states, with and without listings (port 3101 has fixtures), at 320/390/768/1440, English and Kannada.
- `/enquiry?intent=visit&product=embroidery&site=TST-HUB` (fixtures) and `...&site=ANY` (video form with a note).
- `/machines/embroidery` `#demo` with and without a visit site.

## API / data changes
- No Go, schema or proxy change. The visit intent was already in the API, behind `VISIT_REQUESTS`.
- New env var `SHOP_FIXTURES` (tests only; ignored when `VERCEL_ENV=production`).
- Nothing about a search is logged or stored.

## Known limitations
- No real shops (P-11), no visit site (P-12), no map (P-13).
- Repeated place names (two towns with one name) are not disambiguated: there is no place list to choose from (D-053).
- Shop card help actions go to the legacy support enquiry until F-17 moves help requests to v2.
- Named-shop requests ("A local shop" replies) are F-16. In F-15 every request goes to Jtech.
- **Commit:** F-14 and F-15 share files (messages, CSS, enquiry page, composer), so they are committed together.

## Where I'd look hardest
- **`lookupShops`:** `parsePlace` reuse, the alias fold for Kannada, and the PIN vs town branch.
- **Paused and inactive listings:** never shown, never usable for a visit.
- **`?place=` prefill:** untrusted. It is trimmed to 55 and only fills the field; validation still applies, and it can't be restored over a draft.
- **Failed vs none:** the two states must never collapse into one.
- **`RouteFocus`:** it must not steal focus from in-page focus logic: hash links (FocusOnHash), the request composer, and the language switch return.
- **Fixture leakage:** fixture names and codes must never appear in the production build (there is a test for this).

## Review rounds
Round 1 found no Critical or High issues, so no round 2 was needed. Reports and triage are in `workflow/reports/F-15/`.
- **Code review (2 Low):**
  - CR-1 fixed: one `isVisitSite()` rule.
  - CR-2 deferred to F-17: help links will carry the town (POLISH).
- **QA (2 Medium, 1 Low):** all fixed.
  - QA-1: aliases are a `Map`, so prototype-key towns no longer crash.
  - QA-2: "No confirmed shop here offers this yet" plus a link to the town's shops when the town has shops for other needs.
  - QA-3: the visitor's own spelling is shown and carried into the request.
  - QA's spec is `tests/qa/F-15-qa.spec.ts`.
- **UI (3 Medium, 4 Low):**
  - Fixed: the invalid state shows its error once; results use one width; card actions are one primary button plus outline buttons named by capability; "Where" gets a full-width row on phones; neutral note style; the visit card title comes from the site's town.
  - UI-6: owner data (Kannada town names, P-11).
  - UI-5: the desktop gap is the F-14 layout (POLISH).
