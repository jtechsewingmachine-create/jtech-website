# UI Checker Report — F-14: Request form v2 — Round 1

## Verdict
PASS WITH ISSUES (0 Critical, 0 High, 3 Medium, 4 Low)

## What I checked
- /enquiry?intent=price|video&product=embroidery at 320, 390, 768, 1024, 1440, English and Kannada (cookie lang=kn). States: edit, validation errors, review, receipt, "We're checking..." (POST blocked with route.abort). Legacy /enquiry?intent=general at 390 and 1440.
- No horizontal overflow in any state at any width (scrollWidth measured, 0 everywhere).
- Content rules: "Nothing has been sent." shown before send; the receipt promises no booking, price or service ("Nothing has been ordered or paid", video: "wait for a confirmed time"). No invented facts.
- Not captured: the transient "Sending..." state. The aborted request fails instantly, so only the unknown state shows. Judged from code only (button label and role=status look correct).
- JS-off was not rendered; from code the SSR form shows a disabled "Check my request" with a noscript note (fine).
- Screenshots: /Users/rakshit/Downloads/Jtech site/workflow/reports/F-14/screenshots/ (<lang>-<intent>-<width>-<1edit|2errors|3review|4receipt|5/6unknown>.png; legacy-390/1440.png). Full-page shots at 768 show the sticky header floating mid-page; that is a capture artefact, not a bug.

## Issues
| ID | Severity | Location | Problem | Evidence / repro steps | Suggested fix | Doc reference |
|----|----------|----------|---------|------------------------|---------------|---------------|
| UI-1 | Medium | Receipt link "Something wrong? Send a correction..." (RequestComposer receipt) | In Kannada (and English) the correction link goes to the legacy general enquiry, which is a blank English-only form with no reference carried over and no prefill. The text promises "with your reference" but the destination has no reference field and nothing to paste it into except a free-text question. Kannada visitor lands on an English page. | kn-video-390-4receipt.png: the Kannada link text; click leads to /enquiry?intent=general (legacy-1440.png). | Until F-15+, either drop the link, or say honestly "send a new enquiry (English)" and keep the reference visible/copyable; or prefill the question with the reference. | Handoff "Known limitations" |
| UI-2 | Medium | Mobile layout, edit step (en-price-390-1edit.png, kn-video-390-2errors.png) | On 320/390 the form starts about 600px down, below the intro and the "About / Who will reply" card, so the first screen shows no input. After an error submit the error summary is far below the fold unless focus scrolls to it (it does focus; verify scroll lands under the sticky header). | At 390 the first field begins at y about 870 in the error screenshot. | Put the About card after the form on mobile (or collapse it to one line); keep h1 and lede first. | UX-AND-ROUTES "Form" |
| UI-3 | Medium | Review and unknown steps on mobile (en-price-390-3review.png, 6unknown) | The page h1 and About card stay above the review card, so the review ("Does this look right?" and "Send request") sits 600px down and the decisive action is below the fold. After "Change details" or the receipt the same stale h1 ("Ask for a written price...") and lede remain. | en-price-390-3review.png: h1, lede and card repeat the same machine and who-replies facts that the review lists again. | On review, unknown and receipt, hide or shrink the intro and About card (it duplicates "Machine" and "Who will reply"), so the card is the first thing on screen. | UX-AND-ROUTES "Check and edit" |
| UI-4 | Low | Radio options (all widths, en-price-1440-1edit.png) | "Call me" has an empty second line, so the two cards differ in content; radio circle is vertically offset from the label baseline (circle sits lower than the text). | en-price-1440-1edit.png reply row. | Centre-align the radio with the first text line; consider equal heights without the visible gap. | |
| UI-5 | Low | 768px layout (kn-price-768-2errors.png) | The form card is narrower (about 640px) than the About card above it (about 705px), so the right edges do not line up. | Card right edge x=670 vs x=737. | Make both the same width, or centre the form. | |
| UI-6 | Low | Receipt link arrow (kn-video-390-4receipt.png) | When the Kannada correction text wraps to two lines the arrow sits far right, detached from the text. | See image. | Keep the arrow inline after the last word. | |
| UI-7 | Low | Error state duplication (en-price-390-2errors.png) | Each error appears three times (summary, "Error:" line above the field, and red border). It is accessible but heavy on a small phone, pushing the form down about 250px. | See image. | Keep summary plus inline; drop the red box border or shorten the summary on mobile. | |

## Passed
- Consistency with F-12/F-13: colours, fonts, red primary buttons, card radius, header/footer all match; breadcrumb present; legacy /enquiry?intent=general unchanged (legacy-1440.png).
- Review step is clear: "Nothing has been sent." pill, summary list, Send / Change / Cancel hierarchy, number formatted 98765 43210.
- Receipt is clear: reference in a prominent box, honest next step, shared-phone note; video receipt says nothing is booked.
- Unknown state is calm and explains that checking again will not send a second request; buttons correct. Kannada states render well at 320, with long strings wrapping and not overflowing.
- Labels, hints, aria-describedby, 44px targets and error prefixes ("Error:", "ದೋಷ:") are present and visible.

## Notes for the Builder
- At 320 the shell header drops the "Find a shop" label to an icon only and the nav wraps to three lines; it is not F-14 but the nav "Get embroidery done" wrapping looks cramped.
- Both of my servers were stopped. My first screenshot run hit a rebuilt .next (styles served as text/plain) and was redone after restarting; the screenshots in the folder are from the clean second run.

## Builder triage (round 1)
- UI-1 fixed: the receipt's correction line now points to the business contact on the same page (in the visitor's language), not the English legacy form; the contact box (D-052) shows the number to call or WhatsApp with the reference.
- UI-2 fixed: one column (≤56rem): smaller h1; the About/Who-replies card is one compact two-column row without the sub-line. The contact box moves below the form on phones.
- UI-3 fixed: on review and receipt, phones and tablets hide the lede and the About card (the review lists machine and recipient itself); focus moves to the step heading.
- UI-4 fixed: "Call me" gets its own hint ("We will call this number.") so both cards are even; the radio sits on the first text line.
- UI-5 fixed: the form card fills the column in one-column layouts.
- UI-6 fixed: plain underlined link, no detached arrow.
- UI-7 not changed (Builder response): an error summary that links to inline errors is the established accessible pattern (summary for screen-reader and keyboard users, inline next to the field); the "Error:"/"ದೋಷ:" prefix is for non-visual users. The summary only appears after a failed check.
