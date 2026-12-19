# Pending — what needs the owner, and what is mocked meanwhile

The single list of work that is blocked on the owner: decisions, accounts, APIs, content or manual setup. Everything else is built; where a missing piece would block a feature, the feature runs on a mock, a switch or honest "not available yet" copy, and the row says so.

**Owner-facing summary:** `workflow/STATUS.md` (done / on mocks / needed from the owner, in order). **For a new chat:** read this file after `workflow/FEATURES.md`. Never treat a row here as done until the owner's answer is recorded in the row and in `workflow/DECISIONS.md`. Owner working style (2026-12-18): keep building through the features; mock what is blocked; list it here; report "done" only when everything left is in this file.

Last updated: 2026-12-19 (owner answers recorded: D-056, D-057, D-058; F-19 adds WhatsApp on a mock).

## Done with the owner's go-ahead (kept for the record)

| # | Was | Resolved |
| --- | --- | --- |
| P-01 | Apply the two `enquiry_requests` migrations to the live Supabase | Applied 2026-12-19 (`create_enquiry_requests`, `enquiry_requests_named_shop`). RLS on, no browser access, 90-day job scheduled. D-058 |
| P-02 | Push to GitHub (auto-deploys Vercel + Render) | Approved 2026-12-19 "after the proper changes". Before every push: full Playwright suite, `npm run verify`, `go test -count=1 ./...`, and the private release scan in the owner's return folder. D-058 |
| P-03 | Confirm the business number | Confirmed 2026-12-19: +91 63619 56388 (may change later; one source, `web/lib/site.config.ts`). Now also in the Organization schema. D-058 |
| P-07 | Public machine name | "Jtech embroidery machine". D-058 |
| P-08 | Brand spelling | "Jtech". D-058 |

## Contact and replies (WhatsApp: `workflow/WHATSAPP.md`)

| # | Needs | Meanwhile | Ref |
| --- | --- | --- | --- |
| P-04 | Answered in part: replies go through WhatsApp; an automatic reply first, then a person when the bot hands over. **Still needed:** which staff member's WhatsApp gets the new-request alert (`STAFF_WHATSAPP` on Render), and who that person is. | The alert is built but stays off until `STAFF_WHATSAPP` is set. Then the API composes it after every stored request (logged only until P-05). Staff can also read requests in the Supabase table `enquiry_requests` (status, assignee, next action). | D-057 |
| P-05 | WhatsApp Business Platform (Cloud API) account: Meta Business account, a registered number, four approved templates (texts in WHATSAPP.md), a permanent access token and the phone-number ID set on Render. Paid per conversation. | **Mock sender**: every acknowledgement and staff alert is composed and logged (the number is masked) but not sent. The site does not tell buyers to expect a WhatsApp message. Setting `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` switches on real sending. | D-057 |
| P-18 | Reply language after the buyer writes back (owner: "something we have to think about"). Proposed: answer in the language of the buyer's last message, by script; keep the combined reply when unsure. | Nothing to decide until the bot exists; the first message is always English + the PIN's regional language. | D-057 |
| P-19 | **Deferred by the owner (D-059): phase 1 has no bot.** Later: the bot and the handoff to a person: which bot or inbox tool, what the bot may answer, and when it hands over (draft rules in WHATSAPP.md). Needs P-05. | Not built. | D-057 |
| P-20 | **The real business number.** +91 63619 56388 is the owner's own test number (said 2026-12-19). The business number is the uncle's, not given yet. Before launch: swap it in `web/lib/site.config.ts` (one line), then register the uncle's number on the same WhatsApp Business account and set its phone-number ID on Render. Templates and code stay as they are. | Site and search info show the test number. WhatsApp testing uses Meta's free test number. | D-058, D-059 |
| P-10 | Final privacy/response notice wording and retention (versions `response-en-v1`, `response-kn-v1`; 90-day deletion). Once WhatsApp sends for real, the notice should say an automatic WhatsApp message follows. | The form shows "We use your number only to reply to this request. Requests are deleted after 90 days." | F-11 |

## Content and facts

| # | Needs | Meanwhile | Ref |
| --- | --- | --- | --- |
| P-06 | Final embroidery photos. The owner approved using one example photo for now (2026-12-19). | Handoff photo 6524 (stripped, renamed) is on the embroidery page, the machines card and the home card, tagged "Example photo". The other 18 handoff images stay held. The machine head in the photo carries the printed label "Japanese Technology": the site text makes no origin claim; confirm the label is accurate before final photos (F-19 QA-3). | D-056 |
| P-09 | A local Kannada speaker to review all Kannada copy (especially price, permission, coverage, confirmation), and a Hindi speaker for the Hindi WhatsApp text | Kannada is a draft switch by cookie; no `/kn/` URLs or hreflang. The Kannada and Hindi WhatsApp texts in `api/notify.go` are drafts. | D-045, D-057 |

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
