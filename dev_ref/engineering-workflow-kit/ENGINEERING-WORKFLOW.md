# Engineering workflow v0.2 — instructions for the project AI

Purpose: maintain a coherent product from idea, wireframe, UI and SEO through high-level design (HLD), component design, low-level design (LLD), implementation, verification and measured improvement. This is a repo-based working method, not a new application or a guarantee of defect-free work.

## Read and reconcile before changing

First read START-HERE.md and SETUP-INTEGRATION.md. This kit and the current SEO materials remain separate inputs to one project workflow. Integrate their instructions before executing an external setup recipe. When the project already has feature, decision and evidence records, reuse them; references to ENGINEERING.md below mean the chosen authoritative record or an index linking those existing records, not a second decision log.

Read the current repository instructions, approved idea/business rules, wireframe/UI handoff, SEO-CONTEXT.md if present, and ENGINEERING.md. Inspect the actual source and available tests. Identify the project, branch/revision and input versions; never transfer assumptions or credentials from another startup. Existing specialist documents retain their scope. Link to their authoritative sections instead of copying competing versions into this record.

The user's latest explicit decisions take precedence over old template defaults. Surface any material conflict in ENGINEERING.md and resolve it within existing authorization. Do not silently rewrite approved product behavior, lose pending decisions or treat an old chat summary as proof of saved code. When a new source version arrives, compare it with the recorded version and invalidate affected evidence until rechecked.

## Fixed startup stack and delegated decisions

- Infrastructure: GCP with Cloudflare. Do not inherit a Vercel-first deployment plan from an older SEO template. Git hosting/CI and supporting tools are separate choices.
- Business backend: Go, Python, or a justified combination. Website: Next.js. Mobile: React Native.
- Next.js may serve rendered pages, metadata, sitemaps and thin web delivery adapters. It is not permission to create a separate Node business backend. Authoritative business rules, authorization and state changes belong in the chosen Go/Python service. Web presentation and tooling can still use JavaScript/TypeScript and a Node runtime.
- AI selects appropriate databases, libraries, styling, package manager, testing and monitoring tools within these boundaries. Record material rationale, compatibility, maintenance/security, licensing and operating cost. Keep routine choices lightweight. Do not add a component simply because it appears in a reference architecture.
- pnpm is a candidate, not an automatic security guarantee. Respect the existing package manager and lockfile until a migration is justified. A migration includes pinned tooling, install-script policy, dependency resolution, CI/build changes and verification; avoid competing lockfiles. Check version-specific authoritative documentation for consequential security/provider claims.

## Work from requirements to executable evidence

1. Establish journeys, actors, trusted data, prohibited outcomes and measurable acceptance targets. Label forecasts and unapproved assumptions. Ask only business questions that materially change a decision; otherwise recommend a reversible provisional choice.
2. Coordinate page inventory, URLs, public/private classification and key interaction states with wireframe/UI/SEO early. Existing approved designs are inputs to preserve and review. SEO is not a final decoration after implementation.
3. Choose HLD responsibilities, deployment and trust boundaries, authoritative stores and meaningful alternatives. Complexity alone does not mandate microservices. Compare the simplest eligible design with what would justify extra services.
4. Define component/API contracts and LLD: state transitions, permissions, transaction boundaries, race handling, retries, unknown outcomes, failure recovery, data/query structures and compatibility. Trace each consequential requirement through its owner and implementation to checks.
5. Implement a bounded slice. Run positive and negative tests appropriate to its risk; use real concurrency/integration, load, recovery and device checks when the claim needs them. A pure model does not prove a database transaction or mobile lifecycle.
6. Obtain an independent review for consequential changes when available. If only self-review is possible, label it. Resolve concrete findings and rerun affected checks. Keep unchanged components unchanged unless evidence requires a wider correction.
7. Release only within authorization, with reversible rollout and observed health appropriate to the slice. Before customers use labelled workloads; after launch use actual measurement. Stop at agreed acceptance criteria and known, explicit limits.

## Mandatory impact review for consequential changes

