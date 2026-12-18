# Pending — what needs the owner, and what is mocked meanwhile

The single list of work that is blocked on the owner: decisions, accounts, APIs, content or manual setup. Everything else is built; where a missing piece would block a feature, the feature runs on a mock, a switch or honest "not available yet" copy, and the row says so.

**For a new chat:** read this file after `workflow/FEATURES.md`. Never treat a row here as done until the owner's answer is recorded in the row and in `workflow/DECISIONS.md`. Owner working style (2026-12-18): keep building through the features; mock what is blocked; list it here; report "done" only when everything left is in this file.

Last updated: 2026-12-18 (F-11…F-18 done; everything left below needs the owner).

## Before the next deploy (order matters)

| # | Needs | Why it blocks | Meanwhile | Ref |
| --- | --- | --- | --- | --- |
| P-01 | Owner go-ahead to apply `supabase/migrations/20261218000000_create_enquiry_requests.sql` and `20261218010000_enquiry_requests_named_shop.sql` (in that order) to the live Supabase project | The new request form (F-14) writes to `public.enquiry_requests`. Pushing the code before the table exists makes every live price/video request fail ("We're checking…"). | Local and tests use the API's in-memory store. Nothing is pushed. | D-044, D-046 |
| P-02 | Owner go-ahead to push to GitHub (auto-deploys Vercel + Render) | All work since F-11 is in local commits only. Before the push: full Playwright suite, `npm run verify`, `go test`, and the private release scan kept in the owner's return folder (F-18). | Commits stay local. | F-11…F-18 |

## Contact and replies

| # | Needs | Meanwhile | Ref |
| --- | --- | --- | --- |
| P-03 | Confirm the business number is final. Given 2026-12-18: **+91 63619 56388**, "prone to change". | Used on the request page as call / WhatsApp / copy (U05). One source: `web/lib/site.config.ts` → `site.contact`. Not in Organization schema until confirmed. | D-052 |
| P-04 | Who replies to requests, by when, and how staff are told a request arrived (WhatsApp Business API, SMS, email…). Needs an account and API keys. | No notifications. Requests are stored and staff read them in the Supabase table (status, assignee, next action). The site never says how fast anyone replies. | D-039, D-044 |
| P-05 | WhatsApp Business API (if wanted) for automatic replies or confirmations to buyers | Plain `wa.me` and `tel:` links only; the page says opening them does not send the form. | D-052 |

## Content and facts

| # | Needs | Meanwhile | Ref |
| --- | --- | --- | --- |
| P-06 | Which embroidery photos may be published (handoff `04-Assets`, all "hold for review"). The repo is public. | An SVG illustration labelled "Illustration, not a photo of this machine or its work". | D-043 |
| P-07 | The embroidery machine's public name and identification wording | "Jtech embroidery machine" + "12-needle embroidery machine". | F-13 |
| P-08 | Brand spelling on the site: "Jtech" or "J-Tech" | "Jtech" everywhere (logo, domain, schema). | D-050 |
| P-09 | A local Kannada speaker to review all Kannada copy (especially price, permission, coverage, confirmation) | Kannada is a draft switch by cookie; no `/kn/` URLs or hreflang. | D-045 |
| P-10 | Final privacy/response notice wording and retention (versions `response-en-v1`, `response-kn-v1`; 90-day deletion) | The form shows "We use your number only to reply to this request. Requests are deleted after 90 days." | F-11 |

## Shops and visits (F-15)

| # | Needs | Meanwhile | Ref |
| --- | --- | --- | --- |
| P-11 | The real shop list. For each shop: public name, town (and other spellings, including its Kannada name), PINs, area, verified public address if any, what it really does (price contact, live demo, home-machine sales, repairs, supplies, training), last-checked date, and the shop's agreement to be listed. | `/locations` shows "No shops are listed yet" and sends every visitor to Jtech directly. Add shops to `APPROVED` in `web/lib/shops.ts` (later: a staff-managed table). The page stays `noindex` until the first shop is listed. | D-053 |
| P-12 | Is there a staffed place in Hubballi where buyers may come to see the embroidery machine? If yes: its public name, area, address and who confirms visit times. | The machine page says Hubballi visits are not open for requests. To open: add that listing with `visit: true` **and** set `VISIT_REQUESTS=on` on Render. | D-049, D-053 |
| P-14 | Named-shop requests (a shop replies with the buyer's permission): signed partner agreements; each shop's agreement to receive requests (`named: true` in the directory); the sharing notice wording ("what the shop gets, and why"); how shops are told about a request (no partner view or notification exists); the commission and dispute process (handoff S04, S05, S08, S09: staff and partner operations). | Built and tested on synthetic fixtures; **off** in production. To turn on: mark eligible shops `named: true`, apply the migrations (P-01), then set `NAMED_SHOPS=on` on **both** Vercel and Render. Shop QR links (`/machines/embroidery?shop=CODE`) work as soon as a shop is listed: the buyer can confirm the shop, and it is recorded as an introduction only. | D-054 |
| P-13 | Map with directions | Off. It needs verified coordinates for each shop and a map provider (account, maybe paid). The list works without it. | D-053 |

## Home machines, help and garment work (F-17)

| # | Needs | Meanwhile | Ref |
| --- | --- | --- | --- |
| P-15 | Traditional black machine facts: the models (the handoff plans four), approved photos, what the machine head includes, the exact contents of the full set (table, stand, drawer…), whether a motor, pedal, belt or installation can be added and how it is priced, warranty. Also the Stylish Stitcher's confirmed type, stitch options and package. | `/machines/traditional` explains head only vs full set; every fact above reads "Awaiting confirmation"; no price or photo. The variant (head or set) is kept on every request and shop search. Add facts to `web/lib/messages.ts` (`trad`) or a product record once confirmed. | D-055 |
| P-16 | Who answers help requests (lessons, repairs, supplies, design files, household questions), and the real terms: repair fees and visits, warranty, supply stock and delivery, design-file price, rights, revisions and stitch tests. Checked guides for each model, if any. | Every task opens a private request to Jtech (`intent=help`, topic kept). The pages and receipts say nothing is confirmed until a person replies. No instructions are published. | D-055 |
| P-17 | Embroiderers who agree to be listed: public name, area (not a home address), the work they accept (my garment / extra shop orders), work samples they own, capacity if given, how they want to be contacted, and their written agreement. | `/embroidery-work` searches by town or PIN and always says "No embroiderers listed in {place} yet", with another place and no substitute seller (Q10). The page stays `noindex`. Add profiles to `web/lib/makers.ts` once agreed. | D-055 |

## Later features that will add rows here
F-18 (release evidence) adds its own rows: the hosting plans for launch (D-038) and anything the release check finds.
