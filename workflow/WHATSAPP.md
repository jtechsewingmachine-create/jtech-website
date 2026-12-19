# WhatsApp replies — design, setup and open questions

Owner decisions (2026-12-19, D-057): WhatsApp is the reply channel, because buyers in India know it best and a bot plus a person can share it later.

**Phase 1 is what we set up now (owner, D-059): no bot.** A request sends one pre-written WhatsApp message to the buyer's number, staff learn there is a new customer, and a person replies by hand. Everything under "Later: possibilities" below is written down for later and not built.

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

## Phase 1: what we are setting up now (no bot)

1. A buyer sends a request and chooses WhatsApp as the reply channel.
2. Jtech's WhatsApp number sends them the pre-written message (example below). It is an approved template, so it can be sent before the buyer has written to us.
3. Staff learn about the new customer from the staff alert (`STAFF_WHATSAPP`). Every request is also in Supabase `enquiry_requests`.
4. A person replies by hand on WhatsApp. There is no bot.

Already built (F-19). It needs only the account (STATUS step A) and a staff number (step B).

**Where staff read and reply.** Preferred: link the business number to the WhatsApp Business app ("coexistence"). The automatic message then appears as a normal chat on the owner's phone, and replies are typed there. Whether the number is eligible is checked in step A. If it is not, see the inbox options under "Later".

### Wrong numbers and numbers without WhatsApp

- **Format is already checked.** The form and the API accept only a 10-digit Indian mobile starting with 6–9 (with or without +91 or 0). Anything else is refused with a message.
- **Whether the number has WhatsApp cannot be checked in advance.** Meta has no lookup for it. If the number is not on WhatsApp, Meta does not deliver the message and does not charge for it. Today only the API log would show the failure. Telling staff "call this one instead" needs the delivery-status webhook (Later, item 1).
- **Someone else's number.** A typed number is not proof that it belongs to the sender. Protections today: at most 3 automatic messages per number per day; the message says it is automatic and that nothing is confirmed. A line such as "If you did not send this request, please ignore this message" is proposed (Later, item 2).
- **Calls.** A buyer who chose "Call" gets no WhatsApp message. Staff call them from the alert or the Supabase list.

### What it costs (India, checked 2026-12-19)

Meta charges per delivered message that Jtech sends. Messages from buyers are free. Approximate prices, including 18% GST; check them against Meta's INR rate card when the account is created:

| Message | Cost |
| --- | --- |
| Automatic message to the buyer (template, "utility") | about ₹0.14 |
| Staff alert (template, "utility") | about ₹0.14 |
| A person's reply within 24 hours of the buyer's last message | free for the first 1,000 a month per number, then about ₹0.14. Replies typed in the WhatsApp Business app (coexistence) are reported to be free. |
| Writing first after 24 hours of silence | template only: about ₹0.14 if factual ("utility"), about ₹1.02 if sales-style ("marketing") |

Phase 1 at 100 requests a month: about ₹15–30. At 1,000 requests: about ₹140–840, depending on how replies are sent. Since 1 October 2026, replies inside the 24-hour window are free only for the first 1,000 a month. Sources and the comparison with a bot are in the 2026-12-19 chat summary (D-059).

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

## Setup progress (2026-12-19)

- Done: the Meta developer app "Jtech Website", the business portfolio "Jtech", and a WhatsApp test number with its test messaging account. The IDs are not secret; they are kept outside the repo and added on Render at go-live. The owner's own number is verified as a test recipient, and an inbound "Hi" arrived through the webhook.
- Blocked: the first template send failed with **131031 "Business Account locked"**. WhatsApp Manager shows "Account restricted: before you can begin messaging, you will need to verify your business". On this account Meta asks for business verification before any sending, even from the test number. Next step: verification with the business owner's documents (STATUS step A2).

## Going live (owner steps, then one config change)

1. **Get the account.**
   - Create a Meta Business account and a WhatsApp Business Platform (Cloud API) app.
   - Register the business number, or a new number for the bot. A number already in use in the WhatsApp Business app must be moved over or replaced.
   - Meta charges per delivered message (see "What it costs" below). Choose INR billing: Meta requires it for Indian accounts from 1 January 2027.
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
   - Optional: `WHATSAPP_API_VERSION` (default `v25.0`) and `WHATSAPP_TEMPLATE_LANG` (default `en`).
4. **Add one line to the request form** before switching on (review F-19 CR-2): "If you choose WhatsApp, you'll get an automatic WhatsApp message from Jtech." This goes with the P-10 notice wording.
5. **Test with an owner-controlled number.** Send one request and check that both messages arrive, then watch the API log for `whatsapp ack failed` or `staff alert failed`.
6. **After the first real message is confirmed,** change the receipt and form copy to say "You will get a WhatsApp message from Jtech". The site does not claim that today, because nothing is sent yet.

## Later: possibilities (not built; owner chose phase 1 only)

Each item is optional. Pick one when phase 1 shows a need.

1. **Delivery-status webhook.** Meta tells the API whether each message was delivered or read. If the number is not on WhatsApp, staff get "call this customer instead". It needs a new inbound endpoint and the Meta app secret. It is free apart from the extra staff alert.
2. **"Not you? Ignore this" line** in the automatic message, against mistyped or someone else's numbers. This is a template text change in all three languages, plus review.
3. **Inbox for staff**, if the phone app is not enough:
   - the WhatsApp Business app on the business number, for ₹0 a month (preferred; see Phase 1);
   - a paid shared inbox (Wati, AiSensy, Interakt), about ₹1,500–3,000 a month plus a mark-up on each message;
   - an inbox page built into this site, for ₹0 a month but more work.
4. **A "Continue on WhatsApp" button** on the receipt that opens a chat with Jtech, pre-filled with the reference. The buyer writes first, which proves the number is theirs and on WhatsApp, and the replies need no template.
5. **Follow-up messages**, for example "your video demo is ready". Each needs its own approved template. Factual ones cost about ₹0.14; sales-style ones cost about ₹1.02 and need marketing opt-in.
6. **A menu bot.** Buttons such as "Machine details", "Visit the shop" and "Talk to a person". It can answer only from fixed texts, so it cannot invent facts. Each bot message counts against the 1,000 free replies a month.
7. **An AI bot.** It answers only about Jtech, from confirmed facts, and hands over to a person when unsure. Meta bans general-purpose AI chatbots (since 15 January 2026) and allows business-specific ones. AI cost is about ₹0.04 per reply with a small model (Claude Haiku) and about ₹0.70 with a larger one (Claude Sonnet). Avoid Meta's own Business Agent, at about ₹4 per message. The risk is wrong answers about prices, guarantees or stock.
8. **Reply language after the buyer writes back** (P-18, below). This matters for items 6–7, and as a habit for staff.

The planned shape for items 6–7:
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
