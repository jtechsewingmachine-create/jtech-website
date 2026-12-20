# Features

Status: `todo` · `in-progress` · `done` · `blocked`

Main doc: `dev_ref/wireframe output/jtech-website-handoff.md` (called "Blueprint" below). Visual: `dev_ref/UI ref/Jtech homepage with red heading accents.png` ("UI ref").

| ID | Feature | Depends on | Docs | Wireframes | UI? | Status | Done on |
|----|---------|-----------|------|------------|-----|--------|---------|
| F-00 | Project foundation | — | starter pack, D-001 | — | Yes | done | 2026-11-13 |
| F-01 | Site shell: brand styles, header, footer, mobile nav | F-00 | Blueprint §Navigation | UI ref (header/footer) | Yes | done | 2026-11-13 |
| F-02 | Demo catalogue data + Machines listing `/machines` | F-01 | Blueprint §Machines, §Product listing | UI ref (demo range) | Yes | done | 2026-11-13 |
| F-03 | Homepage `/` | F-02 | Blueprint §Homepage | UI ref (whole page) | Yes | done | 2026-11-13 |
| F-04 | Product detail `/machines/[slug]` | F-02 | Blueprint §Representative Machine Detail, D-003/D-004 | UI ref (style) | Yes | done | 2026-11-13 |
| F-05 | Enquiry form + confirmation (simulated in browser) | F-04 | Blueprint §Enquiry, §Enquiry Confirmation | UI ref (style) | Yes | done | 2026-11-13 |
| F-06 | Support `/support` + Locations `/locations` | F-01 | Blueprint §Support, §Locations | UI ref (style) | Yes | done | 2026-11-13 |
| F-07 | Go enquiry API + connect form | F-05 | D-002, D-006, D-030, D-034 | — | No | done | 2026-11-13 |
| F-08 | SEO + accessibility hardening pass | F-03..F-07 | starter CLAUDE.md, Blueprint §States/a11y findings | — | Yes | done (2026-11-13) | |
| F-09 | Deploy (web + api) | F-08 | starter README | — | No | done (2026-11-13, preview) | |
| F-10 | Launch (real content, labels off, paid plans, indexable, Search Console) | F-09 + owner content + F-18 | `web/FLOW.md` §4, F-09 runbook §Launch, handoff publish-checks | — | Yes | blocked (owner content) | |
| F-11 | Request API v2: guest price/video/visit/help requests, idempotent receipt, staff register | F-07 | Handoff SERVICES §3, D-042, D-044, D-046 | — | No | done | 2026-12-18 |
| F-12 | Shell v2 + English/Kannada: header (Machines · Get embroidery done · Machine help · Find a shop · language), new home | F-11 | Handoff UX-AND-ROUTES §3 home, D-045 | screen `home` | Yes | done 2026-12-18 | Reviewed with F-13; also minimal `/embroidery-work` (empty state, noindex) |
| F-13 | Embroidery machine page `/machines/embroidery` + "What to check" + price/demo choice | F-12 | UX-AND-ROUTES `emb`, `details`, `price`, `demo`; D03 | `emb`, `details`, `price`, `demo` | Yes | done 2026-12-18 | Price chooser shop option waits for F-15/F-16 (D-049) |
| F-14 | Request composer → review → receipt (direct price, video demo); replaces `/enquiry` form, keeps legacy links | F-11, F-13 | UX-AND-ROUTES form/check/submission/receipt; flow_quote, flow_demo, flow_contents | `direct`, `video`, `pending` | Yes | done 2026-12-18 | |
| F-15 | Find a shop: list first, town/PIN search, no-match/another town, Hubballi visit request (map off) | F-14 | flow_visit, flow_remote; D07 | `shops`, `map`, `away`, `visit` | Yes | done 2026-12-18 | Map off (P-13); no listings yet (P-11) |
| F-16 | Shop introduction (`?shop=`), manual recovery, named-shop recipient behind a switch | F-15 | flow_shop; D06, P01 | `intro`, `partner` | Yes | done 2026-12-18 | Off in production (NAMED_SHOPS, P-14) |
| F-17 | Household + owner-help routes: home-sewing, traditional, Stylish Stitcher; Get embroidery done (empty directory); Machine help tasks; demo-model redirects | F-14 | flow_house, flow_white, flow_local, flow_other, flow_care, flow_lessons, flow_repair, flow_design, flow_callback | `sew`,`set`,`white`,`local`,`none`,`care`,`lessons`,`repair`,`supply`,`design`,`help` | Yes | done | 2026-12-18 |
| F-18 | Release evidence: acceptance register run, both languages, widths, private-material scan, return report | F-11..F-17 | Handoff QUALITY-AND-RELEASE, acceptance.csv | — | Yes | done | 2026-12-18 |
| F-19 | Owner answers: WhatsApp acknowledgement + staff alert (mock sender), example embroidery photo, number in schema, live migrations, push | F-18 | D-056, D-057, D-058, `workflow/WHATSAPP.md` | — | Yes | done | 2026-12-19 |
| F-20 | Polish without owner input: error links focus their field, neutral selected style, favicon.ico, equal phone buttons, hydration-safe test; owner status page | F-19 | `workflow/POLISH.md`, `workflow/STATUS.md` | — | Yes | done | 2026-12-19 |
| F-21 | Homepage showcase: dark stage hero and header, red accent in the title, numbered machine tiles (hover only, no rotation) | F-20 | handoff screen `home`, `web/CLAUDE.md` rules 15–16 | — | Yes | done | 2026-12-20 |

