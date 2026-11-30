# Connect the separately maintained setups

Version 0.2 · 30 November 2026

This is the engineering kit's integration contract. SEO files remain separately owned and versioned; neither the SEO source nor its playbook is bundled or patched here. Read this before executing an external `AGENT-SYSTEM-SETUP.md`, `FLOW.md` or similar setup recipe.

## 1. One coordinator, separate specialist documents

The project AI owns the coherent engineering workflow across requirements, architecture, implementation and evidence. SEO owns its search/content requirements and technical web checks; approved product and UI documents own their respective decisions. Shared boundaries are reviewed together. No specialist document automatically overrides another outside its scope.

Apply the user's explicit current constraints over conflicting template defaults. A newer SEO file supersedes an older SEO file only in that workstream; it does not change the chosen hosting stack or approved private-app behavior by accident. Record unresolved material conflicts and use the existing authorization or obtain the genuinely missing business decision.

Record input paths, exact versions or hashes, and the active project-specific resolutions. An uploaded filename or a chat summary is not proof that its instructions are installed. Preserve upstream specialist files; record scoped adaptations in the project instructions and decision record. Changes to the maintained SEO source itself require a traceable proposed change and the appropriate workstream update, not a silent rewrite.

## 2. Reconcile before setup, then work from high level to low level

1. Inspect existing instructions, source, feature status, decisions and tests. Read both the engineering method and applicable SEO setup before executing either setup recipe.
2. Establish requirements and architecture if missing. The supplied SEO agent setup assumes HLD/LLD documents already exist; it does not replace that design work. Design enough HLD, component contracts and LLD to implement the next bounded slice safely; refine through evidence instead of trying to specify the entire future product upfront.
3. Preserve an existing working repository. For a new public Next.js website, evaluate and adopt the relevant SEO starter foundation after resolving compatibility and current project constraints. Keep its web scope distinct from Go/Python backend and React Native app foundations.
4. Merge the useful builder, code review, QA and UI review roles into the existing engineering loop. Do not create a second builder controller, duplicate feature lists or a separate approval loop for the same change. Scale checks to risk and review the actual source, not only the builder's summary.
5. Implement and verify a bounded slice, update its record, and continue within authorization. Missing tools or failed checks are explicit limitations, never a fabricated PASS.

## 3. Resolve these known integration points

These are document-supported observations from the separately supplied v4 pack. They are not a full audit of its SEO correctness or a runtime test.

| Supplied instruction or overlap | Required project integration |
| --- | --- |
| `FLOW.md` prescribes Vercel hosting and account steps. | Use the user's GCP + Cloudflare requirement. Select and verify actual deployment, environment, cache and monitoring configuration for that project. Do not copy Vercel-specific commands or claim a GCP deployment was tested here. |
| `AGENT-SYSTEM-SETUP.md` expects architecture documents at discovery. | Create/review missing architecture before building; the user does not have to provide an architect-written HLD. |
| Setup generates `.claude/agents` and requests a Claude restart. | This is a Claude-specific recipe. In Claude Code, verify current support and configuration loading before claiming agents are active. In Codex or another tool, use its actual supported instruction/review mechanisms; do not claim Claude agent files have installed equivalent agents. Preserve the review responsibilities. |
| Setup stops after each feature and asks for every architecture/data-model/dependent-API change. | Honor the user's chosen autonomy and existing authorization. Routine authorized technical decisions proceed after impact review and recording. Ask for unresolved consequential business/product choices, new spending or permissions, and destructive or irreversible actions as applicable. By default, a checkpoint is a concise progress report unless a real decision blocks continuation; honor an explicit request for pause-after-feature mode. |
| Setup preserves every template rule verbatim; web rules can overreach into private screens. | Preserve relevant SEO protections. Scope public/indexable content, public/non-indexable content, private routes, APIs and native screens explicitly. Do not invent search targets for private screens or apply HTML rules to native screens. Never expose private content to pass a web gate. Record a reviewed policy correction and replacement assertion when needed; do not weaken tests simply to obtain green results. |
| Existing workflow uses `workflow/DECISIONS.md`, features and per-feature reports. | Reuse those as authoritative where present. Add missing requirement/design/evidence links and impact fields; do not copy decisions into a competing ENGINEERING.md log. A small ENGINEERING.md index may point to those existing records. |
| Setup labels external-account operations as human-only. | Inspect actual available tools and authorization. AI performs supported, authorized steps; request manual help only for a real access, consent or tool limitation. This kit grants no new account, billing or deployment authorization. |

Keep the fixed stack in ENGINEERING-WORKFLOW.md. Supporting libraries, databases and package tooling remain AI decisions within that boundary. Respect the current lockfile; this update does not mandate an npm-to-pnpm migration.

## 4. Make the integration discoverable

Use the active coding tool's supported repository instruction mechanism. Merge a short pointer into existing instructions rather than replacing the entire file. That pointer should identify this workflow, the current SEO files, the shared record and the project-specific conflict resolutions. Verify that the tool can find/read the instructions before reporting setup complete. Do not generate configuration for unused tools or promise automatic cross-chat synchronization.

Keep one authoritative location for each decision. Preserve existing IDs and link records instead of renumbering or copying them. Future agent sessions must read the current input versions, active constraints and decisions relevant to their change, not only the last few log entries. Save an explicit next-action note at interruptions.

## 5. Accept setup without pretending the product is proven

Before declaring the integration ready, confirm:

- Current inputs and their scope are recorded; no stale SEO copy is treated as current.
- Conflicting instructions have explicit project resolutions or a genuine blocking decision.
- The coordinator, feature list and decision/evidence records are unambiguous and discoverable.
- Missing architecture has a bounded next action; no placeholders are presented as completed design.
- The next slice has acceptance criteria, a review/verification plan and known environmental limits.

These are setup checks. They do not prove runtime privacy, reliability, speed, search performance or cloud cost.

When SEO or monitoring inputs change, compare versions and review affected routes, APIs, rendering, cache, privacy, instrumentation and deployment decisions. Keep search reports, product analytics, runtime measurements and cost data distinct. A signal triggers investigation and a balanced decision, not an automatic redesign. If a change needs another workstream's acknowledgement, track it as pending until received; unaffected authorized work can continue.
