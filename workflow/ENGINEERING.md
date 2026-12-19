# ENGINEERING.md — project record (index)

Merged from `dev_ref/engineering-workflow-kit/ENGINEERING-RECORD.template.md` (v0.2). This file is an index plus the parts no other record holds. Decisions live in `workflow/DECISIONS.md` (IDs kept), features in `workflow/FEATURES.md`, per-feature evidence in `workflow/handoff/` and `workflow/reports/`, polish in `workflow/POLISH.md`.

## Identity and current state

- Project: Jtech Sewing Machines public website · repo `jtechsewingmachine-create/jtech-website` · branch `main`.
- Stage: F-00…F-09 done; the site is live as a noindexed preview (`SITE_ENV=preview`) at https://www.jtechsewingmachines.com. F-10 Launch is blocked on owner content.
- Deployed: web on Vercel Hobby (project `jtech-website`, root `web`, region sin1); Go API on Render free (Singapore, `render.yaml`); enquiries in Supabase `public.enquiries`. Details: `workflow/handoff/F-09-deploy.md`, D-031, D-038, D-039.
- Next action: F-11…F-18 implement handoff v1.0 (D-042), one feature per checkpoint. Owner still supplies real product facts, approved photos, locations, a staffed reply contact and support terms (launch blockers).

## Authoritative inputs and versions

| Input | File and revision (sha256 prefix) | Workstream | Status |
| --- | --- | --- | --- |
| Product direction, journeys, services, acceptance (F-11+) | Private `J-Tech-Implementation-Handoff-v1.0.zip` (0700b52f5c21), UX project rev 15, kept outside the repo (D-042) | Product/UX/API | Active, wins for the six reviewed journeys |
| Product rules, screens, flows | `dev_ref/wireframe output/jtech-website-handoff.md` + blueprint JSON | Product/UX | Active for content rules; journeys superseded by the handoff where they differ |
| UI reference | `dev_ref/UI ref/` | UI | Active (style only) |
| Engineering workflow + integration contract | `dev_ref/engineering-workflow-kit/` v0.2, from `Engineering-Workflow-Kit-v0.2.zip` (972f781f7ddb); payload checksums verified 2026-11-30 | Engineering | Active, adapted per D-041 |
| SEO playbook | `dev_ref/SEO Playbook Google + AI Search.md` = rev104, 2026-11-30 (537bf7b313b8) | SEO | Active |
| SEO starter | `starter-pack-2026-11-30-v4.zip` (8a2b2a6fec19), merged into `web/` without overwriting Jtech files (D-040, D-041) | SEO | Active |
| SEO agent setup | `dev_ref/AGENT-SYSTEM-SETUP.md` (from the v4 pack) | SEO | Active; its review items merged into the existing agents |
| Monitoring | live-check (6-hourly, needs `SITE_URL`, currently unset), weekly Search Console report (active, `web/monitoring/`), quarterly AI-visibility (`web/ai-visibility/`, manual) | SEO/ops | See below |

Originals of the SEO and kit inputs stay in `dev_ref/new seo 5/` (untracked).

## Setup integration state

- Tools: Claude Code reads `CLAUDE.md` + `web/CLAUDE.md` and agents in `.claude/agents/`; Codex reads `AGENTS.md` + `web/AGENTS.md` (symlink to `web/CLAUDE.md`) and agents in `.codex/agents/`. Same three reviewers (code-reviewer, qa-tester, ui-checker) in both.
- One feature list, one decision log, one review loop (root `CLAUDE.md` / `AGENTS.md`). No separate ENGINEERING decision log.
- Project resolutions (D-041): hosting Vercel + Render + Supabase, not the kit's GCP + Cloudflare (owner instruction 2026-11-30); checkpoint mode kept; the template's numbered SEO rules stay word for word in `web/CLAUDE.md`, not copied into the root file; no private routes exist (an admin site is a separate future project, D-039).
- Reviews: subagents are independent of the builder's context but the same model family; label them as such.
- HLD/LLD: the HLD below is reconstructed from the built system. No new slice is in progress, so no new LLD is due; F-10 needs a short plan when content arrives.

## Requirements and acceptance targets

Requirements come from the blueprint (journey Home → Machines → Machine detail → Enquiry; no invented facts; demo content labelled). Acceptance is per feature in `workflow/handoff/`. No numerical latency, uptime or cost targets have been approved; none are invented here.

