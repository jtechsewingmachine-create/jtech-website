# Jtech website: where things stand

**Last updated:** 2026-12-19.

**In short:** everything that can be built without the owner is built and live on https://www.jtechsewingmachines.com (a preview, hidden from search engines). What is left needs the owner: accounts, people, real content or a decision. Each item below says what to do and what happens next.

The detailed working list behind this page is `workflow/PENDING.md` (P-numbers). The WhatsApp setup is in `workflow/WHATSAPP.md`.

## 1. Done and live

| Area | What works |
| --- | --- |
| Pages | Home, machines list, embroidery machine (example photo, no public price), home sewing, traditional machine (head or full set; facts read "Awaiting confirmation"), Stylish Stitcher, find a shop, garment work, machine help, request form, contact/trade/support enquiries |
| Languages | English and Kannada switch on every page (Kannada is a draft until reviewed) |
| Requests | Price, video demo, help and (later) visit requests are saved in Supabase, with a reference shown to the buyer. Resending never creates a duplicate. Staff can see requests in the Supabase table `enquiry_requests` (status, assignee, next action). Deleted after 90 days. |
| Shops | QR or shop-code introductions work; named-shop sharing is built but switched off until there are shop agreements |
| Contact | +91 63619 56388 for Call / WhatsApp / Copy on the request page, and in search-engine info |
| Quality | About 1,750 automated browser checks, Go server tests, SEO and accessibility gates, and a private-data scan run before each push |

## 2. Running on mock data (built, waiting for the owner's setup)

| What | How it behaves now | What turns it on |
| --- | --- | --- |
| WhatsApp automatic reply to the buyer | Written for every request where the buyer chose WhatsApp. It is in English plus Kannada (Karnataka PIN) or Hindi (Hindi-state PIN), but it is only written to the server log and **not sent**. At most 3 per number per day. | WhatsApp Business account (step A below) |
| WhatsApp alert to staff | Built, but off until a staff number is set; then written for every request (logged until step A, **not sent**) | Step B (number), then step A (sending) |
| Bot that answers and hands over to a person | Not planned for now. The owner chose phase 1: one automatic message, then a person replies by hand (D-059). Later options are listed in `WHATSAPP.md`. | Owner's choice, later |
| Hubballi visit requests | Switched off; the page says visits are not open yet | Step H |
| Named-shop requests | Switched off | Step H |
| Map on find-a-shop | Off | Step H |

## 3. Needed from the owner (in this order)

| Step | What to do | Then Claude does | Ref |
| --- | --- | --- | --- |
| **A. WhatsApp Business account** | Create a Meta Business account and a WhatsApp Business Platform (Cloud API) app. Register a number (the business number or a new bot number). Get the 4 message templates approved; the texts are ready in `WHATSAPP.md`. Create a permanent access token. Choose INR billing. Meta charges per delivered message, about ₹0.14 each, so roughly ₹15–30 a month at 100 requests (`WHATSAPP.md`, "What it costs"). If possible, link the number to the WhatsApp Business app so that chats appear on the phone. | Adds the token and phone-number ID on Render, sends a test to your phone, then changes the site wording to "you'll get a WhatsApp message" | P-05 |
| **A2. Business verification (found 2026-12-19)** | The Meta app, the Jtech portfolio and the test number exist. The first test send failed with error 131031, and WhatsApp Manager now says "Account restricted: verify your business before you can begin messaging". So verification is needed now, even for testing. It needs the uncle's business documents (for example a GST, Udyam/MSME or Shop & Establishment certificate), the exact registered business name and address, and a phone, email or website check. | Guides each screen; can add Meta's domain-verification tag to the site if that method is chosen (needs a push) | P-05 |
| **B. Staff alert number** | Tell Claude which staff member's personal WhatsApp should get "new request" alerts, and who replies to buyers | Sets `STAFF_WHATSAPP` on Render | P-04 |
| **C. First live test** | Send one request from your own phone at `/enquiry?intent=price&product=embroidery`, then check that it appears in Supabase → `enquiry_requests` | Fixes anything that doesn't arrive | — |
| **D. Language reviewers** | Ask a Kannada speaker (all Kannada text) and a Hindi speaker (the Hindi WhatsApp message) to review the wording | Applies the corrections | P-09 |
| **E. Bot decisions (later; not needed for phase 1)** | When a bot is wanted, choose: (1) the language after the buyer replies (suggested: the language the buyer last wrote in; English + regional when unclear); (2) the bot or inbox tool; (3) what the bot may answer and when it hands over to a person (draft rules in `WHATSAPP.md`) | Builds the bot and the handover | P-18, P-19 |
| **F. Notice wording** | Approve the privacy/reply text on the form and the 90-day deletion; add the line about the automatic WhatsApp message | Updates the form | P-10 |
| **G. Photos and machine facts** | Final embroidery photos; confirm the "Japanese Technology" label on the machine; traditional black machine models, photos, what the full set includes, motor/pedal options, warranty | Publishes them and removes "Awaiting confirmation" | P-06, P-15 |
| **H. Shops, visits, makers, help** | Real shop list with each shop's agreement; whether Hubballi visits are possible and where; shop agreements for named-shop requests; map details; embroiderers who agree to be listed; who answers help requests and the repair/supply terms | Adds listings and switches on visits, named shops and the map | P-11…P-17 |
| **I. Launch** | When the content above is ready: approve paid hosting plans and removing the "preview" labels, then open to search engines | Runs the launch checklist (F-10) | F-10 |

Each push to GitHub publishes the site, so Claude asks before every push.

## 4. How to resume in a new chat

Say "continue" or give the answer to any step above. Claude reads `workflow/FEATURES.md`, `workflow/PENDING.md` and this file, and carries on from there.
