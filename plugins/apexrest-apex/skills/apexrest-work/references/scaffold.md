# Generate native APEX pages

Use `apexrest_project action:scaffold` with `project` and a project-relative JSON `specFile` for supported Oracle APEX 26.1 and 26.2 pages. The host supplies verified SQL, PL/SQL, labels and behavior. The emitter generates native component syntax, navigation and distinct numeric process identifiers. Follow the project's pinned release.

## Optional TypeSafe Jev workflow

Use this route only when `decisionApi.provider` is `typesafe` and `enabled` is true on profile 26.2. Keep SQL, business values, credentials, session URLs and private text out of requests and pictures. Each invocation can incur API costs.

1. When types are unclear, use `apexrest_reference mode:select` with `project` and a public `request`. Set `limit:1` for one component, or increase the limit to identify several types together. For an edit, reuse the ID in `component` and ask only about changed settings. Check for empty results or fallback. Do not count a supplied component as a prediction.
2. With bindings ready, go straight to `apexrest_project action:scaffold` with `specFile` plus inline `design` or a project-relative `designFile`. Use one of these inputs per call. Batch up to ten targets. Each request can choose settings and an allowed view in one call. Do not call select again for decisions covered by the design. On a follow-up, set `design.expectedRevision` to the last `sourceDigest` from the rendered spec. A stale revision requires a fresh inspection.
3. Reuse the exact returned `appliedSpec` for the next edit. Choose `region:id`, `item:NAME`, `button:id` or `facet:ITEM`. Omit `allow` to keep a component fixed. Never omit required bindings. A plain two-column classic report without links, paging overrides or formatting can switch between two or more of `chart`, `cards`, `classicReport` and `interactiveReport`. Charts require a numeric second column.
   To switch a generated chart, gallery or report after a screenshot, keep the latest `appliedSpec` as `specFile` and add the original plain `bindingsFile` at the top of the design document. Set `allow` only on intended switches. APEXREST verifies that the bindings reproduce the existing region exactly. Preserve any extra behavior by editing locally if this check fails.
4. With assets installed, add `preview:check` to scaffold, `preview:start` to serve the checked pages, or `preview:review` to include the screenshot inbox. Compare `preview.applicationRevision` with `sourceDigest`, inspect status and counts and use `preview.pages`. A failed preview after a successful write calls for preview alone. Never repeat a committed scaffold to get the preview.
   When screenshot review is requested and `allowScreenshots` is true, open the rendered page, crop the component and inspect for private data. Save a reviewed project-relative PNG or JPEG with each side 280–1568 pixels. For a browser without file access open `preview.screenshotInbox.url`, or request a new inbox via `apexrest_preview action:start screenshotInbox:true`. Choose files or fill **Browser host input** with a JSON array of base64 screenshots, check thumbnails and save locally. The one-use link expires after ten minutes. Keep it private.
5. On each change, submit the new public request and optional `screenshot` path for the target. For other source use read-only select with the same fields, then edit locally. Compare `review.observed`, `checks` and proposed `settings`. Verify unclear properties in source or open the control. Check the changed pages again. A visual inference cannot confirm an Oracle import or authorize deployment.

When the user wants to inspect several layouts before writing, use `preview:draft` on profile 26.2. With image sharing enabled, `preview:draft-review` also opens the local inbox. Both modes use a new isolated SQLite server. Omit `env`. Check `status:draft`, `sourceChanged:false`, `preview.status:checked` and `preview.applicationRevision` equal to `draftRevision`. Inspect the new page URLs. Do not validate, sync or deploy the temporary folder.

- Use `draftSpec` as `specFile` for each subsequent draft. Set `design.expectedRevision` to `baseRevision`. A stale draft requires fresh inspection. Keep drafts and all application data private.
- To write the last checked version, use its `draftSpec` with `preview:start` and omit both design inputs. This requires no additional Jev call. Confirm `sourceDigest` equals the last `draftRevision`. If a final visual edit is still needed, pass its `design` on this write and check the new revision instead.
- Each draft uses fresh seed data. No interactive form edits carry over. A successful successor retires its previous draft in the same MCP session. To stop a specific draft use `apexrest_preview action:stop` with its `port`. Only a journaled project write can feed the normal delivery workflow.

Use `limit:1` for a single recommended component. For an entire screen omit `component` and use a larger limit to distinguish `review.visible` from the desired `results`. Reuse an approved screenshot path with distinct public `visualHint` descriptions to tune several controls from one image. `selection.estimatedCostUsd` uses the model's list price for the reported input usage.

