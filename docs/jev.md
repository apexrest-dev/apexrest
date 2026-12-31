# Choose and tune APEX components with Jev

APEXREST 3.2 can use TypeSafe Jev to choose native Oracle APEX 26.2 components, set their display properties and compare a rendered screen with a requested change. The host still supplies the data bindings and behavior. Jev selects from a list of supported choices. The local renderer writes APEXlang, and the normal compiler and deployment checks still apply.

## Enable one project

In `apexrest.json`, add the following field. Omit `envFile` if the plugin process already receives `TYPESAFE_API_KEY`. The project file must never contain a key value.

```json
{
  "decisionApi": {
    "provider": "typesafe",
    "enabled": true,
    "envFile": ".env.typesafe.local",
    "timeoutMs": 3000,
    "allowScreenshots": false
  }
}
```

Keep the optional ENV file inside this project, private, Git-ignored and untracked. Its only required entry is `TYPESAFE_API_KEY`. The process environment takes precedence. Selection and image sharing are separate opt-ins. The machine-wide Decisions setting continues to use its original provider. A TypeSafe project pins [Jev 1.16.0](https://docs.typesafe.ai/models) and the [System One endpoint](https://docs.typesafe.ai/api/system-one). There is no cross-provider fallback.

Only send public UI requirements and reviewed, cropped screenshots. Keep SQL, business values, URLs with session identifiers, private page text, keys, passwords and customer information out of those inputs. The provider receives the supplied request text, closed questions and any approved images. Local binding names, application files, connection details, local paths and screenshot filenames stay local. The image parser drops common metadata, but cannot redact visible text or detect hidden information in pixel data. TypeSafe describes its [image and Box API](https://docs.typesafe.ai/images) as experimental.

## Choose a component or change its settings

```sh
apexrest docs select --project /abs/app --request "Plot monthly revenue as a connected line" --limit 1 --json
apexrest docs select --project /abs/app --component textarea --request "Use 7 lines and a width of 37 characters" --json
```

In MCP use `apexrest_reference` with `mode: "select"`, absolute `project`, `request` and optional `limit`, `component` or `screenshot`. Selection is read-only. With `limit: 1` the tool asks for a main component and applicable display settings. Larger limits also ask which additional components the user explicitly requested. For a known control pass its name or returned contract ID on every edit. This skips broad selection and asks only the relevant property questions. Results identify a supplied or model-selected type separately. A supplied type contributes no classification evidence.

The catalog checks each selected ID against the local 26.2 Oracle inventory. These controls have configurable display settings.

| Component | Settings |
| --- | --- |
| `chart` | `chartType` for bar, line, pie or donut |
| `cards` | `gridColumns` from 2 to 5 |
| `classicReport`, `interactiveReport` | `rowsPerPage` from 1 to 100 |
| `calendar`, `datePicker` | `showTime` |
| `textarea` | `height` from 2 to 20 lines and `width` from 5 to 120 characters |
| `textField`, `numberField` | `width` from 5 to 120 characters |
| `button` | `hot` for primary or secondary styling |
| `map` | `mapHeight` from 200 to 900 pixels |
| `facetedSearch` | `facetType` for checkbox or radio groups on a categorical facet |

The other selectable types are `interactiveGrid`, `form`, `staticContent`, `tree`, `selectList`, `displayOnly`, `switch`, `checkboxGroup` and `radioGroup`. Read their local contracts and set behavior explicitly. Numeric questions use presets and a bounded list of integers present in the request. An unspecified control can stay unchanged. These limits apply to Jev-assisted settings, not all Oracle options.

For fields with an explicit character width, the 26.2 renderer uses the native above-label template. Floating labels normally stretch to fill the row. A character count is a sizing hint. The final pixel width also depends on the active theme and viewport.

For an edit such as “Double the visible lines and add four characters to the width”, Jev identifies the operations. Read-only selection returns `adjustments` for relative changes and `settings` for explicit values. During generation APEXREST computes relative values from the supplied local spec. A text area with 9 lines and a width of 37 becomes 18 lines by 41 characters. A screenshot cannot supply the starting value. Missing values, fractional results and values outside the supported range block the batch. Keep requests short. The numeric choices can include up to eight distinct integers, with up to four amounts for addition or subtraction. Relative edits also support doubling, halving and small number words in English and Ukrainian.

## Render several targets in one call

Use [scaffold JSON](../schemas/scaffold.schema.json) for the actual bindings. For example, save this as `bindings.json` in an offline 26.2 blank starter with page 11 free.

```json
{
  "pages": [{
    "id": 11,
    "name": "Orders",
    "regions": [{
      "id": "volume",
      "name": "Orders by month",
      "type": "classicReport",
      "sql": "select 'Jan' label, 10 amount from dual union all select 'Feb', 16 from dual",
      "columns": [
        {"name": "LABEL", "heading": "Month", "dataType": "varchar2"},
        {"name": "AMOUNT", "heading": "Orders", "dataType": "number"}
      ]
    }]
  }]
}
```

Put the UI requests in a separate [design file](../schemas/jev-design.schema.json), for example `design.json`. A single batch can address up to ten targets across pages. Use a separate target for each control, even when two controls share a type.

```json
{
  "version": 1,
  "targets": [{
    "page": 11,
    "target": "region:volume",
    "request": "Connect the monthly order counts with a single line.",
    "allow": ["chart", "cards", "classicReport", "interactiveReport"]
  }]
}
```

```sh
apexrest project scaffold --project /abs/app --spec-file bindings.json --design-file design.json --json
```

The MCP equivalent is `apexrest_project` with `action: "scaffold"`, `project`, `specFile` and `designFile`. The target must identify exactly one `region:id`, `item:NAME`, `button:id` or `facet:ITEM` in the supplied spec. Existing types are fixed by default. Only an explicit `allow` list of two to four compatible views can switch an unformatted two-column classic report without links, paging overrides or dialog refresh behavior. The first column is the label. Charts require a numeric second column. Switching never supplies or changes SQL. Preserve authentication, authorization, conditions, IDs and related behaviors in the approved spec.

The [parallel question pattern](https://docs.typesafe.ai/patterns/fan-out) puts view and setting decisions in one POST. The local code uses only settings for the chosen type. It validates the complete result before writing through the existing source journal. The result includes `choices`, `selection`, `sourceDigest` and `appliedSpec`, a project-relative path to the exact staged specification. Retain the staged spec for the next edit. Regenerating a page requires scaffold ownership and unchanged local sources. For other pages, use the read-only selection followed by the normal scoped editing workflow.

In a compact MCP response, use `appliedSpec` and `sourceDigest` directly. The summary includes the applied settings, observations and comparison checks when they fit. If only `choicesCount` is present or you need the full probabilities and advice, use `apexrest_artifact_read` with `output.artifactId`. Never repeat a completed generation to retrieve details.

### Send a change directly

For a quick edit, pass the same object as `design` in `apexrest_project` or as JSON in `--design`. This avoids creating a new file for each instruction. Use just one of `design` and `designFile`. Both accept up to ten targets and 32 KiB. Only use inline input for public prompts when the command or tool history may be retained.

For example, after generating the line chart above, send the following MCP arguments. Replace the three placeholders with the absolute project directory, the last `appliedSpec` and the last `sourceDigest`. The optional `expectedRevision` belongs inside the design. Supply it when editing a known render. A stale revision stops the call before Jev receives any input. The digest stays local.

```json
{
  "action": "scaffold",
  "project": "/absolute/project",
  "specFile": "<appliedSpec>",
  "design": {
    "version": 1,
    "expectedRevision": "<sourceDigest>",
    "targets": [
      { "page": 11, "target": "region:volume", "request": "Use vertical bars." }
    ]
  },
  "preview": "start"
}
```

If a previous change has already been applied, inspect the latest spec and render before issuing a new request. An explicit revision check also works inside a design file.

### One request for several controls

When a user describes several changes together, put one `request` at the top level and supply a distinct public `subject` for each target. The subject identifies the relevant part of a sentence. A `visualHint` can separately identify a control in an image. Use only subjects and hints that can be shared with TypeSafe. Keep the actual IDs inside `target`. Each target must be present in the spec. The example assumes two existing reports.

```json
{
  "version": 1,
  "request": "Show 8 rows per page for shipments and 27 for subscriptions.",
  "targets": [
    { "page": 15, "target": "region:shipments", "subject": "shipments" },
    { "page": 16, "target": "region:subscriptions", "subject": "subscriptions" }
  ]
}
```

Use either one shared request with subjects or an individual request per target. Include only controls that should change. For an edit, carry the previous `appliedSpec` forward as `specFile`. The next call can address a subset of its components. A weak decision on one dimension of a relative resize stops the whole write.

When a request concerns a single textarea dimension, set `dimension` on the target to `height` (visible lines) or `width` (characters). This sends just one setting question and locks the other dimension locally. Omit `dimension` for a combined resize. For relative changes to a multiline input without this constraint, a separate question in the same API call identifies which dimensions to change. The plugin applies only the operations in that scope. It requires a confident operation or total for every selected dimension.

```json
{
  "version": 1,
  "targets": [
    { "page": 18, "target": "item:P18_NOTES", "dimension": "height", "request": "Double the visible lines. Keep the width." }
  ]
}
```

### Switch an existing chart, gallery or report

Keep the original plain two-column `bindings.json` alongside the latest `appliedSpec`. To reconsider a generated view after inspecting its screenshot, set `specFile` to the latest `appliedSpec` and add `bindingsFile` to the new design document. List only acceptable alternatives in `allow`. The following example changes the view in the Orders example.

```json
{
  "version": 1,
  "bindingsFile": "bindings.json",
  "targets": [{
    "page": 11,
    "target": "region:volume",
    "request": "Use a gallery with three cards per row.",
    "allow": ["chart", "cards"],
    "screenshot": "shots/orders.jpg"
  }]
}
```

APEXREST first reconstructs the existing view from the original bindings and its current display values. This must reproduce the complete region in the supplied spec, including its query, submitted items, access rules, columns and any series. Extra behavior, changed bindings or a manually edited page block the switch. The renderer reuses the approved query and keeps changes to unrelated controls. The original bindings and the latest spec stay local. Keep `allow` and `bindingsFile` out of fixed-component edits.

### Start a preview in the same call

When local preview assets are already installed, add `preview: "check"` to the scaffold call for a SQLite preview check. Use `"start"` to serve the checked UI on loopback or `"review"` to open a one-use screenshot inbox as well. Review requires both opt-ins. This step uses installed assets only and cannot switch a connected Oracle preview into SQLite mode.

```sh
apexrest project scaffold --project /abs/app --spec-file bindings.json --design-file design.json --preview review --json
```

The CLI stays in the foreground while serving. Use a second terminal for `apexrest preview stop --project /abs/app --json`. In MCP the same server can remain open across edits. Inspect `preview.status`, `counts` and `applicationRevision`. The revision must match `sourceDigest`. The check covers all pages when the scope is uncertain, including changes to shared navigation. An exact page-only manifest narrows it to the changed pages. On a successful start, `preview.pages` lists relevant page URLs, `preview.reused` indicates server reuse and `preview.screenshotInbox.url` is available in review mode. Keep this temporary capability private. It is omitted from archived responses.

When `preview: "review"` starts a fresh server, the local developer toolbar is hidden so that it cannot obscure fields in the screenshot. Reusing an existing server preserves its toolbar setting. Collapse the toolbar before capturing the screen if it covers the controls.

The preview runs **after** the source commit. If the check reports findings, missing assets or a stale revision, retain the written files. Correct the issue and repeat only the preview on the current revision. Browser inspection, SQLcl validation and Oracle import each require separate evidence.

### Try several layouts before writing

On a 26.2 project with local preview assets, use `preview: "draft"` to see a generated screen without changing the configured application. Use `"draft-review"` for the same preview with the one-use local screenshot inbox. The latter requires the two TypeSafe opt-ins. The draft itself works offline when you omit both design inputs. A draft cannot take an `env`.

```sh
apexrest project scaffold --project /abs/app --spec-file bindings.json --design-file design.json --preview draft-review --json
```

The result has `status: "draft"` and `sourceChanged: false`. Check `preview.status` and `preview.counts`. Verify that `preview.applicationRevision` equals `draftRevision` before opening a page. Each draft gets a new loopback URL and a fresh in-memory SQLite database. The application source, scaffold ownership file and deployment revision remain unchanged.

1. Reuse the returned `draftSpec` as `specFile`. Keep `preview: "draft"` or `"draft-review"` while iterating. Pass the new public instructions and reviewed images in `design`. If using `design.expectedRevision`, set it to `baseRevision`. This is the application's revision on disk. The spec filename separately binds the displayed draft and its inputs.
2. To write the last checked draft, pass its `draftSpec` as `specFile` in a normal scaffold call with `preview: "start"`. Omit `design` and `designFile`. This makes no further provider call. The plugin regenerates the spec through the regular source journal. Compare the returned `sourceDigest` with the last `draftRevision`. The usual compiler and deployment workflow is still required.
3. If the next change is already the final one, use the same `draftSpec` with the new `design` and `preview: "start"`. This writes the revised version directly and checks the saved files. Use the resulting `appliedSpec` and `sourceDigest` for subsequent changes.

Drafts retain private local files in `.apexrest/drafts`. Keep this directory out of version control. Avoid editing or renaming a saved draft. Changed inputs, a modified preview tree or changed project sources can invalidate it. If that happens, inspect the current sources and make a fresh draft. A successful successor in the same MCP session retires its previous draft server. To close a specific CLI preview use `apexrest preview stop --project /abs/app --port 12345 --json` with the returned `preview.port`. Stopping a server preserves the draft files.

The copy contains the application tree, excluding local preview state. Use standard scaffolding for applications above 2,048 files or 32 MiB. Keep credentials and unrelated files outside the application source. Drafts reject symbolic links, private paths and hard-linked inputs. In-memory previews use local seed data. Changes to forms and database state inside a preview do not carry over to another draft.

## Compare the UI and refine it

1. If the combined call already checked the current revision, inspect its diagnostics. Otherwise run `apexrest_preview action:check` with the changed page IDs and `expectedRevision` set to `sourceDigest`. Check all pages for a new app or uncertain scope.
2. Start the local preview if needed. Open the returned page URL in the host browser. When the task permits image sharing, set `allowScreenshots` to `true` in this project. Crop to the component, inspect the pixels and save a PNG or JPEG under the project. Open a hidden control first when its state matters.
3. For an optional browser-to-project transfer, use `apexrest preview start --project /abs/app --screenshot-inbox --json` or `apexrest_preview action:start screenshotInbox:true`. Open `screenshotInbox.url` in a separate browser tab. Choose reviewed images or fill **Browser host input** with a JSON array of base64 screenshots. Verify the thumbnails before saving. The page returns relative paths under `.apexrest/preview/screenshots`. It uses a separate loopback origin, closes after one save or ten minutes, and makes no provider request. Stop the preview when finished. Local screenshots persist until removed.
4. For advice only, run the command below. For an edit, reuse the previous `appliedSpec` as `specFile` with a new design file. Remove `allow` when keeping the component. Use the actual screenshot path in place of `shots/orders.jpg`.
   For several controls on one screen, reuse the same `screenshot` path. Optionally add a short public `visualHint` such as `"Bottom field labelled Notes"` to each target. Each hint locates one control. Unique page IDs, application labels, or filenames are never inferred from the image. Keep the requested change in `request`.
5. Check the resulting revision and capture the changed view again. Confirm uncertain properties in the rendered control, APEXlang or server metadata. The preview simulates rendering. Use the ordinary [deployment workflow](deployment-safety.md) for an authorized target and verify its browser separately when requested.

```sh
apexrest docs select --project /abs/app --component chart --request "Use vertical bars" --screenshot shots/orders.jpg --json
```

```json
{
  "version": 1,
  "targets": [{
    "page": 11,
    "target": "region:volume",
    "request": "Replace the line with vertical bars.",
    "screenshot": "shots/orders.jpg"
  }]
}
```

The image must be an ordinary project-local PNG or JPEG up to 4 MiB. Both dimensions must be 280–1568 pixels. The batch limit is 12 MiB and 8 megapixels. The client sends binary multipart data, refers to each distinct screenshot path once per design and rejects missing, stale or unsafe image inputs. The host controls the browser. The plugin neither installs a browser nor captures a desktop automatically.

## Interpret the result

In a persistent host process, a direct Jev connection can remain idle for up to 60 seconds between edits. The provider can close the connection sooner. The first call can take longer. Proxy environments keep the existing fetch transport. A failed POST is never retried automatically.

On a rejected scaffold decision, inspect the diagnostic code and the available `jevReason`, `jevStatus` and `jevApiDurationMs` fields. If the provider returned valid counters, `jevInputTokens` and `jevOutputTokens` remain available even when uncertainty or a late source change prevented the write. Use `estimatedCostUsd` only when present. A timeout without counters does not establish zero cost.

When a single decision caused an uncertain result, `jevParameter` identifies the question and `jevProbability` and `jevConfidence` report its scores. These scores describe a model response. They are separate from measured accuracy. For a known chart with a screenshot, specify the intended replacement in text. The model assesses the old shape in a separate question in the same request.

- `selection` records the provider, model, number of questions, request time, usage when available and any fallback. `inputUsdPerMillion` and `estimatedCostUsd` use the published [Jev 1.16.0 prices](https://docs.typesafe.ai/models) at request start. The implementation uses $0.021 per million input tokens through December 31, 2026 UTC and $0.042 from January 1, 2027 UTC. Output tokens are free. Image tokens are included. This is a list-price estimate, excluding host, database and browser costs. Check provider billing for actual charges.
- `review.observed` records visible properties separately from desired `settings`. `checks` compares them with `match`, `different` or `verify`. `issue` and `advice` give a local next step. A `focus` box in a reference response suggests a crop. It cannot prove a property, and never authorizes a click or deployment.
- On a whole-screen request without `component` and with `limit` above one, `review.visible` lists additional pixel-based detections. These can differ from the requested components in `results`. Each list has a separate limit. For faster single-target review, pass `limit: 1` or an explicit component.
- A main choice needs probability at least 0.65 and reported confidence at least 0.50. In a compound request, each additional type needs a probability of at least 0.95 for inclusion and confidence of at least 0.50. A strong individual match can still appear when the primary type is ambiguous. Additional visual detections need a Noul probability of at least 0.95. These are selection thresholds. Measure actual accuracy against independently written expectations.
- General text selection can fall back to local search. Fixed-component and visual requests can return empty results with a reason. A failed or inconclusive required decision stops the design before writing any page. Narrow the request, use a closer crop or supply an explicit local spec. Never lower a safety check to complete a visual edit.

## Reproduce the development measurement

Run from the repository root with preview assets installed. Start with a new, empty destination. These commands create synthetic local files and do not call Oracle. Only `--live` sends the included UI requests to TypeSafe and incurs usage charges. The benchmark reads `TYPESAFE_API_KEY` or the ignored `.env.typesafe.local` at the repository root.

```sh
apexrest project init .apexrest/bench/jev-seed --template blank-app --alias JEV32LAB --profile 26.2 --json
node scripts/bench/run.mjs scripts/bench/jev.ts --batch --repeat=5 --tag=example
node scripts/bench/run.mjs scripts/bench/jev.ts --live --batch --repeat=5 --tag=example
node scripts/bench/run.mjs scripts/bench/jev-summary.ts --tag=example
```

Use `--edit` for a second pass, `--images=REVIEWED_DIR` with `--live --edit` to send approved synthetic JPEG files named `11.jpg` through `20.jpg`, and `--combined` on the offline batch for one unstructured lookup. Omit `--batch` for separate pages. Set `--tag=NAME` for a distinct run. Logs go to ignored `docs/evidence/jev32`. Compare medians on the same host and inspect every failure, exact setting, source digest and preview result.

The summary groups matching task and run numbers. Use `--offset=5` for a second block of five repetitions. Start a fresh tag for different tasks or after a failure. The analyzer rejects duplicate trials, failures, different fixture or seed digests, and mismatched 3.2 outputs. For a version comparison, run the same benchmark and case files in a separate clean checkout of the control version, point the benchmark at the same empty starter and collect its versioned JSONL records under the same tag. Keep the same installed preview assets, resources, Node version and hardware. Use an isolated copy of the projects. The control never needs a credential.

The offline arm receives the expected spec in advance. Independent requests use one selection per task and one shared materialization. A merged search makes one selection for the entire batch. The live arm issues one design request before the same guarded materialization and preview check. Times exclude project copying, host reasoning, browser capture, SQLcl and deployment. Treat the results as measurements of these operations only. See [verification status](implementation-status.md) for the observed scope.

### Compare packaged MCP servers

Use the same empty starter as above, the checked repository plugin and a trusted copy of `plugins/apexrest-apex` from version 3.1.0. The comparison runs both local plugin executables. The assets directory must already contain the extracted 26.2 preview assets. Supply only individually reviewed synthetic JPEG files named `11.jpg` through `20.jpg`. Omit both `--live` and `--images` for offline controls only.

```sh
node scripts/bench/run.mjs scripts/bench/jev-host.ts --control=/abs/3.1/plugins/apexrest-apex --assets=/abs/preview/26.2 --live --images=/abs/reviewed --repeat=10 --tag=local
```

Each arm has a persistent stdio session with prewarming and usage reporting disabled. A fresh copy of the starter is prepared for each trial. The order reverses after each repetition. The timer includes MCP calls through the checked local preview URL, then the edit through the reused URL. It excludes session setup and shutdown. Offline controls use ten separate lookups, three groups, one merged lookup or prepared input alone. The 3.2 arm with Jev uses two provider calls per trial. Only this arm receives the key. The script compares revision digests between 3.2 arms, checks requested types and values, and records the result in `docs/evidence/jev32/host-local.json`. Use a fresh tag for each run. A failed trial stops the series.

Add `--inline` to the live comparison to pass the Jev design directly and bind the second pass to the first revision. The standard file-based comparison prepares both design files outside the timer. Neither version measures how long the host spends constructing a brief or capturing screenshots.

### Compare one page at a time

Replace `--repeat=10` with `--individual` to run the same ten cases as ten separate projects per workflow. Each project starts with a single request and a full preview check. Its follow-up edits one component in the running preview. The Continue button points to Home because the separate project does not include page 11. Only the screenshot for the current task is supplied in the visual pass.

The individual controls include one lookup per pass, one lookup for creation with reuse on edit (`31-reuse`) and preselected inputs without lookups. Each offline control receives the expected spec in advance. The live option makes 20 model calls for this comparison. Compare the sum of ten two-pass times as well as their median and the results for each page. The individual measurements include starting the preview and reusing it for the edit. The earlier single-page scaffold benchmark measures creation with a page check alone.

### Measure time to a draft and time to save

Add `--drafts --inline` to a live packaged comparison with a new tag. It compares a merged search, reuse of the initial search, three groups for the ten-page case, a prepared draft and three Jev workflows. The Jev arms save both states, save only the second state, or preview both states and then save the last one. Ten repetitions or `--individual` make 60 provider calls in a successful series. Omit `--live`, `--inline` and `--images` for the offline controls.

The script checks that the configured source still matches the starter after every draft. It compares the digest of each draft against the corresponding saved 3.2 application. The two preview times end at the checked URL. For drafts, `promotion.ms` separately measures the subsequent journaled write, full preview check and startup without a new model call. `throughSave` is the median including that operation. Keep these measurements separate when comparing with a workflow that writes on both passes.
