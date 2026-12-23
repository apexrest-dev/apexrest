---
name: apexrest-setup
description: Set up APEXREST, inspect project status, check Node/Java/SQLcl dependencies and configure SQLcl or ORDS connections.
---

# Setup

Start with `apexrest_status` `detail:doctor`. It probes Java and SQLcl offline and reports `sqlcl.mode` (`cli` or `mcp`) and `databaseTransport` (`direct` or `ords`). Report detection, compiler validation and live connections separately. The `codex` probe is informational.

New offline starters and projectless setup use the latest reviewed profile. APEX 26.2.1 uses `26.2`, SQLcl `26.3.0.260.1620` and MMD `26.2.0+3479`. Check the build against the lock. Preserve explicit pins. Never downgrade a starter or edit MMD. Refresh clean sources by protected export after a cloud upgrade.

Install missing Java or SQLcl from the project directory. Resolve `../../runtime/apexrest.mjs` relative to this skill to an absolute path. Native installation leaves PATH unchanged.

```sh
node "<plugin-root>/runtime/apexrest.mjs" dependencies install --dry-run --json
node "<plugin-root>/runtime/apexrest.mjs" dependencies install --yes --json
```

Preview first. Summarize pinned versions, destinations and terms. Add `--accept-oracle-license` only after the user accepts the linked Oracle terms. Rerun doctor. With custom `--home`, set `APEXREST_HOME` for CLI and MCP before host startup.

SQLcl backend. `apexrest sqlcl configure --mode cli|mcp --database-transport direct|ords --json`; `sqlcl status --json` reads it. ORDS requires `cli` mode and plugin-level connection credentials ([ORDS notes](references/ords.md)). Never silently retry through the other backend or transport.

Connections. `apexrest_project` `action:connection_add` with `name` plus either `sqlclName` (saved SQLcl connection) or `ordsUrl` and `ordsUsername` with `passwordFile` (private 600 file in managed home, project or cwd) or `envFile` (Git-ignored, untracked ENV file). `action:connection_list` and `action:connection_test` check references. Never ask for or relay passwords in chat; each environment in `apexrest.json` needs `readConnectionRef` and `deployConnectionRef`, the workspace, parsing schema, application ID, base URL and database identity. Ask only for missing non-secret values; never infer production.

Project status. `apexrest_status` `detail:project` returns one read-only snapshot: configuration, SQLcl settings, connection references without secrets, browser preference (`.apexrest/panel/preferences.json`, `browserMode: host|codex`; `codex` = `host`), Git changes, sync state, recent jobs and deployments, and active grants. `configured: false` means the selected directory lacks an application configuration. No project trust list is required. See [safety](../apexrest-safety/SKILL.md).

A clean supported APEX installation is enough: APEXREST service tables are not prerequisites. After reinstalling the plugin, start a new host session. Implementation continues in [work](../apexrest-work/SKILL.md).
