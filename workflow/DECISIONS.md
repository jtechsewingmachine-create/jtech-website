# Decisions Log
Every choice not spelled out in the docs, every deviation from the docs, and every doc change.
Format: `## D-001 — <title>` · Date · Feature · Decision · Reason · Docs affected · Approved by (human / builder)

## D-001 — Monorepo layout: `web/` (Next.js) + `api/` (Go)
2026-11-13 · Setup · Next.js site lives in `web/`, built from `seo-starter 2` in the starter pack. Go service lives in `api/`. Design docs stay in `dev_ref/`. · Human chose Next.js + Go; one repo keeps features and commits together. · — · builder

## D-002 — Go's job is the enquiry API, not page rendering
2026-11-13 · Setup · Every page is server-rendered by Next.js (SEO rule 1). Go serves `POST /api/enquiries` and `GET /healthz`. Product data is a typed file in `web/lib/products.ts` until a verified source exists. · Blueprint has no other dynamic data; a Go product API would add a network hop to static pages for nothing. · Blueprint "Reusable product content has no implementation source" finding stays open · builder

## D-003 — Product detail uses real slugs: `/machines/[slug]`
2026-11-13 · Setup · The 3 demo models get their own statically generated pages (`/machines/demo-model-1` …). The enquiry link carries `?model=<slug>` so the form opens with that model. · Resolves the two "catalogue-to-enquiry context handoff not executable" major findings with the smallest working contract. · Blueprint flows · builder

## D-004 — Apply the blueprint's open review findings where they simplify
2026-11-13 · Setup · Product detail groups content into 3–4 sections (not 9); no acknowledgement checkbox on the enquiry form; no pincode field (visitors can put location in the message); no map placeholder on Locations; Trade Enquiry stays only in the footer and as an intent option in the form. · Each is a recommendation in "Open review findings" in `jtech-website-handoff.md`, and each removes code. · Blueprint screens: Enquiry, Locations, Product detail, Navigation · builder

## D-005 — Keep the prototype out of search with the deployment switch, not per-page noindex
2026-11-13 · F-00 · Content routes stay `indexable` in `lib/routes.ts`; the prototype deployment sets `SITE_ENV=preview`, which makes robots.txt disallow everything and sends `X-Robots-Tag: noindex`. Enquiry + confirmation are `indexable: false` permanently (utility pages). · The starter's render gate only checks indexable routes, so marking every page noindex would switch the gate off. Same privacy result, gates stay on. · STARTER-TEMPLATE-HANDOFF said indexable:false per page — deviation · builder

## D-006 — Enquiry storage target is Supabase Postgres, behind the Go API
2026-11-13 · F-07 · Go API stores enquiries in Supabase project `txcqdsbgejhyfcvamwjm` (ap-southeast-1, Postgres 17, empty `public` schema as of 2026-11-13; connector access confirmed). Table created by migration in F-07. · Keeps one database, reached only from the server. · — · builder

## D-007 — Draft target queries
2026-11-13 · F-00 · Registry needs a unique non-empty `targetQuery`; the blueprint has none (UNVERIFIED). Using plain drafts like "jtech sewing machines", marked unverified in `lib/routes.ts`. · Gate requirement. · — · builder

## D-008 — Logo redrawn as SVG
2026-11-13 · F-00 · `web/public/logo.svg` is a hand-traced vector of `dev_ref/UI ref/logo.png` (whose "transparent" background is a painted checkerboard). "Sewing Machines" uses the system Helvetica/Arial, not outlined paths. · Human approved generating an SVG. · — · human

## D-009 — Reviewer agents skipped for F-00
2026-11-13 · F-00 · F-00 is scaffolding with no app logic; the gates + smoke tests cover it. Reviewers run from F-01 on. · Setup doc asks for review after substantial features. · — · builder

## D-010 — Typeface: Red Hat Display via next/font
2026-11-13 · F-01 · Geometric sans close to the UI reference headings; self-hosted at build time, `display: swap`. · Starter warns next/font/google needs network at build; acceptable here, switch to `next/font/local` if CI blocks Google Fonts. · — · builder

## D-011 — Mobile nav is a link row, not a menu
2026-11-13 · F-01 · On phones the 4 main links sit in a row under the logo; no hamburger, no JS. · Blueprint asks for mobile navigation that closes before navigating and doesn't hide the homepage journey; a row with nothing to open meets both with zero script. · Blueprint §Navigation MobileMenuClosure — not needed · builder

## D-012 — Light theme only
2026-11-13 · F-01 · Dropped the starter's dark-mode palette. · Brand design is light with a dark band; an untested dark mode would break the red/black brand look. · — · builder

## D-013 — Footer "Contact" → `/support#contact`
2026-11-13 · F-01 · Blueprint maps Contact → Support screen; the anchor lands on the contact part of that page (built in F-06). · — · — · builder

