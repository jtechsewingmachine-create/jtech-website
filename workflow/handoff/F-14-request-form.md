# Handoff — F-14: Request form v2 (review and receipt)

## Summary
`/enquiry?intent=price|video&product=embroidery` now opens a new request form instead of the legacy enquiry form (D-051). The form asks for:
- town or PIN,
- mobile number,
- reply method ("Call me" or "WhatsApp only"),
- an optional "Shop that helped you".

"Check my request" leads to a review step ("Does this look right? Nothing has been sent."). From there the visitor can send, change details, or cancel and go home. "Send request" posts to the Request API v2 (F-11) with one idempotency key per reviewed draft. A success shows a receipt with a `JT-XXXX-XXXX` reference, who replies, and an honest next step.

- **No answer from the server:** the page shows "We're checking if your request arrived." It resends the same attempt automatically once, then on "Check again". Editing is blocked until the attempt is resolved.
- **Languages:** English and Kannada (draft). Switching language keeps the draft, the review step and an unconfirmed send.
- **Legacy links:** every other `/enquiry` link keeps the legacy form, marked English.
- **Bridge:** the D-049 bridge is removed.

## Docs this implements
- Handoff (private, outside the repo): `02-Build/UX-AND-ROUTES.md` §"Price, demo and contact" (Form, Check and edit, Submission, Receipt) and §English and Kannada; acceptance Q01, Q03, Q06, C03–C10, U02, U03, U05; `02-Build/SERVICES.md` §3 (v2 contract).
- Repo: `workflow/FEATURES.md` F-14; D-045, D-046, D-049 (superseded), D-051; `workflow/ENGINEERING.md` CH-002 route map.
- Coding rules: `web/CLAUDE.md` 1, 4, 13; root `CLAUDE.md` content rules (no promise of booking, price or service).

## Files changed
- `web/lib/request.ts` (new) — client rules that mirror `api/request.go`:
  - town or PIN with Kannada digits, mobile normalisation, reply, shop name ≤55;
  - payload builder, `sendRequest` (201/200 → sent, 422 → field errors, 409 → conflict, 429 → throttled, anything else or a network error → unknown);
  - attempt key, tab-only storage.
