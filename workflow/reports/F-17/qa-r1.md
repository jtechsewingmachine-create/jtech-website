# QA Report — F-17: Household and owner-help routes — Round 1

## Verdict
PASS (0 Critical, 0 High, 0 Medium, 2 Low).

## What I checked
- Happy flows 1-7 of the handoff, as written, covering Q07, Q08, Q10, Q12, Q13, Q14, Q15 and U06. The builder's spec `tests/qa/F-17-help-household.spec.ts` passes: 70 passed, 1 skipped (a keyboard test on mobile).
- New adversarial spec `tests/qa/F-17-qa.spec.ts`: 34 tests per project, 102 runs across desktop, mobile and webkit. All pass. It covers:
  - Redirects (U06): a 301 for demo-model-2 and -3; the query string is kept; a trailing slash, upper case and an extra path segment do not loop or return a 5xx; unknown slugs return 404; the sitemap and llms.txt no longer list the retired slugs.
  - New pages: a canonical link, one h1, no `noindex`, and no price or rating markup on `/machines/home-sewing`, `/machines/traditional` and `/support`.
  - Query hardening on `/support`, `/locations`, `/embroidery-work` and `/enquiry`: XSS strings, `__proto__`, repeated parameters, NUL bytes, a 5000-character place, whitespace, a PIN, and an unknown `for`. There was no script execution, page error or 5xx.
  - A `variant` is dropped on `/locations` unless the product is traditional, and a bogus variant is not echoed.
  - API rules for help through the proxy:
    - Notes: 300 emoji are accepted (rune count) and 301 are refused; a control character is refused; whitespace-only and padded notes are fine; tabs and newlines are fine; a note on a price intent is refused.
    - Topics: a missing, wrong-case or SQL-injection topic is refused; a topic on a price intent is refused.
    - Machines: an unknown product is refused; a variant on a non-traditional product is refused; an invalid variant is refused.
    - Shops: help addressed to a shop with a share is refused with 422.
  - Form:
    - A double-click on Send posts once.
    - 300 emoji pass the client check.
    - A control character is blocked before anything is sent.
    - HTML in the note is shown as text and never run.
    - A help request carries no shop fields and no price intent, and the note never appears in the URL.
    - A draft is restored only for the same task and machine; a draft is not restored across help and price.
    - A server 422 and a network abort keep the note and show an error.
  - Copy: no price, review, "better than" or brand claims on the traditional page; no serial field, upload or repair steps on `/support`; no English headings or buttons on the new pages in Kannada (the place name is excluded).
  - Layout: no horizontal scroll at 320px in English and Kannada (builder's spec).
- Regression: the full Playwright suite (desktop, mobile and webkit) gave 1637 passed, 17 skipped, 0 failed. `cd api && go vet ./... && go test ./...` is clean.
- Not covered:
  - Real maker listings: the directory is empty by design (P-17), so only the "none" state is testable.
  - Supabase storage and the migration: forbidden, and the migration is not applied (P-01).
  - Visual quality: this is for ui-checker.

Run: `cd web && npx playwright test ../tests/qa/F-17-qa.spec.ts` (102 passed). To also run the builder's spec: `npx playwright test ../tests/qa/F-17-help-household.spec.ts`.

## Issues
| ID | Severity | Location | Problem | Evidence / repro steps | Suggested fix | Doc reference |
|----|----------|----------|---------|------------------------|---------------|---------------|
| QA-1 | Low | `/enquiry?intent=help&topic=design&product=traditional` (and stylish-stitcher) | The task picker and `/support` correctly hide "Custom design file" for household machines. A hand-typed deep link still opens a design-file request for a traditional machine, and the context reads "About Traditional black machine". The request goes to a person, so it does no harm, but it is inconsistent. | `goto` the URL above. The form renders; the context lists the machine, with no mismatch note. | In `helpContext()`, drop the product (treat it as "not sure") when `topic=design` and the product is not embroidery, or ignore the combination. | Handoff SERVICES design flow (`topicsFor`) |
| QA-2 | Low | Draft storage (`web/lib/request.ts`) | There is one draft slot. Opening a different task or machine with `resume=1` discards the saved draft permanently, so going back to the first page finds it gone. This keeps drafts private and consistent with F-14, but it is not in the handoff. | Fill a repair/traditional/head request, then open the same task with variant=set and `resume=1`, then return to variant=head with `resume=1`. The fields are empty. | Document it in the handoff. Per-scope keys are optional. | Handoff "Draft scoping" |

## Notes for the Builder
- The 308 on `/machines/demo-model-2/` (with a trailing slash) is Next's normal slash redirect, followed by your 301. This is fine, so I did not raise it.
- The builder's test for `/enquiry?intent=help&topic=trade` produces no error: an unknown topic falls back to the picker.
- The API correctly refuses help addressed to a shop (422), so no sales leakage from help was found. I also checked that the note is never placed in the URL, a shop recipient or a shop share.

## Builder triage (Round 1)
| ID | Decision | What changed |
|----|----------|--------------|
| QA-1 | Fixed | `helpContext()` drops the machine when the task is a design file and the machine is not the embroidery machine, so the request reads as a design file with "I'm not sure". The QA test now asserts it. |
| QA-2 | Deferred to POLISH | One tab-only draft slot is F-14's privacy choice for shared phones (D-051): the less a shared phone keeps, the better. Keeping several drafts needs a decision on how long each one stays. |
