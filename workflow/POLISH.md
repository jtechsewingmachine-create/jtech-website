# Polish Backlog — low-priority items to fix later
- F-01 UI-3/CR-4 follow-up: `public/logo.svg` and `components/Logo.tsx` are two copies of the logo (public copy needed for Organization schema). Keep in sync, or generate one from the other.
- F-01: "Sewing Machines" tagline in the logo uses system font; outline to paths if a vector tool becomes available.
- F-02 UI-3: phone header nav links are tightly spaced at 375px; revisit if a fifth link is ever added.
- F-02 UI-1: card image treatments are uneven (dark studio photo vs grey "Photo pending") until real photos arrive.
- F-04 UI-3: detail page for models without photos has a large empty media area on desktop; revisit when photos arrive.
- F-08 UI: apple-icon.png dot renders black, not logo red; regenerate with `brand/shoot.mjs` when the logo is final.
- F-08 QA: not covered by automation: real screen readers, real iOS Safari, forced-colors in WebKit, 768px screenshots.
- F-12: every page is dynamic now (the `lang` cookie is read in the root layout). Fine at current traffic; when Kannada moves to `/kn/` paths (D-045), pages can be static again.
- F-14 UI: at 1440px there is empty space between the context card and the contact box (the form card sets the row height).
- F-15: the visitor's Kannada town is matched through a short alias list in `web/lib/shops.ts`. Real listings should carry their Kannada names (P-11).
- F-16 UI-6: shop codes with a hyphen can break across lines in Kannada at 320px; use a non-breaking hyphen or nowrap when real codes are known (P-14).
- F-17 QA-2: drafts use one tab-only slot (D-051). Opening another help task with `resume=1` discards the earlier draft. Consider one slot per scope with a short expiry if visitors lose drafts in practice.
- F-18 QA-2: `/machines/demo-model-2/` (trailing slash) takes two hops (Next's 308 to remove the slash, then the 301). It ends at the right page; fold into one hop only if search tools flag it.
- F-21 UI-2: at 320px in Kannada the "Example photo" tag wraps to two lines on the small home tile. Shorten the Kannada tag, or hide tags under 22rem, once real photos replace the examples (P-15).
- Large-text sweep (found in F-21 QA-3): at 200% text-only size on a 360–390px phone, these still scroll sideways by up to 45px: `.option-card` (/machines/embroidery), `.split-card` (/machines/home-sewing, /embroidery-work), `.facts` pending rows (/machines/traditional, /support), and `.contact-fallback__actions` with the request form (/enquiry). On desktop, text-only 150–200% overflows the header utils and footer nav at 1024px. Whole-page zoom is fine. Fixed already: phone header tabs wrap, the homepage grids, `.guidance__steps` and `.detail-cols`.
- Flaky test: `tests/qa/F-15-qa.spec.ts:92` ("double submit and back/forward") sometimes fails under full-suite load (mobile/webkit) and passes alone (297/297). Add a wait on the URL change after the second submit.

## Done 2026-12-19 (F-20 polish)
- F-04 UI-5: on phones, Retry and Contact support share the row equally.
- F-05: error-summary links move focus into the field and keep its label in view (`web/lib/focusField.ts`, both forms).
- F-08 CR-4: `app/favicon.ico` (16/32/48 px, rendered from `app/icon.svg`).
- F-14: the legacy form marks itself `data-ready` once hydrated; `F-07-api` `fillValid` waits for it.
- F-16 UI-4: the selected option has an ink border on warm sand. Red is kept for errors only.
- F-06 UI-1: on tablets the help tasks sit 2 + 2 + 1 (the last one full width).
- F-20 UI-1: the sticky header's scroll offset matches its two-row height on tablets.
- Removed as no longer applicable: F-06 UI-4 (the support page was rewritten in F-17); F-06 QA (`lib/locations.ts` was replaced by the shop directory in F-15); F-15 CR-2 (closed by F-17, D-055).

## Waiting on owner content (not polish work)
F-01 logo copies and tagline font, F-02 UI-1, F-04 UI-3 and F-08 apple-icon wait for the final logo and real photos (PENDING P-06, P-15). F-15 Kannada aliases and F-16 UI-6 wait for real shops (P-11, P-14).