## D-014 — Demo model 1 is the "Stylish Stitcher" from the supplied photos
2026-11-13 · F-02 · The real Jtech sample unit in `dev_ref/video image generation/assets` is labelled "Stylish Stitcher" on its body, so Demo model 1 uses that name and those photos. Only facts visible on the unit are stated (two dials); the "Japanese Technology" body text is not repeated as a claim. Models 2–3 have no photos and show the "Photo pending" state. · Human approved using the assets. · Blueprint "Demo model 1/2/3" naming · builder

## D-015 — Image labelling
2026-11-13 · F-02 · Every product image carries a caption: "Photo of a sample unit" or "Generated studio image of the sample unit". The generated video is captioned as not a recorded demonstration. Gemini watermarks are cropped out (stills by crop; video by a CSS scale-crop until ffmpeg is available). · Blueprint: generated imagery must not be presented as evidence. · — · builder

## D-016 — Mock prices only on Demo model 2, always labelled "sample price (not a real offer)"
2026-11-13 · F-02 · Shows the head-only vs package price difference the blueprint asks to test; every other price reads "awaiting confirmation". · Blueprint decision on mock prices · builder

## D-017 — Home hero is dark, not light grey
2026-11-13 · F-03 · The UI ref hero is light grey, but every usable product image has a dark studio backdrop; a dark hero lets the image blend in (edge-feathered) instead of sitting as a dark box on grey. Rest of the page follows the UI ref order and styling. · Cinematic look the owner asked for; real assets. · UI ref hero · builder

## D-018 — Home video uses its own Play/Pause button, no native controls
2026-11-13 · F-03 · Native controls get clipped by the watermark crop. One button covers the blueprint's media_playing/media_paused states; nothing autoplays; poster = still fallback; play failure shows a status message. · Simpler than per-browser control styling. · Blueprint §Homepage media states · builder

## D-019 — F-02 and F-03 reviewed together
2026-11-13 · F-02/F-03 · Both share the product card and data; one review round covers both. · Halves review cost with no loss of coverage. · — · builder

## D-020 — Home targetQuery "jtech sewing machine" (singular)
2026-11-13 · F-03 · The home h1 reads "Find your next Jtech sewing machine"; SEO rule 3 needs the h1 to carry the target query, so the draft query became singular. `/machines` keeps "jtech sewing machine models" and its h1 now contains it. Both still unverified (D-007). · Review CR-5, QA-1 · — · builder

## D-021 — Machine detail: no Product schema, breadcrumb schema only
2026-11-13 · F-04 · Product JSON-LD would advertise demo items and mock prices as real offers; only BreadcrumbList (visible trail) is emitted. Add Product schema when verified models and prices exist. · SEO rule 8 + content rules · — · builder

## D-022 — Enquiry: machine is a select in the form, not a "Change machine" link
2026-11-13 · F-05 · The blueprint's "Change machine" goes back to the listing; a select inside the form lets the visitor change machine without losing typed values. A "browse machines" link is still in the summary. · Simpler and keeps entries. · Blueprint §Enquiry `Change machine` · builder

## D-023 — Simulated submission fails only when offline; confirmation context in sessionStorage without personal data
2026-11-13 · F-05 · `simulateSubmit` waits 600 ms and fails when `navigator.onLine` is false, giving a real, testable failure path. The confirmation page receives only intent label and machine name via sessionStorage; name and number never leave the form. `/enquiry` renders per request (reads `?model`/`?intent`) and is noindex. · Blueprint: simulated lifecycle with invalid/submitting/failed/success states; privacy finding. · — · builder

## D-024 — F-04 and F-05 reviewed together
2026-11-13 · F-04/F-05 · The detail → enquiry handoff is the core journey; one review covers both ends. · Same reason as D-019. · — · builder

## D-025 — Detail and enquiry target queries follow their h1
2026-11-13 · F-04/F-05 · targetQuery became "jtech stylish stitcher", "jtech demo model 2", "jtech demo model 3", "contact jtech", "your jtech enquiry" so each h1 carries its query (SEO rule 3). Still unverified drafts (D-007); revisit with real research and real model names. · Review CR-1 · — · builder

## D-026 — Uppercase URLs 301 to lowercase (middleware)
2026-11-13 · F-04 · `web/middleware.ts` redirects any non-`/_next`, non-`/api` path containing uppercase letters. · Case-insensitive file systems served prerendered pages for case variants with 200 (QA-4); a lowercase URL is the one true successor. · web/CLAUDE.md rules 6/7 · builder

## D-027 — Enquiry phone rule: 10 digits starting 2–9, optional +91/91/0
2026-11-13 · F-05 · Rejects 0000000000/1234567890-style input; accepts Indian mobiles and landlines with STD code. Go API (F-07) must mirror it. Owner may tighten later. · QA-2 · — · builder

## D-028 — /locations is noindex while its entries are fictional; /support orphan warning accepted
2026-11-13 · F-06 · Fictional locations must never be indexed (blueprint). `/support` triggers the registry's "orphan" warning because it has no cluster; it is linked from the header, footer, home and every machine page, so the warning is a heuristic miss, not a real orphan. · — · — · builder

