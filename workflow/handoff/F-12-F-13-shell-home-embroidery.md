# Handoff — F-12 + F-13: Shell v2, English/Kannada, new home, embroidery machine page

## Summary
This handoff covers F-12 and F-13 together because the new home links straight to the embroidery page; it also adds a minimal `/embroidery-work` page.
- **Header:** Machines · Get embroidery done · Machine help, plus Find a shop and an English/ಕನ್ನಡ switch.
- **Language:** a `lang` cookie. The switch works without JavaScript and pages render server-side with the right `<html lang>`.
- **Home:** rebuilt around "What do you need?".
- **`/machines/embroidery`:** a new page that asks for a price with delivery or a demo. It has no price and no Product schema.
- **`/embroidery-work`:** a minimal page that says honestly that no embroiderers are listed yet. It is not indexed.
- **Pages not yet translated** keep English and show a Kannada notice, with their content marked `lang="en"`.
- **Look:** the owner asked for a better UI than the reference, so it is a fresh design (D-048).

## Docs this implements
- Handoff (private, outside the repo): `03-UX/UX-AND-ROUTES.md` §3 screens `home`, `emb`, `details`, `demo`. `01-Decisions` D03 (no public price) and D13 (Kannada).
- `workflow/FEATURES.md` F-12, F-13. Decisions D-043, D-045, D-047, and new D-048–D-050.
- Coding rules: `web/CLAUDE.md` rules 1–5, 8, 13–16. Root `CLAUDE.md` content rules.

## Files changed
**Shell and language**
- `web/app/layout.tsx` — new header (logo, main nav, utilities), fonts (Red Hat Display/Text plus Noto Sans Kannada, not preloaded), preview bar, footer. Reads the locale.
- `web/lib/i18n.ts` (new) — locale from cookie, `getMessages()`, `safeReturnPath()`.
- `web/lib/messages.ts` (new) — English and draft Kannada strings with stable keys.
- `web/app/language/route.ts` (new) — `GET /language?to=kn&back=/path`. Sets the cookie and returns 303 to a same-site path only. Sends `noindex` and `no-store`.
- `web/components/LanguageSwitch.tsx`, `NavLinks.tsx` (new, client leaves) — the switch link keeps the path and query; the nav sets `aria-current`.
- `web/components/EnglishOnly.tsx` (new) — Kannada notice plus `lang="en"` wrapper for untranslated pages. Used by the new `layout.tsx` files in `support/`, `locations/`, `enquiry/` and `machines/[slug]/`, and inline in `machines/page.tsx` and `not-found.tsx`.
- `web/lib/nav.ts` — main and footer navigation from the message keys.

**Pages and components**
- `web/app/page.tsx` — new home. Removed: dark hero, demo range, video, locations strip.
- `web/app/machines/embroidery/page.tsx` (new) — F-13.
- `web/app/embroidery-work/page.tsx` (new) — minimal F-17 page, `indexable:false`.
- `web/app/machines/page.tsx` — adds a link card to the embroidery machine, wrapped in EnglishOnly.
- `web/components/StitchArt.tsx`, `Icons.tsx` (new) — the SVG illustration (stands in for held photos) and the inline icons.
- `web/app/globals.css` — new foundation (tokens, header, footer, buttons) and new components. Removed dead hero/video/strip styles.

**Registry and assets**
- `web/lib/routes.ts` — adds `/machines/embroidery` (targetQuery "jtech embroidery machine") and `/embroidery-work` (utility, noindex). New home title and description; the home targetQuery is unchanged (D-020).
- Deleted: `web/components/DemoVideo.tsx`, `web/public/media/hemming-demo.mp4`, `web/public/images/hemming-demo-poster.jpg` (D-048).

**Temporary bridge (changes F-05 code, D-049)**
- `web/app/enquiry/page.tsx` and `web/components/EnquiryForm.tsx` — `?intent=price|video&product=embroidery` becomes a machine enquiry with the ask pre-written. F-14 removes this.

**Tests**
- New: `tests/qa/F-12-F-13-shell-home-embroidery.spec.ts`.
- Updated for the new IA:
  - `F-01-shell`, `F-01-qa`: nav is 3 links plus Find a shop.
  - `F-02-F-03-catalogue-home`, `F-02-F-03-qa`, `F-08-a11y-seo`: video tests removed with the video; "Help me choose" tests now use `/#choosing-help` or the cards; the mask-composite regression now checks the home photo.

