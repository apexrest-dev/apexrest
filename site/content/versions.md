# Supported versions and verification

This page lists the versions and platforms the current source supports, and states what the local checks do and do not establish. Read it before you choose a toolchain or rely on a support claim.

## Supported versions

The default for new offline projects and projectless setup is the latest reviewed profile. APEX 26.2.1 uses profile `26.2` with the original Oracle MMD `26.2.0+3479`. Existing projects keep their locks. See [toolchain selection](../../docs/apex-26.2.md#select-the-262-toolchain).

| Component         | Current source support                                                   |
| ----------------- | ------------------------------------------------------------------------ |
| Node.js           | 24–26; Node 24 LTS recommended                                           |
| Java              | 21, matching the selected SQLcl profile                                  |
| Oracle APEX       | 26.1 full imports; 26.2 full/eligible partial imports                    |
| SQLcl             | Pinned 26.1 and 26.2 profiles in `toolchains/`                           |
| Partial imports   | APEX 26.2, SQLcl `26.3.0.260.1620`, MMD `26.2.0+3479`, direct SQLcl CLI  |
| Hosts             | Codex desktop/CLI and Claude Code plugin manifests                       |
| Operating systems | macOS, Linux and Windows installer paths; WSL2 is a separate environment |

## What APEXREST provides

- The host owns model execution, context and permissions.
- APEXREST provides deterministic references, validation, planning, imports, browser handoff, jobs and status.
- It does not provision a database or manage an Oracle sandbox.

## Verification scope

- Local unit, contract, installer and package checks establish source/fixture behavior.
- Fresh native host discovery, connected Oracle imports and authenticated application/browser checks require their own authorized runs on each target/platform.
- Production deployment and restore are forbidden on every platform.
- Exact vendor artifacts and hashes are pinned in the packaged toolchain locks.
- New SQLcl builds and transport modes require qualification before extending support claims.

## Related

Read [implementation status](../../docs/implementation-status.md), [testing](../../docs/testing.md) and [next actions](../../docs/next-actions.md).