## Feature details
### F-00 — Project foundation
- Goal: a running Next.js site from the SEO starter and a running Go service, both tested.
- Includes: `web/` from `seo-starter 2` with `site.config.ts` set to Jtech; Playwright + config pointing at `tests/qa/`; `api/` Go module with `/healthz` and a test; git remote to GitHub.
- Excludes: any real page content.
- Done when: `npm run verify` passes in `web/`; `go test ./...` passes in `api/`; one Playwright smoke test passes.

### F-01 — Site shell
- Goal: every page shares the Jtech look and navigation from the UI ref.
- Includes: colour/type tokens (red `#c8102e`-ish accent, black, white, greys), logo, header nav (Machines, Choosing Help, Support, Locations), footer (Explore / Help / Business incl. Trade Enquiry), mobile menu, skip link, focus styles, prototype notice in footer.
- Excludes: page content.
- Done when: header/footer match the UI ref at 1440/768/375; all nav items are real links; keyboard-navigable.

### F-02 — Demo catalogue + Machines listing
- Goal: one product data file drives every card and detail page.
- Includes: `web/lib/products.ts` (3 demo models, one with two package configurations, fields that can be "awaiting confirmation"); `/machines` intro, "Before choosing" guidance, product cards, empty state.
- Done when: cards show identity, image, suitability, configuration, price status and a detail link; empty data renders the empty state with enquiry route.

### F-03 — Homepage
- Includes: hero (still image, prototype label, Explore machines / Help me choose), "What would you like to sew?" (focus target for Choosing Help), demo range, "See the details in action" media block with still fallback + reduced motion, "Know what you're choosing", locations strip.
- Done when: matches UI ref section order; Help me choose moves focus to the guidance heading; works without JS.

### F-04 — Product detail
- Includes: breadcrumb nav, summary + price status + primary "Ask about this machine" near the top, gallery, configuration/contents (head-only vs package), suitability + limitations, specifications, support & learning, other models; 404 for unknown slug.
- Done when: all 3 demo slugs prerender; unknown slug returns 404; enquiry link carries the model.

### F-05 — Enquiry + confirmation
- Includes: `/enquiry` (fields: name, phone, intent [product/general/support/trade], optional message; prefilled from `?model=` and `?intent=`), validation, submitting, failure with values kept + Retry, `/enquiry/confirmation` with missing-context state. Simulated in the browser for now.
- Done when: invalid input shows text errors; failure keeps values; success shows confirmation that clearly says nothing was sent.

### F-06 — Support + Locations
- Includes: support routes (sales, demonstration, repair, warranty) with pending-information copy; learning links; locations list of 2 clearly fictional entries with service types; empty state.
- Done when: every support route has a contact action to `/enquiry?intent=…`; fictional labels visible.

### F-07 — Go enquiry API
- Includes: `POST /api/enquiries` with validation, size limits, rate limiting, CORS for the web origin; form calls it; storage behind an interface (Supabase Postgres when access is available, otherwise no-op).
- Done when: Go tests cover validation; form shows success/failure from the real API.

### F-08 — SEO + a11y hardening
- Includes: Product/Breadcrumb JSON-LD only for visible content, heading audit, contrast/focus/target-size checks, reduced-motion check, `npm run verify` green on all routes.

### F-09 — Deploy
- Hosting decided (D-031): Vercel (web) + Render (api). Needs human: accounts, domain, secrets.
- Must set on Render: `APP_ENV=production`, `PROXY_SECRET`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `RATE_LIMIT`. On Vercel: `API_ORIGIN`, `PROXY_SECRET` (same value), `SITE_URL`, and `SITE_ENV=preview` until launch.

## Handoff v1.0 features (F-11 to F-18)
Source: private J-Tech implementation handoff v1.0 (18 Dec 2026), kept outside this repo (D-042). UX project revision 15. Six reviewed journeys: direct price (flow_quote), named shop (flow_shop), video demo (flow_demo), Hubballi visit (flow_visit), another town (flow_remote), package contents (flow_contents). The other nine are sketches: build them as safe, truthful routes only.

Rules for all of them: no public price for the embroidery machine anywhere (page, schema, feed, bundle); no invented facts, shops, locations, phone numbers or package contents; a request shows "received" only after the server stored it; a scan or code never shares contact details; features without verified data or staff are switched off with an honest alternative, not a dead button.

