# Code Reviewer Report — F-14: Request form v2 — Round 1

## Verdict
PASS WITH ISSUES (0 Critical, 0 High, 4 Medium, 4 Low)

## What I checked
- `cd web && npm run verify`: passes (routes, build, render: 0 errors). `npx tsc --noEmit`: clean. ESLint has no config in `web/`, so no lint run.
- Read in full: `web/lib/request.ts`, `web/components/RequestComposer.tsx`, `web/app/enquiry/page.tsx`, `api/request.go`, `api/request_handler.go`, `web/app/api/enquiries/route.ts`, D-051, the handoff. Diffed the legacy `EnquiryForm` and the removed `enquiry/layout.tsx`.
- Not run: Playwright (the `.next` build is shared), Go tests (no Go change). The private product handoff is not in the repo, so the "notice beside Send" point (CR-4) is unconfirmed against it.
- Parity (place, PIN, Kannada digits, `validTown`, mobile, intro): matches Go except CR-5. Idempotency is correct: the stored payload is resent unchanged; a fresh key is made only in `onCheck`, and the attempt is cleared only after 422/409. The honeypot is outside the fingerprint. A language switch during "unknown" keeps the stored payload and locale.
- Legacy `/enquiry`: the `product=embroidery` bridge is gone and other intents render as before, wrapped in `EnglishOnly`. `/enquiry/confirmation` is wrapped too. No other routes sat under the deleted layout. No regression found.
- Privacy: no phone in the URL (only `resume=1`), no client logs. After success only the receipt is stored. Cancel and Home clear storage and use `router.replace`. A fresh arrival without `resume=1` clears storage. The proxy does not log the body or key.

