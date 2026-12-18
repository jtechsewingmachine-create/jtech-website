# Handoff — F-17: Household and owner-help routes

## Summary
- **Help requests on the v2 form.** Every owner-help task, and every question about a home machine, uses the shared request form (`RequestComposer`) as `intent=help` with a `topic`:
  - topics: lessons, repair, supply, design, household, other;
  - an optional machine (`product`; "I'm not sure" sends none);
  - a variant (`head`/`set`), for the traditional machine only;
  - an optional note of at most 300 characters. A longer note is kept and flagged, never cut.
  Help always goes to Jtech: no shop choice, no permission box. The API has accepted these fields since F-11, so the API and schema are unchanged.
- **`/support` is now Machine help, in English and Kannada:**
  - a machine picker (embroidery, Stylish Stitcher, traditional, "I'm not sure");
  - tasks filtered by machine (a design file only for the embroidery machine or "not sure"), each opening a help request with the task and machine kept;
  - the "not confirmed yet" facts;
  - links for buying and for trade;
  - `#contact` with the business number.
  The English-only layout was removed.
- **New pages:**
  - `/machines/home-sewing` (screen `sew`) puts the traditional black machine beside the white Stylish Stitcher, with "Already have a table?", "Find a shop" and "Ask Jtech".
  - `/machines/traditional` (screen `set`) has two cards, head only and full set, each with "Ask Jtech about this" (the variant is kept) and "Find a shop" (the variant is kept). It states that the motor, pedal, belt, accessories and installation are separate, and lists the facts still awaiting confirmation. No price, photo or model list.
- **Retired:** `/machines/demo-model-2` and `-3` (sample listings with mock prices) were removed from the catalogue and the registry. Both return a **301 to `/machines/traditional`**.
- **Stylish Stitcher page:** "Ask about this machine" opens a household help request with the machine kept. Added "Find a shop" (`need=home`) and "Machine help" (`model=stylish-stitcher`).
- **`/locations`:**
  - It accepts `product`/`variant`, shows "For: {machine}", and keeps them in the search (hidden inputs) and its own links.
  - The shop cards' home, repair, supplies and training actions, and the no-shop help link, open v2 help requests with the matching topic, the town and the machine (closes F-15 CR-2).
- **`/embroidery-work`:**
  - a GET search with "My garment" / "Extra shop orders" (`for=`) and town or PIN (`place=`);
  - with no opted-in makers, a search answers "No embroiderers listed in {place} yet", offers "Try another place" (focuses the field), and never suggests a machine seller;
  - the design-file link goes to machine help.
- **Home:** the sewing machine card now opens `/machines/home-sewing`. `/machines` lists the traditional machine.
- **Old links kept on the legacy form, with their intent unchanged (D-055):** `/enquiry?intent=support|trade|product|general` and `?model=stylish-stitcher`.

## Docs this implements
- Handoff UX-AND-ROUTES: §2 (migration table: `/support`, `/machines/stylish-stitcher`, legacy aliases), §3 "Home machines", "Garment work", "Owner help"; SERVICES `intent` (help values).
- Acceptance: Q07, Q08, Q10, Q12, Q13, Q14, Q15, U06. FEATURES F-17. Decision D-055, impact CH-005, PENDING P-15, P-16, P-17.

## Files changed
- `web/lib/help.ts` (new): topics, products, variants, `helpContext()` (untrusted query → validated context), `helpHref()`, `helpScope()`, `topicsFor()`, `NOTE_MAX`.
- `web/lib/makers.ts` (new): empty opt-in directory; `lookupMakers()` (empty / invalid / none).
- `web/lib/request.ts`:
  - `RequestIntent` and `Draft.note`;
  - `Field` gains `note`;
  - `validateDraft(…, help)` checks the note (more than 300 characters, or control characters other than line breaks and tabs);
  - `buildPayload(…, help)` sends `productId` (optional for help), `topic`, `variant` and `note`;
  - `Stored.intent` is a scope string;
  - `FIELD_FROM_API.note`.
- `web/components/RequestComposer.tsx`:
  - new props `help`, `h`;
  - the draft scope is `helpScope` for help;
  - a note textarea with a live count (no maxLength);
  - review rows for the task, the machine and the note;
  - the receipt uses the help wording.
- `web/app/enquiry/page.tsx`: the `intent=help` branch (`HelpRequestPage`, `HelpPicker`).
- `web/app/support/page.tsx` (rewritten); `web/app/support/layout.tsx` (deleted: it marked the page English-only).
- `web/app/machines/home-sewing/page.tsx`, `web/app/machines/traditional/page.tsx` (new).
- `web/app/machines/[slug]/page.tsx`: CTAs for a product with a help ID.
- `web/app/machines/page.tsx`: traditional card and home-sewing link.
- `web/app/page.tsx`: sewing card href.
- `web/app/locations/page.tsx`: carry and v2 help links.
- `web/app/embroidery-work/page.tsx` (rewritten).
- `web/lib/products.ts`: removed demo-model-2/3. `web/lib/routes.ts`: two rows removed, two added, `/support` title and description updated.
- `web/next.config.ts`: `redirects()` with two 301s.
- `web/lib/messages.ts`:
  - new blocks `helpReq`, `care`, `homeSew`, `trad`, `workSearch` (en and kn);
  - `shops.forMachine`.