Use `{"version":1,"targets":[{"page":7,"target":"item:P7_NOTES","request":"Add two visible lines."}]}` with the prior `appliedSpec` as `specFile`. The renderer applies `adjustments` to known local values only. If a value is missing, ambiguous or out of range, supply an explicit in-range value. For several changes in one sentence, use a shared `request` with distinct public `subject` values. For example, `{"version":1,"request":"Show 8 shipments and 27 subscriptions per page.","targets":[{"page":15,"target":"region:shipping","subject":"shipments"},{"page":16,"target":"region:plans","subject":"subscriptions"}]}`. Keep local IDs out of the public subjects.

Example design file for a bound chart and an existing text area:

```json
{
  "version": 1,
  "targets": [
    {"page": 11, "target": "region:totals", "request": "Use a donut chart"},
    {"page": 12, "target": "item:P12_NOTES", "request": "Show 7 rows and keep the width"}
  ]
}
```

Tunable settings include chart type, card columns, report page size, map height, time visibility, field dimensions, primary button style and categorical facet type. On a textarea target set `dimension:"height"` to change only the visible lines or `dimension:"width"` to change only the character width. Omit it for a compound resize. Jev selects relative operations. APEXREST uses saved values for the arithmetic. A failed required decision stops the batch. Resolve the specific ambiguity before trying again.

For APEX 26.2.1, use profile `26.2` and the exported `26.2.0+3479` MMD. Match each SQL alias to the region's mapping, set `itemsToSubmit` on each filtered query, and confirm the page number and alias are free. Use `navigation:false` when only a page may be added. In the JSON spec, keep the actual `timestamp` type. The writer emits the 26.2 interactive report's `date` code and preserves the SQL and format mask. A classic report has no column `source.dataType`.

For first-pass measurements, keep each untouched generated page and its digest, disable validation reuse and prewarming, and plan the exact files once. Inspect the selected scope, backup and compiler result before apply. Count a repaired or retried page separately. Verify server readback and the absence of changes to unselected pages.

Read the necessary metadata once, or use the verified schema supplied by the task. When Decisions is enabled, call `apexrest_reference mode:select` once with a concise UI-only request covering the components. Read this guide, write one complete specification and materialize it in one call. Shared query strings and repeated columns can be assembled programmatically in a project-local script.

```json
{
  "applicationName": "Task Desk",
  "pages": [
    {
      "id": 10,
      "name": "Tasks",
      "regions": [
        {
          "id": "tasks",
          "type": "interactiveReport",
          "name": "Tasks",
          "sql": "select task_id, title, status from TASKS order by task_id",
          "columns": [
            {
              "name": "TASK_ID",
              "heading": "ID",
              "dataType": "number",
              "link": { "page": 11, "items": { "P11_ID": "#TASK_ID#" }, "clearCache": [11] }
            },
            { "name": "TITLE", "heading": "Title", "dataType": "varchar2" },
            { "name": "STATUS", "heading": "Status", "dataType": "varchar2" }
          ],
          "emptyMessage": "No tasks match this selection."
        }
      ],
      "buttons": [
        {
          "id": "new-task",
          "label": "New Task",
          "region": "tasks",
          "target": { "page": 11, "clearCache": [11] }
        }
      ]
    },
    {
      "id": 70,
      "name": "Activity",
      "regions": [
        {
          "id": "activity",
          "type": "calendar",
          "name": "Task activity",
          "sql": "select task_id, title, start_date from TASKS",
          "displayColumn": "TITLE",
          "startDateColumn": "START_DATE",
          "keyColumn": "TASK_ID",
          "link": { "page": 11, "items": { "P11_ID": "&TASK_ID." }, "clearCache": [11] }
        }
      ]
    }
  ]
}
```

The example expects an existing `TASKS` object and an authored editor on page 11. Supply their verified contracts or adapt the SQL and target together. Query aliases in column mappings are uppercase. Spec report types are `varchar2`, `number`, `date` or `timestamp`; the emitter supplies the release-specific native representation. The first report column is emitted as an accessible row header, so choose a useful row label or identifier.

## Regions

Every region has `type`, `name` and optional stable `id`. Generated IDs are `r1`, `r2` and so on. Query regions accept `sql` and optional `itemsToSubmit`, an array of full page item names.

