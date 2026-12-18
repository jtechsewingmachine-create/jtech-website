# UI Checker Report - F-12 + F-13 - Round 2

## Verdict
PASS WITH ISSUES (0 Critical, 0 High, 1 Medium, 2 Low new). UI-1 to UI-9 verified fixed.

## What I checked
- Fresh `next build`, served on :3300 (the existing .next had no usable build; I rebuilt, output only). 40 screenshots in `screenshots/r2/` (`<page>-<lang>-<width>.png`) for `/`, `/machines/embroidery`, `/embroidery-work`, `/machines`, English and Kannada, at 320, 390, 768, 1024, 1440. Server stopped afterwards.
- Scripted horizontal-overflow check: none at any page/width/language.

## Fixed since last round
| ID | Result |
|----|--------|
| UI-1 | Fixed. "Illustration" pill top-left on hero art; caption starts "Illustration, not a photo of this machine or its work." (`emb-en-1440.png`; Kannada "ಚಿತ್ರ" pill and caption in `emb-kn-1024.png`). |
| UI-2 | Fixed. At 768 the tab row is left-aligned with even gaps (`work-en-768.png`). |
| UI-3 | Fixed. Footer brand on its own row at 768, links have clear spacing, 320 Kannada is a clean two-column/one-column list (`home-kn-320.png`). |
| UI-4 | Fixed. Hero gradient fades out, text column top-aligned, tighter bottom (`home-en-1440.png`). Tiny leftover: ~65px plain band between the dark "How asking works" section and the footer; harmless. |
| UI-5 | Fixed. Badges top-left; Jtech logo on the photo is clear. |
| UI-6 | Fixed. Notice has space below, intro no longer counts models (`mach-kn-390.png`). |
| UI-7 | Fixed. CTA column fills its width. |
| UI-8 | Fixed. Both card actions align at 768. |
| UI-9 | Accepted. Kannada headings are lighter than before and read well at 1024 (`emb-kn-1024.png`). |
| UI-10 | Builder response accepted (label-in-name reasoning is correct). |

## New issues
| ID | Severity | Location | Problem | Evidence | Suggested fix |
|----|----------|----------|---------|----------|---------------|
| UI-11 | Medium | `/machines`, embroidery card, 768 and below | The card touches the beige "Before choosing a machine" box directly below it with no gap, so they read as one block. | `mach-en-768.png`, `mach-kn-390.png` | Add ~1.5rem bottom margin to the card (or top margin to the box). |
| UI-12 | Low | `/machines` at 390/320 | The horizontal card squeezes text into a narrow column (heading wraps to 3 lines, image cropped to the left). | `mach-kn-390.png` | Stack image above text under ~30rem, as the home cards do. |
| UI-13 | Low | Home 1440 | Plain light band between "How asking works" and footer. | `home-en-1440.png` | Reduce bottom padding of the last section. |

## Notes for the Builder
- No overflow anywhere, Kannada layouts hold at 320. No new honesty problems seen. Not re-checked: keyboard order and JS-off (unchanged markup, passed in round 1).

## Builder triage (round 2)
- UI-11 fixed: 1.5rem under the embroidery card on `/machines`.
- UI-12 fixed: at ≤40rem the wide card stacks (16:9 image above the text).
- UI-13 fixed: when `main` ends on the dark "How asking works" band, the footer follows with no margin.
Verified by builder screenshots at 390/768/1440; full suite 926 passed, 13 skipped, 0 failed.