## HLD (as built)

```
Browser ──HTML/CSS──> Vercel: Next.js 16 (server-rendered pages, metadata, sitemap, robots, feed)
   │
   └─POST /api/enquiries──> Vercel function (sin1): thin proxy, adds PROXY_SECRET, 55 s timeout;
                            GET = warm-up ping to the API
                              └──> Render: Go net/http API (Singapore)
                                     checks secret (403), rate limit (429), JSON ≤ 8 KiB (413/400),
                                     validates fields (400), saves (201) or fails (503)
                                       └──> Supabase Postgres `public.enquiries` (secret key server-side only)
```

Business rules and validation live in Go (D-002, D-006, D-030, D-034). Next.js holds presentation plus the thin proxy only, as the kit requires.

## Shared boundary register

| Boundary | Agreed behaviour / source of truth | Evidence |
| --- | --- | --- |
| Public/indexable vs non-indexable | `web/lib/routes.ts`. Indexable: `/`, `/machines`, three `/machines/*`, `/support`. Public non-indexable: `/enquiry`, `/enquiry/confirmation`, `/locations`. No private routes. | `npm run verify` (check-routes) |
| Preview vs production indexing | `isIndexableDeployment()` in `web/lib/site.config.ts`; `SITE_ENV=preview` → noindex + `Disallow: /` | check-render; alert drill 2026-11-23 |
| Canonical, status, sitemap, redirects | Registry + `web/proxy.ts` (lowercase 301); sitemap index `/sitemap.xml` → `/sitemaps/sitemap/0.xml` | check-render (now fails on empty/missing sitemap entries); live check 2026-11-30 |
| Rendering, CSP, cache | `web/next.config.ts` headers; Vercel default caching; no auth, so no private responses to cache | check-render |
| Price/stock → page, schema, feed | `web/lib/merchant-products.ts` (empty until real prices, D-040) | check-render parity check |
| Measurement | Search Console weekly report; AI-visibility quarterly; no product analytics installed | `web/monitoring/` |
| Dependencies | npm + `web/package-lock.json`; Dependabot weekly/monthly; major `@types/node` ignored | Dependabot PRs reviewed 2026-11-24 |

## Route map: existing → handoff v1.0 (screen IDs from UX rev 15)

| Existing | Proposed | Screens | Feature |
| --- | --- | --- | --- |
| `/` (single hero, demo range) | `/` two machine choices + garment work + machine help + "Not sure?" kept at `#choosing-help`; `?shop=CODE` shows the introduction prompt | home, intro | F-12, F-16 |
| `/machines` | kept as the family hub (embroidery, home sewing) | home → emb/sew | F-12/F-17 |
| — | `/machines/embroidery` (+ `#included` "What to check") | emb, details, price, demo | F-13 |
| `/machines/stylish-stitcher` | kept (same slug and photos) | white | F-17 |
| `/machines/demo-model-2`, `/machines/demo-model-3` | 301 → `/machines/traditional` | set | F-17 |
| — | `/machines/home-sewing`, `/machines/traditional` | sew, set | F-17 |
| `/enquiry?intent=product\|general\|support\|trade`, `?model=` | kept; new `intent=price\|video\|visit\|help` states (draft → review → receipt on one URL, no step URLs) | direct, video, visit, help, pending | F-14 |
| `/enquiry/confirmation` | kept for legacy; new receipt shown in place | pending | F-14 |
| `/locations` (2 fictional entries) | list-first shop finder, no-match / another town; map later | shops, away, map | F-15 |
| `/support`, `/support#contact` | Machine help: model picker + learn, repair, supplies, design file | care, lessons, repair, supply, design | F-17 |
| — | `/embroidery-work` (no makers listed yet) | local, none | F-17 |
| `POST /api/enquiries` | same path; v2 contract when `Idempotency-Key` is sent (D-046) | — | F-11 |

## Changes and acknowledgements

