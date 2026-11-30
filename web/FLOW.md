# From this template to a launched, monitored site

The whole path, in order. Every step here was run for real on Jtech
(jtechsewingmachines.com) between 14 and 29 November 2026.

**[You]** = a step in your own Google, GitHub, Vercel or domain account. Claude
Code cannot do these; it lists them and stops.
**[Claude Code]** = a step in the repo.

## 0. What you need before starting

- The wireframe export for the site (its page registry rows and page plans).
- The approved UI design. It controls the look only; the wireframe wins on content.
- The SEO playbook (the live Claude Doc).
- This template (`seo-starter.tar.gz`) and `AGENT-SYSTEM-SETUP.md`.
- Accounts: GitHub, Vercel, the domain's registrar (e.g. GoDaddy), and one
  Google account to own Search Console and Google Cloud.

## 1. Build

1. **[Claude Code]** Run `AGENT-SYSTEM-SETUP.md`. Its first feature, F-00,
   unpacks this template as the project, fills `lib/site.config.ts`, replaces the
   sample routes with the wireframe's registry rows, and gets `npm run verify`
   passing.
2. **[Claude Code]** Build the pages one feature at a time. `npm run verify` must
   pass before every commit. Never weaken a gate to pass it.

If the site lives in a subfolder (Jtech's is in `web/`), keep `.github/` at the
repository root, add `defaults: run: working-directory: web` to both workflows,
and set the npm entry in `.github/dependabot.yml` to `directory: "/web"` (the
github-actions entry stays `"/"`).

## 2. Deploy, still hidden from Google

1. **[You]** Push to GitHub, import the repo into Vercel, connect the domain.
2. **[You]** In Vercel → Settings → Environment Variables, set `SITE_ENV=preview`
   for **Production**. The real domain now serves `noindex` and
   `robots.txt Disallow: /`, so you can build in public without Google indexing
   a half-made site.

## 3. Monitoring set-up (before launch)

### 3a. Make GitHub email you

**[You]** github.com → Settings → Notifications:
- **Actions**: email on, "Only notify for failed workflows" ticked. A failed run
  is the site alert.
- **Watching**: you watch your own repos by default. Keep it that way, because
  the weekly report arrives as an issue and the watch is what emails it.

### 3b. Alert drill (proves the six-hourly check emails you)

1. **[You]** Repo → Settings → Secrets and variables → Actions → **Variables** →
   add `SITE_URL` = `https://www.yourdomain.com`.
2. **[You]** Actions → **live-check** → Run workflow.
3. Expect a **red** run while the site is hidden: noindex on every indexable
   page, `Disallow: /` and no sitemap line. The certificate check should pass,
   and the failure email should arrive within minutes. Keep the list of
   failures, because it is the launch checklist in step 4.
4. **[You]** **Delete `SITE_URL` again.** If you leave it set, a hidden site
   emails you a failure every six hours.

### 3c. Dependabot (already configured)

PRs start arriving within a week. Minor and patch updates come grouped in one
PR: merge it when the checks are green. Major versions come one at a time:
upgrade this template first, then the site. `@types/node` majors are ignored on
purpose; raise them by hand when the Node runtime moves.

### 3d. Search Console and the weekly report

Paste each link into the **browser's address bar**, not Google Cloud's search
box. The search box only searches inside Google Cloud and lands you on the
wrong page.

1. **[You]** search.google.com/search-console → Add property → **Domain** →
   `yourdomain.com` (no www). If Google recognises the registrar, click **Start
   verification** and approve it there; otherwise add the TXT record it shows.
   Expect "Ownership verified". Never delete that DNS record.
2. **[You]** console.cloud.google.com, signed in with the same Google account →
   New project (e.g. `<site>-monitoring`), No organization. **Dismiss** the
   free-trial banner; nothing here needs billing or a card.
3. **[You]** Open
   `console.cloud.google.com/apis/library/searchconsole.googleapis.com`, check
   the project name in the top bar, then click **Enable**.
4. **[You]** IAM & Admin → **Service Accounts** → Create service account →
   name `search-report` → **Create and close**. Give it no roles: its access
   comes from Search Console in step 6.
5. **[You]** Click the service account → **Keys** → Add key → Create new key →
   **JSON**. A file downloads. It is a password: never send it or commit it.
6. **[You]** Search Console → Settings → Users and permissions → **Add user** →
   the service account's email → **Restricted** (read-only).
7. **[You]** GitHub repo → Settings → Secrets and variables → Actions:
   - **Secret** `GSC_SERVICE_ACCOUNT` = the whole JSON file's contents.
   - **Variable** `GSC_PROPERTY` = `sc-domain:yourdomain.com`.
   - Do **not** set `SITE_URL` yet (see 3b).
8. **[You]** Actions → **search-report** → Run workflow. Expect a green run in
   about a minute, a commit "Search report YYYY-MM-DD" adding
   `monitoring/data` and `monitoring/reports`, and an issue holding the report.
   Before launch it will be near-empty; that is correct.
9. **[You]** Delete the downloaded JSON file.

Until `SITE_URL` is set, the report checks pages at `https://yourdomain.com`
(without www). That is fine before launch.

**Public repo = public search data.** The report commits your queries and
positions to the repo. Make the repo private before launch if that matters.

## 4. Launch day, in this order

1. **[You]** Vercel: remove `SITE_ENV=preview` from Production, then redeploy.
2. **[You]** Set the repo variable `SITE_URL` = `https://www.yourdomain.com`,
   permanently this time. Run **live-check** by hand: it must be **green**.
   Every failure from the 3b drill must now be cleared.
3. **[You]** Search Console → Sitemaps → submit `/sitemap.xml`. URL inspection
   on the home page → Request indexing.
4. **[You]** Bing Webmaster Tools → import the site from Search Console.
5. **[You]** If the site sells products: Merchant Center → submit
   `/feeds/products.xml` for free listings. Check that it is accepted.
6. **[You]** If it is a local business: a Google Business Profile per location.
   Claim the business's directory listings too. In India that means IndiaMART and
   Justdial, which are what ChatGPT and Perplexity read for local and by-name
   questions. Use **one spelling of the business name** everywhere, put the
   website in each listing, list each listing in `site.config.ts` `sameAs`, and
   make the address, phone number and founding year identical everywhere.
   Then ask real customers for reviews: one review is why an assistant tells
   people to "be cautious".
   **[Claude Code]** LocalBusiness schema, only with facts visible on the page.
7. **[You]** Paid plans before the first customer: Vercel Pro (the Hobby plan is
   non-commercial), and any backend on a tier that does not sleep.
8. **[You]** Make the repo private, unless public search data is fine.
9. **[Claude Code]** Turn on Vercel Web Analytics.

## 5. After launch: the rhythm

| When | What | Who |
| --- | --- | --- |
| Every 6 hours | live-check. Silent when fine; a failure email when not | Automatic |
| Monday ~09:15 IST (03:41 UTC; GitHub often starts it up to an hour late) | Weekly report as an issue, data kept in `monitoring/` | Automatic |
| Weekly | Dependabot PRs (merge green minor/patch PRs) | You, 2 min |
| Monthly, 20 min | Read the month's reports in their check order, plus Merchant Center's AI performance and Bing's AI Performance. Pick at most three actions, then close the issues | You |
| Quarterly | AI visibility check: Claude in Chrome asks the real apps your 30 questions (`ai-visibility/README.md`, about 2½–3 h unattended, spread Gemini over two days), then `npm run report:ai`. Re-check `site.config.ts` facts against the directory listings | You + Claude in Chrome |
| After ~3 months of live data | Tune the thresholds `T` in `scripts/search-report.mjs` | You + Claude Code |

## 6. Changing the site once it is live

Every change to a live site goes the same way, so nothing reaches Google untested:

1. **[Claude Code]** Work on a branch, never directly on `main`.
2. **[Claude Code]** `npm run verify` must pass, and so must the project's own
   tests if it has any. Never weaken a gate to get a pass (`CLAUDE.md`).
3. **[Claude Code]** Open a PR. Vercel builds a hidden preview of it; wait for
   the preview check to go green.
4. **[You]** Merge. Vercel deploys to the live site by itself.
5. **[Claude Code]** After the deploy, run `npm run check:live` against the
   live URL, or wait for the next six-hourly run.

Rules that matter most once Google knows the site:
- **A published URL never changes without a 301 redirect** to its new address.
  A page gone for good returns 410 (`CLAUDE.md` rules 6–7).
- **A new page starts as a row in `lib/routes.ts`**, with its search query,
  before any code is written.
- **Never switch hidden mode back on** (`SITE_ENV=preview` on Production) on
  a live site. It deindexes everything, and the six-hourly check emails you
  within hours.
- **Major framework upgrades** (Next.js, React) are tested in the template
  first, then in the site, through a Dependabot PR.

## 7. When the alert email arrives

The email is a failed **live-check** run. Open it, click the run, and read the
`FAIL` lines. Each one names the page and what is wrong.

| FAIL says | Usual cause | Fix |
| --- | --- | --- |
| Page down, 5xx or no response | Bad deploy, or host outage | Vercel → Deployments → **Instant Rollback** to the last good deploy, then fix on a branch |
| noindex, or `Disallow: /` in production | `SITE_ENV=preview` left on, or an edited `robots.ts` | Remove the variable on Vercel Production and redeploy; never bypass `isIndexableDeployment()` |
| Canonical wrong | `SITE_URL` or `site.config.ts` URL wrong (www vs no-www) | Fix the one value; redeploy |
| Missing `<h1>`, empty `<main>` or description | A page edit broke the template's rules | Fix on a branch. This should have failed `verify`; find out why it didn't |
| Sitemap empty, or a page missing from it | Framework change or registry edit | Fix the sitemap code. The gate checks contents, so reproduce it locally with `npm run verify` |
| Certificate expires soon | The domain's auto-renew failed | Vercel → Domains: check the DNS still points at Vercel |
| Feed and page disagree on price or stock | A product changed in one place only | Change it in `lib/products.ts`; page, schema and feed all follow |

If you can't tell what is wrong: roll back first (Instant Rollback, first row), then investigate.
A rolled-back site loses nothing; a broken one loses rankings every day.

## What "done" looks like

- The site passes `npm run verify`. live-check is green on the real domain, and
  `SITE_URL` is set.
- Search Console is verified, the sitemap is submitted, and the service account
  is a Restricted user.
- The weekly report runs green every Monday and arrives by email.
- GitHub emails you on any failed workflow.
- Merchant Center feed accepted and Business Profile live, where they apply.
- Paid hosting is in place. The repo is private if your search data should be.
- No JSON key file left on any computer.
