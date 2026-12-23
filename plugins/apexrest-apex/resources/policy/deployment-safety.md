# Deployment safety rules

These are the current APEXREST product rules for application and database work. Read this page to learn what the plugin may deploy, where, with whose authorization, and how it recovers from an interrupted import.

Three rules apply everywhere:

- Installation, a project configuration and a tool response never supply user consent.
- The host filesystem permissions govern access to the current project and other required directories. There is no folder trust list to maintain.
- Deployment is for DEV, QA and TEST targets only. Production deployment and restore are blocked.

## Environments and precedence

### What each target allows

| Target                                             | Application deployment                                | Database changes                                                                                                          |
| -------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| DEV (`development` or `dev`)                       | The identified application task authorizes plan/apply | Remote dangerous operations require exact-plan human confirmation                                                         |
| QA (`qa`)                                          | Same application workflow as DEV                      | Same remote confirmation rule                                                                                             |
| TEST (`test`)                                      | Same application workflow as DEV                      | Same remote confirmation rule                                                                                             |
| Actually local DEV/QA/TEST server                  | The identified task authorizes deployment             | All database/schema operations, including destructive changes, are allowed within the task without a separate risk prompt |
| Production-marked target, including a local server | Deployment and restore are blocked                    | No deployment through this plugin                                                                                         |

Read-only dictionary batches verify identity from the same session before any row is returned. Queries may execute together, but a mismatch discards the entire batch.

Target identity records capture workspace identifiers as exact decimal text. An old unsafe JavaScript number cannot establish the original Oracle identifier. Existing plans, fingerprints and recovery evidence retain their original bytes; APEXREST does not reconstruct an identifier from a rounded value.

After upgrading an older profile, regenerate saved plans. A clean working copy with a numeric workspace baseline can establish a fresh exact baseline through `apexrest apex sync --env dev --action refresh --json`, using its actual environment name. Dirty working copies remain protected. Explicit full read-only replanning on 26.2 observes a fresh exact identity without rewriting the old sync record. Reconcile held or unknown-outcome runs through their original runtime before upgrading; a mixed-format identity never releases their coordination or enables SQL replay.

A configured APEX profile requires readable Oracle source release metadata. The source and live APEX release must agree for application import. A fresh observation checks that release before exporting the application. Apply checks again before submission. A matching plan alone cannot authorize an import after a target upgrade.

### How a target becomes production

Production takes precedence over locality. A target is production when any of these is true:

- `apexrest.json` marks its environment `kind: production`.
- Its exact target digest appears in `productionTargets` in `$APEXREST_HOME/production-trust.json`.
- Its database's `DB_UNIQUE_NAME` appears in `productionDatabases` in that file. The match is case-insensitive. Every service name, workspace, schema and application on that database is production, and the configured name is verified against the live database before any write.

Further rules for production marks:

- Exact target digests include the service name and application ID, so mark whole production databases with `productionDatabases`.
- Changing an environment label does not remove a registered production mark.
- APEXREST reads this classification file and never edits it.
- Legacy approval keys may be present but are ignored: neither a signature, `CI=true`, a local grant nor human confirmation enables production deployment.
- Authorized read-only diagnostics and browser inspection remain available.

### How a target counts as local

- Locality is determined from the effective deploy connection, not `baseUrl`, an environment name or a project flag.
- Direct SQLcl uses the connected JDBC endpoint (`show connection`). ORDS uses the effective connection URL.
- A loopback endpoint must also identify a server on this host or in a currently running local Docker or Podman container.
- Remote container contexts, forwarded or unresolved server identities receive the remote rules.
- Missing locality evidence never grants destructive local privileges.
- The database/service/schema/workspace/application identity is verified independently before writes.