**CH-006 — WhatsApp notifications after a stored request; example embroidery photo; live migrations; push (2026-12-19, F-19)**
- Trigger: the owner's answers of 2026-12-19 (D-056, D-057, D-058).
- Change: the Go API gains a background notifier (`api/notify.go`): buyer acknowledgement plus staff alert, with the language from the PIN. It runs on a logging mock by default; the Cloud API sender switches on by env. Three pages use the owner's example photo instead of the illustration. Organization schema gains `telephone`. Both `enquiry_requests` migrations are applied to the live project, then the local commits since F-11 are pushed (auto-deploy).
- Affected layers: Go API (new outbound dependency: graph.facebook.com, only when configured), Render env (optional new vars), public pages and image assets, sitemap unchanged, Supabase schema (additive table).
- Alternatives: (a) no change — requests are stored and nobody is told; (b) send from the web app — that would put the sending secret in a second service; (c) a hosted bot vendor now — that needs the account anyway, and locks the bot in before the owner chooses one. Chose an API-side notifier behind an interface.
- Verification: `go test -count=1 ./...` (language table, opt-in, replay sends nothing, template payload), full Playwright, `npm run verify`, private release scan, and a post-deploy smoke test of a live v2 request.
- Rollback: revert the commit. Unset the WhatsApp env vars to return to the mock. The table is additive and can stay.
- Status: done 2026-12-19. Migrations applied 2026-12-19. Reviews: code 2 Medium + 3 Low, UI 1 Medium + 2 Low, QA 1 Medium + 2 Low; every Medium fixed, no Critical or High.

**CH-002 — Handoff v1.0 implementation, starting with request API v2 (2026-12-18)**
- Trigger: owner supplied the private J-Tech implementation handoff v1.0 and asked for it to be implemented (D-042).
- Change: F-11…F-18 above. F-11 adds a v2 request contract on the existing endpoint and an additive table `public.enquiry_requests`; the legacy contract and table are untouched.
- Affected layers: Go API (validation, store, idempotency), Supabase schema (new table, migration file only, not applied), Next proxy (forwards `Idempotency-Key`), later all public pages, navigation, copy and language.
- Alternatives: (a) no change — the site keeps one demo flow and fails every handoff journey; (b) replace the legacy contract outright — breaks the live form before F-14 ships; (c) separate endpoint — needs a second proxy route for no gain. Chose v2 beside legacy.
- Verification: `go test ./...`, `go vet`, `npm run verify`, Playwright; acceptance rows recorded in the private working register.
- Rollback: revert the feature commit; the new table can stay (additive, unused) or be dropped by the owner. Existing enquiries are untouched.
- Status: F-11 done 2026-12-18 (migration not applied to Supabase; awaiting owner go-ahead). F-12…F-18 to follow.


**CH-005 — Help routes on request v2; traditional and home-sewing pages; demo listings retired with 301 (2026-12-18, F-17)**
- Trigger: F-17 (handoff UX "Home machines", "Garment work", "Owner help"; acceptance Q07, Q08, Q10, Q12–Q15, U06).
- Change:
  - Routes: new `/machines/home-sewing` and `/machines/traditional` (registry rows; indexable like the other machine pages). `/machines/demo-model-2|3` are removed from the registry and the catalogue and return 301 to `/machines/traditional` (`next.config.ts` `redirects`).
  - Pages rewritten: `/support` (Machine help, both languages; its English-only layout removed) and `/embroidery-work` (GET search, still noindex).
  - Request client: `intent=help` with `topic`, optional `productId`/`variant` and `note` (the API has accepted these since F-11).
  - Behaviour: shop-card help actions open v2 help requests instead of the legacy support form.
  - No API, schema or dependency change.
- Affected layers: Next pages and route registry, sitemap (generated from the registry), request form and its storage key, shop list links, Playwright tests. The legacy tests that named the sample listings or the old support copy were updated.
- Alternatives:
  - No change: F-17 is not met, and the sample prices stay public.
  - Keep demo-model-2/3 as traditional pages: they carry mock prices and invented "options".
  - Redirect them with 410: the traditional page is their real successor.
  - Move the legacy support/trade links into v2 now: a guessed task would change what an old link meant (U06).
- Verification: `tests/qa/F-17-help-household.spec.ts` (all eight acceptance IDs, 320 px both languages), full suite, `npm run verify`, `go test`.
- Rollback: revert the commit. The 301s go with it, and the old sample pages come back from the catalogue.
- Status: done 2026-12-18 (reviews: code PASS, UI 8 fixed, QA 1 fixed + 1 to POLISH).

