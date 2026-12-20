# Code Reviewer Report — F-21: Homepage showcase — Round 1

## Verdict
PASS WITH ISSUES

## What I checked
- Diff of `web/app/page.tsx` and `web/app/globals.css`, the handoff, D-060, and `web/CLAUDE.md` rules 5, 15 and 16.
- `cd web && npm run verify`: passes (check-render 0 errors, 0 warnings). `tsc --noEmit` is clean.
- ESLint could not run: the repo has no `eslint.config.*` (v9 error). That is pre-existing, not part of F-21.
- Cascade order of the new `.home-hero` rules against the later base rules in the same file.
- Not checked: visual rendering and contrast in a browser (left to ui-checker).

Design and rules:
- No content, route or data change.
- The h1 text is identical in en and kn. `title.split(" ")` gives "Jtech" plus the rest; both locale titles start with "Jtech ".
- There is no on-load animation. The only motion is hover, gated by `prefers-reduced-motion: no-preference`.
- The rotating-banner request is declined and logged in D-060.
- The dark header is scoped by `body:has(.home-hero)`, so other pages are unaffected.
- The counter text uses `/ ""`, so screen readers skip it.

## Issues
| ID | Severity | Location | Problem | Evidence / repro steps | Suggested fix | Doc reference |
|----|----------|----------|---------|------------------------|---------------|---------------|
| CR-1 | Low | `web/app/globals.css:1385-1387` vs `:1423-1428` | Dead rule. `.home-hero__inner { align-items: center }` in the ≥64.01rem block comes before the base `.home-hero__inner { align-items: start }`. Same specificity, so the later base rule wins and the centring never applies. | Read the source order. The media block is at about line 1385 and the base rule is at about line 1423. | Move the `align-items: center` into a media query placed after the base rule, or delete it. Check on 1440px whether centring is actually wanted. | Maintainability |
| CR-2 | Low | `web/app/globals.css:1407-1420` | `.home-hero .machine-card__arrow` appears twice in the same media block, with `bottom: 1.15rem` and then `bottom: 1.35rem`. The first is dead. `.home-hero .machine-card--sew .machine-card__media img` is also declared twice in the 40.01rem block (lines 1354 and 1358). | Source read. | Merge the duplicates. | Maintainability |
| CR-3 | Low | `web/app/page.tsx:39-42` | `h.title.split(" ")` runs twice. If a title ever has no space, the span is empty and a stray space remains. | Source read. | Split once: `const [brand, ...rest] = h.title.split(" ")`. Optional, because both current titles are fine. | Maintainability |

## Notes for the Builder
- The `.home-hero::after` stitch is positioned against the section. This is fine because `.home-hero` is now `position: relative`.
- `body:has()` is fine for current browsers. Without `:has` support the homepage header would be the white one, over a dark hero. That looks acceptable and still readable.
- The handoff cites rule 16 (design-tool code). Nothing here looks pasted in, so no concern.
