# ENGINEERING.md — project record (index)

Merged from `dev_ref/engineering-workflow-kit/ENGINEERING-RECORD.template.md` (v0.2). This file is an index plus the parts no other record holds. Decisions live in `workflow/DECISIONS.md` (IDs kept), features in `workflow/FEATURES.md`, per-feature evidence in `workflow/handoff/` and `workflow/reports/`, polish in `workflow/POLISH.md`.

## Identity and current state

- Project: Jtech Sewing Machines public website · repo `jtechsewingmachine-create/jtech-website` · branch `main`.
- Stage: F-00…F-09 done; the site is live as a noindexed preview (`SITE_ENV=preview`) at https://www.jtechsewingmachines.com. F-10 Launch is blocked on owner content.
- Deployed: web on Vercel Hobby (project `jtech-website`, root `web`, region sin1); Go API on Render free (Singapore, `render.yaml`); enquiries in Supabase `public.enquiries`. Details: `workflow/handoff/F-09-deploy.md`, D-031, D-038, D-039.
- Next action: owner supplies real product facts, photos, prices, locations and support terms (launch blockers). No blocking technical decision.

## Authoritative inputs and versions

| Input | File and revision (sha256 prefix) | Workstream | Status |
| --- | --- | --- | --- |
| Product rules, screens, flows | `dev_ref/wireframe output/jtech-website-handoff.md` + blueprint JSON | Product/UX | Active |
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

## Changes and acknowledgements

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
