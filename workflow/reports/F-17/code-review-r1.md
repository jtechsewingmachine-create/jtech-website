# Code review — F-17 Household and owner-help routes — Round 1

**Verdict: PASS.** Critical 0, High 0, Medium 0, Low 0.

## Checks run
- `cd web && npm run verify`: passes (build, route/SEO gates, check-render 0 errors, 0 warnings).
- `cd api && go vet ./... && go test ./...`: pass (API unchanged).
- `npx playwright test ../tests/qa/F-17-help-household.spec.ts`: 37 passed, 1 skipped, 0 failed (desktop, mobile, webkit).

## Findings
- Design match: help intent, topic, variant and note follow D-055 and the F-11 API. The client note rule (trim, 300 runes, control characters other than newline, carriage return and tab refused) matches Go `validateRequest` and `hasControl` (api/enquiry.go:63, api/request.go:301-309). The note is kept and flagged when over the limit, never cut, and never placed in a URL.
- No sales leakage: `buildPayload` sends a product only for help (optional) and never a shop recipient or share for help. Shop help actions in `/locations` use `helpFor()`, never a price intent (closes F-15 CR-2).
- Query validation: `helpContext()` drops unknown topic and product, and keeps the variant only for the traditional machine. `/locations` validates `product` and `variant` before echoing them.
- Draft scoping: `helpScope` keys storage by task, machine and variant. `loadStored` takes a string scope, so older price drafts still restore.
- Redirects: `next.config.ts` has real 301s for exactly the two retired slugs, and the test confirms it. Routes registry, titles and descriptions are updated, and the route gates pass. The `/support` orphan warning is a known item (D-028).
- SEO rules 13-17: no baked-in text, no autoplay, no invented facts. The traditional page says "Awaiting confirmation" for unknowns. No price, review, warranty or certification claims found.
- No leftover debug logs or TODOs in the new files. DECISIONS D-055, ENGINEERING CH-005 and PENDING P-15 to P-17 are recorded.

## Notes for the Builder (not issues)
- `/embroidery-work` reads `for=` into `mode` but the result does not depend on it yet. This is fine while the directory is empty. Remember to use it when makers exist.
- `locations` builds a query string with `carryQs(...).replace("&", "?")`. This works but is fragile. Consider building it with URLSearchParams later.

## Builder triage (Round 1)
- No issues. Notes: the `/locations` query building now uses a `carryHref()` helper instead of `.replace("&", "?")` (both carried values are validated enums, so `URLSearchParams` was not needed). `for=` on `/embroidery-work` stays unused until opted-in makers exist (P-17); it is kept so the shared link stays stable.
