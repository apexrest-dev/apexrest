# Features

APEXREST is one Oracle APEX plugin for Codex and Claude Code. It helps an agent write APEXlang, see the result, run it and ship it. This page explains each capability, the command behind it and its limits.

| You want to                                     | Feature                                                                                                                                |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Write correct APEXlang the first time           | [Component library](#component-library-read-before-writing), [Decisions selection](#decisions-api-choose-components-before-generating) |
| See pages without a database                    | [Local preview](#local-preview-run-apexlang-without-a-database)                                                                        |
| See pages with your real data and PL/SQL        | [Connected preview](#connected-preview-run-the-backend-in-your-database)                                                               |
| Watch the page follow each edit                 | [Live preview](#live-preview-the-page-follows-the-agent)                                                                               |
| Tell the agent what to change, on the page      | [Review mode](#review-mode-point-at-what-should-change)                                                                                |
| Make small edits and generate CRUD pages safely | [Semantic edits and recipes](#semantic-edits-and-recipes)                                                                              |
| Change several pages in a single request | [Parallel page changes](#parallel-page-changes) |
| Import only what changed                        | [Partial imports](#apex-262-import-only-what-changed)                                                                                  |
| Deploy without surprises                        | [Safe deployment](#safe-deployment), [Oracle access](#oracle-access)                                                                   |
| Know what the agent can call                    | [Work in one session](#work-in-one-session), [Tools](#tools), [Skills](#skills)                                                        |

## Component library: read before writing

A single Metric Card page is 69 lines of nested APEXlang, and every guessed property costs another compile round. APEXREST gives the agent an offline library to read before it writes:

- **Oracle definitions.** The complete [26.2 Oracle inventory](oracle-apexlang-coverage.md): 389 definitions and 32,187 contextual property occurrences.
- **Compiler-checked recipes.** The [component catalog](component-catalog.md) has 118 component families with 269 ready recipes. The [pattern catalog](pattern-catalog.md) has 58 UX patterns with 84 recipes, 69 of them compiler-checked.
- **Reference pages.** 1,377 public Oracle APEX 26.2 pages from 36 applications.
- **Retrieval.** `apexrest_reference` searches plain English or Ukrainian terms, ranks ready recipes first and returns the top hit's code. A change uses at most three lookups.
- **Recipes as contracts.** Each recipe carries a data shape, adaptation rules, working APEXlang, and compiler evidence bound to file checksums.

## Decisions API: choose components before generating

The optional [OpenAI Decisions selection](component-catalog.md#optional-openai-decisions-selection) runs through `apexrest_reference mode:select` and `apexrest docs select`. One bounded predicate batch ranks up to 64 compatible local catalog candidates. The host model then writes the page from the verified local contracts. When selection is disabled, search and read stay fully local.

In a one-page pilot, the same model built the same APEXlang page three times with selection and three times without it:

- Average active time fell from 5:44 to 2:58 (−48%).
- Main-model tokens fell from about 59,000 to 35,000. Decisions usage is additional.
- Two of three selected runs passed on the first generation.
- All six final pages passed the offline Oracle compiler and the same 46 checks.

This is a single-page pilot, not a general benchmark. The pilot page uses synthetic data.

## Local preview: run APEXlang without a database

`apexrest preview` serves an APEXlang application from Node.js and SQLite on `127.0.0.1`. Pages render with the genuine Universal Theme 26.2 templates, CSS and JavaScript. You or the agent can open real pages, submit forms and see an `.apx` edit on the next reload, before anything is compiled or imported. On a 22-page showcase application with one page per component family, `preview check` renders all 22 pages with 0 errors and 0 warnings.

```sh
apexrest preview setup                        # once: extracts the APEX 26.2 browser runtime and theme templates
apexrest preview check --project /abs/app     # render every page, list what is not simulated
apexrest preview start --project /abs/app     # serve pages and print their URLs
```

| Area    | What runs locally                                                                                                                                                                                              |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reports | Classic reports (every pagination type, directives); interactive reports with control break, highlight, compute, aggregate, Group By, Pivot, Chart and downloads; editable interactive grids and master-detail |
| Forms   | Modal dialogs, Form Initialization and DML, server validations shown inline, interactive grid row validations, lost-update detection                                                                           |
| Items   | Date pickers, popup LOV, combobox, cascading LOVs, shuttle, switch, star rating, color picker, rich text and markdown editors, QR code, file and image upload                                                  |
| Search  | Faceted Search and Smart Filters with live counts; cards with actions; list views; template components (Content Row, Timeline, Comments, Media List, Metric Card, …)                                           |
| Visuals | SVG charts (bar, line, area, combination, pie, donut, scatter, bubble, funnel, pyramid, radar, polar, range, gauges); FullCalendar calendars; offline maps; tree regions                                       |
| Logic   | Dynamic actions; a PL/SQL subset interpreter for processes, validations, computations and dynamic content; one transaction per submit with rollback on error                                                   |
| Data    | Oracle SQL semantics over SQLite; seed scripts; file uploads and BLOB downloads; `apex_collection`; local e-mail outbox; REST sources from JSON fixtures                                                       |
| Tools   | Developer toolbar: diagnostics, session state, debug log, "view as" roles, device sizes, data reset, theme styles; APEXlang property validation                                                                |

Running APEXlang locally gives you:

- **Speed.** Design feedback takes seconds, not a compile-and-import cycle.
- **No database.** You need no Oracle access and no shared workspace, and it works offline.
- **Safe experiments.** Data lives in local SQLite and resets at any time.
- **Agents that check their own work.** AI agents can open and click the pages they write.

The preview is a design aid, not Oracle evidence. Charts are SVG rather than Oracle JET, maps have no tiles, and anything it does not simulate is listed in diagnostics. Read the [local preview guide](local-preview.md).

## Connected preview: run the backend in your database

The local UI can run its backend in your own DEV, QA or TEST database. Add `--env` and the Node.js preview opens one session through your saved SQLcl connection.

- **SQL.** Region, report, LOV and form SQL runs in Oracle as written, with page items as binds.
- **PL/SQL.** Processes, validations and conditions run as real PL/SQL blocks, including your own packages. Bind values flow back into the page.
- **APEX session.** When the application is installed in the target, a real APEX session makes `v()` and `apex_util` work inside packages.
- **Nothing persists.**
  - Every request ends with a rollback.
  - COMMIT and dynamic SQL in page code are never sent, and a tripwire catches commits from stored code.
  - Production is refused, and the database identity must match.

```sh
apexrest preview check --project /abs/app --env test   # every page against the real database
apexrest preview start --project /abs/app --env test   # local UI, data and PL/SQL in Oracle
```

Measured on an original stock-control application on a demo Oracle Autonomous Database:

- all 17 pages checked in 24 seconds with 0 errors;
- a receipt posted through the project's package and then rolled back;
- an over-stock issue rejected with the package's own error message.

It is a verification aid, not import evidence. Read [Connected Oracle mode](local-preview.md#connected-oracle-mode).

## Live preview: the page follows the agent

Every preview page keeps a WebSocket to the local server, so the agent sees its changes without navigating or reloading.

- **Source edits.** Saving an `.apx` file reloads the open page, which takes about a quarter of a second on localhost. A typo shows its parse error, with file and line, on that page.
- **Data changes.** A write to a table redraws every region that reads it, in every tab and session. Views resolve to their base tables.
- **Presence.** The toolbar shows who views the page, so the agent can work as its own user while you watch as yours.
- **Safeguards.** Unsaved grid edits are never overwritten, forms only show a notice, refresh loops are blocked, and the socket stays on localhost.

Measured on the generated showcase application: four source edits reload the page in 241–291 ms, from file write to the page load event. A typo shows its error in 176 ms. One grid save refreshes 10 dashboard regions in another session within 57 ms. It is a design aid, not Oracle evidence. Read [Live updates over WebSocket](local-preview.md#live-updates-over-websocket).

## Review mode: point at what should change

In the local preview, **Review** on the developer toolbar (or **Alt+Shift+C**) lets you click a region, item, button, report column or the page and write what should change. Comments are stored in the project's Git-ignored `.apexrest/review/comments.json`. Numbered pins and a panel keep them on the page. **Edit** in the same form changes a title, label, heading, format or sequence directly in the source.

Any agent reads the comments with `apexrest preview comments` or `apexrest_preview action:comments`:

- each bound comment carries the component's patch target (for example `column:employees.SALARY`);
- it also carries the page file's current digest and whether the file changed since the comment.

The agent applies the comment with `project patch` and that digest, then resolves it. A file that changed in the meantime is never overwritten. Read [Review comments](local-preview.md#review-comments).

## Semantic edits and recipes

- **`project context`** returns one page's regions, columns, items and buttons with ready `target` names, plus the page file digest.
- **`project patch`** changes titles, labels, headings, formats, sequences, and a report's SQL together with its columns, in one atomic, digest-bound edit that keeps every other byte.
- **`project insert`** adds scaffold-defined regions, items and refresh dynamic actions to an existing page.
- **`project scaffold`** generates native pages from one JSON spec, including a report with a modal create/edit form, editable interactive grids, master–detail grids and faceted search. Editable regions require an authorization scheme, one primary key and lost-update detection.

The recipes were compiled, imported and checked in the browser on a local APEX 26.2 application. Source edits are not compiler or import evidence; validate and ship as usual. See the [scaffold reference](../plugins/apexrest-apex/skills/apexrest-work/references/scaffold.md).

## Parallel page changes

> In the Sales TEST app, rename the Orders page to Open orders, change the Customers page heading to Active customers and rename the Regions page to Sales regions. Keep the remaining pages unchanged.

On an existing APEX 26.2 application, the agent can prepare these edits in one `changeSet`. APEXREST uses up to four local threads by default. Review the combined diff once. The commit returns `ship.authorPlan`, which selects the reviewed pages for a single authorized deployment.

With direct SQLcl, the default is up to two simultaneous imports. The planner groups linked pages together. **Each group can commit independently.** Request one batch if the changes must travel together. After an interruption, check the job and reconcile with Oracle before submitting further work.

See the [step-by-step guide](apex-26.2.md#change-several-pages-together), [server verification](apex-26.2.md#paired-page-comparison) and [measured timings on one TEST application](implementation-status.md#paired-page-changes-with-310).

## APEX 26.2: import only what changed

Update a page and its shared list of values without re-importing the rest of the application. APEXREST compares the saved baseline, local edits and a fresh server export. It preserves remote-only changes and blocks conflicts before writing.

| Import mode      | Use it for                                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------------------------- |
| `auto` (default) | Let the planner select eligible changed pages/shared components and explain when a full import is required. |
| `files`          | Import an explicit list, including required changed dependencies; never expand it to a full import.         |
| `full`           | Request the existing complete application import.                                                           |

Partial imports require:

- an existing dev/test application and a trusted sync baseline;
- APEX 26.2 sources and target;
- the reviewed SQLcl 26.3 compiler on a direct connection.

APEX 26.1 keeps full imports. See [APEX 26.2 partial imports](apex-26.2.md).

## Safe deployment

A plan binds sources, configuration, toolchain and target, and expires after 30 minutes. Apply then:

- re-checks identity and drift;
- keeps a checksummed APEXlang snapshot of the selected scope or the full application;
- freezes the sources;
- records migration history and ownership in a local durable store under `APEXREST_HOME`.

A clean supported APEX installation is enough: APEXREST creates no service tables. Coordination is local to one managed home, so independent machines need external serialization, such as one CI deploy job. An unknown outcome is never retried blindly. Production targets always block deployment and restore. Read [deployment safety](deployment-safety.md).

![Deployment flow: inspect once, edit coherent changes, validate, review the bound plan, back up and import, then verify.](assets/deployment-flow.svg)

## Oracle access

SQLcl runs in one of two modes: `cli` (a subprocess) or `mcp` (the official SQLcl stdio server). The database transport is either `direct` (the Oracle listener) or `ords` (REST-Enabled SQL over HTTPS, no port 1521). ORDS requires `cli` mode and plugin-level credentials kept in private local files, never in chat:

```sh
apexrest connection add dev-read --ords-url https://ords.example.invalid/ords/app_user/ --ords-username app_user --password-file /path/to/local/file
apexrest sqlcl configure --mode cli --database-transport ords --json
apexrest connection test dev-read --json
```

ORDS also enables the [Codex Cloud setup](codex-cloud.md), where the bundled CLI runs inside the Cloud container and reaches your database over HTTPS. See [SQL through ORDS](ords.md).

## Work in one session

Describe the change in the conversation, or invoke the work skill: `$apexrest-work` in Codex, `/apexrest:apexrest-work` in Claude Code. The skill follows the cycle below. Every project-scoped tool takes the absolute project directory as `project`.

1. **Project.**
   - New app: `apexrest_project` `action:init` with `directory` and `template` (`blank-app` or `customer-crm`) generates real Oracle sources.
   - Existing app: `action:inspect`. `apexrest_apex_sync` `action:status` shows a working copy.
2. **References.** Use at most three lookups per change: `apexrest_reference` `mode:search` with short terms, `kind` and `limit:3`, then `mode:read` on the chosen ID. `mode:select` adds optional Decisions ranking.
3. **Edit and preview.** Edit `.apx` files under the application source directory, keeping `.apex/apexlang.json`, Oracle IDs, authentication and authorization. `apexrest_preview` `action:start` serves the pages locally without a database. Previewing is not validation.
4. **Ship.** For ordinary authorized edits, make one `apexrest_ship` `mode:apply` call with `env` and `userRequest` (your literal instruction). The runtime then compiles, plans, records an exact-plan grant, backs up, imports, verifies and removes the grant. `importMode:auto` selects eligible changed pages and shared files, `files` binds exact paths, and other or global changes use the full application.
5. **Review when needed.** Use standalone `apexrest_apex_validate` for diagnostics, or `mode:plan` for an explicit review. Skip these duplicate calls during ordinary edits.
6. **Wait for completion.** If the call is still running after `waitSeconds`, read `apexrest_job` with the returned `jobId`. Never rerun ship to fetch a result.
7. **Verify when requested.** `apexrest_browser_open` returns the URL. The agent then opens it in the selected browser and checks rendering, navigation and the changed interaction.
8. **Report.** Files changed, validation result, ship status and `runId`, pages verified in the browser, and anything not verified with its reason.

An explicit request to create, update or import an identified DEV/QA/TEST application is the authorization for step 4, and the agent does not ask again. Production targets always block deployment and restore. Read the canonical [deployment safety](deployment-safety.md) rules.

## Tools

| Tool                     | Purpose                                                                                                                                                                                                  |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apexrest_project`       | `init`, `adopt`, `inspect`, `scaffold`, `context`, `patch`, `insert`, `author`, `connection_add`, `connection_list`, `connection_test`; passwords only through a private `passwordFile` or ignored local `envFile` |
| `apexrest_reference`     | Offline Oracle APEXlang references, component recipes and UX patterns: `mode:search`, `mode:read` and optional Decisions `mode:select`                                                                   |
| `apexrest_metadata_read` | Allowlisted, paginated metadata reads; `requests[]` batches up to 8 scoped queries with one target verification                                                                                          |
| `apexrest_apex_validate` | Real Oracle compiler on a staging copy, in-process, with structured diagnostics (`file`, `line`, `column`, `type`, `message`, `validValues`, `hint`); `sourceDir` validates another APEXlang folder      |
| `apexrest_ship`          | `mode:plan` validates and plans; `mode:apply` binds a grant to the plan, backs up, imports and verifies. `mode:recover` checks an interrupted `run` against Oracle                                    |
| `apexrest_apex_sync`     | `init` establishes a baseline. `status` reads local state, `changes` compares the server, `refresh` updates a clean copy and `invalidate` retires the checkpoint.                                                                                              |
| `apexrest_browser_open`  | Resolve the configured application URL for the host in-app browser (alias `codex`); opening is not verification                                                                                          |
| `apexrest_preview`       | Local preview: `setup` once, `start` serves page URLs on loopback, `check` renders every page and lists unsupported features, `comments` and `resolve` for review comments, `stop`, `status`             |
| `apexrest_job`           | `status` (waits up to 120 s, reports `phase`) and `cancel` for an existing `jobId`                                                                                                                       |
| `apexrest_artifact_read` | Bounded, sanitized text of a registered artifact                                                                                                                                                         |
| `apexrest_peer_review`   | `status` shows the other vendor CLI and the review mode; `review` asks it for a read-only, schema-checked verdict bound to a plan digest or a plan-less source review                                    |
| `apexrest_status`        | `doctor` probes SQLcl, Java and the host without downloads; `project` returns the read-only status snapshot (settings, connections, sync, jobs, deployments, grants)                                     |

The MCP server handles standalone validation, plan previews, references and metadata. A broker or detached worker runs deployment jobs independently of the host session. Eligible sync jobs can also use the broker. See the [request lifecycle](architecture.md#request-lifecycle). The CLI keeps granular commands (`project`, `connection`, `apex`, `deploy`, `jobs`, `compose`, `sqlcl`, `dependencies`, `preview`) plus `ship`, `status`, `job` and `reference`; run `apexrest --help`.

## Skills

| Skill                      | Use                                                                                                                         |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `apexrest-work`            | Create or change an application end to end: the cycle above                                                                 |
| `apexrest-apexlang`        | Write or edit APEXlang with pinned Oracle references, component and pattern recipes, contract notes and compiler validation |
| `apexrest-safety`          | Authorization, trust, plan drift, unknown outcomes when `apexrest_ship` or `apexrest_job` is blocked or fails               |
| `apexrest-oracle-sync`     | Maintainer check/sync of official Oracle inventory, source hashes, new release discovery and full MCP retrieval coverage    |
| `apexrest-setup`           | Doctor, dependency installation, SQLcl mode and ORDS transport, connection references and the project status snapshot       |
| `apexrest-pattern-catalog` | Maintainers only: add reviewed UX patterns to the bundled catalog from an identified application                            |

Invoke a skill as `$apexrest-work` in Codex or `/apexrest:apexrest-work` in Claude Code, or describe the change and let the host select it. The skills are host-neutral, and reference files load on demand. Compiler readiness does not imply SQL, import or browser verification.