## How to run it
```
cd api && go run .          # or rely on Playwright's webServer
cd web && npm run build && npx next start -p 3100
```
- Open `/`, `/machines/embroidery`, `/embroidery-work`.
- For Kannada, click ಕನ್ನಡ in the header, or set the cookie `lang=kn`.
- Tests: `cd web && npx playwright test` (721 passed, 11 skipped).
- Gate: `npm run verify` (0 errors; 1 known warning: /support orphan, D-028).

## Happy flow
1. `/` → "Jtech sewing machines" with a short answer. Below it: two machine cards and two task rows, on the first screen on both phone and desktop.
2. Tap **Embroidery machine** → `/machines/embroidery`.
   - Shows the h1, the "12-needle embroidery machine" chip, **Ask for price with delivery** and **Ask for a live demo** (jumps to `#demo`).
   - Has no price anywhere.
3. `#demo` → the video demo card links to the request. The Hubballi visit shows as unavailable, with what to do instead.
4. `#included` → the 8-item "What to check" list, then **Ask for a written total** and **Back to the machine**.
5. Tap **ಕನ್ನಡ** → the same page reloads in Kannada; the URL, path and query are kept. Tap **English** → back.
6. Go to `/machines` in Kannada → a yellow notice says the page is in English for now, and the content is marked `lang="en"`.

## Pages / screens touched (for ui-checker)
- `/` → handoff `home`
- `/machines/embroidery` → `emb`, `details` (`#included`), `demo` (`#demo`)
- `/embroidery-work` → `work` (minimal: the empty state only)
- Header and footer on every page; `/machines` (link card added)
- The screen designs are in the private handoff preview. The owner said the shared UI "may not be great", so check usability and consistency, not pixel match.

## API / data changes
- None to the API or database.
- The new `/language` route handler sets one first-party cookie (`lang`, 1 year, `SameSite=Lax`, not `HttpOnly`, because it holds no secret).

## Known limitations
- The Kannada strings are uncertified drafts (D-045). There are no `/kn/` URLs or hreflang.
- Embroidery photos are held (D-043); the illustration stands in and is always labelled.
- The price chooser has no "local shop" option yet (D-049). The demo and price links go to the legacy form until F-14.
- `/embroidery-work` has only the empty state. Listing and the directory come in F-17.
- Every page is now dynamic because of the cookie (POLISH).
- The brand spelling "Jtech" vs the handoff's "J-Tech" is open (D-050).

## Where I'd look hardest
- **`safeReturnPath`** and `/language`: open-redirect attempts (`//`, `/\`, encoded variants, very long values).
- **Hydration:** `LanguageSwitch` sits in Suspense (`useSearchParams`); check the server fallback and the client link match.
- **Header between 56rem and 40rem, and at 320px in Kannada:** the nav becomes a tab row; labels at 360px may wrap to two lines.
- **Honesty:** no price, offer, rating or invented fact on the new pages, including the JS bundles and JSON-LD. The illustration must never read as the machine's output.
- **Accessibility:** `lang` on mixed-language pages, `aria-current`, focus after the `#included`/`#demo` hash jumps, and contrast of the gold on paper (decorative only).

## Review rounds — what changed
- **Round 1:** code-reviewer 1 High / 2 Medium / 2 Low; qa-tester 1 Critical / 1 High / 1 Medium / 2 Low (QA-1 and CR-1 were the same open redirect); ui-checker 1 High / 5 Medium / 4 Low.
  - Fixed: the `/language` open redirect and the 500s on odd `back` values (`safeReturnPath` rewrite, `new URL` same-origin parse); `Secure` cookie over https; the shared `LanguageLink` for the switch and its no-JS fallback (Referer matched against the Host header); `Object.hasOwn` in the enquiry bridge.
  - UI fixes: visible "Illustration" tag and caption on the embroidery hero; tablet nav, footer, hero spacing and badge placement; Kannada headings at weight 700.
  - Not done: UI-10, with the reason in `reports/F-12/ui-r1.md`.
- **Round 2:** all three PASS; no Critical or High. UI-11 (Medium), UI-12 and UI-13 (Low) were fixed after it.
- **Final:** 926 passed, 13 skipped, 0 failed. `npm run verify`: 0 errors, 1 known warning. `go test` ok.
- **New files since round 1:** `web/components/LanguageLink.tsx`; `tests/qa/F-12-qa.spec.ts` (from QA).
