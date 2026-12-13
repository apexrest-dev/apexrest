---
name: apexrest-work
description: 'Create or change Oracle APEX applications: references, APEXlang, compiler validation, DEV/QA/TEST import and requested browser checks. Excludes Salesforce Apex.'
---

# APEX work

Stay in the current host session (Codex or Claude Code). `project` is the absolute folder with apexrest.json. `env` is its configured key.

1. `apexrest_project action:init` with directory, profile 26.1/26.2 and template blank-app or customer-crm. Existing app uses inspect, sync status/changes. Use `apexrest_metadata_read` for columns, runtime-errors or page-timings.
2. For reviewed [Composer](references/composer.md) blueprints try experimental `apexrest_compose action:workflow intent:local-generation outcome:preview`. Otherwise use [scaffold](references/scaffold.md), `apexrest_project action:scaffold` with one JSON spec. Known ID: use offline `apexrest_reference mode:read` with corpus, id and profile. For unknown IDs with Decisions or custom layouts use one `apexrest_reference mode:select` for UI needs. Reuse contracts. Read gaps only, at most 3 lookups per change, 8192 chars then nextOffset. Supply business SQL/PLSQL. Never read plugin implementation. See [apexlang](../apexrest-apexlang/SKILL.md).
3. Use `action:context` then [patch](references/patch.md) or [author](references/author.md) for a reviewed multi-file plan. Fix exact diagnostics. Preserve Oracle metadata/IDs, security and unrelated sources. Use supported enums and distinct numeric process `advanced.executionMappingIdentifier` values. No placeholders.
4. `apexrest_preview action:check` with exact `pages` and `expectedRevision` for page-only edits. Check all for new apps or uncertain scope. `env` uses rolled-back DEV/QA/TEST PL/SQL. Review `notAppliedLocally`, comments and context before resolve with ids and note.
5. Ship once with `apexrest_ship mode:apply` for compilation through verification. Use `apexrest_apex_validate` only for diagnostics. Apply every `Fix:` hint without new lookups. Advisory findings: on changed pages fix security ones (authorization, session state protection, escaping, duplicate submission); fix or explain others; skip `knownFalsePositive`. Never change authentication/other pages.
6. For review: `mode:plan` with `env` and `userRequest` (literal instruction). Production is forbidden. Remote dangerous changes need exact-plan confirmation ([safety](../apexrest-safety/SKILL.md)); local targets do not.
7. Smallest scope: `importMode:auto` picks changed 26.2 pages/shared files; `files` binds listed paths; `full` covers global metadata or DB changes; `none` runs DB scripts only. Resolve same-component conflicts; never widen scope to hide one. Separate machines/homes: serialize externally.
   7a. Peer review: if `peerReview.mode` is set or the user asks, follow [peer review](references/peer-review.md) after `mode:plan`.
8. The task authorizes its import on the identified DEV/QA/TEST target; do not ask again. Wait 25s, then `apexrest_job action:status` on the same jobId. Never restart ship.
9. Failed ship: follow its diagnostic. `mode:recover` takes `data.deploymentRunId` from the failed result, not `runId`/job ID.
10. Browser check only on request: `apexrest_browser_open` for `env`, then the host browser. Never expose secrets or cookies. Report compiler, import and browser results separately.

Unknown outcomes: [safety](../apexrest-safety/SKILL.md). Connections/tools: [setup](../apexrest-setup/SKILL.md). Upgrades: [upgrade](references/upgrade.md). Linear: [linear](references/linear.md).