- `web/app/globals.css`: the F-17 section at the end; textarea radius in the request form.
- Tests:
  - new `tests/qa/F-17-help-household.spec.ts`;
  - updated legacy tests that named the sample listings or the old support cards: F-02-F-03 (both), F-04 (both), F-05, F-06 (both), F-07-api, F-08 (both), F-12-F-13.
- Records: DECISIONS D-055, ENGINEERING CH-005, PENDING P-15, P-16, P-17, FEATURES F-17 in-progress.

## How to run it
```
cd web && npm run verify                      # gates
npx playwright test ../tests/qa/F-17-help-household.spec.ts
cd ../api && go test ./...                    # unchanged API
```
The fixtures server on 3101 has synthetic shops: TST-SEW (home and supplies in Hubballi) and TST-REP (repair in Dharwad), among others.

## Happy flows
1. Home, then the sewing machine card, then `/machines/home-sewing`, then the traditional machine. "Full set" → "Ask Jtech about this" → the form says "Traditional black machine · full set with table and stand". Send; the payload is `{intent: help, topic: household, productId: traditional, variant: set}` (Q07).
2. Traditional → head only → "Find a shop" → `/locations?need=home&product=traditional&variant=head` → search Hubballi → the shop's "Ask about home machines" link carries the topic, product, variant and town (Q07, Q15).
3. `/support` → "I'm not sure" → "Ask for help learning" → a lessons request with no product (Q12).
4. `/support?model=traditional` → repair. The note keeps its line breaks. The receipt says "No repair, visit, fee or warranty cover is confirmed yet." (Q13)
5. `/support?model=embroidery` → design file: a private estimate, with no upload and a link to garment work (Q14).
6. `/embroidery-work` → "Extra shop orders" + Dharwad → "No embroiderers listed in Dharwad yet" with "Try another place" (Q10).
7. `/machines/demo-model-2` → 301 → `/machines/traditional` (U06).

## Pages / screens touched (for ui-checker)
- `/support` (picker, tasks, facts, contact) in English and Kannada.
- `/machines/home-sewing`, `/machines/traditional`.
- `/enquiry?intent=help&topic=…`: the form with the note, the review and the receipt. Also `/enquiry?intent=help` (task picker).
- `/embroidery-work`: empty, searched (none) and invalid states.
- `/locations?need=home&product=traditional&variant=head` ("For:" line).
- `/machines` (traditional card), `/machines/stylish-stitcher` (actions).
- Check at 320, 390 and 1440, in both languages. There is no wireframe image for these sketch screens; follow the handoff text and the F-12–F-16 visual language.

## API / data changes
- None. The v2 fields `topic`, `variant` and `note` were accepted and stored since F-11 (`help_topic`, `variant`, `note` columns; migration not applied, P-01).

## Known limitations
- Facts: no traditional models, photos, set contents or prices (P-15). No help terms (P-16). No makers (P-17).
- Not built: maker profiles, cards and contact; private uploads; repair history; checkout.
- The legacy form still serves the old intents (support, trade, product, general), in English only. Kept on purpose (U06, D-055).
- The `/support` registry row has no cluster parent, so the route check still warns that it is an orphan (known since D-028).

## Where I'd look hardest
- **No sales leakage from help:** a repair, supplies or lessons request must never become `intent=price`, carry a shop recipient or `shopShare`, or put the note into the URL.
- **Query validation:**
  - unknown `topic` gives the picker;
  - unknown `product` gives "not sure";
  - `variant` is dropped unless the product is traditional;
  - `?product=`/`variant=` on `/locations` are validated before being echoed.
- **Draft scoping:** `resume=1` on a different task or machine must not restore another task's draft. Stored drafts from F-14/F-16 (scope "price") still restore.
- **Note rules:** they must match Go `validateRequest`: trimmed, at most 300 runes, line breaks and tabs allowed, other control characters refused.
- **301s:** they must be real 301s (not 308), and only for the two retired slugs. Unknown slugs stay 404.

## Review rounds
- **Round 1:**
  - code-reviewer: PASS, 0 issues (2 notes; the `/locations` query building now uses `carryHref()`).
  - ui-checker: PASS WITH ISSUES, 3 Medium and 5 Low. All fixed:
    - phone card stacking;
    - `/machines` translated, with only the English demo card marked `lang="en"`;
    - the help form hides "Shop that helped you" unless a confirmed scan filled it;
    - chip spacing, full-width two-column grids, empty-state copy, 44px link-row targets and the arrow gap.
  - qa-tester: PASS, 2 Low. QA-1 fixed (a design file is only for the embroidery machine, even from a typed link). QA-2 deferred to POLISH (one draft slot, D-051).
- No Critical or High issues, so no Round 2 was needed.
- **Changed after review, outside F-17's first scope:**
  - `web/app/machines/page.tsx`: translated, new `list` message block.
  - `tests/qa/F-12-F-13-shell-home-embroidery.spec.ts`: `/machines` moved out of the English-only list, plus a new Kannada test.
