# QA Report — F-21: Homepage showcase — Round 1

## Verdict
FAIL (1 High: regression of an existing passing test; plus 2 Medium)

## What I checked
Tests: `tests/qa/F-21-home-showcase.spec.ts` (45 tests x 3 browser projects = 136 runs incl. skips).
Run: `export PATH=/private/tmp/claude-501/s/860267852908/scratchpad/bin:$PATH; cd web && npx playwright test F-21`
Result: 127 passed, 9 failed (3 tests x 3 projects: kn axe x2, 200% text zoom x1).
Covered and passing: axe (WCAG 2.2 AA) on `/` in en, also while a tile is hovered/focused; h1 textContent exactly "Jtech sewing machines" / "Jtech ಹೊಲಿಗೆ ಮಷಿನ್‌ಗಳು", one h1, id kept, white + red-accent split; no horizontal overflow and tiles inside viewport at 320, 360, 390, 480, 640, 641, 768, 1024, 1025, 1280, 1440 in en and kn; reduced motion (no scale on hover, no running animations on load); motion-allowed control (scale 1.06 only on hover, no load animation); both tiles visible and link on; Tab reaches header and tiles with solid >=2px light focus rings; dark header on `/`; light header kept on /machines, /machines/traditional, /enquiry, /enquiry/confirmation, /support, /locations, 404; header theme switches correctly on client-side nav home -> machines -> back; odd query string safe; forced-colors renders; title/lede/"What do you need?" above the fold at 1440x900.
Full suite: 1866 passed, 24 skipped, 11 failed (9 mine above + 2 in F-08-qa; see QA-1).
Not covered: real-device Safari/iOS, screen-reader output of the CSS counter, visual quality (ui-checker's job).

## Issues
| ID | Severity | Location | Problem | Evidence / repro steps | Suggested fix | Doc reference |
|----|----------|----------|---------|------------------------|---------------|---------------|
| QA-1 | High | `web/app/globals.css:241` (`.skip-link { --focus: var(--on-dark) }`, uncommitted) | Regression: the skip link's focus ring is now near-white (rgb 247,241,234) on every page. The existing `F-08-qa.spec.ts:138` "focus indicator: every tab stop has a visible >=2px outline with >=3:1 contrast" now fails on `/`, `/enquiry`, `/machines/traditional`. Over the paper header the ring is invisible. The link's dark fill keeps it visible, but the outline itself no longer meets the project's own 1.4.11 test. | `cd web && npx playwright test F-08-qa -g "focus indicator" --project=desktop` -> `/ A "Skip to content" solid 3px rgb(247, 241, 234) on rgb(251, 248, 243) = 1.06:1` (also /enquiry, /machines/traditional). Passed before this diff. | Revert that line, or add an outline-offset/`box-shadow` so a dark ring shows on light pages, or update the test with the reasoning if the builder judges the ring-on-link-fill measure wrong (do not weaken silently). | WCAG 1.4.11; `web/CLAUDE.md` focus rules |
| QA-2 | Medium | `.site-header__logo` / `.site-footer__logo` in kn (all pages, not F-21-specific) | axe `label-content-name-mismatch` (WCAG 2.5.3) in Kannada: link `aria-label="Jtech ಸೂಯಿಂಗ್ ಮಷಿನ್ಸ್ ಮೊದಲ ಪುಟ"` vs inner svg `aria-label="Jtech Sewing Machines"`. Existing axe tests only run in en, so it was never caught. Also fails on /machines and /support in kn. | `cookie lang=kn`, open `/`, run axe: `label-content-name-mismatch: .site-header__logo|.site-footer__logo`. Tests: F-21 "kn: axe clean on /" (x2) fail. | Make the svg `aria-hidden` or give it the same name (kn) so the link's visible name is contained in its label. | WCAG 2.5.3 |
| QA-3 | Medium | `.home-hero__intro` / `.place` at large text | At 390px viewport with browser text at 200%, hero content runs to x=484 (intro, place line, h1) so the page scrolls sideways (document scrollWidth 693). The whole header also overflows (site-wide, same on /machines and /support). Hero part is in F-21 scope. | Test "text-only zoom 200 percent: hero content stays inside 390px" fails: right edge 484 > 391; elements `DIV.home-hero__intro`, `P.place`, `H1`. | Let the intro shrink (`min-width:0`, wrap the place line), check the grid column is not `auto`. | WCAG 1.4.4 / 1.4.10 |

## Notes for the Builder
- The two F-08-qa failures in the full run were: the focus-indicator one (real, QA-1), and "keyboard: skip link -> home..." which passed on rerun (flaky under load, not counted).
- Kept the three failing tests as evidence; they should pass once QA-2/QA-3 are fixed. The 200% zoom test deliberately measures only the hero, since header overflow predates F-21.
- Contrast of the red h1 accent and dark header links passed axe in en.

## Builder response (2026-12-20)
- QA-1: fixed by reverting the `.skip-link` `--focus` override (it came from ui-checker UI-4). The skip link keeps its original ring, which passes F-08's 3:1 check.
- QA-2: fixed. The kn `homeLabel` is now "Jtech Sewing Machines ಮೊದಲ ಪುಟ", which contains the logo's visible words (WCAG 2.5.3). Before F-21 it affected every page.
- QA-3: fixed. Grid tracks below 64rem are `minmax(0, 1fr)`, and the phone card body has `min-width: 0` and `overflow-wrap: anywhere`. The hero now stays within 390px at 200% text. The header overflow at 200% is site-wide and existed before F-21; it is not changed here.
