# Experimental local Composer

Use a reviewed project blueprint and its exact compatibility profile. The 26.2 example uses `crm-26.2.yaml`, SQLcl 26.3.0.260.1620 and MMD 26.2.0+3479. Supply an absolute project path on each call.

- For local generation call `apexrest_compose` with `action:workflow`, `intent:local-generation`, the project-relative `blueprint` and `outcome:preview` or `outcome:compiler-valid`. An optional operationId is a new UUID. Keep its value for the same request.
- To review first, use `action:plan`, `blueprint` and `out` (for example `plans/local.json`). Offline compiler validation is the default. Only request `mode:connected` and `env` for explicitly selected metadata reads. A policy-enabled source-only plan has no compiler evidence.
- Resolve blockers before `action:materialize`. Use the exact planDigest as `expectedDigest` and supply either its project-relative `plan` or its registered `artifactId`.
- Poll a pending job through `apexrest_job` with the original jobId. Cancel by that ID. A lost response can coexist with a completed commit. After a preview failure use `action:resume` and the saved operationId. Check changed inputs and resolve any pending journal through an explicit recovery plan before continuing.

Report the final revision, compiler result, preview URL and limitations. Use separate plan and materialize calls as the fallback. Preserve the existing source, ownership, history and journal. Deployment uses the usual authorized ship path.