## D-029 — Decorative arrow kept out of link names
2026-11-13 · F-06 · `.link-arrow::after` uses `content: "→" / ""` so screen readers don't read "right arrow"; hidden link suffixes read "for X"/"at X" (e.g. "Contact about this for General repairs"). Affects every arrow link site-wide. · Found while testing accessible names. · — · builder

## D-030 — Enquiries are stored for real (human)
2026-11-13 · F-07 · Go API validates and saves enquiries to a Supabase Postgres table, server-side only (no browser access; RLS on, no anon policies), deleted after 90 days. Form drops the "simulation" wording and gains a short privacy line. Who reads enquiries is still to be named by the owner. · Human chose "Store for real". · Supersedes the simulated-only parts of D-006/D-023 · human

## D-031 — Hosting: Next.js on Vercel, Go API on Render (human)
2026-11-13 · F-09 · Vercel paid plan once commercial (starter README note). Human creates the accounts; builder writes the config. · Human choice · — · human

## D-032 — Go API talks to Supabase over REST (no DB driver), proxied same-origin by Next
2026-11-13 · F-07 · Go uses only the standard library: POST to `<SUPABASE_URL>/rest/v1/enquiries` with the server-side secret key. Next rewrites `/api/enquiries` → `API_ORIGIN` (build-time), so the browser never calls another origin (no CORS; CSP unchanged). Spam controls: per-IP fixed-window limit (5 per 10 min, `RATE_LIMIT`), honeypot field, 8 KiB body cap, JSON-only. Logs never contain personal data. The API's model list is guarded against drift by a Go test that reads `web/lib/products.ts`. · Avoids adding pgx; keeps one origin. · — · builder

## D-033 — Database is the last line of validation
2026-11-13 · F-07 · `public.enquiries` has CHECK constraints matching the API rules (name 2–80 chars, phone `^[2-9][0-9]{9}$`, intent enum, model slug shape, message ≤ 1000), RLS on with no policies, privileges revoked from anon/authenticated (verified: browser key gets 401/permission denied for insert and select), and a pg_cron job deleting rows older than 90 days. Migration kept in `supabase/migrations/`. · Defence in depth for personal data. · — · builder

