# QA Report — F-16: Shop introduction and named-shop requests — Round 1

## Verdict
PASS WITH ISSUES (0 Critical, 0 High, 1 Medium, 1 Low). This is a partial report written on request. The Builder changed `RequestComposer`, `enquiry/page.tsx` and `messages` while I was testing, so these results cover the code as it was before those edits and a re-run is needed.

## What I checked
Tests are in `tests/qa/F-16-qa.spec.ts`: 40 tests, run on desktop, mobile and webkit.
Run: `cd web && npx playwright test ../tests/qa/F-16-qa.spec.ts`
Last run: 111 passed, 9 failed. The 9 failures are the 3 tests that prove the 2 issues below, each run on 3 projects.

The tests use these servers:
- 3101 (fixtures, named shops on) and 3100 (production-like).
- My own servers on ports 3300, 3301 and 3302, one per project. They read a fixture file the spec rewrites mid-flow, so a shop is really paused or re-revised. They are started and stopped by the spec, and none is still running.

Covered and holding up:
- **S06, `?shop=` shapes:**
  - 27 shapes returned no 5xx and no script ran. They included empty, encoded NUL, `__proto__`, `constructor`, SQL and XSS strings, 500 characters, emoji and Kannada.
  - Unknown and paused codes never show a business name. The prompt, the form and the review show nothing for a retired shop.
  - A lower-case or space-padded code resolves to the same shop. With a repeated `shop` param the first one wins. The array form does not crash.
  - Reload before choosing asks again. Reload or Back after choosing does not.
- **S01, introducer versus recipient:**
  - Scanning the same shop that is the named recipient, then choosing Jtech directly, sends `recipient: jtech`, no `shopShare`, and the introduction as `qr_confirmed`.
  - Editing the shop text gives `manual`. Whitespace-only text is dropped. Injection text is shown literally and not executed.
- **S07:**
  - With `sessionStorage` blocked there is no error and manual entry works.
  - After a receipt or Cancel, no phone, place, shop or share remains in storage, and the next form is empty.
- **S02, S03 and S10, server and page:**
  - Permission is unticked by default. Switching recipient clears the box. Unticking after Edit blocks the review.
  - Edit, then Jtech, then re-review sends Jtech only, with no `shopShare`.
  - Reload on the review step keeps the choice. A double-click gives one idempotency key.
  - A draft with sharing ticked cannot revive sharing on a page without the named shop, on 3101 or on 3100.
  - Sending goes through the proxy and straight to the API.
  - There were no 500s across 20 odd shapes of `revision`, `id` and `shopShare`.
  - Forged `X-Recipient-Check` headers fail on the proxy, and direct to the API they return 403. Case-variant duplicate JSON keys and trailing garbage cannot slip past the check.
  - A `jtech` recipient carrying a `shopShare` is stored as `jtech`.
  - Replay with the same key returns 200 with the same reference. Replay with a changed body returns a plain 409, not `recipient_changed`.
  - The receipt leaks nothing about the shop or the buyer.
  - With the switch off, a hand-made named request gets 422 `unavailable`.
- **Real S03:**
  - A shop paused during review gives the message, nothing shared, details kept and the shop option gone, and Jtech then works. This holds after a reload too.
  - A revision bump with two stale tabs open stops both from sharing. A fresh page then gets the new revision and an unticked box.
  - A committed request still gets its receipt after the pause (200), while a new request to the paused shop gets 409.
  - Names containing HTML are escaped.
- **Kannada:** no leftover `{placeholders}` on the named page, and no overflow at 320px.
- **Regression:** `go test -count=1 ./...` passed and `go vet` was clean. A full Playwright run gave 1467 passed and 16 skipped. Its only failures were my own two issue-proving tests. That run partly overlapped an earlier run, so a clean re-run after your edits is advised.

Not covered:
- Supabase persistence of the new columns, because the migration is not applied and I never write to a database.
- Real partner agreements and the sharing notice wording (P-14).
- Native-speaker accuracy of the Kannada text.

## Issues
| ID | Severity | Location | Problem | Evidence / repro steps | Suggested fix | Doc reference |
|----|----------|----------|---------|------------------------|---------------|---------------|
| QA-1 | Medium | `web/components/ShopIntroPrompt.tsx`, `clearParam` and the `no` button; `saveIntro(null)` | A shop the visitor already confirmed is erased by a later scan they decline, or by an unknown or stale code they dismiss. Confirming A and then dismissing B or an unknown code leaves "Shop that helped you" empty. Declining B says nothing about A. | Tests "two scans: A confirmed, then B declined" and "...unknown code dismissed". Steps: open `/?shop=TST-SEW` and choose Yes. Then open `/?shop=TST-HUB` (or `ZZZ9`) and choose Continue without a shop. Open `/enquiry?intent=price&product=embroidery`. Expected "Fixture Sewing Stockist (TST-SEW)". Got empty. | In the "no" handlers and the unknown branch, only remove the `?shop=` param. Do not call `saveIntro(null)`. | Acceptance S10 (keep the confirmed introduction through valid navigation); S06 (a bad code must not change anything). |
| QA-2 | Low | `ShopIntroPrompt.tsx`, `fill()` | The name is substituted with `String.replace("{name}", name)`, so `$&`, `$'`, `` $` `` and `$$` in a shop name are expanded as replacement patterns. The `{code}` placeholder can also be damaged. `RequestComposer`'s `fill` uses a function replacer and is fine. | Test "shop name with replacement-pattern characters" (port 3300 fixture, name `Rs$&Shop $' $` $$ end`). The prompt shows `Rs{name}Shop  · TST-DHW ... $ end · {code}`. | Use a function replacer: `s.replace("{name}", () => props.name)`. | Content rule: show shop names exactly as approved. |

## Notes for the Builder
- The 409 paths, the proxy check and the stale-tab handling were sound.
- The ordering "validate the shop, then return 409 before any field error" means a request with both a bad phone and a paused shop gets 409 first. That is fine.
- A lower-case `?recipient=tst-dhw` gives the plain Jtech page, while `?shop=` accepts lower case. This is consistent enough, so I did not file it.
- After your latest edits, please re-run `F-16-qa.spec.ts` on all 3 projects. Port 3300 and the next two are used by my live tests, so keep them free.

## Builder triage
- **QA-1 (Medium): fixed.** Changes in `ShopIntroPrompt`:
  - "Continue without a shop" on a found code forgets the stored intro only when it is that same shop.
  - Dismissing an unknown or stale code only removes `?shop=`.
  - Receipt, Cancel, Home and clearing the field still forget it (shared phone).
- **QA-2 (Low): fixed.** `ShopIntroPrompt.fill` uses function replacers. Every other server-side `.replace("{x}", value)` now uses one too: enquiry context, `/locations` (where the typed town can contain `$`) and the embroidery visit title.
- **Note, lower-case `?recipient=`: fixed.** The code is upper-cased before the lookup, the same as `?shop=`. The new UI-1 notice ("That shop can't take requests…") would otherwise have shown for a valid shop typed in lower case.
- **Builder test edits (in QA's spec):** WebKit's aborted-prefetch "access control checks" errors are filtered out of the S07 page-error check. Lower-case `tst-dhw` moved from the plain list to the positive case (case-insensitive code).