**CH-004 — Named-shop recipient: proxy directory check + API acceptance behind NAMED_SHOPS; additive migration (2026-12-18, F-16)**
- Trigger: F-16. The handoff's v2 contract has `recipient: named_shop` and `shopShare`; F-11 parsed them and always refused.
- Change:
  - Go: `NAMED_SHOPS=on` accepts `named_shop` for price requests when the trusted proxy header `X-Recipient-Check: ok <id>@<revision>` matches and `shopShare` names the same shop, revision, purpose and notice. It answers 409 `recipient_changed` or 422 `shopShare` otherwise. The check runs after the idempotency lookup.
  - Next proxy: checks the directory and sets that header.
  - New migration `20261218010000_enquiry_requests_named_shop.sql` (new columns plus constraints; unapplied).
  - Web: `?shop=` prompt, intro memory, "Who should reply?" and the permission box.
- Affected layers: Go API (validation, stored columns), Supabase schema (migration file only), Next proxy, request form, home and embroidery pages, shop list.
- Alternatives:
  - No change: F-16 is not met.
  - Give Go its own copy of the directory: two sources of truth.
  - Check only in the proxy, before Go: a resend after a pause would get 409 instead of its receipt (SERVICES §3 step 2).
- Verification: `api/named_shop_test.go`, `tests/qa/F-16-shop-intro.spec.ts` (S01, S02, S03, S06, S07, S10 on fixtures; switch-off refusal on the production-like server), full suite, `npm run verify`.
- Rollback: revert the commit. With the switch off, nothing changes for visitors. The migration is unapplied.
- Status: done (2026-12-18). Migration not applied (P-01); NAMED_SHOPS off until P-14.

**CH-003 — Shop directory in the web app; second test server pair (2026-12-18, F-15)**
- Trigger: F-15 needs the handoff's `GET /api/locations` behaviour (town/PIN and capability filter; a valid empty result distinct from a failed lookup).
- Change: `web/lib/shops.ts` is a server-only directory with the handoff's Location fields. It has zero approved listings (PENDING P-11) and town aliases (Hubli → Hubballi). `/locations` is server-rendered from it with a GET search. `/enquiry` gains `&place=` (town prefill) and `intent=visit&site=CODE`, which needs a verified visit site, otherwise it shows a video request with a note. A new env var, `SHOP_FIXTURES`, is read only outside Vercel production. Playwright runs a second pair (Next 3101 + API 8091 with `VISIT_REQUESTS=on`) on the same build, with synthetic fixtures in `tests/fixtures/shops.json`. A new `RouteFocus` in the root layout moves focus to `<main>` after a client page change.
- Affected layers: Next pages `/locations`, `/enquiry`, `/machines/embroidery`; root layout (focus); test harness. No Go, schema or proxy change.
- Alternatives:
  - No change: the fictional list stays, against D-047.
  - A Go endpoint fetched by the page: a sleeping Render API would hold `/locations` for about 50 s (D-038), and the shop data would be split from the page that shows it.
  - Supabase table: needs the owner's go-ahead and data that does not exist yet.
  - Chose an in-app module with the same shape, so it can move behind an API later.
- Verification: `tests/qa/F-15-find-a-shop.spec.ts` (Q04, Q05, M01, M03; zero-listing state; a scan that the build has no fixture codes), `npm run verify`, full Playwright suite.
- Rollback: revert the commit. No data is involved.
- Status: done 2026-12-18 (F-15).

**CH-001 — Engineering kit v0.2 + SEO starter v4 + playbook rev104 (2026-11-30)**
- Trigger: owner supplied `dev_ref/new seo 5/`.
- Change: kit installed under `dev_ref/` with this record and pointers in `CLAUDE.md`/`AGENTS.md`; starter v4 additions (FLOW.md, AI-visibility kit + summary script, README); playbook and agent-setup docs updated; new review items in both agent sets; F-10 Launch added. D-041.
- Impact: product/UX, HLD, API, data, hosting unaffected (docs and tooling only; one comment line in `web/app/sitemaps/sitemap.ts`). SEO gates unchanged in this change (the v4 sitemap gate was already on `main`, 42d12ff).
- Verification: test:monitoring, verify (production + preview), type check, Playwright. Rollback: revert the commit.
- Status: implemented.

## Evidence, telemetry and unresolved work

- Live-check is off (`SITE_URL` unset since the drill) and should be turned on at launch (FLOW.md §3–4).
- Open risks: launch content; Render free cold starts (~20 s); Vercel Hobby is non-commercial (D-038).
- Resume note: everything is committed on `main`; next is F-10 when owner content arrives.
