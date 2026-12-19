# WhatsApp replies — design, setup and open questions

Owner decisions (2026-12-19, D-057): WhatsApp is the reply channel, because buyers in India know it best and a bot plus a person can share it later. Every request gets an automatic reply first; when the bot decides a person should take over, the same WhatsApp conversation goes to a person.

Status: **built on a mock** (F-19). The API composes every message and logs it; nothing is sent until the WhatsApp Business account exists (PENDING P-05).

## What happens today, after a request is stored

1. The buyer sees the receipt on the website, as before. Notifications never change or delay it.
2. **Buyer acknowledgement**, only if the buyer chose "WhatsApp" as the reply channel (that choice is their opt-in; someone who chose "Call" gets no WhatsApp message):
   - English always, then one regional language, in one message.
   - The regional language follows the **PIN code**, never the IP address:
     - Karnataka PIN (56xxxx–59xxxx): English + Kannada.
     - Hindi-speaking state PIN: English + Hindi. These are Delhi 11, Haryana 12–13, Himachal 17, UP and Uttarakhand 20–28, Rajasthan 30–34, MP 45–48, Chhattisgarh 49, and Bihar and Jharkhand 80–85.
     - Any other PIN: English only, unless the buyer used the site in Kannada.
     - No PIN, only a town: a known Karnataka town (Hubballi, Dharwad, Bengaluru… in English or Kannada spelling) gives English + Kannada.
   - Content: what was asked (machine and need), the reference, "a person from Jtech will reply here on WhatsApp; nothing is confirmed until they do", and "this is an automatic message". It contains no price, time promise or stock claim.
