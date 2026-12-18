# UI Checker Report — F-16: Shop introduction and named-shop requests — Round 1

## Verdict
PASS WITH ISSUES (0 Critical, 0 High, 3 Medium, 4 Low)

## What I checked
- Screenshots in `workflow/reports/F-16/screenshots/` (names: `<lang>-<width>-<n>-<state>.png`; en/kn at 320, 390, 1440). States: 1 found, 2 unknown, 3 saved, 4 form prefill, 5 named top, 6 permission error, 7 ticked, 8 review, 9 changed (POST intercepted to TST-PAUSED rev 1), 10 receipt, 11 paused recipient on load.
- Compared with UX-AND-ROUTES.md "Shop-originated entry" and "Price, demo and contact" (Permission to share, Check and edit, Receipt). No separate wireframe image exists for these states.
- Horizontal overflow check on every shot: none at 320/390/1440 in either language.
- Not done: JS-off check, keyboard/focus pass and contrast measurement (visual read only). Prompt on `/` was checked at 390 only for unknown/saved.

## What works well
- The intro prompt is clear, sits above the content with the gold left accent, and "Continue without a shop" is always present and equal in weight. The unknown-code card never shows a name. Matches the guide.
- Request form: "Shop that helped you" is separate from "Who should reply?", with a Clear control and the "From the shop code you scanned" note.
- Permission box is unticked, names the shop and code, says what is shared and why, and the error appears both in the summary and next to the box. Review says "Nothing has been sent." and restates who gets what. Receipt names both parties.
- Consistent with F-12..F-15 (card radii, red primary, radio cards, tinted info panels). Kannada renders without clipping at 320.

## Issues
| ID | Severity | Location | Problem | Evidence / repro steps | Suggested fix | Doc reference |
|----|----------|----------|---------|------------------------|---------------|---------------|
| UI-1 | Medium | `/enquiry?...&recipient=TST-PAUSED` (paused, retired or unknown shop on load) | The page silently falls back to a plain direct form. No message says the shop link is not available. | `en-390-11-paused-recipient.png` vs `en-390-9-changed.png`: the changed state explains, the on-load state does not. A visitor who opened a shop's "Ask this shop" link just sees Jtech. | Show the same short notice ("{shop} can't take requests right now. You can ask Jtech directly.") above the form. | UX guide Price: "If no qualified partner can receive requests... explain why a local option is unavailable." |
| UI-2 | Medium | "Who will reply?" summary cell, changed state | After the 409 the shop option is removed, but the summary cell still reads "Jtech, or Jtech and Fixture Partner Shop: you choose". | `en-390-9-changed.png`, `kn-320-6...` and 1440 variants. Contradicts the error box that says choose Jtech. | Set the cell to "Jtech directly" once the shop is removed. | UX guide: show the receiving party above the fields. |
| UI-3 | Medium | Named form, "Who will reply?" cell and radio default | The cell text "Jtech, or Jtech and Fixture Partner Shop: you choose" is long and wraps to 4-5 lines at 390/320, making the left column ragged and unbalanced ("About" cell gets a big gap). Also the shop radio is pre-selected from the link, so the permission is the only thing to tick, while the heading says "you choose". | `en-390-5-named-top.png`, `kn-320-6-named-permission-error.png`, `en-1440-5-named-top.png`. | Shorten to "You choose: Jtech, or Jtech and {shop}", or show "Jtech and {shop}" when preselected. Consider leaving radios unselected so the choice is explicit (guide: "avoid automatic assignment" applies to codes and location, so this is a judgement call). | UX guide Price. |
| UI-4 | Low | Selected radio cards | The selected state is a pink fill with red border, the same look as an error. In the permission error shot both "Call me" and the shop card look errored although only the checkbox is wrong. | `en-390-6-named-permission-error.png`. | Use a neutral or brand-tinted selected style, and keep red only for invalid items (or add error styling only to the permission box). | Consistency with F-14 form. |
| UI-5 | Low | Changed-state error panel | Heading "Check these answers" has almost no gap above the body text and the body is plain text, unlike the list-style summary in the permission-error shot. | `en-390-9-changed.png` vs `en-390-6-named-permission-error.png`. | Reuse the same summary markup and spacing. | Consistency. |
| UI-6 | Low | Intro card text at 320 | "TST-SEW" breaks across lines ("TST-" / "SEW") in Kannada at 320. | `kn-320-1-found.png`. | Wrap the code in a no-break span. | - |
| UI-7 | Low | Prefilled "Shop that helped you" at 390 | Value is truncated ("Fixture Sewing Stockist (TST-") next to the Clear button. | `en-390-4-form-prefill-full.png`. | Allow the code part to drop, or make the field wrap/scroll; acceptable if the full text is in the note. | - |

## Fixed since last round
Not applicable (Round 1).

## Notes for the Builder
- Web acceptance checklist: no UI Reference Studio handoff was supplied for F-16, so none ticked.
- The saved state ("We'll mention {shop} when you ask") is calm and clear; the "OK" button works as dismissal.
- All servers I started (API 8096, web 3302) are stopped. No application files were changed.

## Builder triage
- **UI-1 (Medium): fixed.** A `recipient` link to a shop that is paused, retired or unknown now shows a `.req-note`: "That shop can't take requests on the website right now. You can ask Jtech directly below."
  - The note doesn't name anything from the URL, so an unknown code never shows a business.
  - Kannada is included; it goes to review under P-09.
  - Test: `UI-1: …`.
- **UI-2 (Medium): fixed.** After the 409 the form removes `recipient` from the address, using `router.replace` with `scroll: false`. The server part re-renders with "Who will reply? Jtech directly", and the form keeps its state.
  - The notice keeps the shop's name: the composer remembers the shop that went away.
  - The S03 test now also checks the URL and the summary.
- **UI-3 (Medium): fixed.**
  - The text is shorter and leads with the choice: "You choose: Jtech, or Jtech and {shop}".
  - With a shop, that cell takes its own full row (`req-context__wide`), so the row is no longer ragged.
  - Kept: the shop radio is pre-selected. The visitor got here by pressing "Ask this shop for a price", so that is their choice, and the permission box stays unticked and required. The handoff's "avoid automatic assignment" applies to codes and location, not to a choice the visitor made.
- **UI-4 (Low): POLISH.** The selected radio card style comes from the F-14 design system and is used on every form. Changing it belongs in one pass over all forms.
- **UI-5 (Low): fixed.** A notice paragraph inside `.error-summary` gets the same spacing as the list.
- **UI-6 (Low): POLISH.** Test codes like "TST-SEW" break at the hyphen at 320 in Kannada. Real codes are not known yet (P-14); revisit with them.
- **UI-7 (Low): accepted.** The full text of the truncated prefill is in the note under the field, and the field scrolls.