- `web/components/RequestComposer.tsx` (new, client) — the form, review, pending/unknown and receipt states; focus moves to each new heading; honeypot.
- `web/app/enquiry/page.tsx` — chooses the v2 form or the legacy form by query; the v2 page has a breadcrumb, a translated h1 and lede, and an "About / Who will reply" card. The bridge is removed.
- `web/app/enquiry/layout.tsx` — deleted. The legacy branch and `/enquiry/confirmation/page.tsx` now wrap themselves in `EnglishOnly`.
- `web/components/EnquiryForm.tsx` — bridge prop removed (back to the F-05 shape).
- `web/lib/messages.ts` — `req` copy in English and Kannada (Kannada reuses the handoff preview's strings where they exist; the rest are drafts).
- `web/app/globals.css` — request form styles; Kannada "ದೋಷ:" error prefix; the error-summary bullet stays on the first line.
- Tests:
  - new `tests/qa/F-14-request-form.spec.ts`;
  - F-12 bridge tests retired in `F-12-qa.spec.ts` and `F-12-F-13-shell-home-embroidery.spec.ts` (replaced by a routing test).
- Records: `workflow/DECISIONS.md` (D-051), `workflow/POLISH.md`.

## How to run it
```
cd web && npx playwright test ../tests/qa/F-14-request-form.spec.ts   # starts Go API (in-memory) + next start
# manual: cd api && PORT=8091 PROXY_SECRET=s go run .   then   cd web && API_ORIGIN=http://127.0.0.1:8091 PROXY_SECRET=s npx next start -p 3200
```
Open `/machines/embroidery` and use "Ask for price with delivery" or "Ask for a video demo".

## Happy flow
1. On `/machines/embroidery`, "Ask for price with delivery" opens `/enquiry?intent=price&product=embroidery`. The h1 reads "Ask for a written price with delivery". The card says it is about the Jtech embroidery machine and that Jtech replies directly.
2. Enter town or PIN, mobile and reply method (plus an optional shop), then "Check my request". Focus moves to "Does this look right?" and the URL gains `resume=1`.
3. Review shows the request, machine, place, number (`98765 43210`), reply method, shop and "Jtech directly". Choose Send request.
4. The receipt shows "We received your request", the reference, and the next step in the chosen reply method; for video, "wait for a confirmed time". Nothing is ordered, paid or booked.
5. "Go to the home page" clears the tab's storage and replaces the history entry.

## Pages / screens touched (for ui-checker)
- `/enquiry?intent=price&product=embroidery` → handoff `direct` + `pending`.
- `/enquiry?intent=video&product=embroidery` → `video` + `pending`.
- Check the edit, errors, review, sending, unknown ("We're checking…") and receipt states at 320/390/768/1440, in English and Kannada (cookie `lang=kn`).
- The legacy `/enquiry?intent=general` should look unchanged.

## API / data changes
- No API or database change; uses the F-11 v2 contract unchanged.
- In the browser: `sessionStorage["jt-request"]` (draft, step, attempt, receipt). It is never sent anywhere and is cleared on cancel or home.

## Known limitations
- **U05 contact:** uses the number the owner gave on 2026-12-18 (+91 63619 56388, may change; PENDING P-03). The links are plain `tel:` and `wa.me` (no WhatsApp API).
- **"Staff queue shows one enquiry"** (Q01) is proven only against the in-memory store; the Supabase migration is not applied (owner go-ahead pending).
- **Help, visit and named-shop requests** come later (F-15–F-17). "Shop that helped you" is free text sent as an introduction (`manual`); it never shares data with a shop.
- **Correction link:** "Something wrong?" points to the contact box on the same page.
- **Kannada strings** are uncertified (D-045).

## Where I'd look hardest
- **State machine in `RequestComposer`:** restore on mount (`resume=1`), the one automatic re-check, `persist` on each keystroke, `send` deps (`website`), focus after "Change details".
- **Same payload on replay:** the stored attempt payload is resent unchanged (fingerprint). A language switch during "unknown" must not rebuild it with a new locale. It doesn't, but verify.
- **Shared phone:** what Back, Forward, reload and a new arrival show after cancel and after success.
- **Kannada digit handling and `validTown`:** the `\p{L}\p{M}` JS regex vs Go's `unicode.IsLetter`/`unicode.M`.
- **Accessibility:** error summary and inline errors (`aria-describedby`), the radio group's error, status/alert roles, focus order and 44px targets.

## Review rounds
Round 1 found no Critical or High issues, so no round 2 was needed. Reports and triage are in `workflow/reports/F-14/`.
- **Code review (4 Medium, 4 Low):** all fixed except the bidi override in the shop name, which mirrors Go (no change). Fixes:
  - CR-1: the pending step is saved before the fetch.
  - CR-2: the unknown state gets a home button.
  - CR-3: guard against updates after unmount.
  - CR-4: the notice sits beside Send; the attempt is rebuilt when the locale changes on review.
  - CR-5: only control characters are refused in the shop name.
  - CR-6: one automatic re-check per attempt key.
- **QA (2 Medium, 2 Low):** all fixed.
  - QA-1: long values wrap in the summary.
  - QA-4: stored state is shape-checked.
  - The remaining items are covered by `tests/qa/F-14-qa.spec.ts`.
- **UI (3 Medium, 4 Low):** fixed, except UI-7 (Builder response: an error summary plus inline errors is the accessible pattern).
  - Desktop now uses a two-column layout.
  - On phones, the context card is compact and the lede/context hide on review and receipt.
  - The reply options gained hints.
  - The correction link goes to the contact box.
- **Added after round 1:**
  - `web/components/ContactFallback.tsx`: call, WhatsApp and copy-number box (U05), fed from `site.contact` (D-052).
  - `web/lib/routes.ts`: `/enquiry` description now fits the 140–160 character rule.
  - `tests/qa/F-08-qa.spec.ts`: the keyboard journey now completes the v2 form.