## Issues
| ID | Severity | Location | Problem | Evidence / repro steps | Suggested fix | Doc reference |
|----|----------|----------|---------|------------------------|---------------|---------------|
| CR-1 | Medium | `RequestComposer.tsx:85-131` (`send`) | The attempt is not stored as "unresolved" before the request goes out. The first send leaves storage at `step:"review"` while the fetch is in flight (up to 55 s on a cold API, D-038). If the visitor reloads or switches language then, they get a normal review screen with "Change details" enabled. Editing and re-checking makes a new key, so a request that did commit becomes a duplicate. | Click Send, reload during the wait (resume=1). Restore takes the `review` branch (l.153), not the pending branch (l.147). | In `send`, call `persist({step:"pending", draft:d, attempt:a})` before the `await`. Restore then resolves the same attempt first. Move to `review`, `edit` or `sent` on the result. | D-051 and handoff: "editing is blocked until the attempt is resolved"; C08/C09 |
| CR-2 | Medium | `request.ts:144`, `RequestComposer.tsx:316-324` | Any status that is not 200/201/409/429/422 becomes "unknown", including permanent refusals (400 invalid JSON or key, 413, 415, 403, 404). "Unknown" blocks editing, offers only "Check again", and has no cancel or home. The visitor is stuck, and the page says "checking" when nothing was saved. | Make the API or proxy return 400/413/415 (for example a future contract change or the 8 KB proxy limit). The page loops on "Check again". | Treat 400/413/415 (the codes the API returns before any commit) as "not sent" and go back to edit with a generic error. Keep 5xx, 408 and network errors as unknown. Also add a "Cancel and go home" exit to the unknown state; the key stays valid if they come back. | handoff "no fake sent state" |
| CR-3 | Medium | `RequestComposer.tsx:33-38, 77-83, 98-99` | `send` and `persist` keep running after unmount. If the visitor leaves during a send (header link), the late response calls `markResume()`, which rewrites the URL of the new page (for example `/machines?resume=1`). It also writes storage after Cancel/Home cleared it. If the result was "unknown" or throttled, it writes the phone back into `sessionStorage` after the visitor left. | Click Send, then quickly click a header link. The next page's URL gains `resume=1`. | Track a mounted ref (or an AbortController) and skip state, storage and URL writes after unmount. Make `markResume` check `pathname === "/enquiry"`. | D-051 shared-phone rules |
| CR-4 | Medium | `RequestComposer.tsx:487-489, 254-345`; `request.ts:24,90` | `noticeVersion` is sent as proof that the reply notice was shown, but the notice (`t.notice`) is rendered only on the edit screen. The review screen with the Send button has none. If the visitor switches language on the review, the payload keeps the old locale and notice version while the page is in the other language. | Review step has no `t.notice`. | Show the notice on the review screen beside Send. Also state in D-051 how a language switch on review should work (rebuild the payload with a new key, or keep it and show the matching notice). Confirm against the private handoff (the API contract says "beside Send request"). | SERVICES §3 notice text (private); `request.go:28-29` |
| CR-5 | Low | `request.ts:73` | Parity gap with Go. The client rejects every `\p{Cf}` and `\p{Cc}` character in the shop name (ZWNJ/ZWJ excepted). Go's `hasControl` rejects only `unicode.IsControl` (Cc). A name pasted with U+200B/U+200E/U+FEFF is blocked in the browser but accepted by the API. JS `\s` and Go's `unicode.IsSpace` also differ on U+0085/U+FEFF. The file header says "mirrors". | `"Shop\u200B"` fails `validateDraft`, passes the API. | Test only `\p{Cc}` on the collapsed text, as Go does. Or strip Cf and note it. | `request.go:257`, D-046 parity |
| CR-6 | Low | `RequestComposer.tsx:161-167` | `autoChecked` is a ref that is never reset. A second unknown (a new attempt after an edit, or a re-send after a restore) gets no automatic re-check. React StrictMode in dev runs cleanup, then the effect again, and the second run skips because the ref is already true, so the auto-check never runs in dev. | Handoff says "once" per unresolved attempt. | Key the ref by `attempt.key`, and set it when the timer fires, not when it is scheduled. | handoff "Where I'd look hardest" |
| CR-7 | Low | `app/enquiry/page.tsx` with `lib/routes.ts:125-133` | The v2 page uses the shared `/enquiry` metadata. The description says "a short form with your name, number and question", but v2 asks for no name or question. The page is `indexable:false`, so SEO impact is nil, but the claim on the page is wrong. | `seoFor(PATH)` is static. | Make the description generic ("Ask Jtech about a machine…"), or use `generateMetadata` for the v2 branch. | `web/CLAUDE.md` rules 2, 14 |
| CR-8 | Low | `RequestComposer.tsx:134-142` | A fresh arrival without `resume=1` calls `saveStored(null)`, which also drops an unresolved attempt (in-flight or unknown) from the same tab. A visitor who leaves and comes back through "Ask for price" gets a new key, so a possible duplicate. This follows D-051 and C06, so it is a trade-off to record, not a bug. | | Log the trade-off in D-051, or keep attempts that are pending. | D-051 |

## Fixed since last round
Round 1: none.

## Notes for the Builder
- Accessibility looks sound: the error summary, `aria-describedby`, the radio group's error, focus moves to headings, the honeypot has `tabIndex=-1` and `aria-hidden`, and the submit button is disabled until hydration (so no pre-hydration POST).
- `req.errors` has no handling for `notice:outdated` (it falls to "other"); the user cannot fix it without a new deploy. Fine today.
- `set("reply")` casts a string to `Reply | ""`; a narrow type guard would be tidier.
- Stale field errors stay until the next check, even after the visitor corrects the field. This is acceptable and a common pattern.
- `onCancel` and `onHome` are identical; merge them.

## Builder triage (round 1)
- CR-1 fixed: `send` persists `pending` with the attempt before the fetch; a reload during the first send resolves that attempt.
- CR-2 fixed: 400/413/415 → `failed` ("could not be sent and nothing was saved", Send and Change available); the unknown state also has "Go to the home page".
- CR-3 fixed: `mounted` ref; `persist` and the post-await branch do nothing after unmount.
- CR-4 fixed: the reply notice is shown beside Send on review; restoring a review in another language rebuilds the attempt (new key) in that language. Nothing was sent from review (CR-1).
- CR-5 fixed: Cc only, as Go.
- CR-6 fixed: auto re-check remembered per attempt key and marked when the timer fires.
- CR-7 fixed: `/enquiry` description now covers price, video demo, support and trade, without "name and question" (155 chars).
- CR-8: recorded in D-051 (a fresh arrival discards an unresolved attempt in this tab; the API keeps any request that arrived).