| Type                                 | Fields                                                                                                                                                                                 |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `interactiveReport`, `classicReport` | `sql`, `columns` with `name`, `heading`, `dataType` and optional `formatMask`, `link`, `linkText`. Optional `emptyMessage`. Interactive reports also accept a region `link`.           |
| `cards`                              | `sql`, `titleColumn`, `bodyColumn`, optional `keyColumn` and `link`.                                                                                                                   |
| `barChart`                           | `sql`, `labelColumn`, `valueColumn`, `xTitle`, `yTitle`.                                                                                                                               |
| `chart`                              | `chartType` of `bar`, `line`, `pie` or `donut`, and `series` with `name`, `sql`, `labelColumn`, `valueColumn`, optional `id`, `itemsToSubmit` and `link`. Optional `xTitle`, `yTitle`. |
| `calendar`                           | `sql`, `displayColumn`, `startDateColumn`, optional `endDateColumn`, `keyColumn`, `showTime`, `initialDate` and `link`. Linked calendars need the query's key column.                  |
| `staticContent`                      | Optional `html` for authored information or a container with native items.                                                                                                             |
| `form`                               | `sql` for a native read-only query form, or `table` with optional `edit` for native DML; items with `sourceColumn`.                                                                    |
| `interactiveGrid`                    | `table`, `columns` with `name`, `dataType` and optional `heading`, `primaryKey`, `hidden`, `queryOnly`, `masterColumn`; optional `edit` and `master` (master grid id on the page).     |
| `facetedSearch`                      | `filteredRegion` (a `classicReport` or `cards` id) and `facets` with full `item`, `type` (`search`, `checkboxGroup`, `radioGroup`), `label` and `columns`.                             |

Targets have `page`, optional `items` mapping full target item names to values, and optional `clearCache` page IDs. Use the native substitution for the component, such as `#TASK_ID#` in a report column and `&TASK_ID.` in a calendar. The emitter creates structured links. Supply `initialDate` when the task specifies a calendar date. Its JavaScript retains the preview's local-coverage diagnostic.

### Filtered dashboard recipe

A filter item in a `staticContent` region, `cards` and a `line` chart whose queries read the item, every query listing it in `itemsToSubmit`, and one `refreshes` entry `{ "items": ["P30_STATUS"], "regions": ["status-cards", "signups"] }`. The emitter generates the select list, both regions and the change dynamic action that refreshes them. It was verified on APEX 26.2.0 (`specs/dashboard.json` shape: 3 regions, 1 item, 1 dynamic action).

### Write contract and CRUD recipes

`edit` is `{ "operations": ["add","update","delete"], "rowVersionColumn"?: "ROW_VERSION" }`:

- Concurrency: lost updates are checked by the row version column, or by APEX row values when it is omitted. APEX only compares the row version; the table must increment it on every update (for example, a `before update` trigger).
- Authorization: an editable form or grid needs `authorizationScheme` on the region or page.
- Transaction: native DML runs in the page submit transaction, so an error rolls the request back.

The recipes:

- **Report with modal create/edit.** Two pages:
  - Report page: an `interactiveReport` with a column `link` to the dialog page (`items: { "P41_ID": "#ID#" }`) and `refreshOnDialogClose: true`, plus a `redirectToPage` button for create.
  - Dialog page: `mode: "modalDialog"` with an editable `form` and one `primaryKey` item. The emitter adds Cancel, Delete, Apply Changes and Create with native database actions, form processing, and close-dialog.
- **Editable grid.** An `interactiveGrid` with `edit` and one `primaryKey` column; the emitter adds the grid row processing.
- **Master–detail.** Two grids: the detail sets `master` and a `masterColumn` on its foreign-key column.
- **Faceted search.** A `facetedSearch` over a `classicReport` whose columns include every facet column.

Dialog pages stay out of the navigation menu unless `navigation: true`. All four were verified on APEX 26.2.0: compiler, import and dictionary readback.

## Items and server behavior

Pages have `id`, `name`, optional `alias` and `navigation` (default true), plus regions and the optional arrays below. Editors can set `navigation:false` and expose links from their report pages.

| Array         | Fields                                                                                                                                                                                                                                                                                                                                   |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `items`       | `name`, `region`, `type` of `selectList`, `datePicker`, `numberField`, `textField`, `textarea`, `hidden` or `displayOnly`. Optional `label`, `required`, `defaultValue`, `formatMask`. Select lists require `lov`, either `[{label,value}]` or `{sql}`. Native form items also use `sourceColumn`, optional `dataType` and `primaryKey`. |
| `buttons`     | `id`, `label`, `region`. A `target` redirects to its page. A submit button may explicitly set `action:submitPage`. Optional `confirmation` supplies `message` and a native `style`.                                                                                                                                                      |
| `processes`   | `id`, authored `plsql`, optional `point`, `sequence`, `button`, `successMessage`. Points are `beforeHeader`, `afterSubmit`, `processing` or `ajaxCallback`. Use `button` to restrict a submit process to that button.                                                                                                                    |
| `validations` | `id`, Boolean function body in `plsql`, `errorMessage`, optional associated `item` and submit `button`.                                                                                                                                                                                                                                  |
| `branches`    | `id`, `target`, optional submit `button`. Branches run after processing.                                                                                                                                                                                                                                                                 |
| `refreshes`   | Triggering `items` and affected region IDs in `regions`. Every affected query or chart series must include these item names in `itemsToSubmit`.                                                                                                                                                                                          |

