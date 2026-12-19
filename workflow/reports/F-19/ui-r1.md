# UI review F-19, Round 1

Verdict: PASS WITH ISSUES. Counts: Critical 0, High 0, Medium 1, Low 2.
Screenshots: workflow/reports/F-19/screenshots/ (emb|machines|home, en|kn, 320/390/768/1440 full page; v-* are viewport shots). No horizontal overflow at any width. Port 3100 was down, so I ran my own server on 3800 and stopped it afterwards.

## Checked and fine
- Crop: the machine head, needles and tablet stay in frame on the hero (emb-en-1440, v-emb-en-768), the /machines card (machines-en-1440, v-machines-en-768/320) and the home card (home-en-1440, v-home-kn-390). On the narrow card thumbnails (home at 390, /machines at 768) the right edge of the tablet arm is trimmed. That is acceptable.
- Tag: "Example photo" sits top-left over the plain grey wall, so it never covers the machine head. It is readable in en and kn ("ಉದಾಹರಣೆ ಫೋಟೋ").
- Caption (emb-en-1440): bold first line plus a lighter "an example photo; more photos will follow" line. It reads well and is honest. Kannada wraps cleanly at 390.
- Home card balance (home-en-1440): both photos are the same height and the cards are the same height. The embroidery card's text takes more lines, so the white-machine card has some empty space under its text. That looks fine. At 390 kn both rows are equal height.
- Quality: the 1536 px source is served through next/image at the right size, 640 px at 320/390 and 828 px at 768, with no blur. The alt text is non-empty everywhere.
- Consistency: the radius, shadow and tag style match the white machine card ("Studio image" tag vs "Example photo").

## Issues
| ID | Severity | Where | Issue | Suggestion |
|---|---|---|---|---|
| UI-1 | Medium | /machines/embroidery at 320, 390 and 768 (v-emb-en-320.png, v-emb-en-768.png, emb-kn-390.png) | Below 1024 the hero stacks the text and buttons first, so the photo starts about 920 px down at 320 and about 710 px down at 768. It is below the first screen, and the photo is the main new thing. At 1440 it sits beside the text. | Put the photo first on mobile and tablet (order or grid-order), or at least under the title and tag. Optionally cap the 768 height, because the photo is 706 px wide there and about 530 px tall. |
| UI-2 | Low | /machines at 1440 (machines-en-1440.png) | The embroidery card photo is a fixed thumbnail beside a text column, and the "Photos awaiting confirmation" card below it has a different look. This is pre-existing and not related to the new photo. | None needed now. |
| UI-3 | Low | Hero caption | The caption is small grey text under the photo, and on mobile it follows the photo with no visual link to it. | Fine as it is. Keep it if the photo moves up. |

## Not checked
No JavaScript-off check, because there is no UI Reference Studio handoff for this change.

## Builder triage (2026-12-19)
- UI-1 (Medium): fixed. At ≤56rem, `.product-hero--photo` puts the photo first, in a 16:10 crop with a smaller caption, so the title and price button follow directly below.
- UI-2, UI-3 (Low): no change, as the report recommends (UI-2 dates from before F-19).