3. **Staff alert** to `STAFF_WHATSAPP` (a staff member's own WhatsApp number, not the business number): reference, request summary, PIN or town, reply channel, customer languages, customer number.
4. A resend of the same request (idempotent replay) sends nothing again. A refused request sends nothing.

Code: `api/notify.go`, tests in `api/notify_test.go`. The mock writes `whatsapp (mock, not sent): to=********0001 template=…` to the API log. To read the full text locally, set `WHATSAPP_MOCK_SHOW_TEXT=on`. It is ignored in production, and mobile numbers in the text are masked.

The number on a request is typed by whoever sends it and is not verified, so the buyer acknowledgement is capped at 3 per number per 24 hours. Staff are still alerted every time.

## Example (video demo, PIN 580020)

```
Hello from Jtech. We have received your request: Jtech embroidery machine – video demo.
Reference: JT-ABCD-EFGH
A person from Jtech will reply to you here on WhatsApp. Nothing is confirmed until they do.
(This is an automatic message.)

ನಮಸ್ಕಾರ, ಇದು Jtech. ನಿಮ್ಮ ಕೋರಿಕೆ ನಮಗೆ ತಲುಪಿದೆ: Jtech ಎಂಬ್ರಾಯ್ಡರಿ ಮಷಿನ್ – ವೀಡಿಯೊ ಡೆಮೋ.
ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ: JT-ABCD-EFGH
Jtech ನವರು ಇಲ್ಲೇ WhatsApp ನಲ್ಲಿ ಉತ್ತರಿಸುತ್ತಾರೆ. ಅವರು ಉತ್ತರಿಸುವವರೆಗೆ ಏನೂ ಖಚಿತವಲ್ಲ.
(ಇದು ಸ್ವಯಂಚಾಲಿತ ಸಂದೇಶ.)
```

The Kannada and Hindi wording is a draft and needs a native reviewer (P-09).

## Going live (owner steps, then one config change)

1. **Get the account.**
   - Create a Meta Business account and a WhatsApp Business Platform (Cloud API) app.
   - Register the business number, or a new number for the bot. A number already in use in the WhatsApp Business app must be moved over or replaced.
   - Meta charges per conversation. Check current pricing for India.
2. **Get these templates approved.** Messages that Jtech starts must use approved templates. Create them in Meta Business Manager, register them under language `en` (or set `WHATSAPP_TEMPLATE_LANG`), and use the category "Utility".
   - `jtech_request_received_en`. Body: the English paragraph above with `{{1}}` = subject and `{{2}}` = reference.
   - `jtech_request_received_en_kn`. Body: the English paragraph, a blank line, then the Kannada paragraph. `{{1}}` = English subject, `{{2}}` = reference, `{{3}}` = Kannada subject.
   - `jtech_request_received_en_hi`. Body: the same layout with the Hindi paragraph. `{{3}}` = Hindi subject.
   - `jtech_staff_new_request`. Body: "New Jtech request {{1}} / {{2}} / Reply by: {{3}} · Customer language: {{4}} / Customer: {{5}} / Open the request list in Supabase to assign it."
   - The exact texts are in `api/notify.go` (`ackText`, `staffAlert`). Keep them identical, or update the code to match what Meta approves.
   - Two things to settle before go-live (review F-19 CR-4):
     - Meta may reject a mixed-script template registered as `en`. If it does, register the combined templates under `kn` or `hi`, and let the code pick the language code per template, a small change in `cloudSender`.
     - Template parameters cannot contain line breaks. Today's parameters are single-line (machine and need, reference, PIN or town), but keep it that way.
3. **Set the variables on Render** (API service), then redeploy:
   - `WHATSAPP_TOKEN`: a permanent system-user access token. This is a secret: never commit it.
   - `WHATSAPP_PHONE_NUMBER_ID`: from the Cloud API dashboard.
   - `STAFF_WHATSAPP`: the staff member who gets alerts, for example `91XXXXXXXXXX`.
   - Optional: `WHATSAPP_API_VERSION` (default `v21.0`) and `WHATSAPP_TEMPLATE_LANG` (default `en`).
4. **Add one line to the request form** before switching on (review F-19 CR-2): "If you choose WhatsApp, you'll get an automatic WhatsApp message from Jtech." This goes with the P-10 notice wording.
5. **Test with an owner-controlled number.** Send one request and check that both messages arrive, then watch the API log for `whatsapp ack failed` or `staff alert failed`.
6. **After the first real message is confirmed,** change the receipt and form copy to say "You will get a WhatsApp message from Jtech". The site does not claim that today, because nothing is sent yet.

## Later: bot and human handoff (not built)

This needs the account above and an inbound webhook. The planned shape:
- **Inbound:** Meta calls `POST /api/whatsapp/webhook` (signature-checked with the app secret). Each message is linked to the request by the reference or the phone number.
- **Bot:** answers only from approved facts: request status, what to expect next, the "What to check" list, and video demo scheduling questions. It never states a price, delivery time, warranty or stock unless staff have entered it for that request.
- **Handoff:** the bot hands over when the buyer asks for a person, asks about price, negotiation, a complaint or a repair, sends media, or the bot is unsure. Handing over means:
  - the conversation is flagged in the staff inbox (WhatsApp Business inbox or a tool such as a shared inbox provider);
  - the bot stops replying in that conversation;
  - the request row gets `status = assigned`.
- **The 24-hour rule:** inside 24 hours of the buyer's last message, free-text replies are allowed. Outside that window, only approved templates can be sent.

## Open question for the owner: reply language after the buyer writes back (P-18)

The first message is English plus the regional language. When the buyer replies, which language should the bot and staff use?

**Proposed default** (not built; it needs the bot):
- Reply in the language of the buyer's last message: Kannada script gets Kannada, Devanagari gets Hindi, Latin letters get English.
- Hindi or Kannada typed in Latin letters ("namaskara", "kitne ka hai") is not reliable to detect, so it keeps the combined English + regional reply.
- Once the buyer has written twice in one language, stay in that language until they switch.

The other options are: always combined, always English, or ask once ("Reply 1 for English, 2 for ಕನ್ನಡ").
