# UI review F-15 Find a shop, Round 1

**Verdict: PASS with changes (no Critical or High).** Counts: Critical 0, High 0, Medium 3, Low 4.

Method: production-like server (no shops, :3300) and fixtures server (:3301). Screenshots in `workflow/reports/F-15/screenshots/` (88 files, named `<state>-<en|kn>-<320|390|768|1440>.png`). States: loc-none-prod, loc-nomatch-prod, loc-list, loc-match, loc-nomatch, loc-invalid, loc-failed, visit-ok, visit-nosite, emb-demo-site, emb-demo-nosite. No horizontal overflow at any width or language (checked by script). The visit request was not sent through the API (form states only). JavaScript-off was not run, but the search is a plain GET form and the markup confirms it. Wireframe: the UX guide's "List, map and no match" section (map is intentionally absent, P-13).

## What works
- Same look as F-12..F-14: cream background, red primary buttons, rounded cards, same header, footer and "Prefer to ..." panel.
- Four states are visually distinct: neutral dashed panel (none / no match), red-tinted panel with role="alert" (failed), field-level error (invalid). Failed never reads as "no shop".
- Copy follows the guide: "No confirmed shop here yet", "Confirm the address and opening time before travelling", "Last checked" date, typed town kept, Change town / Try again present.
- Capability chips are clear and separate (price, demo, home, repair, supplies, training). Kannada renders well at 320 with no clipping.
- Mobile: single column, buttons full-height touch targets (about 48px), the header "Find a shop" collapses to an icon at 320 but stays visually hidden text (accessible).
- Visit page and embroidery #demo: the visit card appears only with a verified site. The no-site card says "Visits ... not open for requests on the website yet" and points to video or call.

## Issues

| ID | Severity | Where | Issue | Suggested fix |
|----|----------|-------|-------|---------------|
| UI-1 | Medium | `loc-invalid-en-390.png`, `loc-invalid-kn-*` | Invalid entry shows the same message twice: a red "Error: Enter a town name..." above the field, then the same sentence again under the "Shops" heading. The empty "Shops" section adds noise. The "Error:" prefix in red bold is heavy compared with other form errors on the site. | Keep the field error only. Hide the "Shops" heading and the repeat line when invalid (or show a short neutral "Enter a town to see shops"). |
| UI-2 | Medium | `loc-match-en-1440.png`, `loc-list-kn-1440.png` | Results area has inconsistent widths. Cards use up to 3 columns across the full 1116px container, but the "Prefer to ask Jtech directly?" panel and all state panels (none, failed) stop at about 770px, leaving a dead right third. With 2 cards the grid also stops short of the container edge. The card grid and the panels look like two different layouts. | Give results, state panels and the direct-ask panel one shared max width (or make states full width). |
| UI-3 | Medium | `loc-match-en-1440.png` (card 1) | Card action hierarchy is uneven: card 1 has a primary button plus two plain text links ("Ask to visit", "Ask Jtech for help") stacked with large gaps, while card 2 has one primary button pushed to the card bottom, leaving an empty gap above it. Two equal-weight "Ask Jtech for ..." actions on one card are hard to tell apart, and the visit link is the least prominent although it is the shop's own distinguishing action. | Use one primary action per card plus compact secondary buttons in one row; label the help action with the capability (for example "Ask about repair"). Tighten the spacing between links. |
| UI-4 | Low | `visit-ok-en-390.png` | In the summary box at 390 the "Where" cell wraps over 3 lines in a narrow 2-column grid, and the dashed divider on the left of "Who will reply?" is missing. Looks cramped. | Make "Where" full width on mobile. |
| UI-5 | Low | `visit-nosite-en-1440.png` | The note "Visits can't be requested on the website yet" uses the red error style, but it is information, not an error. About 90px blank gap in the left column between the summary card and the "Prefer to talk" panel. | Use the neutral or info note style; remove the gap. |
| UI-6 | Low | `loc-match-kn-320.png`, `loc-nomatch-kn-320.png` | Town names from data/search ("Hubballi", "Pune") stay in Latin script inside Kannada sentences. Acceptable for fixtures; the real directory should carry Kannada town names. | Note for the owner data task (P-11). |
| UI-7 | Low | `emb-demo-site-en-1440.png` | The full-page capture shows the sticky header mid-page (capture artefact of the #demo hash scroll, not a defect). The "At Jtech in Hubballi" card is a hard-coded place while the chosen site may be elsewhere; the request page then says "Where: <site>". Slight mismatch if a visit site is outside Hubballi. | Derive the card title from the verified site's town. |

## Accessibility
- Inputs have labels and hints; invalid state sets aria-invalid and aria-describedby; failed state is role="alert". Focus rings were not tested by key press. Contrast of grey hint text (about 12-13px) on white looks light but readable.

## Web acceptance checklist
No UI Reference Studio handoff was supplied for this page; not applicable.

## Builder triage (round 1)
- UI-1 (Medium): fixed. The invalid state shows the error once, at the field; the results section is not rendered.
- UI-2 (Medium): fixed. State panels and the direct-ask panel use the full results width, like the card grid; paragraphs are capped at 62ch for reading.
- UI-3 (Medium): fixed. Each card has one primary button and compact outline buttons in one wrapping row. Help actions are named by capability ("Ask about a repair", "Ask about home machines", …), so no two actions on a card read alike. Actions stay aligned at the card bottom on purpose, so they line up across a row of cards.
- UI-4 (Low): fixed. "Where" is the last row of the context card, full width on phones, with a divider.
- UI-5 (Low): partly fixed. The note now uses a neutral sand style (`.req-note`). The left-column gap on desktop is the known two-column layout from F-14 (POLISH).
- UI-6 (Low): owner data. P-11 now asks for each town's Kannada name.
- UI-7 (Low): fixed. The card title reads "At Jtech in {town}" from the verified site.
