# Handoff — F-18: Release evidence

## Summary
F-18 runs the handoff's acceptance register against the finished local build (F-11 … F-17) and adds the release checks that the feature specs did not cover:
- widths and zoom in both languages;
- blocked media and fonts;
- no third-party requests;
- reduced motion, browser Back and a switched-off feature link;
- no fixture codes or embroidery price in served pages and scripts.

The register, screenshots, private-material scan and return report live in the owner's private return folder, outside this public repo. The handoff requires that private figures never enter the repo, so the scan's token list stays there too.

One product fix came from review: `web/app/machines/[slug]/page.tsx` (QA-1).

## Docs this implements
- Handoff `02-Build/QUALITY-AND-RELEASE.md`: "Run the acceptance register", "Phone and language checks", "Release and rollback drill".
- Handoff `02-Build/acceptance.csv`: rows U01, U04, U07, C01 and R05 (public half).
- `workflow/FEATURES.md` F-18.

## Files changed
- `tests/qa/F-18-release.spec.ts`: new. Covers:
  - U01: 320/360/390/768/1440 in English and Kannada over 14 routes, plus 640px for 200% zoom;
  - U04: images, media and fonts blocked, and no foreign hosts;
  - U07: reduced motion, Back, and the switched-off visit link;
  - C01/R05: no `TST-` code in any served page or its `/_next/static` scripts, and no embroidery price in the text or JSON-LD.
- `tests/qa/F-18-qa.spec.ts`: new, from qa-tester:
  - 404s;
  - the retired-slug 301s;
  - fixture codes in RSC, feeds and `.next`;
  - price markup in both languages;
  - hostile query values;
  - reduced motion in both languages;
  - external hosts.
- `web/app/machines/[slug]/page.tsx`: `generateMetadata` calls `notFound()` for an unknown slug before the registry lookup. This is finished-feature code (F-04/F-12), changed because of QA-1. It closes the F-12 POLISH entry.
- `workflow/FEATURES.md`, `workflow/PENDING.md`, `workflow/POLISH.md`: status.
- Outside the repo (private, `~/Downloads/J-Tech-Return/`), for the owner and not for review:
  - `acceptance-working.csv`;
  - `screen-trace-working.csv`;
  - `decision-changes.csv`;
  - `RETURN-REPORT.md`;
  - `scan-release.py`;
  - `evidence/`.

## How to run it
```
cd web && npx playwright test ../tests/qa/F-18-release.spec.ts
```
It uses the standard Playwright servers (3100 production-like, no fixtures).

## Happy flow
Not a user feature. Every test passes on the production-like server.

## Pages / screens touched (for ui-checker)
- None changed. Screenshots of all 14 main screens are in the private evidence folder.

## API / data changes
- None.

## Known limitations
- The private-figure scan is not in CI. It is a manual step before a push, recorded in the return report.
- Real devices, screen readers, a local Kannada speaker and the field trial are not automatable. Those rows are BLOCKED in the register, with the owner item that unblocks each one.
- The C01 script check reads only the scripts referenced by the 14 routes' HTML. Lazy chunks are covered by the private scan over all of `.next/static`.

## Where I'd look hardest
- Whether the C01 assertion could pass vacuously. It also asserts that at least one script was fetched, and the JSON-LD loop runs over real blocks on `/machines/embroidery`.
- Whether the U04 "action visible" selector matches a real next step on each route, not only a header link. It is scoped to `main`.
- Whether the reduced-motion check is meaningful: `document.getAnimations()` covers CSS animations and transitions running at load.

## Review rounds
- **Round 1:**
  - code-reviewer: PASS WITH ISSUES, 3 Medium and 3 Low. All six fixed in the spec:
    - CR-1: the language is asserted;
    - CR-2: a reduced-motion control using the card's hover lift;
    - CR-3: at least one JSON-LD block;
    - CR-4: real Tab reachability;
    - CR-5: Back leaves each page usable;
    - CR-6: the host comes from `BASE`, with a context-wide listener.
  - qa-tester: PASS WITH ISSUES, 2 Low. QA-1 fixed. QA-2 (two hops on a trailing slash) went to POLISH.
- No Critical or High issues, so no Round 2 was needed.
