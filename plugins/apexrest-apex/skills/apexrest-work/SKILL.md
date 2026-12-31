---
name: apexrest-work
description: 'Create or change Oracle APEX applications: references, APEXlang, compiler validation, DEV/QA/TEST import and requested browser checks. Excludes Salesforce Apex.'
---

# APEX work

Stay in the current host session (Codex or Claude Code). `project` is the absolute folder with apexrest.json. `env` is its configured key.

1. `apexrest_project action:init` uses the verified target or latest reviewed profile (26.2) for blank-app and customer-crm. Give a directory and an optional profile. Inspect existing apps and sync status/changes. Use `apexrest_metadata_read` for columns, runtime-errors or page-timings.
2. For [Composer](references/composer.md) blueprints try experimental `apexrest_compose action:workflow intent:local-generation outcome:preview`. Else [scaffold](references/scaffold.md) with `apexrest_project action:scaffold` and one spec. Batch Jev edits via `design` or `designFile`, `preview:draft-review` for trials. Reuse `draftSpec` or saved `appliedSpec`. Use `component` for edits and approved `screenshot` crops. Reuse contracts. Known IDs use offline `apexrest_reference mode:read` with corpus, id, profile. Gaps use one `apexrest_reference mode:select`. Max 3 lookups per change, 8192 chars then nextOffset. Supply SQL/PLSQL. Never read plugin implementation. See [apexlang](../apexrest-apexlang/SKILL.md).
3. Inspect via `action:context`. Use [patch](references/patch.md) or one [author](references/author.md) `changeSet` across 26.2 pages. Review and commit once. Pages run in parallel. Preserve metadata, IDs, security and unrelated sources. Use distinct numeric process `advanced.executionMappingIdentifier` values. No placeholders.
4. `apexrest_preview action:check` with exact `pages` and `expectedRevision` for page-only edits. Check all for new apps or uncertain scope. `env` uses rolled-back DEV/QA/TEST PL/SQL. Review `notAppliedLocally`, comments and context before resolve with ids and note.
5. Use one `apexrest_ship mode:apply` with the commit’s `ship.authorPlan` when returned. Use `apexrest_apex_validate` only for diagnostics. Apply every `Fix:` hint without new lookups. Advisory findings: on changed pages fix security ones (authorization, session state protection, escaping, duplicate submission); fix or explain others; skip `knownFalsePositive`. Never change authentication/other pages.
6. Review via `mode:plan`. Always pass `env` and literal `userRequest`. No production. Dangerous remote changes need exact-plan confirmation ([safety](../apexrest-safety/SKILL.md)).
7. Without `authorPlan`, `importMode:auto` selects changed 26.2 pages/shared files, `files` binds paths, `full` includes global metadata or DB changes, `none` runs DB scripts only. Resolve conflicts without widening. Serialize across machines/homes.
   7a. Peer review: if `peerReview.mode` is set or the user asks, follow [peer review](references/peer-review.md) after `mode:plan`.
8. The task authorizes its import on the identified DEV/QA/TEST target; do not ask again. Wait 25s, then `apexrest_job action:status` on the same jobId. Never restart ship.
9. Follow failure diagnostics. Recover with `mode:recover` and `data.deploymentRunId`. Review any residual plan before applying.
10. Only on request use `apexrest_browser_open` for `env`, then the host browser. Protect secrets and cookies. Separate compiler, import and browser results.

Unknown outcomes: [safety](../apexrest-safety/SKILL.md). Connections/tools: [setup](../apexrest-setup/SKILL.md). Upgrades: [upgrade](references/upgrade.md). Linear: [linear](references/linear.md).