See the [Oracle SQLcl connection documentation](https://docs.oracle.com/en/database/oracle/sql-developer-command-line/26.1/sqcug/oracle-sqlcl-users-guide.pdf).

## Application authorization and exact plans

### Authorization

- An explicit request to create, update or import an identified DEV/QA/TEST application authorizes its necessary import.
- The agent completes the task without asking the same permission again.
- `apexrest_ship` records that instruction as a temporary deploy grant bound to the exact canonical project, target digest and plan digest.
- It preserves unrelated policy entries and removes its grant after the attempt.
- Legacy `trustedProjects` is optional ignored compatibility data.

### Exact plans

- Plans bind source, configuration, toolchain, target and import selection, and expire after 30 minutes.
- Source/configuration/compiler drift, target changes, a different project or a forged plan block apply.
- Regenerate a plan when sources or its validity change. This does not authorize a different application or unrelated work.

### Plan and apply

| Call                       | What it does                                                                                        |
| -------------------------- | --------------------------------------------------------------------------------------------------- |
| `apexrest_ship mode:plan`  | Compiles with Oracle, reads the target and saves a concrete local plan.                             |
| `apexrest_ship mode:apply` | Uses the application's task instruction. An optional `plan` selects an already reviewed saved plan. |

### Production refusal

- Production always fails with `PRODUCTION_DEPLOY_DENIED` before a grant or database write.
- A target marked in configuration or in the trust file (`kind: production`, its configured target digest or `DB_UNIQUE_NAME`) is refused before any connection is resolved or SQLcl starts. This applies to plan, apply, database-only and restore plans.
- The identity-based check of the observed target still runs later, so an environment labelled DEV that resolves to a production target is refused too.

## Actual dangerous database operations

### What counts as dangerous

SQL inspection distinguishes executable operations from comments and string data. Examples include:

- `ALTER TABLE customers RENAME COLUMN old_name TO new_name`
- `DROP TABLE customers`
- truncation
- DML
- privilege changes
- dynamic SQL
- executable program replacement

A remote plan shows `databaseReview.operations`: action, object, column/new name where relevant, consequences and dependency observations.

- A table deletion removes data and constraints and can invalidate dependent code.
- A column rename requires updating dependent SQL and application queries.
- Missing dependency visibility is reported as unavailable, never as no dependencies.

### Confirmation on remote targets

For remote DEV/QA/TEST targets:

1. Describe these concrete effects in chat and obtain explicit human confirmation.
2. Apply the same saved plan with `confirmation: { planDigest, userRequest }`, where `userRequest` is the human's actual confirmation.

The runtime checks the exact digest; confirmation cannot authorize another plan, target or changed SQL. The CLI accepts `--confirmation` as a JSON object. Local targets use the local policy above and need no separate dangerous-operation confirmation.

### Application metadata and authentication changes

- Deleting an APEX page or component is application metadata work and does not add a database-danger confirmation. The application backup protects that workflow.
- Authentication/authorization changes must remain within explicitly authorized task scope; the remote confirmation also binds any such reviewed risk.

### Migration and package inputs

- Migration and package inputs remain contained, frozen SQL/PLSQL files.
- Names, immutable checksums and ordered migration history are checked.
- SQL queries in migrations, including query-backed DDL, require confirmation on a remote target when the scanner cannot prove a name is a column or a side-effect-free built-in.
- SQLcl host commands, credential switching and unbound external scripts are unsupported even on a local server: local database permission is not permission to execute arbitrary host commands.
- SQLcl imports/scripts retain restriction level `-R 2`.
- DDL is not assumed transactional, and an APEX application backup does not restore business data.

## Backups and coordination

### Source and target releases

Full application plans compare the APEX release in Oracle source metadata with the configured project profile and the observed server release. A valid 26.1 compiler result cannot authorize importing those sources on 26.2. The same check applies to a saved plan at apply and again before submission. Working copies read the release in the identity and metadata batch. Database-only execution has no APEX import.

### Backups

- Ordinary imports use checksummed, target-bound, private APEXlang snapshots.
- Page changes retain only the selected pages; full imports retain the full application.
- A plan that exports the target keeps that export in private project storage. Apply reuses it as the backup only after proving it is the planned one: the target identity and migration history are read again and, with the kept files' digest, must reproduce the plan fingerprint. An altered or missing copy is ignored and apply exports as before.
- The export taken immediately before the first write must still equal the plan. That is the drift check, and it also proves the backup equals the content the write replaces.
- Restore uses a separate exact plan and a fresh snapshot. Production restore is blocked.
- APEXlang restore checks the backup target, file hashes and scope against the plan before connecting. For selected pages, it also compares the saved files with the effective snapshot. Security review uses the backed-up content, including authorization changes that would be undone by restoring an earlier page.
- A restore of APEX metadata alone requires the exact grant and never needs local database privileges. It skips only the locality probes. Target and version checks, backup, drift checks, prewrite verification and readback still run. Additional risks such as changing authorization or executing a legacy SQL export retain locality and remote confirmation checks.
- Legacy SQL backups can be restored when they contain one complete Oracle export (`fNNN.sql`) with the standard SQLcl wrapper and self-contained PL/SQL blocks. Split exports, external scripts, host commands and connection changes are unsupported. For a remote target, the restore plan identifies the SQL file for review and requires human confirmation of the exact plan before execution.
- Application backups restore APEX metadata, not business data.
- A creation snapshot records absence and cannot undo creation through an empty import; deletion requires a separately reviewed operation.

### Coordination

- Clean supported APEX requires no APEXREST control tables.
- Local durable migration history and schema ownership live under `$APEXREST_HOME/deployment-control/`.
- Runners sharing that home are serialized.
- Upgrade every runner sharing a managed home before enabling writes. Reconcile any interrupted earlier runs. If the home has older migration or package history, run a full read-only deployment plan (`mode:plan`, `importMode:full`) for each original environment against its original Oracle service. The plan registers the verified store without changing its history or ownership. New stores are blocked while old history remains unregistered, and changing a registered Oracle service is blocked because the runtime cannot prove the new service shares that history.
- Independent homes/machines require external serialization; changing or deleting durable history is not recovery.
- Preserve foreign/live ownership and unrelated local or server changes.

## APEX 26.2 partial imports

### Plan and import

- Eligible partial plans bind an exact page/shared-component file list, baseline, fresh server snapshot and validated effective tree.
- Pages use native selected export unless the reviewed cost profile selects extraction from a full export. Only the selected files count as verified in either case.
- Oracle 26.2 rejects native APEXlang LOV/list export selectors, so shared-component imports explicitly bind a full APEXlang source observation while retaining backups and readback comparisons only for the selected files.
- The runtime checks the retained observation against live state and freezes the effective source. A single coordinator holds the schema lease and verifies the backup before any group starts.
- It never silently expands an explicit file import to a full import.
- A page file is the import unit; this does not claim child-region granularity.

### Fresh comparisons for multi-page changes

An explicit 26.2.1 sync or a reviewed page change can pair the real Oracle APEXlang tree with a complete split SQL export. Qualification checks the SQL bytes against an independent live export for the same target. Treat the temporary SQL as private comparison data. Never run it, use it for restore or put it in a deployment package. Source, backups and import input stay in APEXlang.

- Only the existing-page route on the qualified direct SQLcl and database versions can project this comparison onto a reviewed selection. Bind every comparison to the exact project, connection, target, compiler installation and release. A local signature authorizes no operation.
- On the paired path, obtain fresh live exports during planning, immediately before writing and after all groups finish. Match both file sets, all unchanged text, each supported caption at its component and the ownership of generated grid display identifiers. The prewrite raw SQL digest must match the plan when both proofs qualify.
- If the representations cannot be matched, use a real APEXlang export and the ordinary conflict and verification checks. Refuse identity drift and unconfirmed Oracle results. Store the observation method alongside the plan and final comparison. Neither SQLcl success nor local source bytes alone prove an import.
- The broker can retain one resettable read-only session after a qualified operation. Before each batch roll back, reset package state and restore the session user's schema. Run recovery in fresh scopes. Isolate each writer, verify its target, use it once and close it. Standby compilers do no database work. The next explicit apply must meet every grant, lease, backup and drift requirement.

See [comparison coverage](apex-26.2.md#paired-page-comparison) and [host controls](configuration.md#deployment-speed-up-switches).

### Independent page groups

A supported version 4 file plan can partition existing pages of one 26.2 application. The plan digest includes the exact partition. The default allows two concurrent SQLcl sessions. Set `pageConcurrency` to 1 for a single native batch or up to 4 for independent groups. A saved plan fixes the choice. Plans without a partition retain a single import.

- An `authorPlan` selection requires the current completed local commit, the same source revision and unchanged preimages in the sync baseline. It excludes other edits. Never widen a rejected selection.
- Declared task dependencies, known links and item binds join related pages. Keep changes that depend on dynamic business logic together explicitly. Unresolved page targets, shared files, global/login pages, mapping or identity changes, risk flags and restore cannot fan out. SQL scripts and migrations never run in a page group.
- Each group has a private source copy and working directory. Before dispatch the coordinator verifies every copy, checks the grant and lease and journals the whole partition. It waits for every SQLcl call. There is one final verification and one working-copy checkpoint on success.
- **Each group can commit independently.** A cancelled client, a rejected group or a timeout cannot roll back its siblings. Use a single native batch when the changes must travel together. The managed-home boundary still applies.

### Readback and conflicts

- Readback checks selected files using the qualified formatting/default equivalence rules.
- A chart-only `security` group containing solely `escapeSpecialChars: true` may be omitted on export. Explicit false and additional security properties remain significant.
- For a one-line `componentAdvanced.initJavaScriptFunction`, decode Oracle's JSON quoting and compare the function body exactly. Code changes, other scalar differences and ambiguous identities remain significant.
- A page-level faceted search may export direct search and checkbox facets in key order. Only uniquely named facets with distinct explicit display sequences qualify. A changed sequence, mapping or filter definition still fails verification.
- Both hashes, normalization rules and observation scope are retained.
- Unselected server freshness is not established by a selected comparison.
- A real mismatch remains a verification failure and enters reconciliation; successful command output does not mask a different result.
- Same-component conflicts block; other-component changes are preserved by selected import.
- Managed-home ownership is acquired before the fresh drift check; independent machines/homes require external serialization.

See [APEX 26.2 support](apex-26.2.md).

## Interrupted imports and recovery

### Automatic recovery

An interrupted/lost response is initially `outcome_unknown`. The runtime first reads the actual server and compares it with the reviewed desired and baseline sources.

| Server content                                    | What the runtime does                                                                                                                                                          |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The desired result is already present             | Records recovered success without reimport.                                                                                                                                    |
| Still the baseline or a compatible partial result | Preserves evidence, reconciles the working checkpoint, releases only the stopped run's ownership and creates a fresh exact plan for the required remaining application import. |

For a single import the ship worker makes at most one automatic retry per attempt. Parallel page imports never replay automatically.

### Interrupted page groups

Group results record the selected files, timings, SQLcl outcome and bounded error codes. Fresh comparisons against both the intended version and the backup determine which pages are applied, still at baseline or conflicting. If execution is known to have ended, recovery compares two fresh observations before publishing the decision.

- All pages match the desired source. Record success without another import.
- Some or all remain at baseline. Keep the confirmed pages, inspect `appliedFiles` and `residualFiles`, and review the new, single-batch plan at `planPath`. Ship reports `RESIDUAL_PLAN_REQUIRED`. Apply only that exact reviewed plan.
- A page matches neither source. Stop with the target held and resolve the conflict.
- A session disappeared or its terminal result is missing. Keep ownership, confirm that every original Oracle execution has stopped, then record settlement for that run and plan as described below. Never infer settlement from a matching export.

Use the deployment run ID for reconciliation. A single backup covers the reviewed selection. Restoring it is a separate reviewed action and can undo already applied pages.

### An import Oracle rejects

After a definitive Oracle or compiler error on a single import, the runtime exports the target again and compares it with the plan, allowing only this run's own completed migrations.

| Fresh read after the error                    | Result                                                                                              |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Target equals the plan                        | `IMPORT_REJECTED` (failed) with Oracle's message and located diagnostics; no recovery, no reimport. |
| Target differs, or the read fails             | `OUTCOME_UNKNOWN`, as before.                                                                       |
| The error is a lost or killed connection      | `OUTCOME_UNKNOWN`, as before: the server session's fate is not known.                               |
| APEXREST stopped SQLcl (timeout, cancel, ...) | `OUTCOME_UNKNOWN` without automatic recovery, as below.                                             |

### Explicit package and page plan

The optional version 5 plan takes one existing non-global 26.2 page and a project-private dependency declaration. Use `ship --mode plan --import-mode files --files pages/p00010-customers.apx --mixed-file .apexrest/review/customer.json` with the project, environment and task instruction. Inspect the saved plan and apply its path. A version 4 selected plan cannot carry SQL. Without a declaration the usual explicit-files refusal and automatic fallback rules remain in force.

```json
{
  "schemaVersion": 1,
  "kind": "package-page",
  "page": "pages/p00010-customers.apx",
  "steps": [
    {
      "file": "src/database/packages/0010__customer_api.sql",
      "checksum": "<SHA-256 of exact script bytes>",
      "object": "CUSTOMER_API",
      "action": "replace-package",
      "requires": [],
      "consequence": "Replace the customer API used by this page."
    }
  ],
  "recovery": "Retain the previous package source and review a separate replacement if needed."
}
```

The planner requires a previous package checksum, a declared page reference and one bounded replacement script. Use an unqualified local package member in the selected page's SQL or PL/SQL property. Comments, labels, string literals, binds and foreign schema declarations cannot establish the dependency. The planner accepts one specification, one body or both in that order. If the script replaces a body or declares a procedure, function or cursor, the post-write check requires both a valid package and a valid body. It checks the ordered dependencies and rejects undeclared SQL. APEXlang compilation cannot establish the validity of database objects after DDL. Each pending script runs under the existing authorization rules, after an APEX metadata backup. The run checks object status, dependency order, script completion, target identity and application drift before import. Only the selected files receive a live freshness claim. The backup covers neither DDL nor business rows.

The separate `migrations` declaration accepts ordered immutable scripts for one simple create/drop table or add/drop column per file. Supply `column` for column changes and earlier script paths in `requires`. Record consequences, a separate recovery procedure and `qualificationRun`. A column operation must prove the parent table exists and is valid, including before adding a column and after dropping it. This requires a successful version 5 package-page run for the same project and target, with an independent fixture audit in its private run directory, `qualification.json`. The audit contains the exact `runId`, `planDigest`, `targetDigest`, equal SHA-256 inventories `unselectedBefore` and `unselectedAfter`, and `oracleVerified` from the actual qualification. Never create an audit from a simulated run. Remote dangerous changes still require human confirmation for the exact saved plan. A failed precondition or unconfirmed step stops subsequent operations. There is no compensating DDL or implicit rollback claim.

### Confirm a reviewed database reconciliation

The append-only journal records prepared, submitted, confirmed, rejected and unknown outcomes for each write, with the run, plan, target and source digests. A missing completion marker does not establish rollback. Preserve the journal, frozen sources and managed history. A local owner serializes one managed home and schema. Arrange independent hosts and homes externally.

Inspect unresolved database effects and confirm that the original server execution has stopped. A disconnected client or matching APEX export alone cannot establish that fact. Supply the actual instruction and the unresolved checksums. For example, after a person confirms that the package is absent or cleaned up, the command is

```sh
apexrest deploy reconcile --project /abs/project --env dev --run RUN_UUID --execution-settled --statements '[{"file":"src/database/packages/0010__api.sql","checksum":"REVIEWED_SHA256","outcome":"not_applied"}]' --user-request "PERSONS_EXACT_STATEMENT" --confirm RUN_UUID:PLAN_DIGEST_PREFIX
```

Use the first 12 plan digest characters. `applied` preserves confirmed completion. `not_applied` means inspected and cleaned up as necessary, safe for a new plan. Confirmed markers and history cannot be contradicted. If all scripts are known and only server execution needs attestation, pass `--statements '[]'`. The command makes no database call and preserves the original statement. Repeating the same decision can finish interrupted local history updates.

A run stopped before import can release its working copy. A mixed run that reached import retains ownership. Use `apexrest_ship mode:recover` with the original run after settlement. Recovery reclaims local ownership before fresh observations in the reviewed scope. A complete match ends the run without replay. A complete baseline match yields a fresh residual plan with no inherited grant. A foreign or partial result, changed identity or damaged journal remains blocked. Terminal checkpoints make repeated recovery idempotent across interrupted working-copy, revision and lease writes. Local checkpoints and Oracle commits are separate.

### When APEXREST stopped SQLcl

When APEXREST itself stopped SQLcl before Oracle confirmed the outcome — a timeout, cancellation, the output limit or an unconfirmed batch — the call it had sent can still be running on the server, so no automatic recovery or retry runs. The result names the run and the cause, and `apexrest_ship mode:recover` is used once no APEXREST session remains on the target.

SQLcl write sessions (imports, migrations, packages, restores) may run for up to 60 minutes; read sessions keep a 3-minute limit.

### Recover a stopped run

- `apexrest_ship mode:recover` with the original `run` UUID and task instruction resumes that workflow after a stopped worker.
- CLI `deploy status --run UUID` remains read-only and reports the observed classification. Use `--debug-timings` to see the SQLcl calls. A later restore can put a page back at an earlier baseline. For a completed import, this difference is a conflict with the current server state and `retryAllowed` stays false.
- Status and recovery each start a new read session independent of an interrupted request. Within recovery, the adapter resets it for every observation. The runtime compares two exports after regaining ownership. It checks versioned targets for a release change and verifies identity again before publishing the working-copy checkpoint. `APEXREST_CONNECTED_READS=0` keeps separate connections for these calls.
- Third-party content changes, live/foreign workers and local source/configuration drift block recovery.
- SQL migrations/packages and metadata restore scripts are never blindly replayed: their actual database effects and durable history require separate review.
- Production remains blocked.
- Cancellation never implies rollback.

## Completion and optional browser checks

- A confirmed server deployment without errors is success.
- Oracle compiler validation, target checks and applicable import integrity checks remain mandatory.
- Browser verification is performed only when the user requests it; it uses the built-in browser by default or the browser the user selects.
- An ordinary deployment has no browser approval or `not_run` caveat cycle.
- When a browser check is requested, report actual observed behavior separately; opening a URL alone is not evidence.
- No automated application suites are run and no browser is installed.

## Local ENV credentials and truthful evidence

### Local ENV credentials

- Credentials may be read from a local ENV file for an authorized target connection or browser login when the file is a regular, user-owned, Git-ignored and untracked file.
- Parse ENV as literal data; never source it as shell code or execute substitutions.
- Connection setup accepts `envFile` with optional `urlKey`, `usernameKey` and `passwordKey` (defaults: `ORDS_URL`, `ORDS_USERNAME`, `ORDS_PASSWORD`).
- Password values never appear in operation results, chat, logs or public artifacts.
- A browser login may consume the same authorized local source without a password-paste or folder-trust step; do not capture cookies/profiles or persist secrets in application source.

### Truthful evidence

- Report implementation, repository fixtures, Oracle compiler/import results and requested browser observations accurately.
- Generated verification output belongs in ignored `docs/evidence/`.
- A local build or import does not prove fresh native-host discovery or UI behavior.

## Related

- [APEX 26.2 partial imports](apex-26.2.md): import modes, requirements and readback rules.
- [Clean APEX deployment](clean-apex-deployment.md): local history and coordination without service tables.
- [Configuration](configuration.md): environments, connections and policy settings.
- [Existing applications](existing-app.md): adopt an application and work from a checkpoint.
