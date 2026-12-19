# Handoff — F-20: Polish without owner input + owner status page

## Summary
This feature clears the polish items that need no owner content, and adds `workflow/STATUS.md`: a one-page summary for the owner of what is done, what runs on mocks, and what is needed from them, in order.

## Files changed
- `web/lib/focusField.ts` (new): error-summary links scroll the label or legend into view and focus the field. Without JavaScript the plain `#id` link still works.
- `web/components/EnquiryForm.tsx`: error links use `focusField`; the form gets `data-ready` once hydrated.
- `web/components/RequestComposer.tsx`: error links use `focusField`.
- `web/app/globals.css`: a selected `.choice__option` has an ink border on `--surface`, no longer red on pink, which looked like the error state. Under 40rem, `.error-summary .link-row > .btn` buttons are equal width.
- `web/app/favicon.ico` (new): 16/32/48 px PNG-in-ICO, rendered from `app/icon.svg`.
- `tests/qa/F-07-api.spec.ts`: `fillValid` waits for `form[data-ready]`.
- `tests/qa/F-20-polish.spec.ts` (new): focus moves on both forms, the selected option is not red, the favicon is served.
- `workflow/POLISH.md`, `workflow/STATUS.md` (new), `workflow/PENDING.md` (pointer), `workflow/FEATURES.md`.

## Pages / screens touched (for ui-checker)
- `/enquiry?intent=price&product=embroidery`: the selected reply option ("Call me" / WhatsApp), and the error summary after "Check my request" with empty fields.
- `/enquiry?intent=general`: the error summary, and Retry/Contact support on phones (shown when sending fails).
- Please also check whether the old polish items still apply after F-17's rewrite: F-06 UI-1 (the support route grid breaks 3+2 at 768px), F-06 UI-4 (empty space under the support contact button at 1440px), and F-14 UI (empty space between the context card and the contact box at 1440px on the request page).

## Checks
- `npm run verify`: 0 errors, 1 known warning.
- Playwright full suite: 1738 passed, 24 skipped, 0 failed.
- `go test -count=1 ./...`: ok.

## Where I'd look hardest
- `focusField` with the sticky header: does the label land clear of the header? `scroll-padding-top` applies to `scrollIntoView`.
- Contrast of the selected option, ink border on `#f3ede4`, against the unselected one (`#8a8a8a` border on white).

## Review rounds
- Code review, round 1: PASS. Three wording issues in STATUS.md and PENDING P-04 were fixed: the staff alert stays off until `STAFF_WHATSAPP` is set; visits point to step H; the WhatsApp row mentions the limit of 3 per number per day.
- UI, round 1: FAIL with 1 High. Between 640 and 896px the header is two rows (116px), so focus landed labels under it.
  - Fixed: `--header-h` is now 7.25rem in that range, and `focusField` checks for overlap after an instant scroll.
  - Also fixed: on tablets the help tasks sit 2 + 2 + 1.
- UI, round 2: PASS, no new issues.
- Final checks: full suite 1741 passed, 24 skipped, 0 failed; verify 0 errors.

