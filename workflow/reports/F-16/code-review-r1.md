# Code review F-16 (Shop introduction and named-shop requests), Round 1

Verdict: PASS (no Critical or High issues). 1 Medium, 1 Low.

Checks run: `go vet ./...` and `go test ./...` pass. `npm run verify` passes (exit 0). `tsc --noEmit` is clean. Playwright `tests/qa/F-16-shop-intro.spec.ts` passes, 39 of 39. ESLint printed only its migration notice (no config for this project), so it was not a usable check.

## Security of the named-shop path (all hold)
- **Forged X-Recipient-Check:** `request_handler.go` reads the header only when `fromProxy(r)` is true (constant-time secret compare). The proxy builds its headers from scratch, so a browser value is never forwarded. With no `PROXY_SECRET`, the check is empty and every named request gets 409, so it fails closed. Covered by `TestNamedShopChangedOrUnverified` (empty check, wrong secret, mismatched revision).
- **Permission and recipient mismatch:** `validateNamedShop` needs `granted`, the same `shopId`, `revision`, `purpose=price` and `noticeVersion` as the request, and uses `DisallowUnknownFields`. The check string must equal `ok <id>@<rev>` exactly. Intent must be price, and the switch must be on.
- **Replay ordering:** `FindRequest` and `replay` run before `validateRequest`, so a resend after a pause gets 200 and its receipt. Same key with different details gives 409 `attempt_conflict`. `shopShare` and the recipient are part of the fingerprint. `TestNamedShopReplayAfterPause` covers this.
- **Introducer vs recipient:** independent. `buildPayload` takes the recipient only from `shopChoice` (server-confirmed, `to==="shop"`, `share` ticked). The scanned intro only fills `introduction`. Switching the recipient clears `share`.
- **Shared phone:** `jt-intro` is cleared on receipt, Cancel and Home, and when the shop text is removed. The receipt step stores an empty draft.
- **The 409 on a changed shop:** it is sent before the 422 path, and 429 wins while throttled (`refuse`). `share_granted_at` is stamped by the server after the fingerprint is computed, so it does not break replays.
- **Migration:** additive and consistent with `20261218000000_create_enquiry_requests.sql`.
  - The dropped constraint name `enquiry_requests_recipient_type_check` is Postgres's default for the original inline check.
  - The shop-code regex matches Go's `shopCodePattern`. The notice-version regex accepts `response-en-v1`.
  - The all-or-nothing and price-only checks are consistent with the Go validation.
  - RLS and the `revoke all` on the table carry over to the new columns.
  - It is not applied anywhere, as intended.
- **Design and decisions:** D-054 is logged and the code matches it.

## Issues

| ID | Severity | File | Issue | Reference |
|----|----------|------|-------|-----------|
| CR-1 | Medium | `api/api` | A 10 MB compiled Go binary is untracked and not in `.gitignore` (the root `.gitignore` has no Go entry). The feature close (`git add -A`) would commit it. Delete it (outside web/ and api/ rm -rf rules, a single file) or ignore it, for example with `/api/api`. | Maintainability / repo hygiene |
| CR-2 | Low | `web/lib/request.ts` (`loadStored`, about line 225) and `RequestComposer.tsx` (resume) | A stored draft restores `share: true` and `to: "shop"` with no record of which shop it was ticked for. Resume uses the URL's `recipient`, so someone who edits `recipient=` while keeping `resume=1` carries a ticked box to another shop. The server still requires `shopShare` to name the same shop, and the browser builds both from the same `shopChoice`, so nothing wrong is sent. The consent shown is not the consent given, though. Fix: store `shareFor` (shop code and revision) and drop `share` if it differs from the current `shopChoice`. | D06 / S02 intent |

## Notes for the Builder
- `web/app/api/enquiries/route.ts` line 1: the new `import` sits above the file's doc comment. Move it below, with the other imports.
- `qr_confirmed` cannot be verified by the API; any client can claim it. That is acceptable because it is free text, but keep it out of any logic that trusts it.
- No Go test sends an `X-Recipient-Check` header with a valid value but no proxy secret. The wrong-secret case is covered. An empty `PROXY_SECRET` is a one-line addition.

## Builder triage
- **CR-1 (Medium): fixed.** `/api/api` is in the root `.gitignore`, so the binary can't be committed. Commits stage explicit paths.
- **CR-2 (Low): fixed.** `Draft.shareFor` records the shop and revision ("CODE@rev") that the reply choice and the tick belong to. It is set when the page opens with a shop and when the shop radio is chosen.
  - On resume, a choice for another shop or revision (or for no current shop) goes back to "Jtech directly", the box unticked. A stored review step goes back to the form.
  - Test: `CR-2: a stored permission for another shop or revision is never carried over` (F-16 spec).
- **Note, the route.ts import: fixed.** It now sits below the doc comment.
- **Note, a valid check header without the secret: test added.** It is a case in `TestNamedShopChangedOrUnverified`: with a secret configured, the API refuses any request without the right secret (403) before validation.
- **Note, `qr_confirmed`:** acknowledged. It is a hint stored with the request text, and nothing trusts it.
