# QA Report — F-21: Homepage showcase — Round 2

## Verdict
PASS

## What I checked
Run: `export PATH=/private/tmp/claude-501/s/860267852908/scratchpad/bin:$PATH; cd web && npx playwright test F-21 F-08`
Result: 241 passed, 9 skipped, 0 failed (3 browser projects). The F-08 "focus indicator" test and my three Round 1 failing tests (kn axe x2, 200% zoom) all pass now.
Not rerun: the full suite (only F-21 and F-08 as asked). Not covered: real-device Safari/iOS, screen-reader output.

## Issues
None new.

## Fixed since last round
- QA-1: Verified fixed (F-08 focus-indicator test passes).
- QA-2: Verified fixed (kn axe clean on `/`).
- QA-3: Verified fixed (hero stays within 390px at 200% text). Header overflow at 200% is site-wide and pre-existing; accepted.

## Notes for the Builder
Nothing blocking.
