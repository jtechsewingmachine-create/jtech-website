# Handoff — F-19: Owner answers of 2026-12-19 (WhatsApp on a mock, example photo, schema phone, live migrations)

## Summary
The owner answered the open launch questions (D-056, D-057, D-058). This feature does four things:
- After a new v2 request is stored, the Go API composes a WhatsApp acknowledgement for the buyer and an alert for staff. The buyer's message is English plus Kannada or Hindi, chosen by PIN code.
- Both messages go through a logging mock until the WhatsApp Cloud API is configured. The real sender is coded and switches on by env.
- The owner's example embroidery photo replaces the stitch illustration on three pages.
- The confirmed business number is added to the Organization schema.

Separately, the two `enquiry_requests` migrations were applied to the live Supabase project (owner go-ahead). A pre-existing failure was fixed too: the legacy API model list still named the sample models F-17 retired.

## Docs this implements
- Owner answers in chat, 2026-12-19 → `workflow/DECISIONS.md` D-056, D-057, D-058.
- Design, templates, setup and open questions: `workflow/WHATSAPP.md`.
- Change entry: `workflow/ENGINEERING.md` CH-006. Pending rows: `workflow/PENDING.md` (P-04, P-05, P-06, P-09, P-18, P-19).
- Content rules: CLAUDE.md (no invented facts). The messages promise no time, price or stock.

## Files changed
- `api/notify.go` (new): language choice (`replyLanguages`, `stateLanguageForPIN`, Karnataka town list), message text (`ackText`, `customerAck`, `staffAlert`), senders (`logSender` mock, `cloudSender` Cloud API) and `notifierFromEnv`.
- `api/notify_test.go` (new): language table, Karnataka and Hindi acknowledgements, call choice gets no WhatsApp message, replay and refused requests send nothing, help without product, Cloud API payload and error, number masking.
- `api/main.go`: `server.notify` and `server.background`; main wires `notifierFromEnv()`.
- `api/request_handler.go`: after a successful insert (201 only), runs `notify.requestStored(row)` in the background.
- `api/enquiry.go`: `knownModels` is now just `stylish-stitcher`. `TestKnownModelsMatchWebCatalogue` failed on HEAD; it was hidden by Go's test cache.
- `api/qa_test.go`: gofmt only.
- `web/public/images/embroidery-machine-front.webp` (new): handoff photo 6524, re-encoded with `cwebp -metadata none`, 1536×1152, 104 KB.
- `web/app/machines/embroidery/page.tsx`: the hero shows the photo (`Img`, priority, full alt text), tagged "Example photo", with a caption.
- `web/app/machines/page.tsx` and `web/app/page.tsx`: the embroidery card shows the photo (decorative `alt=""`; the link text names the machine), tagged "Example photo".
- `web/components/StitchArt.tsx`: deleted (no users left).
- `web/lib/messages.ts`: `tags.art` → `tags.photo`; `emb.photoPending/photoPendingNote/artLabel` → `photoAlt/photoCaption/photoNote` (en and kn).
- `web/app/globals.css`: `.art-frame--photo img` (cover).
- `web/lib/seo.ts`: Organization gains `telephone` from `site.contact.phoneE164`. `web/lib/site.config.ts`: comment only.
- `supabase/migrations/20261218*.sql`: header comments now record that they were applied.
- `tests/qa/F-12-F-13-shell-home-embroidery.spec.ts`: two tests changed from the illustration to the photo. `tests/qa/F-07-qa-api.spec.ts`: a legacy `demo-model-2` now gets 400.
- Records: DECISIONS, ENGINEERING, FEATURES, PENDING, WHATSAPP.md.

## How to run it
- `cd api && STAFF_WHATSAPP=919000000099 WHATSAPP_MOCK_SHOW_TEXT=on go run .`, then send a v2 request (the form at `/enquiry?intent=video&product=embroidery` with `npm run dev` in web/). The API log shows `whatsapp (mock, not sent): to=********0001 template=jtech_request_received_en_kn`, followed by the full text with numbers masked (only with `WHATSAPP_MOCK_SHOW_TEXT=on`, never in production).

## Review rounds
- Round 1, code review: PASS WITH ISSUES (2 Medium, 3 Low; no Critical or High).
  - CR-1 fixed: the mock prints the text only when `WHATSAPP_MOCK_SHOW_TEXT=on`, never in production, and masks numbers.
  - CR-2 fixed: at most 3 acknowledgements per number per 24 h; the consent line is a go-live step in WHATSAPP.md.
  - CR-3 fixed: the needle count was dropped from the alt text.
  - CR-4: documented as go-live steps in WHATSAPP.md.
  - CR-5 fixed: the comment is wrapped.
- Full suite before the fixes: 6 failures, all of them the rule that every image has non-empty alt text (the card photos had `alt=""`). Fixed with `emb.cardAlt`.
- `cd api && go test -count=1 ./...`

## Happy flow
1. A buyer in Hubballi asks for a video demo with PIN 580020 and chooses WhatsApp.
2. The receipt appears as before.
3. The API logs (mock) an English + Kannada acknowledgement with the reference, and a staff alert.
4. Resending the same attempt returns the same receipt and logs nothing new.
5. A buyer with PIN 110001 gets English + Hindi. PIN 411001 gets English only. A buyer who chose "Call" gets no WhatsApp message; staff still get the alert.

## Pages / screens touched (for ui-checker)
- `/machines/embroidery` hero (en, kn): photo, "Example photo" tag, caption.
- `/machines` embroidery card; `/` home embroidery card.
- Check: crop and position at 320/390/768/1440; the tag doesn't cover the machine head; the caption reads well; the home card height matches the white machine card.

## API / data changes
- No change to the request or response contract. New outbound HTTP to graph.facebook.com, only when `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` are set.
- New optional env: `STAFF_WHATSAPP`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_API_VERSION`, `WHATSAPP_TEMPLATE_LANG`.
- Live Supabase now has `public.enquiry_requests` (29 columns, RLS on, no anon/authenticated grants, cron `delete-old-enquiry-requests`).

## Known limitations
- Nothing is actually sent; the bot, the inbound webhook and the handoff to a person are not built (P-05, P-19).
- The Kannada and Hindi message texts are drafts (P-09). The reply language after the buyer writes back is open (P-18).
- Legacy (non-v2) enquiries do not notify. The legacy form only serves the old support, trade and general links.
- The Cloud API sender is tested only against a local test server, not against Meta.

## Where I'd look hardest
- Notification goroutine: it uses its own context with a timeout, not the request's, so it survives the response. Is anything shared with the handler unsafely? `row` is a value copy.
- PIN prefix mapping and the opt-in rule (WhatsApp only when reply = wa).
- Logs: is a phone number ever logged in production? The mock masks it; `cloudSender` errors don't include the response body.
- Photo: alt text accuracy, and whether "Example photo" plus the caption is honest without over-claiming.
