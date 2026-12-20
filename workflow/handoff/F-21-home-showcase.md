# Handoff — F-21: Homepage showcase

## Summary
**Update 2026-12-20 (D-061):** the light homepage is back in use. This dark design is kept behind `HOME_THEME` in `web/app/page.tsx`; set it to `"dark"` to switch.

Restyles only the homepage first screen into a dark "stage": a near-black header and hero, the title with "Jtech" in white and the rest in red, and the two machine choices as lit, numbered tiles (01 embroidery, 02 sewing). No content, route, data or copy changed. The owner's 2–3 s machine swap was deliberately not built (D-060).

## Docs this implements
- Handoff screen `home` ("What do you need?", no rotating banners), D13 (no essential motion)
- `web/CLAUDE.md` rules 5, 15 and 16
- D-060

## Files changed
- `web/app/page.tsx` — the h1 is split so the words after "Jtech" sit in `<span class="accent">`. Its text is unchanged in en and kn.
- `web/app/globals.css` — the `.home-hero` block: stage background, `body:has(.home-hero) .site-header` dark header, tile overrides scoped to `.home-hero` (the shared `.machine-card` used on /machines and `.sew-choices` is untouched), CSS counter for 01/02 (`content: … / ""` so screen readers skip it), and three breakpoints (≤40rem rows, 40–64rem overlay tiles, >64rem name under photo).

- `web/lib/messages.ts` — Kannada `homeLabel` now contains the logo's visible words (QA-2, WCAG 2.5.3; affected every page).
- `web/app/globals.css` (shared) — below 64rem the hero grid and the phone card grids use `minmax(0, 1fr)`, and the phone card body has `min-width: 0` (QA-3: no sideways scroll at 200% text).
- `tests/qa/F-21-home-showcase.spec.ts` — QA's tests for this feature.
- `web/CLAUDE.md` — the nextjs-agent-rules block that `next dev` re-adds (committed, as the block asks).

## How to run it
`cd web && npm run dev`, open http://localhost:3000/ at 390, 900 and 1440 px wide, and also in Kannada.

## Happy flow
1. Open `/`. The header and hero are dark, and the title, lede and "What do you need?" are on the first screen.
2. Hover a machine tile. The border turns red and the photo zooms (only without reduced motion).
3. Click a tile or a task row. It goes to the same pages as before.

## Pages / screens touched (for ui-checker)
- `/` (en, kn) → handoff screen `home`; compare with the earlier dark hero (commit 1a5d52a)

## API / data changes
None.

## Known limitations
- The studio photo shows its own table edge low in the sewing tile on wide screens. This is part of the photo.
- The 01/02 numbers show only from 40rem up.

## Where I'd look hardest
- Contrast on the dark header and hero: red text uses #ef3b42, and focus rings use `--on-dark`.
- The `body:has(...)` scope: no other page should get the dark header.
- The Kannada title, which wraps differently.
