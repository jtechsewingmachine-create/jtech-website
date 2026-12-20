# UI Checker Report — F-21: Homepage showcase — Round 1

## Verdict
PASS WITH ISSUES (0 Critical, 0 High, 1 Medium, 3 Low)

## What I checked
- `/` in English and Kannada at 320, 390, 768, 900, 1100, 1440 px. Screenshots are in `workflow/reports/F-21/screenshots/` (`home-<en|kn>-<w>.png` and `-full.png`; focus shots `focus-*.png`).
- Horizontal overflow: none at any width or language (scrollWidth equals clientWidth).
- Rule 16: at every width the h1, the lede and the "What do you need?" label sit on the first screen, and at least the two machine tiles start on it. The lede ends at y=206-277 at all widths (800-900 px viewport).
- Contrast: lede, red accent and red link text measure rgb(239,59,66) on near-black, well above 4.5:1. Header links are cream on near-black.
- Focus: tiles and task rows show a 3px cream ring on dark. Header links use the same cream ring. Tab order is skip link, logo, nav, Find a shop, language, tiles, task rows. It is sensible.
- Dark header scope: `/machines` and `/enquiry` still have the white header (rgba(255,255,255,.94)); `/machines` screenshot taken. `/contact` and `/about` are 404 in this build (unrelated to F-21).
- Not checked: hover and reduced-motion states (not rendered). The skip-link visible state, because the focus capture was inconsistent in my scripted run.

## Issues
| ID | Severity | Location | Problem | Evidence / repro steps | Suggested fix | Doc reference |
|----|----------|----------|---------|------------------------|---------------|---------------|
| UI-1 | Medium | Header at 768 px (en) | On the dark header the nav wraps onto a second row under the logo, so the header is about 115 px tall plus the banner. It pushes the content down, and the row looks loose. At 900 px and up it is a single row. | `home-en-768.png` | Tighten nav gap or font size between 40 and 56rem, or accept it and tell me it is by design (the light header does the same, so it is not new). | D-060 |
| UI-2 | Low | Kannada, 320 px, tile photo badge | The "ಉದಾಹರಣೆ ಫೋಟೋ" badge wraps to two lines and fills much of the 120 px photo in the first row tile. The "demo label" is legible but crowds the photo. | `home-kn-320.png` | Smaller badge text or padding at 320 px, or a shorter label. | n/a |
| UI-3 | Low | Kannada 390 px, tile subtitles | The Kannada tile subtitles wrap to 3 lines in the row tile ("ಬ್ಲೌಸ್ ಡಿಸೈನ್ ಮತ್ತು ಸೀರೆ ಬಾರ್ಡರ್"), which is narrow but not clipped. | `home-kn-320.png`, `home-kn-390-full.png` | None needed unless you want a larger text column. | n/a |
| UI-4 | Low | Skip link | I could not confirm that the skip link is visible on focus on the dark header (my capture was inconsistent). Its computed outline colour is red (200,22,29), which would be weak on near-black if it shows over the dark header without its own background. | `focus-skip-1440.png` shows no link | Check by hand: Tab once on `/`. If the link floats on dark, give it a light background or a cream outline. | web/CLAUDE.md accessibility |

## Notes for the Builder
- Layout is good. 1440 and 1100 use two columns with the title left and tiles right. 768 and 900 use overlay tiles, and 320 to 390 use rows. All look intentional.
- The Kannada title wraps to two lines at 1440 and the lede has generous line height. It reads well and nothing clips.
- The "1 Issue" badge at the bottom left is the Next.js dev overlay and is not part of the build. It covers the task row at mobile in dev only.
- Only `/` got the dark header.

## Builder response (2026-12-20)
- UI-1: no change. The two-row header under 56rem has been the design since D-011 (tasks as their own row, no menu), on every page. F-21 changes only its colours on `/`.
- UI-2: added to POLISH.md.
- UI-3: no change (nothing is clipped).
- UI-4: tried a cream ring, then reverted it. The skip link reaches below the preview bar onto the white header on most pages, where a cream ring is 1.06:1 (QA-1). The original red ring passes F-08's 3:1 focus test, so it stays.
