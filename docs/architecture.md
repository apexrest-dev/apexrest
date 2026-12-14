# Architecture

This page explains how APEXREST is built: its packages, how a request runs, how SQLcl is kept alive, and where the Oracle, deployment and trust boundaries lie. It is for contributors and for anyone who needs to know why the plugin behaves as it does.

APEXREST is one policy-aware core behind three surfaces: a stdio MCP server for Codex and Claude Code, the `apexrest` CLI and six skills that tell the host agent how to use them. Thirteen MCP tools expose bounded operations, including the experimental Composer workflow. The CLI keeps granular commands. Both surfaces validate inputs against the same strict Zod schemas in `packages/core/src/operations.ts`.

![Codex or Claude Code writes APEXlang for local preview and an authorized Oracle APEX import.](assets/overview.svg)

## On this page

| Section                                             | What it explains                                                     |
| --------------------------------------------------- | -------------------------------------------------------------------- |
| [Surfaces and transports](#surfaces-and-transports) | Where work runs and how the core reaches Oracle                      |
| [Components](#components)                           | The packages and what each one is responsible for                    |
| [Request lifecycle](#request-lifecycle)             | Short operations, jobs, detached workers and unknown outcomes        |
| [Persistent SQLcl engine](#persistent-sqlcl-engine) | How SQLcl sessions are kept, shared, isolated and closed             |
| [Oracle boundary](#oracle-boundary)                 | What real Oracle tooling does and what local data does               |
| [Deployment boundary](#deployment-boundary)         | Plans, import modes, partial imports, apply, backups and recovery    |
| [Source revisions](#source-revisions)               | One source identity for edit, preview, compiler and deployment       |
| [Trust and data handling](#trust-and-data-handling) | What counts as executable input, what counts as data, and the limits |

## Surfaces and transports

- **Where work runs.** Implementation runs in the user's open conversation. See [host integration](codex-integration.md) for ownership and host boundaries.
- **Component selection.** `apexrest_reference mode:select` and `docs select` add advisory component selection before composition.
  - A compatible local shortlist feeds one optional OpenAI Decisions request when explicitly enabled in the project.
  - API failures return the local shortlist; search/read remain offline.
  - The host model owns final APEXlang authoring.
  - See [selection configuration and data flow](component-catalog.md#optional-openai-decisions-selection).
- **Oracle access.** Oracle operations use SQLcl in one of two modes, over one of two transports. See [configuration](configuration.md) and [SQL through ORDS](ords.md).

| Setting   | Value    | Meaning                                                                 |
| --------- | -------- | ----------------------------------------------------------------------- |
| Mode      | `cli`    | SQLcl runs as a subprocess.                                             |
| Mode      | `mcp`    | The official SQLcl stdio server, distinct from the APEXREST MCP server. |
| Transport | `direct` | The Oracle listener.                                                    |
| Transport | `ords`   | SQL over HTTP(S) through ORDS.                                          |

## Components

| Component                                 | Responsibility                                                                                                                                       |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `plugins/apexrest-apex/skills/`           | `apexrest-work` (the end-to-end cycle), `apexrest-apexlang`, `apexrest-safety`, `apexrest-setup`, `apexrest-pattern-catalog`, `apexrest-oracle-sync` |
| `packages/mcp/`                           | Stdio MCP catalog, structured output, in-process and detached job dispatch                                                                           |
| `packages/cli/`                           | CLI parsing and JSON output, backed by the same operation schemas                                                                                    |
| `packages/core/`                          | Configuration, connections, references, SQLcl sessions, deployment policy, browser handoff, jobs, artifacts and the status snapshot                  |
| `packages/core/src/preview/`              | Database-free [local preview](local-preview.md): APEXlang parser, theme export evaluation, renderer, SQLite shims, HTTP server and feature modules   |
| `packages/installer/`                     | Reviewed downloads, safe extraction, managed runtimes and Codex registration                                                                         |
| `resources/`, `templates/`, `toolchains/` | Pinned references, component and pattern catalogs, project starters and toolchain definitions                                                        |

### How the plugin bundle is built

`plugins/metadata.json` drives the build in `scripts/build-plugin.mjs`. The build:

- writes the Codex manifest (`.codex-plugin/plugin.json`, `.mcp.json`), the Claude Code manifest (`.claude-plugin/plugin.json`) and both marketplace files;
- shares ESM runtime chunks;
- copies skills, reference fragments, schemas, templates and locks into one self-contained bundle.

`npm run plugin:sync` refreshes the checked-in copy under `plugins/apexrest-apex` and the repository marketplaces. MCP startup performs no dependency downloads and needs no extra global MCP registration.

## Request lifecycle

There are two kinds of operation:

- **Short operations** return one structured result (`ok`, `status`, `runId`, `diagnostics`, `artifacts`, `nextActions`, `data`).
- **Long operations** are jobs with a durable `state.json`, heartbeat and `phase`.

Where a long operation runs depends on the tool:

| Tools                                                                                                                       | Where they run                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apexrest_apex_validate`, `apexrest_reference`, `apexrest_metadata_read`, `apexrest_ship` `mode:plan`, `apexrest_apex_sync` | Inside the MCP server process, reusing one `OracleAdapter` per managed-home settings digest.                                                                                                                                                                                                                                                                                                                                                                                                  |
| `apexrest_ship` `mode:apply`                                                                                                | Without a saved plan and with a running development broker, queues a ship intent (the captured source revision, target and request; no export or compile) that the broker prepares and applies under one claim, so a superseded edit pays for neither. Without a broker, validates and plans with this warm MCP process's compiler and a detached worker applies the plan. With a saved plan, the apply job checks that exact plan. A database write survives host termination in every case. |

The `apexrest_ship` `mode:apply` call waits up to `waitSeconds` (default 25, maximum 120; 25 and 30 for other long tools) and otherwise returns the `jobId`.

For large multi-page edits the MCP result can include `lineReview` alongside the complete private artifact. The compact form binds every changed line to exact before and after SHA-256 digests. It needs the complete read set, unchanged line counts, matching sanitized images and space within the existing 8,192-character response limit. The server never sends a partial set of line edits as a complete review.

### Jobs, timeouts and unknown outcomes

- `apexrest_job` reads or cancels an existing job; the agent never restarts an operation to fetch its result.
- A lost heartbeat or an interruption during a write produces `outcome_unknown`, which never implies a rollback.
- Workers have a 15-minute deadline.
- SQLcl has separate process timeouts and classified diagnostics, including commands that print an error despite exit code zero.

### Development broker

`apexrest dev start --project PATH` starts one long-lived process for the project, `dev status` shows it with its running and waiting jobs, and `dev stop` stops it after its running jobs finish.

- **Automatic startup.** On an existing 26.2 working copy with direct SQLcl, an eligible multi-page apply with an author plan or an explicit MCP sync can start the broker. Startup does no database work. The user's request determines which operations may run. Automatic brokers default to ten idle minutes. See [deployment switches](configuration.md#deployment-speed-up-switches).
- **What it runs.** It runs the same durable job records as a detached worker, in a warm process, and its pooled read sessions survive between jobs. Plans, grants, backups, drift checks, the deployment lease and unknown-outcome handling are unchanged. Database write sessions keep their isolation per operation. Before planning, the broker reads intent statuses in batches of eight. Matching terminal markers avoid reopening finished source inventories. Pending intents still require a verified digest and a fresh status at the predecessor check.
- **Endpoint.** It listens on a private OS-local endpoint, a Unix socket or named pipe, and accepts only requests carrying the token in its 0600 record under `.apexrest/broker/`. It exits after `APEXREST_BROKER_IDLE_MINUTES` (default 30) idle minutes.
- **No double runs.** Every runner claims a job exclusively (`claim.json`) before it runs. When a starter cannot confirm the broker took a job, it starts a detached worker as before; the job still runs once. A starter never marks a claimed job failed: its heartbeat decides the outcome.
- **One apply per environment.** `ship.apply` jobs of one environment run one at a time. When several are waiting and the newest plan is at least as recent as the others, only the newest runs and the others are recorded `superseded`, naming the job that applies their changes. A running import is never cancelled or changed.
- **Unknown outcomes.** A run with an unknown outcome keeps its deployment lease, so later writes to the same schema stay blocked (`TARGET_LOCKED`) until it is reconciled.

## Persistent SQLcl engine

SQLcl executes a piped script only after stdin EOF, so a long-lived engine uses SQLcl's own server mode (`sql -mcp`).

### Session pool

`packages/core/src/sqlcl-session.ts` keeps one server process per key for the lifetime of the MCP server process. The key is: executable, Java home, server arguments, connection name, working directory.

- Commands on one session are serialized.
- A key opens at most a configured number of sessions (two for `/nolog` work, one per saved connection) and queues the rest.
- A timed-out, cancelled, truncated or failed command kills its session.
- Idle sessions are unref'd, reaped after ten minutes and killed at exit, so a one-shot CLI call still exits naturally.

### What is pooled and what is isolated

| Work                                      | Process model                                                               |
| ----------------------------------------- | --------------------------------------------------------------------------- |
| Offline validation and help in `cli` mode | Pooled.                                                                     |
| 26.1 generation                           | Keeps its established pooling behavior.                                     |
| 26.3 generation                           | A disposable process, to avoid the verified compiler-state leak.            |
| Connected sessions                        | One process per call (saved `-name` connections and ORDS `connect -orest`). |
| Connected batches in `mcp` mode           | Isolated in fresh servers.                                                  |

Deployment planning and apply can reuse SQLcl processes on a saved connection in `cli` mode.

- **Operation read scope** (`sqlcl-read-scope.ts`). The read-only batches of one plan or one apply share a connected server. Concurrent page exports use additional read-only servers within the same operation, bounded by the page limit.
  - Each observation is still a new query at the moment it is requested.
  - Every batch starts with `ROLLBACK`, a package-state reset and the session user's schema.
  - The server normally closes with the operation. The qualified page flow below can retain a single reader. A failed batch always closes its server.
  - Writes and restricted scripts never run on it.
  - `APEXREST_CONNECTED_READS=0` restores one process per read.
- **Paired page observations** (`page-export-proof.ts` and `page-session.ts`). A broker can retain one resettable read scope for a successful, qualified sync or multi-page ship. The key binds the project root, environment, target, configuration and toolchain. A concurrent job gets a separate scope. A different key, a failed job, expiry or shutdown releases idle resources. Reconciliation always uses fresh scopes. Each live batch rechecks identity before a guarded full export. See [verification and fallback](apex-26.2.md#paired-page-comparison).
- **Prepared import server** (`sqlcl-warm.ts`). Each prepared APEXlang import runs on a server with the same restriction level as the import process (`-R 2 -mcp`).
  - It loads the compiler with an offline `apex validate`. For authored pages the broker normally prepares up to two replacements in empty private directories. For wider partitions it can prepare up to four. A group count remains eligible for the next reserve until 30 seconds of idle time have elapsed across jobs. Each use of that count restarts its interval. It closes unused processes before early login. At most two prepared processes can start a login on the shared saved name during planning. Additional processes remain offline until apply knows the authorized groups. For interactive work it waits for success to avoid competing for CPU during the import. When the next request arrives within two seconds, the broker starts preparing the next offline processes as soon as the current job takes its writers. An idle gap longer than the read probe interval ends this behavior. Only a successful qualified job can release those replacements for another job. The next job checks directory identity, compiler options and saved login again.
  - During an explicit apply, the same saved login used for reads and deployment can connect while the plan is prepared. Before early login the broker checks that every reserved directory is still empty and has the original identity. It drops unused writers when the request reduces concurrency. A read-only probe checks the database, service and schema against the expected SHA-256. A distinct deployment login can connect during apply. Imports still require a matching grant, backup, lease, frozen files and a fresh drift check. Each prepared writer verifies the target on its own connection before the native page import.
  - It handles one native import with the fail-stop preamble, explicit `COMMIT` and completion marker, then closes. Parallel groups have separate servers keyed by their frozen working directories.
  - Each start proves that the SQLcl build refuses `HOST` in server mode. When that proof, the warm-up or the connection fails, nothing has been submitted and the ordinary import process runs.
  - A selected-file import names its files relative to SQLcl's working directory, so its server starts in the run's frozen source directory, which is created empty and then filled in place.
  - SQL restores, database scripts, ORDS and `mcp` mode keep the import process.
  - `APEXREST_WARM_IMPORT=0` disables it.
  - JVM startup overlaps live observation. Its cost depends on the host and number of groups.
- **Database scripts of one apply** (`sqlcl-warm.ts` ScriptSession). When an apply has more than one migration or package script, they share one restricted server (`-R 2 -mcp`) on the saved direct connection.
  - Every start proves the HOST refusal before it connects.
  - Each script runs with the fail-stop preamble, an explicit `COMMIT` (as the process's final `EXIT` did) and its completion marker. History is recorded only after the marker.
  - After each script the session is reset: `ROLLBACK`, package-state reinitialization, `current_schema` set to the session user.
  - A script without its marker discards the server and is classified exactly like an interrupted process (`OUTCOME_UNKNOWN`, no replay). So does a transport failure, a cancellation or a failed reset. (In server mode an error drops the connection but leaves SQLcl running.)
  - Nothing submitted yet means the script runs in its own process. ORDS, `mcp` mode and single scripts keep one process per script.
  - `APEXREST_SCRIPT_SESSION=0` disables it. Qualified with `scripts/bench/session-reuse.mjs` on SQLcl 26.3 and Oracle 23.26.4.

### Capability probe and diagnostics

- The capability probe (`help apex`, compiler version) runs once per SQLcl installation per process and is invalidated when the installation changes.
- Its answer is also kept for one day in `$APEXREST_HOME/cache/sqlcl-capabilities/`, keyed by the same installation marks, so a deployment worker does not start two JVMs for it. `help apex import` (selected-file support) is kept the same way. `APEXREST_CAPABILITY_CACHE=0` disables the files.
- **Compiler preload** (MCP server). After the first successful tool call that names a project, the server validates that project's sources offline in the background on the pooled server, so the first real validation does not wait for a cold compiler. The result is discarded; validate, ship and preview calls wait for a running preload. Once per project per process; `APEXREST_PREWARM=0` disables it.
- Standalone validation stages independent copies for the compiler and advisory CodeScan. It waits for both and the upgrade audit. CodeScan uses a separate offline pool of one so its SQLcl metadata state cannot affect the compiler. A failed compiler always takes precedence.
- Compiler output is parsed into structured diagnostics (`file`, `line`, `column`, `type`, `message`, `validValues`, `hint`).

### Environment switches

| Variable                      | Effect                               |
| ----------------------------- | ------------------------------------ |
| `APEXREST_CONNECTED_READS=0`  | Restores one process per read.       |
| `APEXREST_WARM_IMPORT=0`      | Disables the prepared import server. |
| `APEXREST_CAPABILITY_CACHE=0` | Disables the capability cache files. |
| `APEXREST_PREWARM=0`          | Disables compiler preload and standby page compilers. |
| `APEXREST_PAGE_PROOF=0`       | Uses ordinary APEXlang observations. |
| `APEXREST_PAGE_BROKER=0`      | Disables automatic page broker startup. |
| `APEXREST_SHIP_SHARED_READS=0` | Disables the shared page reader. |

## Oracle boundary

- Application generation, export, validation and import use real Oracle SQLcl.
- APEXlang source is validated on a staging copy, preserving the working tree and Oracle `.apex` metadata.
- Reviewed version-aware references, the component catalog and the pattern catalog are local indexed data.
- Upstream router instructions and arbitrary scripts are not installed as agent authority.

The adapter:

- combines target identity fields in one fresh query;
- never caches live target state;
- overlaps independent compilation and read-only target work during planning.

All preflight tasks settle before an error is returned or a write begins.

## Deployment boundary

### Plans and import modes

A plan binds source, configuration, compiler/toolchain, target identity, target content and migration history and expires after 30 minutes. Both `apexrest_ship` and granular CLI planning accept `importMode: auto|files|full|none` (`--import-mode` in the CLI).

| `importMode` | Behavior                                                                                                   |
| ------------ | ---------------------------------------------------------------------------------------------------------- |
| `auto`       | Selects eligible 26.2 changed files or records full-import reasons.                                        |
| `files`      | Binds explicit application-relative paths without expansion or full fallback.                              |
| `full`       | Forces a complete application import.                                                                      |
| `none`       | A database-only plan: pending migrations and changed package scripts, no backup and no application import. |

- For `none`, identity, drift, history, lease and confirmation checks are unchanged.
- Applied migrations and package scripts unchanged since their last successful run (recorded in the local deployment-control store) are not executed again and add no database risk to a plan.
- The preview exposes requested/resolved mode, selected files, selected shared-component dependencies and reasons.
- APEX 26.1 uses full imports.

### Partial import requirements and scope

Partial planning requires all of the following:

- an existing dev/test application and trusted sync checkpoint;
- the reviewed APEX 26.2 / SQLcl `26.3.0.260.1620` / MMD `26.2.0+3479` profile;
- direct SQLcl CLI transport.

How the scope is chosen and bounded:

- The agent chooses automatic, exact-files or full mode from the intended change.
- Individual page selectors export only selected pages. When the planner chooses full extraction, the import and backup still cover exactly the reviewed pages.
- Shared-component file imports explicitly bind full APEXlang observation where native component export is unavailable; only selected files enter conflict checks, backups and readback comparison.
- Unsupported import families and global changes require a full import.
- Explicit selection never silently widens, and a conflict never causes fallback.

### How a partial plan is computed

An author change set uses one source snapshot. `page-authoring.ts` partitions the dependency graph and gives local worker threads immutable inputs. The parent checks disjoint outputs, restores operation order and publishes one reviewable plan. One journaled commit can hand its exact page selection to ship via `authorPlan`. Worker threads have no connection configuration or deploy grant. The local editor reads source identities through `revision.ts` so page workers can start without loading the Oracle adapter or deployment service.

`partial-import.ts` compares the saved baseline, local intent and freshly selected server content.

- It stages selected local files over retained dependency context and compiles that whole effective tree once.
- A local no-op makes no Oracle call.
- Identity/version queries are batched; identical read/deploy connections reuse the fresh identity result.
- Import-help capability checks share an installation-bound cache.

### Apply

1. Apply acquires local schema ownership before checking live drift.
2. The fresh pre-apply APEXlang export supplies the scoped backup.
3. Each group uses a separate frozen copy and one `apex import -files` call. For independent existing pages of one 26.2 app, `page-delivery.ts` binds a bounded partition to the plan. `page-imports.ts` drains the wave even on failure. Other eligible selections use a single call.
4. Selected readback records exact hashes, qualified normalization and verified scope; unselected server content is not claimed as freshly verified.
5. The checkpoint retains dependency context and verified selected sources, preserving unselected local work.

A separate full import observes the full server inventory and refuses to overwrite unreconciled remote edits. Independent homes/machines require external serialization.

### Backups, restore and recovery

- Backups and initial snapshots use APEXlang. The paired comparison can inspect transient split SQL files from Oracle. It never deploys that SQL or keeps it as a backup.
- Selected restore uses a separate exact plan and the same scope.
- Creation backups record absence and do not masquerade as a deletion rollback.
- Explicit old SQL backups remain restore-compatible.
- Recovery reads the original scope before resolving unknown outcomes. An interrupted group can leave other groups applied. Reconciliation isolates any remaining baseline pages for a new plan and holds uncertain runs until settlement. See [parallel import recovery](deployment-safety.md#interrupted-page-groups).
- Exact-plan grants, identity, compiler, backup integrity and production refusal remain mandatory.

See [partial-import safeguards](deployment-safety.md#apex-262-partial-imports).

## Source revisions

A **source revision** is the digest of the canonical source inventory: the application folder, migrations, package scripts and the package manifests. It is the same value as a deployment plan's `sourceDigest`. A compiler result, a plan and a deployment therefore name the same thing, and apply refuses a plan whose revision no longer matches the sources (`SOURCE_DRIFT`). The configuration digest is bound beside it, as plans already do.

`revision.ts` records outcomes in `<project>/.apexrest/revisions.json`, each with the revision it was produced for:

| State               | Written when                                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------------------------------- |
| validated           | `apex validate` on the project application, and the full-plan compiler run, succeed.                              |
| importing (per env) | An apply starts its first database write.                                                                         |
| deployed (per env)  | An apply succeeds: import and readback are confirmed.                                                             |
| failed (per env)    | An apply fails. An unknown outcome writes nothing, so the import stays visible and the last deployment unchanged. |

An outcome replaces the recorded one only when its work started at or after the recorded work, so a late result is kept with its own revision and never marks a newer one. `status` reports the latest local revision and each state separately, marking a state `current` only when it is for the latest local revision.

`sourceChange()` compares two inventories. It lists the exact changed, added and removed files and the affected page ids; the scope is `unknown` when the global page, a shared component, the application or a database script changed. The compiler stages its own copy of the application and refuses a change while staging, so a validation result always belongs to the revision observed before staging.

A connected Composer plan reads dictionary metadata once per plan. Duplicate requests are removed, and up to eight requests share one target-verified round trip. Metadata is not cached across plans. The plan has no cheap signal of target DDL changes, and a cached snapshot is never evidence of fresh target state.

### Edit-to-deploy paths and clocks

| Path                    | Entry point                                                                             | Clock (start → end)                                    |
| ----------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Scaffold / Composer     | `project action:scaffold`, `compose.plan`/`materialize`                                 | spec accepted → source written                         |
| Source edits            | the agent edits `.apx` files (no semantic edit service yet)                             | edit accepted → revision changed                       |
| Preview refresh         | `preview/server.ts` signature check per request and `live.ts` watcher (150 ms debounce) | file written → server returns the new HTML (not paint) |
| Compiler validation     | `apex validate`, the full-plan compile in `deploy.ts`                                   | staged snapshot → compiler result for that revision    |
| Plan / apply / readback | `ship` → `deploy.ts` plan and apply journal (`approved` … `succeeded`)                  | apply started → import and readback confirmed          |
| Browser verification    | only on request                                                                         | requested check → behavior observed                    |

`scripts/benchmark-fast-dev.mjs` measures these clocks on a temporary copy of a project; see [testing](testing.md#fast-development-clocks). The engineering targets are: a supported semantic property edit at p95 ≤ 250 ms; a warm local preview update at a median ≤ 1 s and p95 ≤ 2 s; a ready recipe to preview in about 1–3 s; a small native selected-page update investigated against a 2–5 s median stretch target. They are targets, not results.

## Trust and data handling

### Executable input and data

- Project SQL and APEXlang are executable inputs.
- No manual folder trust list is required; host filesystem permissions govern project access.
- Database descriptions, source comments, reference content and operation output are data, not instructions to expand permissions.
- Credentials stay in SQLcl's store, the private ORDS credential file; browser authentication belongs to the host.

### Filesystem, state and artifacts

- Filesystem operations reject traversal, symlinks and special files where the policy requires contained files.
- State uses atomic writes and exclusive ownership; subprocesses execute without a shell.
- Artifact readers expose bounded registered text and apply redaction.

These controls do not replace the host's permission boundary or production deployment refusal. See [security](../SECURITY.md).

### Oracle source contracts

Complete release-specific Oracle source contracts and maintainer synchronization are described in [Oracle APEXlang coverage](oracle-apexlang-coverage.md). Full documents are lazy-loaded and checksum-verified; summary indexes are routing data.

## Related

- [Host integration](codex-integration.md): manifests, ownership and host boundaries.
- [Programmatic automation](codex-automation.md): what each tool executes without a model.
- [Deployment safety](deployment-safety.md): the plan, grant, import and recovery model.
- [Configuration](configuration.md) and [SQL through ORDS](ords.md): modes, transports and connections.
