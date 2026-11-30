# ENGINEERING.md — project record

Copy this template only when no equivalent record exists. Otherwise merge missing fields into the current record. AI maintains it beside the code; the founder need not fill in the technical sections. Use small tables and links, not duplicate specialist documents.

Template version 0.2. If workflow/DECISIONS.md and per-feature reports are already authoritative, use them and link them here. Preserve their IDs; do not create a competing decision log.

## Identity and current state

- Project / repository / branch / current source revision:
- Current bounded objective and stage:
- What is actually saved / deployed / pending:
- Next action and any blocking business decision:
- Stack: GCP + Cloudflare; Go/Python business backend; Next.js web; React Native mobile. Record project-specific selections below.

## Authoritative inputs and versions

| Input | Exact file/link and revision/hash | Owner/workstream | Status and conflict, if any |
| --- | --- | --- | --- |
| Idea and approved product rules | | Product | |
| Engineering workflow and integration contract | | Engineering | |
| Wireframe and UI handoff | | UX/UI | |
| SEO playbook, starter, SEO-CONTEXT.md | | SEO | |
| Existing architecture/code/contracts | | Engineering | |
| Monitoring definitions and data | | Operations/product/SEO | Planned or active? |

## Setup integration state

- Active coding tool and how it reads project instructions:
- Single feature list / authoritative decision log / evidence and report locations:
- Current SEO starter/playbook/context paths supplied separately, or scope-based reason not applicable:
- Project-specific conflict resolutions (hosting, autonomy, public/private/native scope, tool capabilities), with decision IDs:
- Reviewer capabilities actually available; independent or self-review; any untested configuration:
- HLD/component/LLD status and next bounded design or implementation slice:

Do not mark setup integrated merely because the files were uploaded. Record what was inspected, adapted and verified. A new SEO version triggers an affected-scope review; it does not supersede unrelated stack or product decisions.

## Requirements and acceptance targets

| ID | Journey / requirement | Confirmed, assumed or unresolved | Target / forbidden outcome | Source |
| --- | --- | --- | --- | --- |
| R-001 | | | | |

Targets describe user-visible behavior, reliability/recovery, security, latency and cost where relevant. Include the assumed workload. Do not invent numerical targets as approved facts.

## Current design and decision trace

- HLD: system/trust/deployment boundaries, authoritative data and major alternatives.
- Component/API contracts: owners, interfaces, version compatibility and dependencies.
- LLD/DSA: key state machines, transactions, concurrency/retries, query/algorithm choices.

| Decision ID | Requirement IDs | Decision, reason and rejected alternative | HLD/component/LLD owner | Implementation / checks | Status / revisit trigger |
| --- | --- | --- | --- | --- | --- |
| D-001 | | | | | |

## Shared boundary register

| Boundary | Agreed behavior / source of truth | Relevant owners | Evidence or pending check |
| --- | --- | --- | --- |
| Public/indexable vs private route families | | SEO, UX, security/API | |
| Canonical URLs, statuses, sitemap and redirects | | SEO, web, edge | |
| Rendering, CSP, authentication and CDN/origin cache | | Web, security, backend, cloud | |
| Content/price/stock → page, schema and feed freshness | | Domain backend, SEO/web | Not applicable unless used |
| Analytics/crash/search/runtime/cost measurements | | Product, SEO/ASO, privacy, operations | |
| Build/package manager/dependency versions | | Implementation, CI/security | |

## Changes and acknowledgements

For each consequential change, use one entry:

**CH-001 — title**
- Trigger and evidence, with source revision:
- Proposed change and affected requirement/decision IDs:
- Impact: product/UX; SEO; HLD; component/API; LLD/DSA; privacy/security; cloud/cost; measurement. Briefly explain any important “unaffected” assessment.
- Alternatives, including retain/investigate/no change:
- Reviewer(s), actual review type and result; external owner acknowledgement pending/received with version:
- Decision and authority: retain / investigate / local tune / contract revision / redesign:
- Implemented files/revision; forward/backward compatibility or migration:
- Checks, expected preserved behavior, actual result and rollback:
- Status: proposed / in review / accepted within authorization / implemented / verified / superseded:

Do not fabricate an external acknowledgement. A changed input version reopens only affected decisions/evidence; it does not erase unrelated approvals.

## Evidence, telemetry and unresolved work

| Evidence ID | Claim and requirement IDs | Revision/environment | Method and actual result | Evidence level | Limits / stale when |
| --- | --- | --- | --- | --- | --- |
| E-001 | | | | Proposed/source/model/integration/device/production | |

| Metric | Source, window/timezone and population | Missing/truncated-data rule | Privacy/retention and cost | Decision trigger / owner |
| --- | --- | --- | --- | --- |
| | | | | |

- Open risks or failures, owner and next discriminating check:
- Last review decision: retain / investigate / tune / redesign, with reason:
- Stopping condition for the current slice:
- Resume note: saved changes, last verified revision, pending work and next action:
