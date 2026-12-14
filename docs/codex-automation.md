# Programmatic automation for the agent surface

This page lists what each APEXREST tool executes as ordinary program code and what is left to the host model. Read it to understand which steps of a work cycle need no model, how many calls a typical task takes, and how `ship` records authorization.

The plugin targets Codex (desktop and CLI) and Claude Code with the same skills and the same MCP tools. Its [13 MCP tools](../packages/core/src/operations.ts) execute ordinary program code; mechanical compilation, metadata reads, planning, backups, imports and status need no model. The host model supplies task understanding, source changes and assessment in the current conversation.

## What runs without AI

Names below omit the `apexrest_` MCP prefix. Programmatic execution still requires appropriate authorization for writes.

| Tool                   | Programmatic responsibility                                                                                                                                | What the model contributes                                                   |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `project`              | `init` scaffolds a project and generates the starter application with the Oracle generator; `adopt`, `inspect` and connection actions manage identity. `author` prepares and commits reviewed local edits. | Choose the template, alias and target. Review the proposed changes.    |
| `compose` | Plan and materialize an experimental local workflow | Define intent and review the plan and output |
| `preview` | Render local pages, check unsupported features and collect review comments | Inspect the design and resolve comments |
| `peer_review` | Run the configured peer CLI and record its verdict | Assess findings and address required changes |
| `reference`            | Search and read pinned Oracle references, components and patterns locally. Optional Decisions ranking uses a network request.                                                           | Select applicable syntax and resolve design choices                          |
| `metadata_read`        | Validate scope, verify target, execute allowlisted paginated queries                                                                                       | Select objects and interpret their business meaning                          |
| `apex_validate`        | Run the Oracle compiler in-process on a staging copy and return structured `diagnostics[]` (code, file, line, column, type, hint, validValues)             | Repair the named file and line                                               |
| `ship`                 | Validate, resolve `auto`/`files`/`full` import scope, create an immutable plan, record a plan-bound grant, back up, import, verify and remove the grant    | Review selected files, fallback reasons, target and risks; assess completion |
| `apex_sync`            | Establish and manage an existing application's trusted local checkpoint (init, status, changes, refresh, invalidate)                                                | Select the target and reconcile changes requiring explicit refresh           |
| `browser_open`         | Resolve the configured URL and browser handoff                                                                                                             | Use the host browser controls and assess visible behavior                    |
| `job`, `artifact_read` | Wait with `phase` reporting, cancel, and read bounded sanitized artifacts                                                                                  | Interpret the result; reconcile an unknown outcome before retrying writes    |
| `status`               | `doctor` probes local tools; `project` aggregates settings, connections, sync, jobs, deployments and grants                                                | Interpret missing prerequisites                                              |

### CLI commands

The CLI keeps its granular commands:

- `project init|adopt|inspect`
- `connection ...`
- `apex validate|export|sync|diff`
- `deploy plan|apply|status|restore-plan`
- `compose ...`
- `jobs status|cancel`
- `panel status`
- `ship` and `status`

The experimental `apexrest_compose` tool supports plan, materialize, workflow and resume. Use the CLI for `apex export/generate`.

## Round trips

Choose the shortest path that covers the authorized task. For an existing application, first check the project and its working copy. Read references as needed.

| Task | Calls after inspection |
| --- | --- |
| Change an existing page | Edit the source and call `ship` once with `mode: "apply"`, `env` and the user's original `userRequest`. |
| Change several existing 26.2 pages | Use `project` with `action: "author"` to take a snapshot. Inspect targets with `context`, prepare one `changeSet`, review the edits and commit once. Send `ship.authorPlan` as `authorPlan` on one apply. |
| Review a deployment before applying it | Call `ship` with `mode: "plan"`. Review the target, files, dependencies and risks. Apply the saved plan by passing its `planPath` as `plan` with the same project, environment and instruction. |

Direct apply includes validation and planning. Use `apex_validate` separately for diagnostics. If a call returns a running job, check that `jobId` with `job`. Open the browser only when requested.

## Implemented reductions

### `apex_validate`

- Runs in-process (no job, no polling).
- Returns up to 50 structured diagnostics without truncation; a compacted result keeps the first five complete.
- Domain faults carry `nextActions` (for example `VALIDATION_FAILED`, `SOURCE_DRIFT`, `DEPLOY_APPROVAL_REQUIRED`, `PRODUCTION_DEPLOY_DENIED`).

### `ship`

- `mode: "plan"` runs in the MCP server and returns a saved plan for review.
- For direct apply, a running development broker can queue the request and handle preparation and import together. Otherwise the MCP server validates and plans, then a detached worker applies the plan. With `plan` the worker checks the exact saved selection before applying it.
- `waitSeconds` controls how long to wait for the job result. Ship defaults to 25 seconds. The limit is 30 seconds in Codex and 120 seconds in Claude Code. Zero returns the job ID once queued. Follow the [existing job](configuration.md#native-job-waits) to see its current phase.
- For an interrupted write, `mode: "recover"` compares the run with live server state. Review the remaining changes before authorizing any further write. See [interrupted page groups](deployment-safety.md#interrupted-page-groups).

### `apex_sync` jobs and sessions

- `status` reads the local working copy. Eligible 26.2 `init` and `refresh` requests over direct SQLcl can use the development broker. Other sync jobs run inside the MCP process.
- The MCP process reuses the Oracle adapter and offline compiler pool. For eligible consecutive jobs the broker can also reuse a read session after rollback and reset. Each parallel import uses a separate write session.

### `metadata_read` and `project inspect`

- `metadata_read` accepts `requests` containing 1–8 scoped requests.
- `project inspect` defaults to `detail: "summary"`.

### Tool annotations

| Annotation                        | Tools                                                                     |
| --------------------------------- | ------------------------------------------------------------------------- |
| `destructiveHint`                 | Only `ship` and `job`.                                                    |
| `readOnlyHint` / `idempotentHint` | `reference`, `apex_validate`, `metadata_read`, `artifact_read`, `status`. |
| `openWorldHint`                   | Only tools that can reach the database, a browser or the network.         |

## Partial imports through the agent surface

The source checkout supports [APEX 26.2 partial imports](apex-26.2.md) through the same `apexrest_ship` MCP tool used by Codex and Claude Code, and through the CLI.

### Requirements

- APEX 26.1 sources use full imports.
- Direct SQLcl CLI transport is required inside the runtime, with the reviewed SQLcl `26.3.0.260.1620` / MMD `26.2.0+3479` tuple and a compatible 26.2 target. This does not prevent the host from calling APEXREST over MCP.

### Procedure

For an existing dev/test application:

1. Initialize a trusted checkpoint with `apexrest_apex_sync` `action: "init"`.
2. Edit a page and its shared LOV.
3. Choose a selection when planning or applying directly. To apply a reviewed plan, pass its `planPath` as `plan` and omit the selection options.

| `apexrest_ship` inputs                                                                       | Behavior                                                                                                                  |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `importMode: "auto"`                                                                         | Default; select eligible local changes or explain why a full plan is needed.                                              |
| `importMode: "files", files: ["pages/p00001-home.apx", "shared-components/lovs/status.apx"]` | Import only the selected eligible files; retain other local work. Paths are relative to the application source directory. |
| `importMode: "full"`                                                                         | Plan a complete application import.                                                                                       |
| `importMode: "none"`                                                                         | Deploy only pending migrations and changed package scripts; the application is not backed up or imported.                 |

For [changes limited to existing pages](apex-26.2.md#change-several-pages-together), `authorPlan` selects the reviewed author commit. Omit `files` and `importMode`. Set `pageConcurrency: 1` when all files should share one batch.

### What the model reviews

The model reviews `importSelection.requestedMode`, `resolvedMode`, `files`, `dependencies` and `reasons`; the saved plan holds the complete lists if the preview is truncated.

### What the program does

- It compares checkpoint/local/fresh-server inventories, preserves remote-only edits and blocks unequal edits to the same component before fallback.
- It validates the effective tree, so selected pages must have their required components on the server or included explicitly.
- `files` never adds dependencies or becomes `full`; observed remote changes must be reconciled before an automatic full fallback.
- Partial apply retains a scoped APEXlang backup and verifies selected sources while leaving unselected local edits dirty.
- Page checks use selected exports or full extraction. Qualified edits can use [paired Oracle exports](apex-26.2.md#paired-page-comparison). Shared components require a full APEXlang observation.

### What a partial import does not establish

- Unselected server freshness is not established by scoped readback.
- Browser verification remains a separate host action.

See [deployment safeguards](deployment-safety.md#apex-262-partial-imports).

## Authorization recorded by ship

An explicit user request to create, update or import an identified development/test application authorizes that import.

- `ship apply` requires `userRequest` (the user's literal instruction).
- It records the request in the user policy as a grant bound to the canonical project root, target digest and plan digest, deploy only, expiring with the plan and marked `grantedBy: "ship"`.
- The grant is removed after the attempt whether it succeeded or failed; a removal failure is reported in `grant.removed`.
- Production targets (`kind: production` or listed in the administrator-owned production trust file) and plans with unreviewed risks are refused before any grant is written.
- Trust, backup, identity, drift, coordination and unknown-outcome protections are unchanged.

## Related

- [Work in the current session](chat-workflow.md): the application workflow the tools serve.
- [APEX 26.2 partial imports](apex-26.2.md): import only the changed pages and components.
- [Deployment safety](deployment-safety.md): the plan, grant, import and recovery model.
- [Architecture](architecture.md): jobs, the SQLcl engine and durable state.
