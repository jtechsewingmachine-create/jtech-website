# Code review F-12 + F-13, Round 2

Verdict: PASS (0 Critical, 0 High, 0 Medium, 0 Low). Open round-1 issues CR-1 to CR-5: all verified fixed.

Gate: `npm run verify` passes (build, check-render 0 errors, 0 warnings). One earlier run failed with 500s ("client reference manifest does not exist") because a Playwright run was rebuilding `.next` at the same time. It passed when re-run. Not a code problem.

## Verification
- CR-1 fixed. `safeReturnPath` (web/lib/i18n.ts:34-44) rejects control chars, whitespace, backslash and values over 500 chars. It then resolves against a fixed origin, requires the origin to match, and returns only path+search+hash. I replayed the logic: `/\t/evil.com`, `/\n/e`, `/\e`, `//e` and `/a/../..//e.com` all return `/`. `/%2F/e` stays percent-encoded, which browsers treat as a path segment, so it is safe.
- CR-2 fixed. `Secure` is added when the URL is https or `x-forwarded-proto` is https (route.ts:19,26).
- CR-3 fixed. `LanguageLink` is shared by the client switch and the Suspense fallback, so the markup matches. The fallback omits `back` and `/language` falls back to the Referer.
- CR-4 fixed. The bridge message is now a full sentence.
- CR-5 fixed. not-found is re-indented.

## x-forwarded-host spoofing
No redirect risk. The header is used only in `refererPath` to compare against `new URL(referer).host`. The Location is always the output of `safeReturnPath`, which is a same-origin path and never contains a host. A spoofed header can only make the fallback honour a path from a Referer whose host the attacker chose. That path is still sanitised, so the worst result is a redirect to some path on this site. I tested `https://a.com//evil.com/x` with host a.com, and it returns `/`. A browser also cannot set `x-forwarded-host` cross-site, and Vercel overwrites it. Fine.

## QA/UI fixes
- web/app/enquiry/page.tsx: `Object.hasOwn(EMBROIDERY_ASKS, rawIntent)` blocks prototype keys such as `constructor` and `__proto__`. Correct.
- web/lib/messages.ts, globals.css, embroidery/page.tsx, page.tsx, machines/page.tsx: no problems. Verify and render checks pass. There are no price claims, schema or autoplay.

## Notes for the Builder
- Add a Playwright test for `refererPath` with a `//evil.com` pathname, if one is not already there. The logic is correct.
- In route.ts, re-indent the `refererPath(` call at lines 13-17 (taste only).
- Run `npm run verify` and Playwright one after the other, not together. They share `.next`.