## D-034 — Enquiry proxy is a Next route handler with a shared secret (supersedes the rewrite in D-032)
2026-11-13 · F-07 · `web/app/api/enquiries/route.ts` forwards to `API_ORIGIN` with `X-Proxy-Secret` and `X-Client-IP` (from Vercel's x-forwarded-for). The Go API requires the secret in production (403 otherwise; refuses to start without `PROXY_SECRET`), trusts `X-Client-IP` only with a valid secret, and never reads X-Forwarded-For. Rate limiting now counts every request, and JSON with trailing data is rejected. · Review CR-1/CR-2/CR-4, QA-1/QA-2/QA-3/QA-4: the rewrite + left-most XFF let anyone bypass the limit, and the API was reachable directly. · — · builder

## D-035 — Accessibility + cross-browser gates in the test suite
2026-11-13 · F-08 · `@axe-core/playwright` (dev only) scans every route and the form error/success states for WCAG 2.2 A/AA; heading order, reduced motion, tap targets (≥44px tall, ≥24px wide), sitemap contents, OG image/icon/logo resolution are asserted. A WebKit (Safari engine) project runs the suite except Tab-key tests (Safari's default skips links) and one back/forward/reload test that crashes the WebKit engine itself. · Blueprint a11y findings ask for evidence, not intent. · — · builder

## D-036 — Social card, raster logo, favicon
2026-11-13 · F-08 · `public/og.png` (1200×630) rendered from HTML with the generated studio image and the logo; `public/logo.png` (transparent) for Organization JSON-LD, since Google requires a raster logo; `app/icon.svg` and `app/apple-icon.png` from the J mark. Regenerate if the logo changes. · Starter referenced a missing /og.png. · — · builder

## D-037 — WebP only for next/image; focus ring white on dark surfaces
2026-11-13 · F-08 · `images.formats` is `["image/webp"]` (AVIF dropped). Focus outline uses `var(--focus, var(--red))`; hero, `.band--dark` and footer set `--focus` to `--on-dark`. The confirmation page moves focus to its result heading after client navigation. · QA-r1 High: cold AVIF encodes of the 1800px hero hung `/_next/image` (Accept avif) and timed out page loads; WebP-only requests returned in 0.1s. QA-r1 Medium: red focus ring was 2.85:1 on #1E1E1E (WCAG 1.4.11 needs 3:1), and focus landed on <body> after submit. · — · builder

## D-038 — Free hosting plans for the private preview
2026-11-13 · F-09 · Owner chose Render free (API) and Vercel Hobby (web) while the site is a noindexed preview. Render free sleeps after 15 min, so the proxy timeout is 55s (`maxDuration` 60), and the enquiry page sends a GET to `/api/enquiries` on load, which pings the API's `/healthz` to wake it. Before public launch: Render Starter (always on) and Vercel Pro (Hobby is non-commercial per Vercel's terms). · Owner decision via question. · — · owner

## D-039 — Domain bought; enquiry reading deferred to a separate admin site
2026-11-13 · F-09 · Owner bought `jtechsewingmachines.com`. Nobody reads enquiries yet; the owner will build a separate admin-facing site later, and notifications are deferred until then. This site stays the public product site only. Enquiries save end to end (verified live: test row in `public.enquiries`). · Owner answers to the open questions. · — · owner

## D-040 — Template merchant-feed record lives in `lib/merchant-products.ts`
2026-11-23 · seo-starter upgrade · The new template ships `lib/products.ts` (merchant `Product` type, empty list, drives `/feeds/products.xml` and `productJsonLd`). Jtech already has `lib/products.ts`, the demo catalogue every page imports, with a different shape and sample prices. Copied the template file unchanged as `lib/merchant-products.ts` and pointed the feed route and `seo.ts` at it; the check scripts only read the served feed. The list stays empty: demo machines must not enter a merchant feed or Product schema until prices, availability and identifiers are real. · Builder decision (no overwrite of Jtech work). · — · builder

## D-041 — Engineering workflow kit v0.2 adopted; hosting stays Vercel + Render
2026-11-30 · workflow · Adopted `dev_ref/engineering-workflow-kit/` (v0.2) alongside SEO starter v4 and playbook rev104. Owner instruction: ignore the kit's GCP + Cloudflare hosting, the site stays on Vercel (web) + Render (Go API) + Supabase (D-031, D-038). Existing records stay authoritative: `workflow/ENGINEERING.md` is an index with inputs, resolutions, HLD and boundaries, not a second decision log. Checkpoint mode and the feature loop are unchanged; the template's numbered rules stay word for word in `web/CLAUDE.md`. v4 review items added to code-reviewer (SEO gates) and ui-checker (web acceptance checklist) in `.claude/agents/` and `.codex/agents/`; launch added as F-10 per the setup doc. Template additions copied into `web/` without overwriting Jtech files: `FLOW.md`, `ai-visibility/`, `scripts/ai-visibility-summary*.mjs`, README. · Owner instruction + builder decision. · — · owner/builder

## D-042 — J-Tech implementation handoff v1.0 is the product input for F-11 to F-18 (human)
2026-12-18 · F-11 · Owner instruction: implement the private handoff `J-Tech-Implementation-Handoff-v1.0.zip` (sha256 0700b52f5c21…, UX project rev 15) in this site, preserving working functionality and never inventing business facts. It changes the IA (Machines · Get embroidery done · Machine help · Find a shop), adds the large embroidery machine with private quote only, Kannada, guest requests with review and durable receipt, and shop introductions. Where it differs from `dev_ref/wireframe output/` the handoff wins for these journeys; the content rules in `CLAUDE.md` still apply. The handoff folder stays outside the repo and is never committed or published (it holds private costs, notes and unapproved assets; the repo is public). Private return notes go to `~/Downloads/J-Tech-Return/`, not the repo. · Owner instruction in chat. · Blueprint journey Home → Machines → Detail → Enquiry extended · human

## D-043 — Handoff photos are not imported until approved
2026-12-18 · F-11 · Every image in the handoff's `04-Assets/photographs.csv` is "hold for review" and the repo is PUBLIC on GitHub, so committing them publishes them. Pages that need the embroidery photos render a text-first proof block with a "Photo awaiting approval" state; a single list in code switches each approved image on. The Stylish Stitcher photos already on the site stay (D-014, human-approved). · Handoff 04-Assets README: "Import only individually approved, optimised derivatives". · — · builder (owner to approve images)

## D-044 — Staff work list for the pilot is the protected Supabase table, not a page on this site
2026-12-18 · F-11 · The handoff asks for "a protected staff work list"; D-039 says reading enquiries belongs in a separate admin site later. Smallest honest version: requests land in `public.enquiry_requests` with `status` (received → assigned → in_progress → waiting_customer → resolved, plus closed/withdrawn/cancelled), `assignee`, `next_action`, `version`; staff use the Supabase dashboard (already access-controlled) as the register. No staff login is added to the public site. Notifications stay deferred (D-039) and are a launch dependency. · Keeps D-039; handoff SERVICES §1 allows "a simple authorised register". · — · builder

## D-045 — Kannada via a language cookie on the same URLs, not indexed yet
2026-12-18 · F-12 · English stays the indexed language. A `lang=kn` cookie (set by the header switch, works without JS) renders the same pages in Kannada server-side with `<html lang="kn">`; forms switch language in place so drafts survive. The Kannada strings are the handoff's uncertified drafts, so no `/kn/` URLs, hreflang or Kannada sitemap until a local speaker approves them; then move to `/kn/` paths. · Handoff D13 and UX §English and Kannada: switching must keep task, draft and errors; "No one has certified the translations". · — · builder

## D-046 — Request API v2 lives beside the legacy contract on the same path
2026-12-18 · F-11 · A POST to `/api/enquiries` with an `Idempotency-Key` header uses the v2 contract (handoff SERVICES §3) and the new table; without the header the legacy name/phone/intent body and `public.enquiries` work as before, so the live form keeps working until F-14 replaces it. Replay of the same key + same payload returns the stored receipt (no separate receipt endpoint). The payload fingerprint is SHA-256 of key + canonical payload and the key is stored only as its SHA-256, so no plain copy of the request is kept twice. v2 phones are Indian mobiles (6–9 first digit, as in the reviewed preview) because the reply is a call or WhatsApp; legacy keeps D-027. Errors are 422 with stable codes the page translates; nothing user-typed is echoed. · Handoff SERVICES §3, acceptance C07–C10, C13. · Supersedes nothing; extends D-030/D-034 · builder

## D-047 — Sample prices, fictional shops and demo models leave the public site as their replacements ship
2026-12-18 · F-11 · Handoff: "dummy prices or generic locations cannot populate production" and "No dummy entry in the live list". D-016's sample prices and D-028's fictional locations are retired: fictional locations go in F-15, `demo-model-2`/`demo-model-3` 301 to `/machines/traditional` in F-17 (one-to-one successor: the traditional machine page). Until then they stay as they are. · Handoff DECISIONS production clarification 2, DELIVERY-PLAN §2. · Supersedes D-016, D-028 when F-15/F-17 land · builder

## D-048 — Home: two machine choices and two tasks; the demo video and demo range leave the home
2026-12-18 · F-12 · The handoff home (`home` screen) is a question ("What do you need?") with Embroidery machine / Sewing machine and two task rows, then "Not sure which machine?" at `#choosing-help` and how asking works. The old dark hero, the three-card demo range, the hemming video and the locations strip are removed; `DemoVideo.tsx`, `hemming-demo.mp4` and its poster are deleted (the video showed a demo machine and nothing on the new journeys plays it). Owner asked for a better UI than the reference, so the look is new, not copied: warm paper ground, logo red for actions, a gold "running stitch" as the one decorative motif. The embroidery card uses an SVG illustration of an embroidered neckline (`StitchArt`), always tagged "Illustration", because the handoff photos are on hold (D-043); the sewing card uses the approved studio photo tagged "Studio image". · Owner: "make UI great, the one I shared may not be great"; handoff UX §home. · Supersedes D-017 (dark hero) and D-018 (home video); D-020 targetQuery kept · builder

## D-049 — F-13 price chooser shows only "Jtech directly" until a confirmed shop exists; bridge to the old form
2026-12-18 · F-13 · The handoff price chooser offers Jtech directly or a local shop. There are no confirmed shops yet (fictional ones retire in F-15, named shops wait for F-16), so a "local shop" option would lead nowhere: the page offers "Ask for price with delivery" (Jtech replies directly) and the chooser gains the shop option in F-15/F-16. The Hubballi visit is shown as unavailable because `VISIT_REQUESTS` is off. Until F-14 replaces the form, `/enquiry?intent=price|video&product=embroidery` lands on the legacy form as a machine enquiry with the ask pre-written in the message, so no visitor hits a blank form. · Never offer a path that cannot be fulfilled; handoff flow_quote works without a shop. · — · builder

## D-050 — Brand spelled "Jtech" on the site (open question for the owner)
2026-12-18 · F-12 · The handoff writes "J-Tech"; the logo, domain, schema and every existing page say "Jtech". Changing the public name is the owner's call, so the site keeps "Jtech" and the question is in the F-12 checkpoint. · Never change a business fact by inference. · — · builder (owner to confirm)

## D-051 — Request form v2 on `/enquiry` by intent; tab-only draft; shared-phone rules
2026-12-18 · F-14 · `/enquiry?intent=price|video&product=embroidery` renders the new form: edit → review ("Does this look right? Nothing has been sent.") → send → receipt, on one URL (CH-002 route map); every other `/enquiry` link keeps the legacy form, marked English, until F-17 moves help requests to v2. The draft lives in `sessionStorage` (this tab only, never sent anywhere) and is restored only when the URL carries `resume=1`, a flag the page adds itself (never a typed value), so a reload or language switch keeps the draft while a new arrival from a link starts empty. One attempt key per reviewed draft; an unanswered send ("We're checking if your request arrived.") blocks editing and is resolved by resending the same attempt (C08, C09). After success the draft and phone are dropped and only the receipt remains; "Go to the home page" and "Cancel and go home" clear storage and replace the history entry, so Back on a shared phone does not reopen it. The legacy `/enquiry/confirmation` stays for legacy enquiries. A fresh arrival from a link discards this tab's unresolved attempt too: if it reached the API the request still exists and is answered, it just cannot be shown again in this tab (accepted for the shared-phone rule). No phone fallback is shown because no business number is verified yet (U05 open, owner decision). · Handoff UX "Form", "Check and edit", "Submission", "Receipt"; acceptance C03–C10. · Supersedes the D-049 bridge · builder

## D-052 — Business contact number and mock-first working mode (human)
2026-12-18 · F-14 · Owner gave +91 63619 56388 as the business number ("later it's prone to change"). It lives only in `web/lib/site.config.ts` (`site.contact`) and is shown beside the request form as Call (tel:), WhatsApp (wa.me) and Copy number, with the note that calling or opening WhatsApp does not send the form (handoff U05). Not added to Organization schema until the owner confirms it is final. Owner also set the working mode: keep building the remaining features without waiting; where an API, account or manual setup is missing (WhatsApp Business API, notifications, live migration…), build with mocks or switches and list the gap in `workflow/PENDING.md`; report "done" only when what remains needs the owner. · Owner instruction in chat. · Replaces the per-feature wait for "continue" (checkpoint mode → autopilot with a pending list) · human

## D-053 — Find a shop: in-app directory with no listings yet, town carried into requests, visits only for a verified site
2026-12-18 · F-15 ·
- **Directory:** `/locations` is built from a server-only directory (`web/lib/shops.ts`, CH-003) with the handoff's Location fields and separate capabilities: price, demo, home sewing, repair, supplies, training. One never implies another.
- **Production data:** zero approved listings until the owner confirms shops (PENDING P-11). The fictional examples are removed (D-047 done for locations).
- **Page states:**
  - list first;
  - town/PIN search (GET, no GPS, works without JavaScript);
  - Hubli/Hubballi and other well-known spelling aliases, shown under one standard name;
  - "No confirmed shop here yet" with direct price / video / change town; the town is carried into the request as `&place=` (Q05);
  - a failed lookup ("We couldn't load the shop list… not a sign that there is no shop near you", retry and direct routes, M03);
  - an invalid entry tied to the field.
- **Need filter:** a "What do you need?" filter replaces a header-entry chooser; a home-sewing or repair visitor is offered "Ask Jtech for help", never an embroidery quote.
- **Shop cards:** name, place, capability labels, "Confirm the address and opening time before travelling", and the last-check date. No phone, directions or map: no listing has verified coordinates, and the map stays off.
- **Visit requests:** offered only from a listing marked as Jtech's verified visit site (`visit: true`). Requests still go to Jtech, and the receipt says to wait for a confirmed time before travelling (Q04). Without such a site, `intent=visit` shows the video-demo form with a note. The API still refuses visits unless `VISIT_REQUESTS=on`.
- **Machine page:** the Hubballi visit card and "Or see confirmed local shops first" link appear only when the directory has such data.
- **Deferred:** repeated place names (two towns with one name) need a place list Jtech does not have; for now one name maps to one town.

Sources: handoff UX "List, map and no match", SERVICES §2–3, acceptance Q04, Q05, M01, M03. Supersedes D-028 (fictional locations) · builder

## D-054 — Shop introduction and named-shop requests: tab-only memory, independent recipient, server-checked permission behind NAMED_SHOPS
2026-12-18 · F-16 ·
- **Shop links:** `?shop=CODE` on the home and embroidery pages is checked on the server against the shop directory before any name is shown. An unknown, paused or retired code reads "We couldn't find this shop code", so an old QR never names a new business. "Continue without a shop" is always there.
- **Confirming a shop:** "Yes, remember this shop" keeps `{code, name}` in this tab only (sessionStorage `jt-intro`), until a retention policy is agreed (handoff D06). The confirmed shop fills "Shop that helped you" as `qr_confirmed`. Any edit makes it `manual`. Clearing it forgets it. A receipt, Cancel or Home clears it (shared phone). The code leaves the address by a history replace.
- **Introducer vs recipient:** independent (D06). A scan never makes a shop the recipient.
- **Named-shop requests:** only when `NAMED_SHOPS=on` (web and API), only for price requests, and only from a shop's own "Ask this shop for a price" (`&recipient=CODE`, checked on the server).
  - "Who should reply?" offers Jtech directly or Jtech and that shop.
  - A permission box (never pre-ticked) says what is shared (mobile number, town, this request) and why.
  - Switching recipient clears it.
  - The payload carries `recipient {named_shop, id, revision}` and `shopShare {granted, shopId, revision, purpose: price, noticeVersion}`.
- **Server checks:**
  - At every send, the web proxy checks the shop against the directory and passes `X-Recipient-Check` (a browser-set value is replaced).
  - The API applies the check only after the resend lookup, so a committed request keeps its receipt. A paused or changed shop gives 409 `recipient_changed`; the page keeps the details, removes the shop option and offers Jtech (S03).
  - Missing or mismatched permission gives 422 `shopShare` (S02).
- **Storage:** a new migration adds the recipient shop, its revision, the notice version and the grant time, with constraints. It is not applied (P-01).
- **Not built:** partner-side views, notifications to shops, and S04/S05/S08/S09 (staff and partner operations). They need owner decisions and accounts (P-14).

Sources: handoff UX "Shop-originated entry", SERVICES §2–4, decisions D06/P01, acceptance S01, S02, S03, S06, S07, S10 · builder

## D-055 — Household and owner-help routes: help requests on v2, a traditional page instead of sample listings, an empty garment directory
2026-12-18 · F-17 ·
- **Help requests:** every owner-help task (learn, repair or warranty, thread and supplies, design file, something else) and every home-machine question opens the shared request form as `intent=help` with its `topic`. The machine (`product`) is optional ("I'm not sure" sends none), and the variant (`head`/`set`) exists only for the traditional machine.
  - The form adds an optional note (at most 300 characters, line breaks kept). Over the limit the note is kept and flagged, never cut.
  - Help always goes to Jtech: there is no shop choice and no permission box, and a shop's help action never shares the number (Q15).
  - Each task's text and receipt say what is not confirmed (repair, visit, fee, warranty cover; design scope, rights and stitch test). No setup or repair instructions are published (Q12–Q14).
  - A draft is stored per task and machine, so a repair draft never fills a lessons form.
- **Machine help (`/support`):** a machine picker with "I'm not sure", and tasks filtered by machine (a design file only for the embroidery machine or "not sure"). Now in English and Kannada (it was English-only, D-045).
  - Old links still work: `/support`, `/support#contact` (now the business contact) and the legacy forms (`/enquiry?intent=support|trade|product|general`). They stay on the legacy form instead of being guessed into a v2 task: their intent is kept as it was (U06).
- **Home machines:**
  - `/machines/home-sewing` puts the traditional black machine beside the white Stylish Stitcher.
  - `/machines/traditional` is a page of its own: head only vs full set, "Already have a table?", and motor, pedal, belt, accessories and installation separate unless confirmed in writing. Models, photos, price and warranty read "Awaiting confirmation" (P-15).
  - The two sample listings `/machines/demo-model-2|3`, with their mock prices, are retired with a 301 to `/machines/traditional`, their one-to-one successor (web rule 6).
  - The Stylish Stitcher page keeps its slug and photos, and asks with a v2 household request that keeps the machine.
  - The variant travels into the shop search (`/locations?need=home&product=traditional&variant=head`) and from there into each shop's help link (Q07). The home page's sewing card now opens `/machines/home-sewing`.
- **Shop cards:** home, repair, supplies and training actions open v2 help requests with the matching topic and the shop's town (closes F-15 CR-2). "No confirmed shop" for a help need does the same.
- **Garment work (`/embroidery-work`):** a GET search by town or PIN, with "My garment" / "Extra shop orders" kept in the URL. With no opted-in makers (P-17), every search says so, offers another place, and never suggests a machine seller (Q10). A machine-ready design file links to machine help; buying a machine stays a separate link.
- **Review follow-ups (round 1):** on a help request the optional "Shop that helped you" field is hidden unless a confirmed scan filled it (or it already holds text the visitor can clear), so help never reads as a shop choice. `/machines` is translated; only the English demo product card keeps `lang="en"` with a short Kannada note.
- **Not built:** maker profiles, cards and contact (they need opted-in makers); private uploads and repair history (handoff: later, once verified); checkout.

Sources: handoff UX "Home machines", "Garment work", "Owner help", §2 migration table; SERVICES `intent`; acceptance Q07, Q08, Q10, Q12–Q15, U06 · builder


## D-056 — Owner's embroidery photo published as an example photo (human)
2026-12-19 · F-19 · Owner: "currently just take example of the embroidery photo … we are just mocking it and making it work, and after that we'll go for perfection". Handoff photo 6524 (front view, red sample cloth; no people, no serial plate, no location metadata) is published as `web/public/images/embroidery-machine-front.webp`. It is re-encoded with all metadata stripped (only the colour profile was present) and renamed so the handoff file name is not public. It replaces the stitch illustration on the embroidery page hero (priority image, full alt text), the `/machines` card and the home card (decorative, `alt=""`, the link names the machine). The tag reads "Example photo" and the caption says more photos will follow, so the page does not present it as a full photo set. The unused `StitchArt` component is removed. The other 18 handoff images stay held. · Owner instruction in chat; handoff 04-Assets README (check people, edges, private details). · Supersedes D-043 for this one photo · human

## D-057 — WhatsApp is the reply channel: automatic acknowledgement + staff alert, on a mock sender until the API exists (human)
2026-12-19 · F-19 · Owner answers: WhatsApp (familiar to Indian buyers, and a bot and a person can share it later); every request gets an automatic reply, and when the bot decides a person is needed the conversation goes to a person on WhatsApp. The language follows the buyer's PIN code, not the IP address: English always, plus Kannada for Karnataka or Hindi for Hindi-speaking states, combined in one message.
- **Built:** after a v2 request is stored (201 only), the API composes a buyer acknowledgement and a staff alert (`api/notify.go`). They are sent in the background and never affect the receipt. A replay or a refused request sends nothing.
- **Opt-in:** the acknowledgement goes only to buyers who chose WhatsApp as the reply channel. A buyer who chose "Call" gets no WhatsApp message (WhatsApp's opt-in rule; their own choice). Staff are alerted for every request.
- **Language rule:** the PIN's first two digits decide (Karnataka 56–59; the Hindi-speaking states listed in `workflow/WHATSAPP.md`). Without a PIN, a known Karnataka town adds Kannada. Otherwise a buyer who used the site in Kannada gets Kannada; anyone else gets English only (Marathi, Tamil… were not asked for).
- **Sender:** a logging mock by default (the number is masked; the full text is printed outside production only). The Cloud API sender is coded and tested against a local server only, and switches on when `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` are set. Templates and setup steps: `workflow/WHATSAPP.md`.
- **Not built:** the bot, the inbound webhook and the handoff to a person (they need the account). The site does not yet tell buyers to expect a WhatsApp message, because nothing is sent.
- **Open:** which language to use after the buyer writes back (owner: "something we have to think about"). The proposed default is in WHATSAPP.md, as PENDING P-18.
· Owner answers in chat, 2026-12-19. · Replaces "no notifications" in D-039 for v2 requests · human (rules) + builder (opt-in, fallbacks)

## D-058 — Owner confirmations: number final, "Jtech", public machine name, migrations and push approved (human)
2026-12-19 · F-19 ·
- The business number +91 63619 56388 is confirmed. It now also appears as `telephone` in the Organization schema (it is shown on the request page), from the same `site.contact` source.
- The brand is spelled "Jtech" (closes D-050). The public machine name is "Jtech embroidery machine" (closes P-07).
- The owner approved applying the two `enquiry_requests` migrations to the live Supabase project and pushing once the changes pass all checks (closes P-01 and P-02 when done).
- The legacy API's model list dropped `demo-model-2`/`-3`. F-17 retired them from the catalogue, but `knownModels` still listed them. `TestKnownModelsMatchWebCatalogue` caught it once Go's test cache was bypassed (`go test -count=1`). Earlier "go test ok" results for F-17 and F-18 came from the cache.
· Owner answers in chat, 2026-12-19. · Closes D-050 · human

## D-059 — WhatsApp phase 1: one automatic message and human replies, no bot (human)
2026-12-19 · after F-20 · Owner's decision after the cost comparison: when a buyer sends a request, their number gets one pre-written WhatsApp message, staff learn there is a new customer, and a person replies by hand. There is no bot for now. Later possibilities are kept in `workflow/WHATSAPP.md` ("Later: possibilities") and not built.
- **Already built (F-19).** The template acknowledgement goes only when the buyer chose WhatsApp, and the staff alert goes for every request. No code changes; the docs were updated.
- **Costs (checked 2026-12-19).** Meta bills per delivered message. A utility template costs about ₹0.14 including GST. Replies inside the 24-hour window are free up to 1,000 a month per number, since Meta's change of 1 October 2026. Phase 1 at 100 requests a month is about ₹15–30. India rupee rates come from third-party guides; Meta's rules come from its developer pricing page. Check both against Meta's INR rate card in step A.
- **Inbox.** Preferred: the WhatsApp Business app on the business number, linked to the API ("coexistence"), at ₹0 a month. Eligibility is checked in step A.
- **Numbers.** The format is already validated (10-digit Indian mobile, 6–9). Whether a number has WhatsApp cannot be checked beforehand. An undelivered message is not charged, but staff only hear of it once the delivery-status webhook exists (proposed, later item 1).
· Owner in chat, 2026-12-19. · Defers P-19 · human


## D-060 — Homepage showcase: a dark stage, both machines always visible, no auto-rotation (builder, owner's call delegated)
2026-12-20 · F-21 · The owner asked for a more premium homepage, like premium bike and car brand sites, and suggested a machine picture that swaps to the embroidery machine every 2–3 seconds. The owner left the choice to the builder ("if you think that this is better for better UX… it's your call").
- **Built:** the homepage header and hero are near-black (the old studio-hero feel). "Jtech" is white and the rest of the title is red. The two machines are lit tiles numbered 01/02. The name is laid over the photo on tablets and set under it on wide screens and phones. The photo zooms on hover, only when reduced motion is not requested. The gold running stitch from the footer closes the band, and the cream sections below are unchanged.
- **Not built: the 2–3 s swap.** The handoff home screen says "No rotating banners", D13 says "no essential motion", and `web/CLAUDE.md` rule 15 forbids animation on page load. A carousel also hides one of the only two choices half of the time. Both machines stay visible and clickable instead.
- The dark header is scoped to the homepage (`body:has(.home-hero)`), and other pages keep the white header. It is solid, not translucent, so the red "Find a shop" stays above 4.5:1 (axe).
· Owner in chat, 2026-12-20. · builder

## D-061 — Homepage: light design in use, dark design kept behind a switch (human)
2026-12-20 · after F-21 · The owner liked the dark showcase (D-060) but worried it could feel overwhelming to buyers, so the original light homepage is back for now. The dark design is kept so it can return at any time.
- **Switch:** `HOME_THEME` in `web/app/page.tsx` (`"light"` | `"dark"`). With `"dark"`, the hero gets `home-hero--dark` and the title gets its red accent span. Every dark style in `globals.css` sits between the "DARK homepage design" and "end of the DARK homepage design" markers, scoped to `.home-hero--dark`, so nothing is commented out or deleted.
- **Light** is exactly the pre-F-21 homepage. The large-font fixes from the same day apply to both designs.
- **Tests:** the dark-only checks in `tests/qa/F-21-home-showcase.spec.ts` skip themselves while light is on. With the switch on dark, all 136 pass.
· Owner in chat, 2026-12-20. · Amends D-060 · human
