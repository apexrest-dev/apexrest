# Official Oracle APEXlang coverage

APEXREST includes every official APEX 26.2 inventory definition, with byte-exact paginated retrieval. This page records which Oracle sources are pinned, what was measured and what the inventory does not prove. It is for maintainers and for anyone who needs to judge a coverage claim.

- This establishes source-library completeness against an explicit upstream directory, not universal Oracle APEX platform support or deployed application qualification.
- Rechecked on 14 December 2026. All 655 files in the 26.2 skills, router and shared APEX tooling at [Oracle skills `ee12fa7d60f6`](https://github.com/oracle/skills/tree/ee12fa7d60f6cfd4ec67dc60656a85bde451096a/apex) matched the bundled source pin, including all 389 inventory documents.
- To look up a definition, go to [Read the inventory](#read-the-inventory).

## Source and version matrix

| Layer                                | Exact source/version                                                                            | Current coverage and meaning                                                                                                                                         |
| ------------------------------------ | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Oracle skills repository HEAD        | `ee12fa7d60f6cfd4ec67dc60656a85bde451096a`, 10 December 2026 16:19:38 UTC                       | The latest change to the reviewed APEX skills was `a1b574010841e9141dfeaa210d97c0f2cad5bf8d` on 18 November 2026 (PR #141). |
| Bundled Oracle 26.2 inventory        | `a1b5740…`, ZIP SHA-256 `c8f869c5f0c30136fc7a998a6de7beeea81ec86dd2827f45c3115a247ca73de3` | 389/389 definition documents, 130 distinct declaration keywords, 32,187 document/group/property occurrences                                                          |
| Bundled Oracle 26.1 grammar/examples | `b94ccf4dec34b27859c2378fa71ba2bad884f2fe`, 22 September 2026 00:21:44 UTC                      | Pinned; Oracle no longer publishes the 26.1 generation skill (removed in November 2026); 5,530 reference records: 658 complete documents and 4,872 grammar fragments |
| Local component UX catalog           | `26.1@4a1e7d0265bb`, Universal Theme 26.1 Reference/APEX 26.1.4                                 | 617 records; 270 recipes, 269 compiler-ready; independent 26.1 evidence                                                                                              |
| Local pattern UX catalog             | `26.1@d92b2cf4623f`                                                                             | 406 records; 58 patterns and 84 recipes, 69 compiler-ready; 15 unresolved recipes and nine unresolved patterns                                                       |
| Installed offline compiler inspected | SQLcl `26.3.0.260.1620`, actual MMD `26.2.0+3479`                                               | Oracle compiler validation of the six local 26.2 recipes passed; no database, import or browser execution                                                            |

### Provenance

Primary provenance: [pinned revision](https://github.com/oracle/skills/commit/a1b574010841e9141dfeaa210d97c0f2cad5bf8d), [official 26.2 inventory](https://github.com/oracle/skills/tree/a1b574010841e9141dfeaa210d97c0f2cad5bf8d/apex/apexlang-26-2-inventory), [26.1 source pin](https://github.com/oracle/skills/commit/b94ccf4dec34b27859c2378fa71ba2bad884f2fe). Oracle publishes this material as repository commits; a date or Git commit is not an Oracle semantic release number.

### Official skills review

On 18 November 2026 Oracle reorganized the skills (PR #141):

- **Layout.** Skills moved from `apex/apexlang/<version>/…` to flat names under `apex/`: `apexlang-26-2-inventory`, `apexlang-26-2-example-applications`, the shared `apexlang-compile` and `apexlang-deploy`, and the [router](https://github.com/oracle/skills/blob/a1b574010841e9141dfeaa210d97c0f2cad5bf8d/apex/apexlang-router/SKILL.md). The maintainer scripts read both layouts.
- **Router.** It defaults to 26.2 when the release cannot be determined, and it refuses to substitute another release's skills.
- **26.1 generation.** The skill is no longer published; the bundled 26.1 corpus stays pinned.
- **26.2 inventory.** 234 of 389 documents changed:
  - property conditions are deduplicated and grouped, which shrinks the inventory from 16.9 MB to 7.3 MB;
  - 113 documents also add or reorder properties, for example the Show AI Assistant `useResponse` group and Alert and Confirm display options.
- **Examples and catalog.** Two 26.2 example files and the inventory catalog changed. No document was added or removed, and the license is unchanged.

The [maintainer skill map](../plugins/apexrest-apex/skills/apexrest-oracle-sync/references/oracle-skills.md) routes these official skills through APEXREST's validation and authorized deployment flow. Inventory checks and instruction checks remain separate.

### Release upgrades

The project skills now route release upgrades to `oracle:26.2:guide/upgrade-audit`. This local guide follows Oracle's [source-upgrade procedure](https://docs.oracle.com/en/database/oracle/apex/26.2/apxdc/upgrading-apexlang-source-with-new-apex-release.html):

1. Protect local/server changes.
2. Use an authorized full import.
3. Re-export in disposable staging.
4. Review deletions and metadata.
5. Isolate structural changes from feature edits.

### Checks on 22 November 2026

- The upstream check found the new pin and no unbundled release.
- The build reproduced the previous pin byte for byte before the update, then imported the new one; `--check` passes.
- Packaged MCP retrieval passed all 389 definitions and 1,106 paginated reads, with ordinary discovery queries and an empty unrelated query.
- Repository unit, contract and packaging tests passed.

Not checked: connected Oracle, recipe compilation, application/browser execution and fresh native-host loading.

## Complete inventory denominator

The denominator is every Markdown definition under `apex/apexlang-26-2-inventory/assets/` at the pinned revision. The separate upstream inventory `SKILL.md` is retained as a reference catalog for syntax, application layout and containment; it is vendor data, not executable host policy.

### What the inventory holds

- The inventory includes workspace components, applications and shared components, page components, native plugin variants and template-component variants.
- Every document retains its original component keyword, parents/children, grouped properties, types, enums, defaults, requiredness, applicability and explanatory text.
- Repeated declarations or properties under different variants remain separate contexts.

### Storage and search integrity

- The source contains 7,311,610 inventory bytes.
- The largest definition, `app/page/region/region.md`, is 144,109 bytes; definitions of this size exceed the former inline entry limit.
- Definitions are therefore stored as individual files, checksum-verified when read and paginated through the actual `apexrest_reference` operation.
- The compact search index is only a routing summary and does not replace a contract.
- Search postings cover full document text and their own SHA-256 is bound in the snapshot.
- Missing or mismatched accelerators are rebuilt from complete integrity-verified documents.
- Accelerator changes invalidate cached search results; they cannot silently turn ordinary component/property queries into successful empty results.
- Legacy inline corpora derive postings directly when no independent accelerator digest exists.

### The 26.2 corpus

The former 26.2 source bundle selected only 27 inventory documents and omitted property groups from some of them. That selection has been replaced completely. There is one official authority for 26.2 property definitions; local guides and recipes are explicitly separate.

The resulting 26.2 corpus has 412 records:

| Records | Kind                              |
| ------: | --------------------------------- |
|     389 | Complete definitions              |
|       1 | Inventory catalog                 |
|       9 | Selected source examples          |
|       7 | Local guides                      |
|       6 | Original compiler-checked recipes |

### Read the inventory

Use these MCP arguments:

```json
{ "mode": "read", "id": "oracle:26.2:inventory-catalog", "version": "26.2" }
```

```json
{ "mode": "search", "corpus": "components", "version": "26.2", "query": "interactive grid", "limit": 3 }
```

Read the returned `oracle:26.2:inventory/...` ID and follow `nextOffset` until it is null. Related variant contracts link to their owning selector/component.

Redaction:

- Official definitions containing public `password` or `authorization` property/enum syntax retain those exact bytes; integrity-verified vendor pages alone bypass operation-output secret heuristics.
- Connection data, environment output, diagnostics and objects merely labeled as vendor data retain normal redaction.

Version rules:

- With no explicit version, use the project profile, then the release in the exported MMD, then the latest reviewed profile (26.2). APEX 26.2.1 uses Oracle's 26.2 inventory and MMD `26.2.0+3479`.
- Local `component:` recipes and `pattern:` compositions remain bound to their independently verified 26.1 source. They do not silently become 26.2 contracts.
- An empty search is not proof that a platform feature is absent.

## Inventory, compiler and platform are different scopes

| Scope                                                      | Measured coverage                                                                                                                                                                                | Limit                                                                                                                  |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Official inventory definition bytes                        | 389/389 included and available through MCP                                                                                                                                                       | Specific upstream revision and directory                                                                               |
| Inventory declaration keywords                             | 130 distinct `componentType` values                                                                                                                                                              | Multiple documents may describe one keyword with different variants                                                    |
| Inventory property occurrences                             | 32,187 document/group/name addresses                                                                                                                                                             | Includes repeated variant contexts; not 32,187 unique API features                                                     |
| Inspected compiler MMD                                     | 222 component definition IDs; 136 distinct keywords; 2,561 global property definitions, 2,528 referenced global IDs; 6,071 component/property bindings; 314 groups; 97 property types; 32 events | Separate compiler structure; these counts are not interchangeable with Markdown occurrences                            |
| Compiler-only keyword differences                          | `attributes`, `chart`, `dataProfile`, `groupBy`, `pivot`, `printAttributes` lack a separate inventory declaration document                                                                       | Some are represented within parent definitions; this does not prove missing runtime support                            |
| Local 26.2 recipes                                         | Six files plus generated scaffold compile against actual MMD `26.2.0+3479`                                                                                                                       | Queries/provider calls/security enforcement/import/browser behavior require separate checks                            |
| Theme/component/plugin installation and Builder operations | Outside a complete-inventory claim                                                                                                                                                               | Actual plugins, themes, templates, workspace provisioning, privileges and dependencies need target evidence            |
| Business data, SQL/PLSQL runtime, APIs and administration  | Outside a complete-inventory claim                                                                                                                                                               | Tables, DML, grants, network/OCI/provider configuration, execution semantics and runtime authorization are independent |
| Target deployment and user experience                      | Unverified by this inventory change                                                                                                                                                              | Authorized import and authenticated browser observations remain separate outcomes                                      |

Compiler build:

- The installed compiler has resource directory labels including `26.2.0-11+3480`; its inspected metadata content and default compiler MMD identify `26.2.0+3479`.
- A containing directory name must not be used as the actual source schema build.
- Source metadata stays intact.
- The compiler is Oracle SQLcl, not an independent implementation bundled by the upstream skills.

Upstream skills and examples:

- Oracle's 26.2 repository has compile, deploy, inventory and example-application skills. Generation guidance remains in the 26.1 generation tree.
- The three upstream 26.2 example applications contain 257 source files; APEXREST imports nine selected examples, not all three applications.
- Upstream executable helpers are not copied or run as plugin policy.

## Current Oracle release context

- [Oracle announced APEX 26.2 on 6 October 2026](https://blogs.oracle.com/apex/announcing-oracle-apex-262); availability on a particular cloud/target is a separate fact.
- The [26.2 new-features reference](https://docs.oracle.com/en/database/oracle/apex/26.2/htmrn/new-features.html) describes changes including AI integrations and navigation, workflows, reports, security/data-source options and Universal Theme improvements. Inclusion of an inventory definition does not establish those integrations on an arbitrary target.
- [File-level APEXlang import](https://blogs.oracle.com/apex/introducing-file-level-import-with-apexlang-in-oracle-apex) requires matching 26.2 source/target and SQLcl/ORDS 26.3 prerequisites.
- Oracle documents [deployment-file structure and dependencies](https://docs.oracle.com/en/database/oracle/apex/26.2/apxdc/understanding-apexlang-deployment-files.html) and [source upgrades across releases](https://docs.oracle.com/en/database/oracle/apex/26.2/apxdc/upgrading-apexlang-source-with-new-apex-release.html).
- APEXREST's implemented transport/selection restrictions remain in the [26.2 guide](apex-26.2.md); this library synchronization does not widen them.
- SQLcl version context comes from [Oracle's changelog](https://www.oracle.com/tools/sqlcl/sqlcl-changelog.html).

## Maintenance and verification

Use the bundled [maintainer synchronization skill](../plugins/apexrest-apex/skills/apexrest-oracle-sync/SKILL.md) in the canonical source checkout. It requires no global skill installation or scheduled automation.

### Check upstream

```sh
node scripts/check-oracle-apexlang-upstream.mjs
```

- The checker inspects repository HEAD, not only commits touching 26.2.
- Its ignored `docs/evidence/oracle-upstream/upstream.json` distinguishes full pinned-inventory differences, imported catalog/example changes, licensing and new official version directories.
- `inventory-content-current` may coexist with `new-release-review-required`; it never declares another release supported.
- Other unimported upstream skills/examples remain outside that comparison.

### Refresh the 26.2 source

Review the exact candidate archive/revision/SHA-256. For an authorized 26.2 source refresh:

```sh
node scripts/build-apexlang-references-26.2.mjs ARCHIVE.zip --commit COMMIT --archive-sha256 SHA256
node scripts/build-apexlang-references-26.2.mjs ARCHIVE.zip --check
npm run build
node scripts/sync-repository-plugin.mjs
node scripts/verify-oracle-apexlang-coverage.mjs --archive ARCHIVE.zip
```

- `--check` is read-only and verifies all generated metadata and document bytes.
- A no-op rebuild must stay clean.
- Exact source and license hashes are retained in the lock/snapshot.
- New releases need an explicit profile/compiler/source review; the checker never automatically upgrades an application.
- Local recipe claims remain bound to their actual verification MMD even if a newly inspected example carries a different MMD.

### What the coverage helper checks

The exhaustive helper checks:

- archive/index/search provenance;
- ordinary component/property discovery (`interactive grid`, `reasoningEffort`, `workflow`);
- valid empty unrelated queries;
- every document, all 130 declaration keywords and all 32,187 property occurrences;
- exact-ID discovery and complete paginated reconstruction through the packaged MCP server.

Its ignored `docs/evidence/oracle-inventory-coverage.json` is local retrieval evidence.

Regression tests independently cover integrity failure, cross-release routing, public enum preservation, operation/diagnostic secret redaction, empty/incomplete/misrouted/missing accelerator recovery and synthetic future-release/license/catalog detection. Synthetic fixtures are not evidence that Oracle published a future release.

### What a refresh does not do

A source refresh remains distinct from publication, global plugin installation, database changes, provider setup and native host/browser qualification.

## Related

- [Component catalog](component-catalog.md): search and read the inventory with `corpus:components`.
- [APEX 26.2 partial imports](apex-26.2.md): the implemented transport and selection restrictions.
- [Implementation status](implementation-status.md), [acceptance](acceptance.json) and [next actions](next-actions.md).