### F-11 — Request API v2
- Goal: the server side of every guest request, built first so each UI slice has a real endpoint.
- Includes: `POST /api/enquiries` with an `Idempotency-Key` header = v2 contract (intent price/video/visit/help, product, locale, town or PIN, mobile, reply call/WhatsApp, recipient J-Tech, optional shop introduction, notice version); 422 with stable field codes; 201 receipt with random public reference; identical replay 200 with the same reference; changed replay 409; unknown/server-owned fields rejected; named-shop recipient refused while the switch is off. New additive table `enquiry_requests` with status, assignee and version for the staff register (D-044). Legacy body (no key) still accepted so today's form keeps working. Next proxy forwards the key.
- Excludes: UI, notifications (D-039), named-shop sharing (F-16), applying the migration to the live database (needs owner go-ahead).
- Done when: Go tests cover acceptance C03, C04, C07 (concurrent identical), C09/C10 (replay, conflicting reuse), C11, C13; legacy tests still pass; `npm run verify` green.

### F-12 — Shell v2 + languages
- Includes: header with Machines, Get embroidery done, Machine help, plus Find a shop and English/ಕನ್ನಡ switch; footer keeps Support, Trade enquiry, Contact; home with two machine choices (Embroidery machine / Sewing machine), two task rows, "Not sure which machine?" at `#choosing-help`; translation dictionary with stable keys.
- Done when: both languages render server-side with the right `lang`; old links still land somewhere useful; 320/390/desktop pass.

### F-13 — Embroidery machine page
- Includes: proof block (approved photos only, otherwise a text-first placeholder, D-043), 12-needle identification as stated by the owner, "Ask for price with delivery" (primary) and "Ask for a live demo"; "What to check" checklist (`#included`) with "Ask for a written total" and "Back to machine"; price chooser (J-Tech directly / a local shop) and demo chooser (video / Hubballi).
- Done when: no price, offer schema or cart; direct link to `#included` focuses its heading.

### F-14 — Request composer, review, receipt
- Includes: one shared form (town or PIN, mobile, reply choice, optional shop that helped), "Does this look right? Nothing has been sent.", Change details, Cancel and go home (clears draft), Send request with one idempotency key per reviewed draft, uncertain-state recovery by replay, receipt with reference and who replies, shared-phone reset; language switch keeps the draft. `/enquiry?intent=product|support|trade|general` keep working.
- Done when: acceptance Q01, Q03, Q06, C03–C10, U02, U03, U05 pass in the browser in both languages.

### F-15 — Find a shop
- Includes: `/locations` list first with town/PIN search and Hubli/Hubballi alias, capability labels, "No confirmed shop here yet" with direct request / video / edit town, failed-lookup state; visit request only for a verified demo site; map stays off (no verified coordinates). Fictional example locations removed.
- Done when: Q04 (from list), Q05, M01, M03 pass; zero verified locations still gives a useful page.

### F-16 — Shop introduction
- Includes: `?shop=CODE` validated on the server, "Did this shop help you?" confirm / continue without, editable "Shop that helped you" kept apart from "Who should reply?", manual code entry on another device; named-shop recipient + unchecked permission behind `NAMED_SHOPS` switch (off; synthetic fixtures in tests only).
- Done when: S01, S02, S03, S06, S07, S10 pass against fixtures; production build has no fixture codes.

### F-17 — Household and owner-help routes
- Includes: `/machines/home-sewing`, `/machines/traditional` (head vs full set, motor separate, Awaiting confirmation), `/machines/stylish-stitcher` kept; `/machines/demo-model-2|3` 301 to `/machines/traditional`; `/embroidery-work` with "No makers listed yet" and edit town; `/support` as Machine help with model picker incl. "I'm not sure", tasks learn / repair / supplies / design file each opening a help request with its task kept.
- Done when: Q07, Q08, Q10, Q12, Q13, Q14, Q15, U06 pass or are recorded DEFERRED with the feature off.

### F-18 — Release evidence
- Includes: working acceptance register (private return folder), screenshots 320/390/desktop × English/Kannada, scan of build output for private material and fixtures, filled return report, launch dependency list.

### F-19 — Owner answers of 2026-12-19
- Includes: buyer acknowledgement on WhatsApp (English plus Kannada or Hindi by PIN; only when WhatsApp was chosen) and a staff alert after every stored v2 request, on a logging mock until the Cloud API is configured; the owner's example embroidery photo on the embroidery page, the machines card and the home card; Organization `telephone`; the two `enquiry_requests` migrations applied to the live project; push.
- Excludes: the bot, the inbound webhook and the human handoff (they need the WhatsApp account); telling buyers to expect a WhatsApp message (only once real sending works); the reply language after the buyer writes back (P-18).
- Done when: Go tests cover the language table, opt-in, no resend on replay and the Cloud API payload; the full suite, verify and private scan pass; after deploy, the live API stores a v2 request.