Use `staticContent` containers with native items and authored PL/SQL processes for collection- or API-backed editing. A `form` with `sql` initializes a read-only query row; a `form` with `table` and `edit` writes it through native DML.

Top-level `applicationProcesses` hold session initialization with `id`, `plsql` and optional `point` (default `beforeHeader`). Initialize each absent collection independently so recovery preserves members already present. Reserve truncation for an explicit reset. Supply the actual server validation, mutation, reset and redirect logic required by the task. An item's `required` flag supplements business validation on the server.

Prefer one complete PL/SQL block per Execute Code process. Enclose adjacent complete blocks in an explicit outer `begin ... end;` so the supplied source also forms one standalone Oracle parse unit. Keep local declarations and exception handlers inside their original blocks.

The emitter allocates process mappings and protects hidden items. Name each form item with its full page prefix, such as `P11_ID`. Keep record existence, uniqueness and other business rules in host-authored SQL/PLSQL; native DML regions use their `edit` contract for optimistic locking.

For a Number Field's server value, use `apex_session_state.get_number('P10_AMOUNT')`, which uses the item's format mask. Convert other numeric text with Oracle `to_number` and a matching format/NLS contract. JavaScript uses `apex.locale.toNumber`. See [Oracle's numeric item contract](https://docs.oracle.com/en/database/oracle/apex/26.1/apxdc/working-data-values-numbers.html).

Pages and their components accept optional `authorizationScheme`, `buildOption` and `condition`. Conditions support `always`, `never`, `userIsAuthenticated`, `userIsPublicUser`, `itemIsNull`/`itemIsNotNull` with `item`, `item=value`/`item!=value` with `item` and `value`, `request=Value`/`request!=Value` with `value`, or `expression` with `plsqlExpression`.

## Materialize and verify

```text
apexrest_project action:scaffold project:/abs/project specFile:application-spec.json
```

The operation returns generated files and staged before/after source. Regeneration checks ownership and hashes. Resolve a human-edited page through normal source editing before replacing its generated structure. The emitter uses the starter's metadata, theme, authentication and existing navigation.

Run `apexrest_preview action:check` for requested local control. Validate the complete application once with `apexrest_apex_validate`, or continue to `apexrest_ship mode:apply` when the task includes deployment. Fix actionable diagnostics and repeat the necessary step. Source-only benchmark instructions assign deployment to the operator. Preview identifies JavaScript and native APEX features requiring host-browser observation. Treat `notAppliedLocally` as a coverage limit: preserve required native behavior and record browser behavior as unobserved until requested and performed.

For independently requested server observations, an exact `env` can return a target-bound `readback.sqlFile` on the supported release. After import the operator can execute that private script with the authorized saved connection and compare its metadata/query observations to the task. The release-specific observation helper supplies its compatibility checks.

## Entity contracts

A reviewed, reusable data binding for page recipes lives in `entities/<id>.json` next to `apexrest.json` (JSON schema `entity-contract` in `resources/schemas`). It holds `schemaVersion: 1`, `id` (the file name), `label`, `pluralLabel`, `read` (`{sql}` or `{table, owner?}`), the ordered `key`, typed and labelled `fields` (`type` `varchar2`/`number`/`date`/`timestamp`, `required`, `readOnly`, `maxLength`, `formatMask`, `lov` `{shared}` or `{values}`), `authorization` (`read`: `{scheme}` or `{public: true}`; `write`: `{scheme}`), and optional `write` (`table`, `operations`, `lostUpdate` `{rowVersion}` or `"rowValues"`). Nothing is inferred from table names; SQL is reviewed text and never run by the contract.

`apexrest_project action:entities` lists the contracts with their digest and diagnostics (duplicate fields, invalid keys, incomplete write contracts). Fix diagnostics before generating from a contract.

`apexrest_project action:entity_check entity:"customer"` validates one contract offline: structure, shared LOVs in the sources, and the list of `assumptions` it cannot verify (no database call). Add `env` (DEV/QA/TEST) to compare the referenced tables' columns, types, lengths and primary key with the target through the metadata service; diagnostics such as `ENTITY_COLUMN_MISSING`, `ENTITY_TYPE_CHANGED` or `ENTITY_KEY_CHANGED` never rewrite the contract. A connected result is bound to the contract `digest` and the `target`; pass `expectedDigest` to refuse a contract changed since review.

## Pages from a recipe and an entity

For a repeatable page, send a compact request instead of a full specification: `apexrest_project action:recipe request:{"recipe":"report-form","entity":"customer","pages":{"report":30,"form":31}}` (an interactive report with an editable modal form, or a read-only form when the contract has no `write`), or `{"recipe":"filtered-dashboard","entity":"customer","pages":{"dashboard":40}}` (a static LOV filter driving cards and a count chart, or a shared LOV on 26.2 when selected explicitly with `overrides.filter`). `overrides` accepts only `reportTitle`, `formTitle`, `columns`, `emptyMessage`, `createLabel` (report-form) or `title`, `filter`, `cardTitle`, `cardBody` (dashboard). Pass `entityDigest` to bind the request to the contract you reviewed. The request expands deterministically into a scaffold specification (returned as `spec`) and runs through the normal scaffold. Contracts with diagnostics are refused. On a pinned 26.2 project a writable non-key field with `lov: {shared: "STATUS"}` generates a select list linked to the existing component. Confirm its identity and digest in `dependencies`. Keys and read-only items retain their source semantics. Anything a recipe does not cover uses the full specification.

### Reviewed contracts and dependencies

Version 1 keeps the original schema and digest. Use `schemaVersion: 2` for `keyGeneration: {"ID":"database"}` (or `"user"` or `"unknown"`), `presentation: {"order":["NAME"],"labels":{"NAME":"Full name"}}` and ordered relationships. An orders contract can declare `{"id":"customer","target":"customer","direction":"many-to-one","pairs":[{"local":"CUSTOMER_ID","remote":"ID"}],"nullable":false}` in `relationships`. Bind an optional `targetDigest` after review. Authorization, key policy and lost-update protection are reviewed per entity. A hidden key is never evidence for a new v2 insert policy.

Run `apexrest project recipe --project . --dry-run --request '{"recipe":"report-form","version":"1.0.0","entity":"customer","pages":{"report":30,"form":31},"overrides":{"sharedLovs":{"STATUS":{"displayExtraValues":false}}}}' --json`. MCP takes the same object in `apexrest_project` with `action:"recipe",dryRun:true,request:{...}`. Check the resolved descriptor, read set and pages. Pass the returned `planDigest` as `request.expectedPlanDigest` and omit dryRun to write. Each `sharedLovs` override accepts a reviewed file `digest`, `nullable`, `nullDisplay` and `displayExtraValues`. A changed, missing, ambiguous or incompatible definition blocks generation. Existing static values and scaffold SQL lists remain supported. Run compiler validation separately.

### Dictionary drafts

Use `apexrest project author --env dev --request '{"version":1,"kind":"draft","destination":"crm","tables":[{"id":"customer","name":"CUSTOMERS","read":{"scheme":"crm-reader"},"write":null}]}' --json` or `apexrest_project` with `action:"author"`, the explicit env and the same request object. This reads dictionary rows only. A draft is a private snapshot under `.apexrest/entity-drafts/`. Check the unresolved list, field types, ordered keys, labels and source. Use `write:null` only for an explicitly reviewed read-only entity. For writes supply `write:{scheme,operations,lostUpdate}` and reviewed `keyGeneration` for inserts. Character scalars map to varchar2, NUMBER/INTEGER/FLOAT to number, DATE to date and plain TIMESTAMP to timestamp. Time zones, LOBs and unrecognized types stay unresolved. Review each FK under `links` by constraint name with `{id,target,nullable}` or explicitly omit it with null.

For read-only map data the draft accepts `spatial` keyed by column, with `oracleType:"MDSYS.SDO_GEOMETRY"`, `srid:4326`, a reviewed `shape` of `point` or `polygon`, and the actual `nullable` flag. The dictionary verifies type owner and nullability. Shape and SRID require a separate decision and remain unverified at row level.

Parsing-schema scope is the default. Only for explicit cross-schema requests select `mode:"selected"` and give an exact `owner` on every table. The user must review application read rights separately before setting `privilegesReviewed:true`. A visible object does not establish those rights. Cross-owner writes remain unsupported.

To finalize one reviewed entity, repeat the exact selection and decisions with `kind:"finalize"`, `entity`, `expectedDraftDigest`, `expectedTargetDigest` and `expectedDestinationDigest` (null for a new file). The adapter verifies fresh metadata. Finalize referenced parents first. Changed existing contracts need an explicit merge to preserve reviewed SQL, labels and authorization.