Before a change to behavior, boundaries, dependencies, routes, data, telemetry or deployment, add one short change entry to ENGINEERING.md:

**Trigger/evidence → proposed change → affected requirements/layers → alternatives including no change → reviewers → decision → verification → rollback.**

Check product/UX, public SEO, HLD, component/API, LLD/DSA, privacy/security, cloud/cache/cost and measurement as relevant. Mark unaffected areas with a short reason. Scale the entry to the change; a cosmetic edit does not need a full architecture essay.

An LLD finding triggers review of any affected higher-level assumption; it does not automatically authorize an HLD rewrite. Allowed outcomes are retain, investigate, tune locally, revise a contract, or redesign. For example, a better SQL index may remain local; moving ownership to another store crosses architecture, consistency and recovery boundaries. A cache adjustment must examine authorization, freshness, SEO output, latency and cost together.

If a specialist workflow is maintained in another chat, prepare an exact scoped handoff with revision, affected files/contracts and requested acknowledgement. Mark its response pending until it actually arrives. Do not claim automatic cross-chat synchronization or invent an owner's agreement. Routine technical reviews can be completed by AI; ask the founder only for a genuinely missing consequential decision or authorization. Existing authorization persists.

## SEO and product boundary contract

Classify route families as public/indexable, public/non-indexable, or authenticated/private. Identify APIs, previews, feeds and assets separately. Private screens do not need invented keywords. Robots/noindex control crawler behavior; server-side access control protects private data. Never expose private data to satisfy an SEO test.

For public content, preserve intended cold-request HTML, real links, useful metadata, canonical/status/redirect behavior, sitemap membership, visible structured-data facts and approved UI. Client interactivity is allowed; test actual output rather than equating a Client Component with an empty initial page. Native React Native screens use mobile acceptance checks, not HTML/sitemap rules.

Review rendering and CSP together with Cloudflare/origin caching, session behavior, backend origins and content freshness. Never apply a blanket public-cache rule to authenticated responses. Define authoritative price/stock/content inputs and how page, schema and feed versions stay consistent. Crawler, training and user-fetch permissions are separate policy decisions.

Existing SEO gates are scoped evidence, not full-product security or UX tests. Fix defects; do not silence checks to ship. If a gate encodes an inapplicable house policy, document the reason, review the changed contract and add a replacement assertion covering the intended behavior. Do not treat every title length, animation preference or page layout rule as a universal search-engine requirement.

## Measurement and the return loop

Keep search discovery, product conversion/retention, runtime reliability/performance and cost measurements distinct. They can inform the same change review without sharing denominators or collecting the same data. Give each active metric its source, definition, window/timezone, population, missing/truncated-data behavior, privacy/retention, operating cost and decision it can support. Pending collectors are not live evidence. Check that scheduled jobs and alerts themselves remain healthy.

Investigate signals before attributing cause. Request counts are not unique users; partial search rows are not complete traffic totals; aggregate percentiles cannot be averaged into a pooled percentile. Compare compatible periods/cohorts and control workload changes where possible. Profile before selecting a DSA or infrastructure optimization. Record before/after latency distributions, errors, resource/cost effects and preserved behavior; prefer no change if evidence does not support improvement.

Reopen review after incidents, changed requirements, target misses, cost changes or a material workload shift. Security/data integrity and agreed essential UX outcomes constrain optimization. Show a real conflict rather than promise every goal at once. Use bounded review rounds; do not run an endless optimization loop.

## Close the loop and preserve context

Update affected contracts and ENGINEERING.md with the code change. Keep IDs stable; mark superseded decisions and stale evidence explicitly. Evidence states: proposed, source-supported, model-tested, integration-tested, device-tested, production-observed. Record exact revision/environment and remaining limits. On interruption, record what is actually saved, unfinished and next; on resumption verify that state before continuing.

The founder-facing update is short: **decision; decisive reason; checks actually run; remaining uncertainty; next action or one necessary question.** Never use an aggregate confidence percentage as a substitute for these facts.
