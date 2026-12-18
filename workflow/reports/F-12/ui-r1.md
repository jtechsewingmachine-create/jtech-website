# UI Checker Report — F-12 + F-13: Shell v2, English/Kannada, new home, embroidery page — Round 1

## Verdict
PASS WITH ISSUES (1 High found; see UI-1. Strictly under the template rule, one High means FAIL, so treat as FAIL until UI-1 is fixed. It is a one-line fix.)

## What I checked
- Production build served on :3300. Pages `/`, `/machines/embroidery` (plus `#demo`, `#included`), `/embroidery-work`, `/machines`, header and footer, in English and Kannada (cookie lang=kn), at 320, 390, 768, 1024, 1440. 60 screenshots in `workflow/reports/F-12/screenshots/` (name pattern `<page>-<lang>-<width>.png`; `demo-vp.png` is the #demo hash landing at 390).
- No horizontal overflow at any page/width/language (scripted check).
- Keyboard: skip link first, then logo, nav, Find a shop; focus outline 3px solid on every stop. No touch target under 44px high on the home page at 390.
- JS off: h1 and content render; `/language?to=kn&back=/machines/embroidery` redirects back to the same path.
- `#demo` hash lands with the heading ~16px from the top of the viewport (good).
- No price, rating or invented fact seen on the new pages. Not checked: UI Reference Studio "Web acceptance checklist" (none was supplied in the handoff; the owner asked for judgement on merits). Kannada wording accuracy (drafts, D-045).

## Issues
| ID | Severity | Location | Problem | Evidence / repro steps | Suggested fix | Doc reference |
|----|----------|----------|---------|------------------------|---------------|---------------|
| UI-1 | High | `/machines/embroidery` hero image caption | The illustration is not visibly labelled as an illustration. Home cards carry an "Illustration" badge, but the embroidery hero has no badge, and the visible caption only says "Photos of the machine are waiting for approval." A sighted visitor can read the drawing as the machine's output. "Illustration... Not a photo" exists only in the SVG aria-label. | `screenshots/emb-en-1440.png`, `emb-en-390.png`, `emb-kn-1024.png`: no badge on image. Page HTML has the text only in `aria-label`. | Add the same "Illustration" pill and make the caption say "Illustration, not a photo of the machine or its work. Photos are waiting for approval." (and in Kannada). | Brief content rule; handoff "Honesty" |
| UI-2 | Medium | Header, 40-56rem widths (768 on `/embroidery-work`, `/machines`) | Nav drops to a second row spread edge to edge (`space-between`): "Machines" far left, "Machine help" far right, active pill floating mid-row. Reads as three unrelated items and looks unfinished. | `screenshots/work-en-768.png` | Left-align the row with consistent gaps, or keep the nav on one row at 768 (it fits at 1024 and there is room beside the logo). | UX consistency |
| UI-3 | Medium | Footer at 768 (English) and 320 (Kannada) | The "Explore" column is squeezed: items like "Embroidery machine / Sewing machines / Get embroidery done" wrap to two lines with tight spacing, so it is hard to tell where one link ends. Kannada at 320 wraps the same way. | `screenshots/work-en-768.png`, `home-kn-320.png` | Give the link column min-width or use 2-column grid from 768 with the brand block on its own row; add vertical spacing for wrapped links. | UX consistency |
| UI-4 | Medium | Home, 1440 | Hero has a large empty band below the cards (~80px plus the hero gradient ending in a visible hard edge at the left near y=780), then the "Not sure" section starts with big top padding. The hero left column is vertically centred against a taller right column, leaving it floating. | `screenshots/home-en-1440.png` | Fade the hero gradient fully out or end it with the section; trim the gap; top-align the text column with the "What do you need?" heading. | Visual polish |
| UI-5 | Medium | Home, "Studio image" badge on sewing-machine card | The badge sits on top of the "Jtech" logo printed on the machine photo, partly covering it, at every width. | `screenshots/home-en-1440.png`, `home-en-390.png` | Move the badge to the top-left or crop the photo higher. | Visual polish |
| UI-6 | Medium | `/machines` Kannada | The yellow "page is in English for now" notice sits right under the nav with no spacing and the embroidery card keeps an English "Illustration" label beside a Kannada nav; also the page leads with a paragraph about "three sample models" but the new card is a fourth item. Minor confusion, but acceptable. | `screenshots/mach-kn-390.png`; `mach-en-*.png` | Add margin under the notice; say "sample models" without a count, or place the embroidery card under a separate heading. | Copy |
| UI-7 | Low | `/machines/embroidery` at 1440 | Right column buttons stop at ~85% of the column while the divider and note are the same width; the image column is much shorter than the text column, leaving empty space under the image. | `screenshots/emb-en-1440.png` | Make the image sticky or let the buttons fill the column. | Polish |
| UI-8 | Low | `/embroidery-work` | "Ask about being listed" button sits tighter to the text than the link in the card beside it, so the two cards' actions do not align at 768. | `screenshots/work-en-768.png` | Pin both actions to the card bottom. | Polish |
| UI-9 | Low | Kannada, all pages | Kannada headings use a heavy weight and large size (e.g. h1 on emb page takes three lines at 1024); the display tracking and weight are tuned for Latin. Readable, but heavier than English. | `screenshots/emb-kn-1024.png` | Reduce Kannada heading weight to 600-700 and size by ~10%. | Consistency |
| UI-10 | Low | Language switch | The switch label shows the other language in its own script (good) but the round "ಅ" / "A" glyph plus text has no visible text hint to an English-only reader at 390 beyond "ಕನ್ನಡ". Acceptable; consider `aria-label` "Switch to Kannada". | `screenshots/home-en-390.png` | Add aria-label if missing. | A11y |

## Fixed since last round (Round 2+ only)
Not applicable (Round 1).

## Notes for the Builder
- Strong points: clear first screen on both home and embroidery pages, one dominant CTA, honest "why no price" note, the unavailable Hubballi visit handled well, consistent red/ink palette, solid focus rings, no overflow in English or Kannada down to 320, hash jumps land well, JS-off works.
- The "What to check before you buy" checklist and "What happens when you ask" steps are good and make the page easy to scan.
- Mobile order on the embroidery page (CTA first, image after) is a sensible choice.
- No server was left running (the :3300 process was stopped).

## Builder triage (round 1)
- UI-1 fixed: "Illustration" tag on the hero art (top-left), caption now leads with "Illustration, not a photo of this machine or its work." (en + kn); tag strings moved to `messages.ts`.
- UI-2 fixed: 40–56rem the tab row starts at the left with 0.75rem gaps; phones keep the even spread.
- UI-3 fixed: footer brand on its own row up to 56rem; one link column at ≤23.5rem; spacing between wrapped links.
- UI-4 fixed: lower glow fades inside the section, smaller bottom padding, intro column top-aligned on desktop.
- UI-5 fixed: media tags moved to the top-left on every card.
- UI-6 fixed: space under the notice; intro no longer counts "three" models. The English "Illustration" tag on `/machines` in Kannada mode is correct: that page's content is marked English.
- UI-7 fixed: CTA column widened to 30rem. UI-8 fixed: card actions pinned with padding. UI-9 partly: Kannada headings drop to weight 700 (size unchanged).
- UI-10 not done (Builder response): an `aria-label` would replace the visible "ಕನ್ನಡ"/"English" for screen readers, failing WCAG 2.5.3 label-in-name; the link already has `lang` and `hrefLang`.
