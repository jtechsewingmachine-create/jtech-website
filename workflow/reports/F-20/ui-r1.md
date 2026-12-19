# UI Checker Report — F-20: Polish without owner input + owner status page — Round 1

## Verdict
FAIL (one High: error-link focus lands under the sticky header at tablet width)

## What I checked
- /enquiry?intent=price&product=embroidery and /enquiry?intent=general at 320, 390, 768, 1440, English and Kannada (cookie lang=kn): empty-submit error summary, error-link focus, selected reply option, and the legacy form's send-failure state (API down: Retry and Contact support).
- /support at the same widths (old polish items F-06 UI-1 and UI-4) and the request page at 1440 (F-14 gap).
- No horizontal overflow at any width tested (scrollWidth equals viewport).
- Screenshots in workflow/reports/F-20/screenshots/: general-errors-*, price-errors-*, price-selected-*, fail-* (send failure), support-*, price-*.
- Not checked: JS-off behaviour (no UI Reference Studio handoff for this feature). workflow/STATUS.md is not a UI page.

## Issues
| ID | Severity | Location | Problem | Evidence / repro steps | Suggested fix | Doc reference |
|----|----------|----------|---------|------------------------|---------------|---------------|
| UI-1 | High | `web/app/globals.css:31,44` (`--header-h: 4.5rem` drives `scroll-padding-top`), `web/lib/focusField.ts` | At about 640 to 900px the sticky header is taller (about 116px, nav wraps onto a second row) than the 88px scroll offset, so after clicking an error link the focused field's label is hidden under the header. At 768 the Name label top sits at y=88 while the header bottom is at y=116. The user sees an input with no label. Fine at 1440 (header 76, label at 88) and at 320/390 (header not sticky). | Measured with Playwright for both forms in en and kn at 768: price form `req-place` label top 88 vs header bottom 116; general form `name` 88 vs 116. See general-errors-en-768.png: the label is cut off behind the header, only the red input shows. | Make the scroll offset follow the real header height at that width (set `--header-h` to about 7.25rem in that breakpoint, or measure header height in `focusField` and add 16px). | Handoff "Where I'd look hardest" |
| UI-2 | Low | `/support` at 768 (support-en-768.png) | Old F-06 UI-1 still applies: the five route cards break 3+2, and the last card ("Something else") stretches to the height of "Custom design file" with a large empty gap above its link. | Card grid at 768; the empty second-row slot is at the right. | Use 2 columns at tablet or let the last card span. | F-06 UI-1 |
| UI-3 | Low | `/enquiry?intent=price` at 1440 (price-en-1440.png) | Old F-14 gap still applies: about 95px of empty space between the "About / Who will reply" card and the "Prefer to talk to someone?" box in the left column. | Left column, y 568 to 664. | Drop the box right after the context card, or align it to the bottom of the form. | F-14 UI |
| UI-4 | Low | `/support` at 1440 (support-en-1440.png) | Old F-06 UI-4 is mostly gone: the contact box is now centred below the info band. The right column of the "Not confirmed yet" band is shorter than the left, which leaves modest empty space. I think this can be closed. | See band at y 1180 to 1660. | Close it. | F-06 UI-4 |

## Passed
- Selected option: ink border on `--surface` is clearly different from the red error state and from the unselected white option with a grey border (price-selected-en-390.png, price-errors-kn-320.png). Readable at all widths and in Kannada.
- Error summary: Retry and Contact support are equal width and tappable at 320 and 390. "Contact support" wraps to two lines at 320 but is not clipped (fail-en-320.png).
- Error links move focus to the right field (INPUT#req-place, INPUT#name) at all widths.
- Send-failure state looks intentional with Retry, Contact support, and entries kept (fail-kn-1440.png, fail-en-320.png).
- Kannada price form at 320 has no overflow; long Kannada labels wrap cleanly.

## Notes for the Builder
- The legacy contact page shows its content in English under a Kannada banner. That is intentional per existing behaviour; I did not flag it.
- On the Kannada pages at 320 the header nav wraps to three lines; this is not from F-20.
- Favicon not visually verified beyond the handoff test.
- I stopped only the server I started on port 3800.

## Builder triage (2026-12-19)
- UI-1 (High): fixed.
  - Measured header heights: 112–132px when not sticky (≤640px); 116px when sticky, from 640 to 896px (en and kn); 73–76px on desktop.
  - `--header-h` is now 7.25rem between 40.01rem and 56rem, which fixes hash jumps there too.
  - `focusField` also checks the sticky header after an instant scroll and nudges down if the label is still covered.
  - New test: at 768px the label sits below the header.
- UI-2 (Low): fixed. On tablets the help tasks sit 2 + 2 + 1, with the last one full width.
- UI-3 (Low): stays in POLISH (F-14 UI gap at 1440).
- UI-4: closed (F-06 UI-4 no longer applies).
