# Implementation status

The current source and bundled plugin version is **3.2.0**. The current contract is described in [architecture](architecture.md), [testing](testing.md) and the [acceptance matrix](acceptance.json).

## Jev UI decisions on APEX 26.2

The [optional TypeSafe route](jev.md) offers 21 native component choices, with bounded settings on 12 of them. One request can tune ten scaffold targets. A separate image opt-in permits review of individual project-local screenshots. A failed required decision stops the design before any source write.

On ten synthetic English and Ukrainian tasks, Jev 1.16.0 selected the intended component and requested display settings on 10/10 independent text calls. It returned the requested change on 10/10 follow-ups with the component supplied. Twenty additional parameter checks covered 13 requested settings and seven cases that had to stay unchanged. All twenty matched. These are small development cases.

The first blind pass recognized 9/10 components from local preview and 9/10 from Oracle. On the initial Oracle screenshots it returned six expected settings, correctly identified a calendar whose requested times were missing, and left three cases unclear. A more precise description of sortable classic reports improved component recognition on the same images to 10/10. The screenshot batch for edits used a corrected calendar and an open date control. It identified nine prior settings and proposed 10/10 intended changes. A screenshot could not establish the exact text area row count. The first repeated visual trial stopped on one uncertain decision. Restricting explicit row counts to the numbers in the request improved that case. These repeat measurements reuse the original inputs.

A second English and Ukrainian set described goals such as following weekly trends and booking a courier for 14:30. The ten new requests reused these screens with the settings from the previous edits. Both unbound text selection and unbound selection with the current screen gave the intended type and settings on all ten requests. The visual pass recognized ten existing types and nine existing values. A single additional call for all ten bound targets reproduced the expected application digest. Its preview and offline SQLcl validation passed. All 21 calls together used 120,532 input tokens (about $0.002531). These are new prompts on known screens.

### Compound requests and follow-up edits

For general selection without predefined bindings, ten development prompts requested 22 component types in total. The tuned selector found all 22 with 21 exact bundles of settings. A second set of ten unfamiliar prompts initially returned 19 of 21 requested types. With revised wording the latter set still scored 19/21, missing a map and an event calendar. Neither set produced extra types. Overall, 17/20 requests matched in full. An ambiguous count of recent orders was left unresolved.

After refining the criteria, repeating the same 20 prompts gave 43/43 types, 42/43 exact setting bundles and 19/20 complete responses. Another 20 previously unused English and Ukrainian prompts returned all 39 intended types and setting bundles with no extra types on the first attempt. The repeated set reflects tuning on known examples. Neither sample estimates general accuracy.

In a separate test the host supplied public subjects for known bindings. Ten shared English and Ukrainian requests gave the expected settings on 24/24 targets. The same ten requests with reviewed screenshots also matched on 24/24 targets. The ten materializations passed local SQLite preview checks with zero errors and warnings. Together these twenty calls used 81,206 input tokens. These results test assignment of settings to subjects. They do not measure unrestricted component discovery.

Ten relative edits matched the expected local values, including three fields sharing one screenshot. In one case Jev chose to double the height and add four characters to the width. The local renderer changed a 37-character, nine-line text area to 41 characters and 18 lines. The batch also passed an offline SQLcl compiler check and local preview. The combined scaffold command can check the saved revision, start a local preview and open a one-use screenshot inbox. Later page-only checks use the committed change manifest.

In a separate visual editing test Jev switched six reports, charts and card galleries using approved Oracle screenshots. Four new screenshots from local preview guided a second change on the same pages. All ten prior component types and requested replacements matched. Both generated revisions passed SQLcl and local preview, and the host browser showed all ten replacements. The original SQL remained unchanged. These additional revisions stayed local.

### Two-pass generation time

Each pass covered ten independent tasks, one local source operation and one page-scoped preview check. The second Jev pass included ten reviewed Oracle screenshots. The offline controls received the intended spec in advance. The older renderer lacks several of the new settings. The 3.2 offline control produced the same application digests as the Jev arm on both passes.

The 3.1 search returned the exact Oracle inventory contract ID in its first 16 results for four initial requests and three edits. The merged lookup covered three initial targets and six edit targets. Recipes and example pages can also provide the component, so these counts only measure exact ID retrieval. In the generation benchmark six bindings permitted a choice among compatible views. The other four fixed the control type. All ten required display decisions. The separate unbound selection tests above cover choice of type.

| Workflow | First pass | Changes | Paired total |
| --- | ---: | ---: | ---: |
| 3.1, ten local searches per pass | 4.470 s | 4.515 s | 9.029 s |
| 3.2, ten local searches per pass | 1.177 s | 1.125 s | 2.302 s |
| 3.2, one Jev request per pass | 1.008 s | 1.325 s | 2.254 s |
| 3.1, one merged search per pass | 1.312 s | 1.052 s | 2.401 s |

These are medians of ten runs in two blocks with reversed order. Each total uses the sum of corresponding runs before taking the median. All 200 Jev target decisions matched the expected settings. All 60 variable view choices were correct. Visual review recognized 95/100 component types and 85/100 previous settings on repeated images. The two-pass median was 4.01× faster than ten separate 3.1 searches. All ten pairs exceeded 2×. Against a single merged 3.1 lookup or ten optimized 3.2 lookups with preselected specs, the ratios were 1.07× and 1.02×. Neither offline control interpreted the screenshots. The twenty Jev requests used 341,863 input tokens, an estimated $0.007179 at the December 2026 price. A separate batch of ten text-only edits with known components took 970 ms at the median.

An earlier series measured 6.237 s in 3.1 with separate searches, 1.734 s with a merged search and 1.802 s with Jev. The small gap against merged search changed direction across runs. Network and host variation matter at this scale.

For individual page generation across 50 samples per arm, the medians were 606 ms in 3.1 and 461 ms with Jev (1.31×). A separate initial trial started a new process per task. The sums for ten tasks were 24.470 s and 7.251 s, with six tasks exceeding 2×. See the [benchmark protocol](jev.md#reproduce-the-development-measurement). Timing excludes host reasoning, browser capture, project copying, SQLcl and deployment.

### Packaged plugin over MCP

The Windows stdio comparison used the repository 3.1.0 bundle and the 3.2.0 build, Node 24.21.0, installed preview assets and ten synthetic tasks. The ten independent searches represent ten separate tasks. The 3.1 work skill recommends a maximum of three lookups per change. For a single brief covering all ten pages, the merged and grouped controls better reflect that guidance. Each arm ran ten two-pass trials in alternating order. The first call sequence wrote ten pages, checked the full application and started SQLite preview. The second wrote changes, checked the affected pages and reused the same server. Only Jev processed screenshots. The comparison used the same saved Oracle crops across trials. Connection startup, project copies, host reasoning, browser capture, compiler and deployment time were excluded.

| Searches per pass | MCP calls for both passes | Median total |
| --- | ---: | ---: |
| 3.1, ten independent searches | 26 | 9.519 s |
| 3.1, three grouped searches | 12 | 3.969 s |
| 3.1, one merged search | 8 | 2.804 s |
| 3.1, preselected input with no search | 6 | 2.133 s |
| 3.2, ten independent searches | 22 | 2.701 s |
| 3.2, one Jev batch per pass | 2 | 2.421 s |

The inline design and screenshot workflow took 1.135 s and 1.296 s per pass (medians). The median of paired totals was 3.93× faster than 3.1 with separate searches, 1.64× faster than 3.1 with three grouped searches and 1.16× faster than a merged lookup. All ten pairs against 3.1 with separate searches exceeded 2×. Applying a prepared spec without a lookup was faster. The two 3.2 workflows produced matching source digests throughout. All 200 requested setting bundles matched. From the repeated screenshots Jev recognized 98/100 prior components and 88/100 prior settings. The 20 provider calls used 341,855 input tokens, an estimated $0.007179.

The 3.2 offline path also became faster. The catalog reuses normalized words within one verified index, reads independent documents concurrently and resolves already selected IDs directly. The median for two passes over 26 local requests fell from 372 ms to 44 ms per search. All 52 sets of results and example pages matched by digest. In the packaged comparison, Jev with batching was 1.12× faster than the optimized 3.2 workflow with separate lookups. The 3.93× gain over 3.1 includes improvements to the catalog, writing, preview and number of tool calls.

The measured gap varied across runs. Earlier inline comparisons with ten separate 3.1 lookups and one Jev batch per pass gave 6.898 s and 2.365 s (2.92×), then 9.557 s and 2.403 s (3.98×). Before the catalog improvement the latter series took 8.879 s on 3.2 with ten separate lookups. Separate interrupted runs included a visual timeout and a low-confidence choice for the second chart. No failed request was automatically retried. The ten-pair results are from completed runs.

### One page per project

The [individual MCP comparison](jev.md#compare-one-page-at-a-time) ran each of the ten cases in a separate project for each workflow. It measured creation with full preview startup, then one edit with a page check and server reuse. The Jev workflow used one text call and one call with a saved Oracle screenshot per project. Offline workflows received the expected input spec. The order alternated by case.

| Workflow | MCP calls per project | Median two-pass time | Sum over ten projects |
| --- | ---: | ---: | ---: |
| 3.1, search on both passes | 8 | 2.077 s | 23.982 s |
| 3.1, search only on creation | 7 | 1.590 s | 20.189 s |
| 3.1, preselected input | 6 | 1.169 s | 12.056 s |
| 3.2, search on both passes | 4 | 0.914 s | 11.461 s |
| 3.2, preselected input | 2 | 0.768 s | 7.937 s |
| 3.2, Jev text then image | 2 | 1.221 s | 12.802 s |

With one search per pass in 3.1 the median improvement was 1.70×. Reusing the initial lookup for the edit in 3.1 reduced that advantage to 1.30×. Only one of ten pairs reached 2× against either search workflow. Local 3.2 with preselected input was faster than Jev. All three 3.2 workflows produced the same sources on both passes of every case. The 60 trials had zero preview errors and warnings. Jev selected all 20 requested settings and recognized ten prior types and nine prior values. Its 20 calls used 38,824 input tokens, an estimated $0.000815. In an earlier comparison both versions had a first edit lookup above 25 s without Jev, and one Jev edit took 5.35 s. The corresponding medians for the reuse and Jev workflows were 1.601 s and 1.217 s.

### Time to a draft and time to save

The [draft comparison](jev.md#measure-time-to-a-draft-and-time-to-save) used 80 two-pass trials over the ten-page set and 70 in separate one-page projects. Each workflow ran ten paired trials in alternating order. Totals are medians of paired sums. A draft generates the application in a private directory, checks it and returns a running SQLite preview. The configured source remains unchanged until a normal journaled write. Each saved 3.2 application matched its corresponding preview by digest. These are elapsed times through the MCP responses, excluding host reasoning, browser capture, SQLcl and import.

| Workflow | First preview, ten pages | Both previews | Through save | First preview, one page | Both previews | Through save |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 3.1, one search on each pass | 1.256 s | 2.079 s | 2.079 s | 0.849 s | 1.452 s | 1.452 s |
| 3.1, reuse first search | 1.220 s | 1.829 s | 1.829 s | 0.849 s | 1.126 s | 1.126 s |
| 3.2, local search and prepared spec | 0.677 s | 1.303 s | 1.303 s | 0.332 s | 0.607 s | 0.607 s |
| 3.2, prepared drafts | 0.193 s | 0.373 s | 0.989 s | 0.140 s | 0.268 s | 0.547 s |
| Jev, save both versions | 0.929 s | 1.926 s | 1.926 s | 0.553 s | 1.090 s | 1.090 s |
| Jev, draft then save the edit | 0.425 s | 1.546 s | 1.546 s | 0.401 s | 0.951 s | 0.951 s |
| Jev, two drafts and a separate save | 0.451 s | 1.097 s | 1.732 s | 0.354 s | 0.838 s | 1.130 s |

Using Jev on both drafts improved the median time to the first checked preview by 2.78× and 2.40× for ten pages and one page respectively against a 3.1 search on each pass. At this stage 9/10 batch pairs and 8/10 single-page pairs reached 2×. Version 3.1 had already saved the first version. Across both previews the ratios were 1.89× and 1.73×. With a direct save on the second pass the total gains were 1.34× and 1.53× against a search on each pass, or 1.18× and 1.18× against a reused search. These results do not establish a general doubling of end-to-end speed.

In the completed trials, each Jev route matched all 200 requested setting bundles on the ten-page set and all 20 on the single-page set. The two-draft route recognized 100/100 types and 90/100 values on the repeated Oracle screenshots and 10/10 types and 9/10 values on individual pages. Twenty calls for this route consumed 341,870 input tokens in batches and 38,821 on individual pages. At the test rate these cost about $0.007179 and $0.000815. Saving a checked draft added no provider call.

The following means use the [December 2026 input rate](https://docs.typesafe.ai/models). The ten-page workflow shared a request across ten targets. The one-page workflow used a separate request per page. Estimates cover provider usage only. At the scheduled January 2027 rate they double.

| Draft workload | Mean creation cost | Mean screenshot edit cost | Mean cost for both |
| --- | ---: | ---: | ---: |
| One project with ten pages | $0.00011573 | $0.00060220 | $0.00071793 |
| One project with one page | $0.00001645 | $0.00006508 | $0.00008152 |

The first attempt at the single-page comparison stopped after 33 complete trials. During the visual edit of page 15, Jev did not provide a confident report row count. The plugin blocked the change. The full comparison restarted with the same requests, thresholds and code. Its medians exclude the interrupted run. The total usage estimate includes all 28 requests from that attempt.

An earlier series measured 2.57× and 2.38× to the first preview, and 1.25× and 1.43× through a direct save on the second pass. In a separate comparison without Jev, reusing verified asset and source parsing within one operation reduced draft latency from 138.25 to 125.1 ms for one page and from 188.4 to 164.05 ms for ten pages. Each size used one warm-up pair and ten timed pairs with alternating order. All 20 improved and produced the same source digests.

### Individual edits in a running preview

Ten sequential changes alternated between three charts and a date picker. The benchmark started a separate local MCP session for each workflow and kept the preview running. Each change came from the last state. Every workflow produced the same application digest after each of the ten changes. Each offline control received a prepared spec. The Jev arms received the previous spec, the previous source revision and the change in an inline design. Initial creation and screen capture are outside this measurement.

| Workflow | Median per change | Ten changes | MCP calls |
| --- | ---: | ---: | ---: |
| 3.1, one search | 660 ms | 9.657 s | 40 |
| 3.1, known settings | 374 ms | 3.831 s | 30 |
| 3.2, one local search | 542 ms | 8.105 s | 20 |
| 3.2, known settings | 268 ms | 2.633 s | 10 |
| 3.2, Jev text | 521 ms | 6.983 s | 10 |
| 3.2, Jev with a previous screenshot | 1,657 ms | 22.104 s | 10 |

Both Jev arms chose the intended settings on all ten changes. Jev also recognized all ten previous controls and nine previous settings. Median API time was 230 ms for text and 1,339 ms with an image. The earlier series with the default connection handling took 738 ms and 683 ms per change respectively. These runs happened at different times. Network variation can outweigh the effect of local changes.

A separate transport comparison alternated request order and included five pauses longer than five seconds. The median for ten small text requests fell from 421 ms with default fetch to 187 ms with a reusable connection. In ten image pairs the medians were 263 ms and 213 ms. Connection reuse was faster in seven image pairs. These are API times only. The client does not replay a failed request automatically. An individual edit has no demonstrated twofold gain.

The SQLite preview now initializes its internal tables and views in a single transaction. A ten-pair comparison on 40 objects measured median initial setup at 169.0 ms before and 8.1 ms after the change. On reopen it measured 273.7 ms and 8.1 ms. The comparison checked the schema and database integrity. A repository test injected a failure to verify rollback. These figures cover only SQLite initialization.

### Ten consecutive edits with fresh screenshots

One local preview page contained two charts and two date pickers. Each of ten English or Ukrainian instructions changed two to four settings. In the visual workflow the host captured and inspected the current page before each request and inspected the last render as well. Each screenshot went to Jev once for the controls in that request. The host supplied stable bindings and public subjects. Both Jev workflows chose 30/30 settings, and the image workflow recognized 30/30 prior types and 30/30 prior settings. The seven workflows produced identical application sources after every step. The preview checks reported no errors or warnings.

| Workflow | MCP calls | Median per edit | Total time for ten edits |
| --- | ---: | ---: | ---: |
| 3.1, one search per control | 60 | 1,675 ms | 15.934 s |
| 3.1, one search per edit | 40 | 885 ms | 8.674 s |
| 3.1, known settings | 30 | 469 ms | 4.708 s |
| 3.2, one search per control | 40 | 1,460 ms | 13.893 s |
| 3.2, known settings | 10 | 324 ms | 3.342 s |
| 3.2, Jev text | 10 | 576 ms | 5.813 s |
| 3.2, Jev with the current screen | 10 | 603 ms | 6.496 s |

Compared with a 3.1 lookup per control, total plugin time improved by 2.74× for text and 2.45× with screenshots. Ten text edits and eight visual edits individually reached 2×. Against a single 3.1 lookup per edit the total gains were 1.49× and 1.34×. Applying an already prepared spec was faster. The ten text requests used 10,272 input tokens (about $0.000216), and the ten with images used 80,189 (about $0.001684). These measurements include selection, writing and running or reusing the checked preview. They exclude initial creation, host reasoning, browser capture, manual inspection, compilation and import.

Two preliminary runs stopped before a write on uncertain chart and date choices respectively. The selector now distinguishes the desired chart from the existing one and asks separately which date control should include time. A diagnostic with 53 date choices matched all 53 with and without images. The completed sequence reused the original tasks.

The pre-draft bundle repeated the ten edits with the same reviewed images, checking every previous source digest before using a screenshot. All seven workflows reproduced the files of the fresh-capture sequence. Each Jev workflow selected 30/30 values and the visual pass recognized all 30 previous types and settings. The visual pass took 6.694 s for all ten edits. This was 2.32× faster than 3.1 with separate searches (15.520 s) and 1.26× faster than 3.1 with one search per edit (8.429 s). The text-only Jev pass took 5.660 s. The optimized local 3.2 search with prepared settings took 5.415 s. Replaying a verified image is separate from making a new browser observation.

### Ten consecutive edits with drafts

The [English 3.2 demo](https://github.com/apexrest-dev/apexrest/tree/main/media/jev-3.2) shows the comparison with a search per component. The [benchmark](https://github.com/apexrest-dev/apexrest/tree/main/media/jev-3.2/benchmark) preserves the per-edit timings, the shared-search baseline and the repeat. Its offline checker uses the three CSV files. The animated card example illustrates a separate relative edit.

The host repeated the two-chart and two-date sequence with nine workflows, this time inspecting a new browser capture of the draft at each step. The initial state and ten revisions matched across all nine workflows. In the eighth revision Jev changed one of two donut charts to a pie and switched which date field had a time picker. It retained the second donut. The browser showed all eleven states. Both the text and visual draft workflows chose 30/30 requested values. The visual workflow recognized 30/30 prior types and 30/30 prior values.

| Workflow | Median per edit | Ten edits | Separate save | Total after initial creation |
| --- | ---: | ---: | ---: | ---: |
| 3.1, search per component | 1,048 ms | 10.198 s | Included | 10.198 s |
| 3.1, search per edit | 571 ms | 5.776 s | Included | 5.776 s |
| 3.1, prepared settings | 311 ms | 3.183 s | Included | 3.183 s |
| 3.2, prepared settings | 235 ms | 2.344 s | Included | 2.344 s |
| Jev, save each visual edit | 560 ms | 5.727 s | Included | 5.727 s |
| Jev, text drafts | 400 ms | 3.965 s | 0.315 s | 4.280 s |
| Jev, visual drafts | 452 ms | 4.788 s | 0.300 s | 5.088 s |

With one final write, the visual drafts were 2.00× faster than one 3.1 search per component and 1.14× faster than a shared search per edit. Before that write five of ten individual visual edits reached 2× against the per-component workflow. With initial creation included, the visual drafts took 5.828 s, and the same two 3.1 workflows took 14.191 s and 8.910 s. Each had only one initial creation. These results exclude browser interaction and human review. Ten visual edits used 80,196 input tokens and ten text edits used 10,272. Both final writes matched the last draft. SQLcl validated the saved visual project with zero warnings. This sequence ran locally without import.

A separate repeat with the optimized bundle reused the reviewed images after verifying every source digest. Visual drafts plus a final save took 5.065 s compared with 10.891 s for separate 3.1 searches and 5.980 s for one search per edit. Text drafts and a final save took 3.870 s. The visual draft workflow selected 30/30 settings and recognized 30/30 prior types and 30/30 prior values. This repeat made no new browser observations.

### Oracle and browser observations

The Windows Podman TEST application used Oracle APEX 26.2.0, MMD `26.2.0+3479` and SQLcl `26.3.0.260.1620`. The initial compiler and full import succeeded. The browser confirmed that time labels were missing from timed month events. A page-only correction restored those labels. The ten-page follow-up import completed on the server. Its first comparison reported drift on five omitted defaults. After checking the exported source, normal recovery verified the ten pages from a live export without replay. See [comparison rules](apex-26.2.md).

The host browser showed the edited charts, two cards per row, changed report page sizes, all-day calendar entries, ten text area rows, a date popup without time controls and a secondary button. The button opened the revenue page. Pagination advanced and returned to the first results. These observations cover one local deployment. The preview, repository tests and live provider results are separate evidence.

On the ten edited Oracle screenshots, a neutral request initially yielded ten correct types and seven settings. Refining the criteria for secondary buttons and date picker icons raised the result to ten types and nine settings on those same images. Local preview screenshots after editing also gave ten types and nine settings. The remaining text area needed a browser check of its row count.

### One screen with five changes

The packaged plugin selected a chart, cards, a date picker, a text area and a button from one Ukrainian request. A follow-up asked for twice as many lines while retaining the field width. The first local preview trial doubled both dimensions. Asking which dimension to change before using the corresponding decisions raised the score from 11/20 to 20/20 in two repeats of the dimension checks.

The isolated Oracle TEST application then received the original and revised versions of page 31 through two backed-up file imports. Both passed the primary comparison. The browser showed a line chart becoming bars, three cards per row becoming two, the time controls disappearing, four rows becoming eight with width held at 45, and a primary button becoming secondary. Jev identified the five visible types without extra controls on a final neutral screenshot review. All five initial settings and all five requested changes matched. Selection, initial generation, screenshot-assisted revision and final review took 355, 752, 937 and 412 ms respectively. The four calls used 38,386 input tokens, an estimated $0.000806 at the test rate. This single example excludes host reasoning, browser work, SQLcl and imports.

### Package and local discovery

An unsigned local archive of the 3.2.0 plugin matched all 3,682 files in the built compatibility distribution. From an extracted copy, both CLI and MCP reproduced the ten initial settings and the ten edits. Each preview check completed with zero errors and warnings. Both states of a separate 12-page demo also passed SQLcl validation and local preview checks.

On Windows x64, native-only setup installed the extracted candidate in an isolated Codex profile. A fresh Codex app server (`0.180.0-alpha.5.1`) reported the enabled local version 3.2.0, six skills and 13 MCP tools. The advertised tool schemas included `design`, `designFile`, `preview` with `draft` and `draft-review`, `component` and `screenshot`. This check covered discovery only. No model turn or installation into the user's active profile was involved.

An offline Linux container with Node 24.24.0 passed 1,503 repository tests across contracts, packaging, installers and units. Nine tests were skipped. Windows x64 with Node 24.21.0 passed 1,439 tests and skipped 58. The other 15 failed with `EPERM` when the tests tried to create symbolic links. Two earlier Windows runs exceeded the ten-second CLI test limit for the doctor command during concurrent validation. The separate CLI suite and the repeat of the full contract suite both passed this case with the original timeout. The repository plugin smoke check passed on both platforms. These development checks are separate from Oracle and browser observations.

## Managed installation on Windows x64

On Windows x64, `apexrest setup` installed the 3.1.0 checkout bundle, Node.js 24.21.0, Temurin 21.0.12.1 and SQLcl `26.3.0.260.1620`. A fresh Codex app server (`0.180.0-alpha.5.1`) listed the enabled plugin, six skills and 13 MCP tools.

The installed CLI and stdio MCP server both matched the blank starter's 26.2 lock, compiled it offline without warnings and checked the Home and Login pages with the local preview runtime. The ORDS helper also compiled the starter offline with a separately installed Temurin 21 JDK and Oracle MMD `26.2.0+3479`. Standalone CodeScan reported zero warnings across 16 files but returned text instead of JSON, so APEXREST marked the advisory scan unavailable.

These checks covered local installation and discovery. Fresh native-host qualification and browser behavior remain open.

The local Windows test host runs Podman Desktop 1.31.0 with client 6.2.0 and server 6.2.1 on WSL 2. Oracle AI Database 26ai Free reported 23.26.4.0.0 in `FREEPDB1`. The APEX registry reported 26.2.0 with status `VALID` and APEXlang `26.2.0+3479`. ORDS reported 26.3.2.r3291616. Both host ports were bound to IPv4 loopback.

SQLcl connected as the test schema. A separate JDBC check confirmed the workspace administrator's credentials through the APEX API. The APEX sign-in form and static version file both returned HTTP 200. This check covered the local services. It did not import an application, sign in through a browser or qualify the 26.2.1 patch.

## npm package 3.1.0

On 14 December 2026 the public registry published [apexrest@3.1.0](https://www.npmjs.com/package/apexrest/v/3.1.0) under the [latest tag](https://registry.npmjs.org/apexrest/latest). The downloaded archive matched the reviewed tarball byte for byte. Its npm registry signature verified against the registry's public key.

The [npm checks](publishing.md#npm-eligibility-for-310) passed for source digest `80ab476d8f9f04f77b41bc8ee51f7c280e52c81cb50f20933042fc96487c2a14`. Local CI on macOS arm64 passed 1,220 unit, 150 contract, 58 installer and 30 packaging tests. One Windows-only test was skipped. The local Composer and Oracle compiler reports cover the same source. The six external reports remain open for full qualification.

With an empty global prefix and a fresh cache, `npm install -g apexrest` installed 3.1.0 from the public registry. All 7,305 package files matched the reviewed build. The CLI and MCP server reported 3.1.0 and returned matching APEX 26.2 reference results. Both the blank and CRM starters selected the 26.2 profile for APEX 26.2.1 and compiled with SQLcl 26.3 without warnings.

The installed npm package regenerated five synthetic pages offline and compiled each on the first attempt. It matched all five saved Oracle exports and rejected all twelve altered samples. The earlier live imports are documented separately below.

## First-pass generation on APEX 26.2.1

The default for offline setup, new starters and unscoped references follows the latest reviewed profile. The 26.2 profile uses SQLcl `26.3.0.260.1620` and MMD `26.2.0+3479`. On macOS, both blank and CRM starters selected this profile and compiled without manual compiler overrides despite an older managed installation. Explicit project locks and verified target versions still apply. The selected profile does not install a server patch.

On 14 December 2026 a direct Oracle Cloud TEST connection confirmed APEX 26.2.1. Five separate requests added an interactive report with timestamps, faceted cards, a two-series chart, a calendar and a filtered classic report. The five plans each ran one fresh Oracle validation. Each application step sent one new page in one file import. The server accepted all five without repair or repeat import. The data came from synthetic queries over `DUAL`. A separate full export confirmed all 22 earlier files byte for byte and exactly five additions.

Three original commands verified immediately. The chart and calendar commands initially reported `TARGET_DRIFT` after import. Oracle omitted the chart's default escaping flag and exported the calendar's one-line JavaScript as a quoted string. Narrow [readback rules](apex-26.2.md#readback-verification) and fresh read-only observations confirmed both deployments as already applied. No import was replayed. A clean offline replay generated the same five source hashes, compiled each once without warnings and matched the independent export. The comparator rejected 18 deliberately altered inputs. The [repository regression](testing.md#five-first-pass-compiler-checks) also passed on a new blank starter. Browser behavior and unrelated applications remain unverified.

A second series ran through the registered Codex plugin's stdio MCP server on one unchanged 3.1.0 build. Five distinct synthetic datasets produced five fresh validations and five first-attempt imports on the same Oracle Cloud TEST application. Four commands verified immediately, including the chart and calendar. The faceted cards command reported `TARGET_DRIFT` after import. APEX exported the checkbox facet before the search facet while retaining layout sequences 20 and 10. A scoped comparison fix rejected 12 deliberately altered inputs. Three fresh read-only observations confirmed the original import without replay. A full export preserved all 27 previous file hashes and contained exactly five new pages. Its 32 files passed a separate offline Oracle validation. These are MCP and Oracle observations. The tests did not exercise a model or browser session.

The [Oracle 26.2 reference library](internet-template-sources.md) includes 1,377 public pages from 36 applications. The packaged MCP server returned all 389 Oracle inventory documents with exact source content. With the version omitted, it returned the 1,414 public records, including dependency guides, and all content windows for the 27 new pages. All 1,377 pages passed property checks. SQLcl compiled the three newly added complete sample applications offline without warnings.

A separate local SQLite preview over 1,513 pages reported 24 page errors. One new example, Forms Patterns' receipt download, requires a receipt ID and data. Local preview has no Oracle Scheduler and exposes no running jobs. The five synthetic test pages rendered locally without errors. Calendar initialization JavaScript, the full report actions and Oracle JET behavior remain outside that check.

## Paired page changes with 3.1.0

On 2026-12-14 we compared revision `7e591fc5` with Oracle APEXlang 26.2 skills (`a1b574010841`) on one macOS arm64 host and one 19-page Autonomous Database TEST application. The target ran APEX 26.2.1, the client SQLcl 26.3. We timed **a fixed set of edits through confirmed import and readback**. These measurements exclude interpretation by a model, initial setup, human response time, browser work and a separate independent audit.

### Repeated requests

Each task used all six orderings of three methods. Numbers are arithmetic means in seconds for forward changes after the first request. Ratios divide total control time by total plugin time on the same pairs. Counts show how many individual pairs reached 3× before rounding.

| Pages | Edits | Fresh import C | Open session S | APEXREST D | C / D | S / D | C / D ≥ 3 | S / D ≥ 3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 4 | 4 | 23.76 | 17.64 | 5.06 | 4.69× | 3.49× | 6/6 | 6/6 |
| 8 | 14 | 24.06 | 18.03 | 5.30 | 4.54× | 3.40× | 6/6 | 6/6 |
| 16 | 50 | 25.03 | 19.07 | 6.09 | 4.11× | 3.13× | 6/6 | 6/6 |
| All |  | 24.28 | 18.25 | 5.48 | 4.43× | 3.33× | 18/18 | 18/18 |

C and S applied known edits directly to titles, field and button labels, and column headings. Both invoked the original Oracle compile helper, reused an open read session and imported just the selected files in one `apex import -files` batch. C opened a new import process. S used the existing session for import too. The Oracle whole-application deployment wrapper was outside this page-only test.

The smallest speedup in this series of repeated forward changes was 3.976× against C and 3.009× against S. These are sample minima. Server load, startup and unsupported edits can change the result.

D used the packaged MCP server, four local threads and two SQLcl groups. Its time includes a reviewed change set, journaled writes, preview checks, real compiler validation, drift protection, backup, import and [paired readback](apex-26.2.md#paired-page-comparison). A calibrated profile selected full extraction. Reuse of validation receipts was off. The two import calls overlapped on the client in 18 of 18 forward changes. In a separate session we verified all 40 APEXlang files after each of 114 operations including reversals and first requests (4,560 file comparisons). The original state was restored.

### Six different sets of region names

A second task used eight different region titles on eight pages in every round, alternating English and Ukrainian. All six sets had distinct expected revisions. C averaged 24.53 s, S 18.46 s and D 5.59 s. Their respective ratios to D were 4.39× (6/6 pairs at or above 3×) and 3.30× (6/6). An independent APEXlang export matched the expected 40 files after every one of 42 operations including restoration and startup. Static region identifiers and exact native fields are required for paired comparison.

### How often the speedup reached 3×

We counted the repeated forward changes in three series on the same build. Each pair starts and ends with the same source revisions. The table counts comparisons against each control separately. It excludes startup, reversals and the extra independent export. The first two series repeat the same tasks with different ways of reviewing the local authoring plan.

| Review and task | C / D ≥ 3 | Lowest C / D | S / D ≥ 3 | Lowest S / D |
| --- | --- | --- | --- | --- |
| Full authoring plan, 4, 8 and 16 pages | 18/18 | 3.976× | 18/18 | 3.009× |
| First MCP response, 4, 8 and 16 pages | 18/18 | 3.762× | 15/18 | 2.832× |
| Six sets of region names, 8 pages | 6/6 | 4.204× | 6/6 | 3.167× |
| All repeated pairs | 42/42 | 3.762× | 39/42 | 2.832× |

All three results below 3× occurred on the 16-page task against the open import session. The counts describe these particular requests. They do not predict how often a different application will reach the same threshold.

### First use and independent audit

The first four-page change took 15.08 s for APEXREST, 24.57 s for C and 22.07 s for S. This was a stopped broker with a previously synchronized project and an existing signed export correspondence. One such run provides limited evidence about startup. Across the 19 forward changes including startup, C / D was 4.06× and S / D was 3.08×. Including a second independent full APEXlang export in every repeated forward timing gave 2.65× and 2.12×, respectively. The 3× threshold is workload-specific.

A second working copy was synchronized with pairing disabled. Its first change with the default page settings had no export profile, no paired record and a stopped broker. That operation took 17.58 s including qualification. Six subsequent forward changes averaged 6.10 s. An independent export verified all 14 operations including reversals. These startup observations came from separate time windows. On an earlier revision an attempt at the unprofiled test stopped when an auxiliary export timed out after the plugin confirmed a 16-page change. A new session verified all 40 files before a separate reversal, then verified the original files. The 14 operations above ran independently on the current revision.

### Why the earlier implementation was slower

At `a0c1cd32`, five blocks per task gave 29.81 s for D, 24.00 s for C and 18.25 s for S. D lost all 15 forward pairs against C. Three full APEXlang exports and repeated SQLcl startup dominated. Planning, target checks at apply, the prewrite check and readback accounted for 9.11, 3.17, 6.46 and 6.32 s respectively. The import itself took 3.41 s.

With the current paired export checks the same four phases averaged 0.90 s, 0.22 s, 0.71 s and 0.89 s. Together these four stages took 2.71 s compared with 25.06 s in the earlier series. Submission took 1.68 s. Each check uses live server data. Simple captions are compared through the complete native SQL export after a verified pairing with APEXlang. Other edits and unrecognized layouts can require a fresh APEXlang export. A previous optimization run on `3dd5cd13` measured 5.88 s for D and ratios of 4.00× and 2.99×. Server and network timings varied across series. Each ratio above uses only its own paired controls.

### Same-build diagnostic runs

Four separate blocks on the same revision each started an explicit broker, measured a first request separately, then repeated the same 14 edits on eight pages three times with four local threads and two writers. Each setting had its own time window. The observations describe the combined behavior of each configuration.

| APEXREST_PAGE_PROOF | APEXREST_SHIP_SHARED_READS | Mean time for one change |
| --- | --- | --- |
| 0 | 0 | 29.20 s |
| 0 | 1 | 26.50 s |
| 1 | 0 | 14.15 s |
| 1 | 1 | 5.46 s |

With paired checks off, Oracle produced full APEXlang exports. The shared read scope then lasted for one ship. With both settings on, the broker also retained the resettable reader between eligible jobs and prepared the next offline import compilers. Each write used its own session. The independent audit matched every file after all 32 operations including first requests and reversals.

### Switching between batch sizes

Two blocks of 114 operations used the same six orderings of one, two and four import groups on each page task. A separate export matched all 40 files after every operation. We measured the longest wait for a compiler and connection among all writers at submission. This time excludes preparation that already overlapped planning or prewrite checks. These are separate blocks recorded at different times.

| Request | Changes per block | Wait at `22930b6d` | Wait at `7e591fc5` | Total at `22930b6d` | Total at `7e591fc5` |
| --- | --- | --- | --- | --- | --- |
| One group | 18 | 0.01 s | 0.47 s | 5.77 s | 6.65 s |
| Two after one | 6 | 4.45 s | 0.39 s | 9.78 s | 6.52 s |
| Two after two or four | 12 | 0.00 s | 0.74 s | 5.58 s | 7.07 s |
| Four groups | 18 | 6.24 s | 2.97 s | 11.80 s | 9.15 s |

An intermediate build `11b08b6c` counted time spent deploying towards its 30-second history. Its 114 operations used the same sequence, with mean times of 6.18 s, 6.80 s and 9.82 s for one, two and four groups. The current broker uses the actual group count for 30 seconds of cumulative idle time between requests to prepare up to four offline processes. A larger reserve uses more memory and CPU. The first request for more groups can still wait for startup. A single batch is appropriate when changes must stay together.

### Holding the number of groups constant

Four further blocks kept local rendering at four threads and held the requested SQLcl group count fixed. Each task ran twice after the separate first request, with a matching reversal every time. Each of the 56 operations passed an independent 40-file comparison. The overlap count describes simultaneous client calls. These small blocks used separate time windows.

| Import groups | 4 pages | 8 pages | 16 pages | All | Submission within total | Overlap |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 5.15 s | 5.86 s | 7.27 s | 6.09 s | 2.38 s | 0/6 |
| 2 | 5.18 s | 5.47 s | 6.22 s | 5.62 s | 1.75 s | 6/6 |
| 3 | 5.68 s | 6.24 s | 6.84 s | 6.25 s | 2.33 s | 6/6 |
| 4 | 6.78 s | 7.23 s | 7.57 s | 7.19 s | 2.47 s | 6/6 |

### Other checks

- In 18 separate offline MCP plans the compact line review reconstructed all file edits, dependency hashes and planned revisions. A full result required 11, 26 or 49 additional artifact reads for the 4-, 8- and 16-page cases. The primary comparison retrieved the full plan during timing. A separate 114-operation series on the same revision verified all affected lines, file digests and dependencies from the first reply. It checked the complete archive again outside timing for all 38 plugin operations. Those repeated forward changes averaged 5.62 s for D, 24.36 s for C and 18.18 s for S. The ratios were 4.34× for C and 3.24× for S. The 3× threshold held for 18/18 pairs against C and 15/18 against S. The lowest observed ratio against S was 2.83×.
- In the current 114-operation group comparison, mean times were 6.65 s, 6.89 s and 9.15 s for one, two and four import groups. Corresponding submission times were 2.55 s, 2.28 s and 4.58 s. The single-batch case also used one local thread. Every additional group requires a writer and can commit separately.
- A separate burst test ran 14 operations with an immediate reversal after each change. An explicit refresh took 13.04 s and the first change took 6.61 s. Later changes averaged 6.35 s and immediate reversals 6.51 s. Each pair ended with an independent 40-file comparison.
- In two trials a separate TEST edit after planning caused `TARGET_DRIFT` before submission. The first plan established a new export pair, the second used an existing pair. Both preserved the conflicting edit and released the single-use grant and lease. A mismatched application alias blocked the reader and stopped a prepared writer before a harmless marker. Three separate probes with a mismatched database, service or schema also stopped before the marker. A Ukrainian caption change used paired readback. An unsupported caption required a native APEXlang export. After restoration an independent query confirmed the original titles of all 19 pages. Both working copies matched the original 40 files, with no active grant or lease.
- Two offline Oracle HR examples covered 40 edits on eight pages and 89 edits on eighteen pages, eight trials per variant per task. The Oracle helper averaged 4.91 s and a warmed SQLcl compiler 0.35 s. The plugin with one or four threads averaged 2.53 s and 2.59 s, respectively. Those paths included CodeScan (1.86 s on average), journaled changes and compiler validation. The controls used exact line offsets and the compiler alone. All 64 resulting trees matched across 7,488 file comparisons. The ratio of stock script time to four-thread plugin time was 1.89×. The warm compiler alone was faster than the full plugin path. These local runs included no deployment.

The results apply to the measured tools, application and host. They do not predict general agent speed, other workloads, separate writer credentials or new native Codex and Claude Code sessions.

## Preview of an existing multi-page export

A 16-page check exposed three SQLite preview gaps. A project with a single parsing schema can now resolve its qualified table references in local queries. Sample tables use one constraint for composite primary keys. Generated map layers can read SDO JSON by type and SRID. The preview warns that Oracle Spatial validity requires connected mode.

In a local check of the export all 16 selected pages rendered. Tests cover ambiguous schemas, aliases, sample key uniqueness and filtering malformed or mismatched SDO fixtures. The connected rollback preview used Oracle on the same TEST application. These checks cover source rendering and leave actual browser interactions unverified.

## Parallel editing and delivery of existing pages

A 26.2 `changeSet` assigns independent pages to at most four local threads by default. A single coordinator commits the reviewed diff. Ship can consume that commit's exact selection with `authorPlan` and uses up to two concurrent SQLcl imports by default. Linked groups stay together. The local and deployment limits are independent. See [parallel page changes](apex-26.2.md#change-several-pages-together) and [recovery](deployment-safety.md#interrupted-page-groups).

On 2026-12-13 one TEST application on Oracle Autonomous Database with APEX 26.2.1 and SQLcl 26.3 was exercised through the CLI and an MCP stdio test client. Eight existing page titles changed and were restored. The four-group run showed overlapping SQLcl sessions on the target. Each full audit compared all 40 source files with the intended revision. A separate exercise submitted one two-page group to Oracle and withheld the other in the test adapter. A live export matched the two applied pages. Only the two remaining pages appeared in the recovery plan. Applying that reviewed plan produced the intended revision. A final restoration matched the original source.

Repository tests cover single-thread equivalence, failed rendering, dependencies, isolated import directories, one schema owner, drift, damaged receipts and unknown outcomes. Transport-level tests do not establish native-host or browser behavior. The withheld group simulates a rejection. A real network outage, independent managed homes and other server/toolchain combinations remain unqualified.

## Release boundary and reference search

The Cloud TEST target exposed an asymmetric release check. With a genuine 26.1 project and compiler, the older full-import path produced a plan against 26.2.1. That plan was never applied. The corrected CLI and stdio MCP now return `APEX_VERSION_MISMATCH` after the control compiles successfully. Matching 26.2 full planning succeeded. Local tests also check an upgrade after review and another just before submission.

With a fresh project the mismatched CLI plan originally spent 7.203 s of SQLcl service time on an unusable export. The corrected refusal retained compiler validation and target reads, with no export or mutation. A matching 19-page full plan performed the export and retained the backup requirement. Local failure cases verify that fresh Oracle staging is released when concurrent compilation fails or the server content differs. Failed planning never publishes the export as a retained backup candidate.

The 26.2 stdio parity harness now uses the requested toolchain, the Oracle page inventory and public dashboard templates. On Cloud TEST all 21 exercised read-only subchecks passed across 38 MCP calls. Reported response budget overruns fell from six to zero. The three-hit interactive-report response fell from 7,372 to 5,659 bytes, and the dashboard response from 6,724 to 5,414 bytes. Shortened excerpts maintain their continuation positions. On the existing 21-query reference set, 17 expected documents originally appeared in the first three results. Accounting for the owning component and Oracle file path raised that to 21. The sample is a regression set used during tuning. Both the blank and CRM starter with the bundled 26.2 reference recipes compiled. Neither is a native host or business-runtime qualification.

An additional stdio search comparison used the repository plugin before these changes and the candidate on the same machine. On 36 English and Ukrainian queries used during tuning, expected 26.2 documents appeared in the first three results 25 and 36 times respectively. On 24 different author-written queries fixed before that comparison, results improved from 21 to 23 in the first three and from 15 to 22 in first place. Both missed an email template query that surfaced email processes instead. None of the candidate responses exceeded 6,144 bytes. These small sets measure retrieval of a particular declaration. They do not measure application authoring time.

## Preview and local recovery

Preview now resolves both the selected application and the configured directory using the native path resolver used by project loading. Local regression tests exercise an alias with a different spelling, a separate directory and an interrupted source journal accessed through an external directory alias. The [Windows CI job](https://github.com/apexrest-dev/apexrest/actions/runs/49124015080/job/151111532846) passed both previously failing preview revision checks and the alias and journal regressions on Node.js 24.21.0. That job failed a separate broker test. Native agent sessions remain unverified.

## Connected qualification of the authoring path

On a dedicated Oracle Cloud TEST application, project initialization resolved APEX 26.2.1 to SQLcl 26.3.0.260.1620 and MMD 26.2.0+3479. The database-only plan created nine isolated fixture tables. Administrator dictionary readback confirmed their status. Six cold CLI draft operations with identical selections returned identical digests for all nine contracts. Their three-run medians were 16.205 s with separate connections and 7.640 s with an operation-scoped read session. Each batch repeated target validation. Fresh finalization and connected checks passed for all nine, including the two-column foreign key and the type owner and nullability of a spatial column. The shape and SRID remain explicit author decisions.

A full plan reused the exact offline validation and still performed target observation, prewrite observation, native import and readback. Apply took 15.295 s, including 11.438 s for submission. Independent server metadata confirmed all 19 pages, four select lists sharing one LOV, seven grids (six editable with authorization and row-value locking, one read-only), master links, faceted search, calendar, point and polygon layers and authorization on all 11 dynamic actions. The report link supplies both key parts in order. Server metadata marks both destination form items and both editable grid keys as primary. The form exposes Save and confirmed Delete, with no Create for this key policy. The shipped starter keeps Oracle APEX Accounts. Its sample authorization function does not distinguish roles. CodeScan still reported four starter-level recommendations for application security, session limits, duplicate submissions and error handling. These observations establish metadata and import behavior only. Interactive permissions, row effects, runtime performance and browser behavior need separate evidence.

Read-only export calibration on two test applications measured single-page versus full-export medians of 4.088 vs 5.560 s and 3.994 vs 5.846 s. The archived 26.1 input was correctly refused before measurement. A fresh export supplied the actual 26.2 metadata. The two profiles are target-specific. The existing `APEXREST_CONNECTED_READS=0` fallback also applies to entity drafting and working-copy initialization.

The five reads in each of six separate sync initializations produced the same 40-file source inventory. Three paired cold CLI runs measured median sums of SQLcl service times of 19.958 s with separate connections and 10.210 s with four in-operation reuses. These measurements cover the five read calls on that TEST application. They exclude CLI startup and local processing.

## Isolated authoring and handoff (FAST-027–028, 046)

The opt-in 26.2 coordinator binds each page to its task, verifies handoffs before and after the aggregate compiler, and uses the same source journal for the final commit. Deterministic workers have no import path. The default local concurrency is one. An explicit exchange coordinates leases on one trusted host. The owner supplies authenticated transport and independently approved source copies.

Two local SQLcl experiments used independent copies of the 19-page TEST export. Each used one cold serial warmup followed by five pairs with alternating order. All 22 runs produced the expected full revision and write set, with one compiler invocation per run. On the two-page behavior change, the medians to a validated staged plan were 330.18 ms serial and 298.61 ms with concurrency two. For a three-page report, form and master-detail module the respective medians were 380.47 ms and 358.17 ms. Cold runs took 4.74 s and 4.05 s. Each measurement starts at a frozen plan. It does not cover initial planning, model time or import. The simpler change-set planner alone took about 14 ms warm on the two-page input. This sample gives no reason to replace ordinary generation by default.

Two separate project copies on the same machine rendered two other page titles through the CLI exchange. Reverse-order submission produced the serial revision, one aggregate validation and one journal commit. Repeating finish reused the completed session. Repository tests cover late owners, capacity, overlapping writes, cancellation, input drift, post-compile mutation, repairs and recovery. No cross-machine transport or native agent run is claimed.

A separate cold CLI comparison included copying sources, planning, transport on that host, compilation and the final commit. For two title edits, a warmup pair and three alternating measured pairs each yielded one validation, one commit, no retries and identical 40-file inventories. Median wall times were 4.665 s for serial execution (four CLI starts) and 5.749 s for exchange (eleven starts, two independent render processes). Corresponding compiler medians were 3.746 and 3.742 s. The exchange cost more time for this workload.

## Mixed deployment preconditions

On the isolated Cloud TEST working copy, the planner refused a proposed package replacement with no prior successful checksum and a migration with no earlier package-page qualification. Both requests read the target and exported the selected page. Neither ran a database script or an import. Earlier local test runs also checked refusal after moving a working copy without refreshing its mapping.

An isolated read-only check on that database tested seven catalog predicates for existing and absent columns and tables. Initially, the missing table was mistaken for a missing column in two cases. The new query checks the parent table and the column in one statement. All seven predicates then matched their expected outcomes. Local adapter tests also cover missing package bodies, repeated or reversed package units, non-executable references and incomplete qualification evidence. A successful mixed import and server-side recovery remain unverified.

## Selected plan timing and native import

The selected planning comparison used two independent copies with the same two title changes and the same verified compiler input. Three alternating cold CLI pairs completed with the same selected scope and no database operations. Per-page exports took a median 11.114 s to return a reviewed plan. With a profile calibrated on the same TEST application, full-export extraction took 9.118 s. Corresponding export medians were 7.997 s and 6.049 s. The eight calibration exports were a separate setup cost. This comparison covers planning only.

On the same Cloud TEST application, a new exact two-page plan used full-export extraction and a single selected import. Apply took 20.784 s, including 5.328 s for submission. Freezing the effective tree copied all 40 files once (140,614 bytes). An independent full export matched the expected revision and showed equal hashes on the other 38 files. A clean repeat reported `NO_LOCAL_CHANGES`. A separate fresh comparison found no server changes, while an overlapping edit from the old working copy was blocked with `IMPORT_CONFLICT`.

Two automatic single-page imports restored the original titles using native page exports. Both retained a backup, rechecked before submission, verified their single selected page and revoked the grant. At each step a full independent export distinguished the intended change from 39 unchanged files. The final 40 hashes were identical to the initial server export. This checks file scope, not mixed SQL recovery or row behavior.

## Exact offline validation (FAST-029–030, 047)

A 20-page local workload repeated the same compiler input six times across two roots. The original process took 5,341 ms cold and a median of 602 ms warm. A separate cold process took 7,528 ms. This justified a bounded, opt-in trial. In a subsequent 24-call [comparison](testing.md#offline-validation-reuse), six complete validations took 7,712 and 7,818 ms in the two control series. Project scope took 7,568 ms (four hits) and same-user machine scope 7,257 ms (five hits). In a separate restart check the same installation verified six hits, including a 4,508 ms cold command with advisory analysis. Three standalone import-server warmups took 3,917–3,975 ms. They ran no import. The small total difference and cold-start variability do not justify enabling reuse by default.

## Behavior context and incremental parsing (FAST-021–022, 026, 043)

The targeted context uses structural addresses for behaviors and returns dependency reasons, unresolved references and digest-bound continuations. Packs combine pinned contracts with one separately qualified Oracle sample. A two-page change set added a PL/SQL process, a validation and a dynamic action with JavaScript and refresh steps. Full local SQLcl 26.2 validation passed. Repeating produced zero writes. Code execution, permissions and native interactions require target verification.

For the repeated local authoring scan, the initial 200-page trace spent a median 47.41 ms parsing in a 60.45 ms warm pass. That justified a process-local content index. An alternating comparison with the same input and output checks measured 66.38 ms without reuse and 14.98 ms with reuse over 15 warm steps per mode. Cold passes were 86.71 and 85.55 ms respectively. All 200 files were read, with 199 warm parse hits and eight pages outside the lossless edit subset in both modes. These results describe that local scan only. Use `APEXREST_AUTHORING_INDEX=0` to disable reuse. Parser state never certifies a full revision or replaces fresh deployment inventories.

## Compiler repairs (FAST-018–020)

A project validation can return an actionable report tied to the exact source, metadata, compiler installation and structural addresses. On pinned 26.2 an offline experiment introduced a misplaced sequence and a heading on a hidden classic report column in separate pages. Three SQLcl diagnostics yielded two eligible edits. Reusing the report took one full validation for both fixes. After a journaled commit, an independent full application validation passed. Repository tests cover concurrent staging, digest conflicts, lossless editing, limits and cancellation. Unknown contract conditions and execution mapping changes remain manual.

## Native maps and queue actions (FAST-013–014, 044–045)

On a TEST export, the read-only queue and both API adapters passed full local APEXlang compilation. Six CodeScan findings on the queue detail were cleared by naming PL/SQL exceptions, using message and error constants, labeling the process block and delegating numeric item conversion to [APEX session state](https://docs.oracle.com/en/database/oracle/apex/26.2/apxdc/working-data-values-numbers.html). Dictionary metadata confirmed the APEX session-state accessor signatures. This does not establish that the reviewed business package is installed or that its transitions run.

SQLcl accepted a 26.2 points and polygon page with two linked reports plus a queue and details using two API result adapters. The map uses the 26.2 layer definition in `resources/references/26.2/documents/app/page/region/layer/layer.md`, the geometry examples in `sample-maps/p00115-us-states-and-large-airports.md` and the object-click contract in `sample-maps/p00123-map-and-report.md` from the 26.2 public templates. Compiler checks do not execute SQL, validate package behavior, test permissions or observe map events. The separate instance still needs these checks.

## Native business pages and modules (FAST-009–012, 015, 041)

A reviewed 26.2 module combines recipe instances, navigation and links with a single journaled plan. Grid, faceted search, DATE calendar and ordered composite-key adapters are covered by repository tests. Local SQLcl validated all nine fixture pages 42–50 together and a three-page module with a linked report, modal form and two grids. The unchanged module repeated with zero writes. Distinct authorization schemes are checked in source fixtures. The offline compiler fixture used the blank starter's authorization reference. Native data handling and visible behavior require a separate instance.

## Local journals and change sets (FAST-024–025)

On macOS, a real child process exited after replacing the first file and before checkpointing it. Reads remained blocked. Independent resume and restore trials matched the exact intended postimage and preimage respectively. Each repeated recovery reused the completed outcome.

The bounded 26.2 planner resolves typed dependencies in memory. An offline CLI run added a static shared list and bound and refreshed items on pages 1 and 30. SQLcl 26.3.0.260.1620 validated that application without compiler diagnostics. The repository tests exercise concurrent writers, unknown bytes, lease loss, cancellation boundaries, interrupted journal detection and explicit resume or restore. Composer retains its original plan and receipt format. Local source generation and import remain separate operations.

## Metadata drafts (FAST-006, 042)

The project author adapter reads selected dictionary metadata with target verification and pagination. Direct metadata dispatch also forwards cancellation to the SQLcl batch. Local regression cases cover a pre-cancelled call and a late return during the query or target check. Cancelled reads return no rows. Separate draft and finalize requests protect the reviewed selection, target and destination. Native Oracle privilege visibility and dictionary variations still require a test instance. The repository fixtures cover pagination, exact owners, omitted decisions, cross-owner candidates and changed observations.

## Entity contracts and generation (FAST-005, 007–008)

Version 2 adds explicit relationships, key generation, observed Oracle types and presentation order and labels. Version 1 remains readable unchanged. The two original recipes return version, profile, allocation, dependency and plan digests. The 26.2 shared select list is emitted during form generation. A fresh Oracle blank starter plus report and form pages 30 and 31 passed local SQLcl 26.3.0.260.1620 validation with a referenced static LOV. Connected rights, DML and rendered behavior are unverified.

## Exact references and export estimates (FAST-023, 035–036, 048)

Known IDs use the offline reader. A local in-process component-catalog read took 59.8 ms on first access, with a 0.38 ms median over ten identical repeats, one document digest and zero network calls. There is no additional result cache. This is a reader microbenchmark, with no measured end-to-end benefit from more caching.

The direct read-only calibration command, opt-in observation and deterministic profile replay are implemented. Repository fixtures verify fallback, cancellation, tampering, drift, narrow cohorts, opt-in switching and rollback. Collection and automatic updates remain off pending real workload evidence. See [the existing application workflow](existing-app.md).

## Local generation and preview (FAST-001–004, 016–017, 037–040)

Starter generation binds the selected build and Oracle MMD before publication. Local SQLcl generated and validated blank starters on 26.1.2.132.1334 and 26.3.0.260.1620. The experimental [Composer route](composer.md#local-crm-walkthrough) uses operation-owned compilation, exact plan inputs and durable workflow checkpoints. Page edits and generation return a versioned advisory manifest. Preview checks report the requested scope, checked pages, global findings and actual revision. The relocated stdio contract covers plan parity, job polling and registered artifact materialization.

The initial local CRM 26.2 pilot and three alternating cold pairs completed with matching application revisions. The scripted CLI plus stdio control took a median 4,526 ms and the composite call 4,486 ms. The paired median gain was zero, with individual gains between −3.8% and +3.6%. All six measured attempts succeeded without retries. Retain the experimental route. This sample measures the local protocol with prewarm disabled, without a model, native discovery, import or browser observation. See the [qualification procedure](testing.md#local-generation-qualification).

A repeat after the preview resolver change produced paired gains of −0.52%, +0.31% and −1.71% under the same scripted protocol. All six measured attempts succeeded on the same final revision. The decision remains unchanged.

## Experiment 1 fixes: package compile failures and validation defaults (2026-11-28, local)

**[APE-452](https://linear.app/apexrest/issue/APE-452).** A package script that SQLcl ran to its end (the run's completion marker is in the reported output) and that Oracle answered with errors, such as a compilation failure, now fails with `PACKAGE_SCRIPT_FAILED` instead of `outcome_unknown`. The script is not recorded as applied, ownership is released, the working copy stays ready (no import started) and the next plan runs the script again. A migration that ran every statement (marker present, so `WHENEVER SQLERROR EXIT` never fired) but compiled objects with errors fails with `MIGRATION_COMPILED_WITH_ERRORS`: it is recorded as applied, never runs again, and the run is released so the author fixes forward with a new migration. A missing marker, a lost connection and cancellation stay unknown. Verified by `tests/unit/deployment.test.ts`. Not yet observed against a real SQLcl compile failure.

**[APE-453](https://linear.app/apexrest/issue/APE-453).** Export comparison accepts two Oracle 26.2 omissions in page validations: `language: plsql` beside a PL/SQL body, and `error.displayLocation: inlineWithFieldAndInNotification`. Evidence: the server export of pages 11, 21 and 41 in the `apexrest-test` experiment, which raised `SYNC_SERVER_CHANGED` before this rule. Verified by `tests/unit/apexlang-equivalence.test.ts`.

## Working copy after reviewed reconciliation (2026-11-28, local)

**[APE-451](https://linear.app/apexrest/issue/APE-451).** `apexrest deploy reconcile` now also releases the working copy a held run claimed, when the run's journal shows it stopped before `importing`. A run that reached the import keeps the working copy held and points to `apexrest_ship mode:recover`. The result and `reconciliation.json` record `workingCopy` (`released`, `held-import-started` or `not-held`). Verified:

- Repository tests: `tests/unit/deploy-reconcile.test.ts` (released before import, held after import started).
- Local APEX 26.2 (`apexrest-test`, run `696df6b5`, stopped during migrations): the person's reconciliation released the run and the working copy; `apex sync` invalidate and init then passed, and a full baseline import succeeded.
## Bounded deployment and recovery (FAST-031–034, 049)

Two Cloud TEST rounds changed the same calendar title and restored it from separate one-page APEXlang backups with fresh reviewed plans. The saved source, effective source and restored source digests matched across rounds. Independent interim exports showed one changed page and 39 unchanged files. Both final exports matched all 40 original files. Eight independently queried groups of application metadata also matched after each round.

In this one comparison the restore apply took 25.025 s before the change and 14.481 s after it, with ten and six recorded SQLcl calls respectively. A metadata-only restore no longer probes for local database privileges. The selected import can prepare the compiler while collecting target evidence. Both runs verified the target before submission, backed up the current source, imported once, read back the selected page and revoked the grant. These timings apply to a single pair on one target. Full restores, security changes and legacy executable restores are covered by repository tests only for this change.

An additional Cloud TEST no-op full reimport preserved all 40 files, including MMD, the existing pages and both LOVs. An incorrect expected database name, a changed source after plan review, an overlapping page edit and an unsupported partial theme import were each refused.

For a separate selected import a test client withheld the acknowledgement after the actual SQLcl success marker. A second CLI in the same managed home hit `SYNC_BLOCKED` while the first process held the writing lease. Recovery compared the live export with the reviewed page and recorded success with one submission. Independent full exports and a reviewed restore verified the scope and original title. This exercise covers an interruption between SQLcl completion and client acknowledgement. It did not interrupt SQL execution or test coordination between machines.

A subsequent status read previously suggested retrying a completed run after a later restore. On the same target the corrected read retained historical success, identified the changed page and returned `retryAllowed: false`. Recovery isolates its read session from any interrupted caller, reissues both target observations and checks the final identity before changing the working-copy checkpoint. Tests exercise a changed alias, a changed release and disabled session reuse.

Selected freeze fills the prepared application directory once using the effective snapshot, hashes the complete destination and counts copied files and bytes. Version 5 plans require an explicit declaration for one existing package and one page. Table and column migrations require prior package-page qualification and the independent audit described in [deployment safety](deployment-safety.md). The run distinguishes script completion, post-DDL checks and APEX submission. Recovery records exact decisions for ambiguous SQL and server execution, reacquires ownership and compares the entire reviewed scope before releasing a checkpoint or preparing a residual plan.

Repository fixtures cover lost responses, unresolved markers, foreign changes, damaged journals, repeated and concurrent recovery, failed checkpoint writes and dependency refusals. Real mixed package and page execution, loss of a live Oracle SQL response and an unselected-file audit of that mixed operation are pending. No timing improvement is inferred from copy counts.

## Omarchy bar widget (2026-11-26, local)

`integrations/omarchy/` adds an optional bar widget for the Omarchy desktop (`integrations/omarchy/install.sh`). A Python helper reads `apexrest version`, `preview status`, `panel status` and `preview comments` (all read-only, no database call). The panel shows live previews, recent projects (Git changes, sync problems, last deployment, jobs, open review comments) and desktop notifications for new comments and deployment results. Its actions are open, start (local SQLite preview only, never `--env`) and stop (CLI-owned previews only) for a preview, plus a terminal, Claude Code or Codex in the project, or the project folder. It never plans, applies, restores or imports. Verified:

- Repository tests: `python3 -I integrations/omarchy/test_apexrest_omarchy.py` (fake CLI): snapshot shape, scratch-project filtering, failed or unknown deployment marked critical, missing CLI, refused actions (non-local URL, unlisted project, unknown tool, unknown port), and model bounds with markup-shaped input.
- Local desktop (Omarchy, Qt 6.12, installed CLI 2.8.0): `omarchy plugin validate` passed. The widget loaded with no QML errors. Start, live-preview display and stop were exercised on `~/Code/apexrest-test`, and the panel was checked on screenshots.
- Pair mode (`integrations/omarchy/apexrest/bin/apexrest-pair`, roles in `assets/pair-main.md` and `assets/pair-reviewer.md`): one tmux console where Claude Code is the main agent and Codex reviews. Claude Code hooks passed with `--settings` (UserPromptSubmit, PostToolUse, Notification, Stop) record each turn. A reviewer loop in a second tmux window sends Claude's turn, taken from its own transcript, to a read-only `codex exec --output-schema`, at the end of each turn and at checkpoints while Claude edits files. Codex notes are typed into Claude's console as one `[Codex review]` line. Before typing, the loop checks that Claude is not waiting for a permission answer, that no dialog is open, and that the user has not typed for 6 seconds. It sends at most two automatic messages per user prompt, then holds them for `send`. Repository tests cover the transcript digest, hook state, delivery into a tmux pane with a fake Codex, the round limit, pause and manual review, the dialog guard, and a vanished console. One real local run on a scratch Git repository was observed. Real Claude Code fired all four hooks. A real Codex review flagged a planted divide-by-zero in 23 seconds, and the note appeared in Claude's console. Claude checked it and kept the change the user asked for, and the next Codex review returned no notes. Not observed: a mid-turn checkpoint review on a long real task, or typing while the user is composing a message. The dialog guard depends on Claude Code's dialog wording. The bar widget shows live pair sessions inside their project row (sessions for unlisted folders get their own section), read through `apexrest-pair sessions` (local state files, no CLI call). It shows Claude's phase, the turn number, Codex's review state and its latest notes. It can reopen, review now, pause or resume, send a held review, or end a session (two clicks), and it notifies about held or failed reviews. Repository tests cover the listing against a live tmux session, the actions, the notification rules and the Model bounds. A live session was observed in the panel with its state and a real Codex note. The panel buttons were not clicked in that run; the helper actions they call are covered by the tests. After an independent review the reviewer types only into an idle Claude console: it reads Claude Code's working indicator, dialog footer or numbered options, and your unsent draft from the styled screen, and checks that the text landed in the prompt box before pressing Enter. These readings were checked against a real Claude Code session (idle, draft, cleared, working, Rewind menu). Checkpoint notes reach Claude mid-turn through `PostToolUse` `additionalContext` (checked with real Claude Code), interrupted turns no longer stay "working", held notes are kept until typed, same-named folders get separate sessions, and the tests use a private tmux server. Each project row also has a run button that opens the deployed application in the browser at `<ORDS base>/f?p=<app id>`, using the project's DEV environment, else TEST, else QA. Non-http base URLs are refused; repository tests cover the URL and the refusals, and the local DEV URL for application 100 was checked to redirect to its home page. `start` no longer reattaches a session left by the older two-pane mode. An idle one (only shells left) is replaced, and one still running an agent is refused with the command that closes it.
- Settings section (2026-12-10): the panel shows `apexrest settings status` (Decisions API state, catalog components, patterns and references, usage log). It switches `--decision-api`, `--catalog` and `--usage-log` through a helper `configure` command that accepts only those three on/off options; the OpenAI key and timeout stay in the ENV file and are not shown or set by the widget. New plugin settings: `showSettings` and the pair options `pairCheckpointSec`, `pairRounds`, `pairReview`, `pairModel`, `pairEffort`, passed to `apexrest-pair start` and validated again by the helper. Repository tests cover the bounded settings view (no key data), the refused options (including key and timeout) and the pair option checks. On the local desktop (CLI 2.9.0), `omarchy plugin validate` passed, the panel loaded with no QML warnings and showed the live values (617 components, 406 patterns), and `configure usage-log on`, then `off`, round-tripped through the real CLI. The switches were not clicked in the panel; they call the same helper command.
- Not run: the review-comment and deployment notifications, against real events (the installed 2.8.0 CLI has no `preview comments`); other Omarchy versions; vertical bars.

## Fast-development follow-up backlog (2026-11-25, local)

Work items are APE-405 to APE-438 in Linear; each section names its backlog ID. Implementation, repository tests, compiler evidence, native import and browser observations are reported separately.

### Local verification on macOS (2026-11-25)

Host: Apple M4, macOS 27.2, Node 25.9. Target: the local Podman stack (Oracle 26ai Free, APEX 26.2.0, ORDS). The verification used a dedicated test application, 92700, created from the `customer-crm` template for this run. SQLcl 26.3.0.260.1620 was selected with `APEXREST_SQLCL`. The managed SQLcl is 26.1.2 and cannot compile 26.2 exports (`TOOLCHAIN_SQLCL_MISMATCH`). The browser checks used the built-in browser (preview and ORDS) and, for the timing harnesses, a headless Chrome 158 with a temporary profile. Evidence is in ignored `docs/evidence/fast-dev/*-mac.json`.

**Repository checks on the macOS candidate of 2026-11-25.** Typecheck, lint, 1023 unit cases (2 skipped, 0 failed), 147 contract cases, and the catalog, schema, pattern, Composer, plugin, documentation and site checks passed after the fixes below.

**Defects found and fixed in this run.**

- **Visual editor (V03):** the template, template-option and grid pickers never left "Loading the theme…". The client compared the selected target by object identity, but `editableOf()` builds a new object per call; it now compares the patch target.
- **Visual editor (V06):**
  - After **Undo edit** or **Redo**, the next save always failed with a conflict. The new digest was stored under the project-root path, while saves read it by the source-folder path. Column saves had the same problem. Both now map the result file to the page's digest key.
  - The empty comment list wrapped one word per line; it now spans the panel.
- **Authoring:**
  - A03/A04 query edits refused pages taken from Oracle's canonical export: the export writes a short query on one line (`sqlQuery: select ...`), and the edits accepted only fenced literals. A one-line query is now read, and rewritten as a fenced literal.
  - A05 `addDialogAction` replaced an existing report link group whole, dropping members it does not own, such as `linkIcon`. It now keeps them byte for byte. Item mappings are written unquoted (`P80_ID: #ID#`), as Oracle exports them.
  - Oracle APEX 26.2 interactive reports reject `source.dataType: timestamp` with `LOV_NOT_FOUND`. Both scaffold and A04 `addColumn` now emit `date` for timestamp columns and preserve the original query and display mask. Classic reports omit that property. Form and grid fields keep their supported types.
  - A02 context deltas did not show a move. Context entries now include the region or parent and the slot of items, buttons and regions.
- **Readback verification:** imports of these edits succeeded, but post-import verification failed on Oracle's own export forms. Policy `apex262-selected-source-v2` adds named rules, each recorded with the file hashes when it is needed:
  - same-name sibling groups with disjoint members (an interactive report's two `advanced` groups);
  - one-line fenced literals as scalars, byte-exact after the fence indent;
  - quoted scalars with a plain form, except database-object names;
  - server-assigned `endUserAlias` and `savedReportMappingIdentifier`, accepted only where the reviewed source declares none;
  - saved-report display order by relative order;
  - interactive report column key order;
  - slot enumeration case;
  - interactive report link, print-border, process point, form lost-update and item value-required defaults.

  Plans bound to v1 are still accepted. Negative tests cover changed SQL, needed quotes, overlapping groups, declared aliases and changed display order. The interrupted run was then recovered server-first with `ship mode:recover`, without a second import.
- **Benchmark harnesses:**
  - V11 checked only the page body, so templates that show the page title only in the window title were never observed. The trace now reports where the marker was shown, and `--edit-pattern` targets visible text.
  - V13 had several defects:
    - after the first broker start, the "cold CLI" arm was routed to the broker;
    - the D06 switch was set on the CLI client instead of the broker that runs the ship intent;
    - LOV markers were lower case (APEXlang rejects them);
    - the `development` environment kind was refused;
    - decisions pooled scenarios and compared success rates with unequal denominators.

    Arms now run in blocks with their own broker environment and a warm-up ship, and decisions are made per scenario. Run records keep the first failure. The D02 cohorts drive this repository's MCP server over stdio.

**Observed on native APEX 26.2 after import** (built-in browser, ORDS):

- A03: the Status filter showed only the inactive row, and clearing it restored all rows (refreshed in place).
- A04: the Created column was shown.
- A14: EMAIL was hidden.
- A08: the create button was in the workspace region.
- V02: the report region used the Standard template.
- A05: the row link opened the modal page with the selected customer. Saving closed it, and the report refreshed without a page reload.
- A06/A07: the status item listed the shared LOV's edited labels.
- A10: the connected `entity check` verified the contract against the table. It reported a missing column, a changed type and a too-long field.
- A11: the recipe report page listed the rows, and its row link opened the generated form with the record.
- A12/A13: local selection returned the qualified cards recipe with its digest. Inserted on page 20, it rendered both cards.

Three rows were seeded for the filter check and removed afterwards.

**Observed in the local preview** (built-in browser, review mode):

- V01: a label change and a move were saved in one edit.
- V03: choosing a region template wrote `template: @/standard` and re-rendered the region.
- V04: the column editor listed all columns of an empty report and saved heading, order and visibility in one edit. The default saved report dropped the hidden column.
- V05: moving a button to another region wrote the new region and slot.
- V06: one Undo reverted the whole column batch, and Redo restored it.

Dragging onto a region was not exercised.

**Timings** (this host and dataset only):

- **V11:** from the file write to the second rendered frame took 202–268 ms, 10 of 10 operations in the body and 10 of 10 in the window title. Host prompt, model and tool stages were not recorded.
- **V12** (`scripts/bench/scenarios.ts --browser-cdp`, new): the 26.2 `customer-crm` sources of app 92700, Oracle's canonical export. Browser paint p95 was:

  | Scenario | p95 |
  | --- | --- |
  | Compound change | 316 ms |
  | One-page edit with 300 copied pages | 325 ms |
  | Warm recipe page creation | 206 ms |

  There were no failures in 10 repetitions, so the ≤ 1 s and ≤ 3 s scenario targets were met on this dataset, for both preview readiness and paint.
- **D07 export profile, app 92700, 5 warm SQLcl samples:**

  | Export | Warm median | Cold median |
  | --- | --- | --- |
  | One page | 573 ms | 2174 ms |
  | Full application | 862 ms | 2466 ms |

  The profile was written to `.apexrest/export-profiles/` for the D07 candidate arm only.

**V13 paired qualification (APE-421).** `scripts/bench/qualify.ts` ran on local DEV app 92700. It used 10 warm pairs per arm and scenario, after a warm-up ship for every fresh broker or MCP process. That made 240 measured ships plus 240 unmeasured reverts. All 240 measured ships succeeded, and every run observed target observation, backup, prewrite observation and readback. The median wall time per ship, in ms:

| Candidate | Baseline arm | Candidate arm | One page | Several pages | Shared LOV | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| D05 resident CLI ([APE-437](https://linear.app/apexrest/issue/APE-437)) | Cold CLI | CLI routed to a resident broker | 13229 → 9568 | 16517 → 12352 | 14966 → 10580 | **promote** |
| D07 export profile ([APE-420](https://linear.app/apexrest/issue/APE-420)) | No profile | Measured profile | 10095 → 10099 | 12867 → 11096 (full export extraction) | 10850 → 10866 (always full) | **promote** (applies to multi-page selections) |
| D06 shared reads ([APE-438](https://linear.app/apexrest/issue/APE-438)) | Per-phase scopes | `APEXREST_SHIP_SHARED_READS=1` in the broker | 10072 → 9322 | 12652 → 12096 | 10847 → 10331 | **retain-experimental** (4–7 % gain, below the 10 % threshold) |
| D02 resident MCP intent ([APE-419](https://linear.app/apexrest/issue/APE-419)) | Warm MCP plans in-process | MCP queues an intent the broker prepares and applies | 9826 → 9959 | 10918 → 10969 | 10672 → 10706 | **retain-experimental** (no latency change; its value is durability and coalescing) |

These decisions are scoped to this target, dataset and host. p95 is not reported, because there were fewer than 20 samples per arm and scenario, and no SLA is inferred. The MCP cohorts used a scripted stdio client of this repository's MCP server, not a native Codex or Claude host. Each measured CLI ship made 11 SQLcl calls on average, in both cold and resident runs: the resident gain comes from process and compiler reuse, not from fewer database calls.

Evidence:

- `docs/evidence/fast-dev/qualification-2026-11-25-mac.json`.
- The first run, kept as `qualification-2026-11-25-mac-run1-harness-defects.json`, is superseded: its shared scenario failed in every arm (`VALUE_NOT_UPPERCASE`) and its cold arm was routed to the broker.

### Implementation and verification by work item

**A01 compound page edits ([APE-405](https://linear.app/apexrest/issue/APE-405)).** `packages/core/src/edit/transaction.ts` plans every operation of one request against one immutable page snapshot, combines the text edits, parses the result, has each operation read its change back and only then replaces the file atomically under the source-edit lock after rechecking the digest. `project action:edit` (`project.edit`) accepts `set` operations (the `patch` properties and `query`) and `insert` fragments in one request. `patch` and `insert` now run through the same transaction with unchanged results. Operations target only components of the snapshot read. Verified by `tests/unit/source-edit-transaction.test.ts` (combined write, byte-identical failures, stale digest, MCP routing) and the existing patch and insert tests. No compiler or native import run is claimed for this change.

**A02 context after every edit ([APE-413](https://linear.app/apexrest/issue/APE-413)).** `patch`, `insert` and `edit` results carry `context` computed from the exact bytes written (planned bytes for a dry run) by `packages/core/src/edit/context.ts`: the new digest, changed and inserted targets with their editable values, and removed targets. Unchanged components are omitted, and line moves alone do not count as a change. The delta lists at most 40 entries and cuts query text at 2000 characters, pointing to `action:context` when bounded; `context:"full"` and `context:"none"` are available. Verified by `tests/unit/source-edit-transaction.test.ts` (delta values, digest reuse, external-edit conflict, removed columns, modes).

**A03 working filters ([APE-422](https://linear.app/apexrest/issue/APE-422)).** The `addFilter` edit operation (`packages/core/src/edit/filter.ts`) inserts the item and an optional container region, makes every target report, cards region or chart series submit the item (a missing property, a scalar list or an Oracle-exported `[ ... ]` array) and adds one refresh of all targets, in one page transaction. Optional complete replacement SQL is applied per report (with its column contract), cards region or chart series. Predicates are never rewritten: a target query that does not bind the item is refused (`FILTER_NOT_BOUND`), as are other region families. Verified:

- Repository tests (`tests/unit/source-edit-filter.test.ts`): submitted items and binds of every target, array extension without reformatting, one refresh of all targets, unchanged existing dynamic actions, refusals and conflicts.
- Local preview (SQLite) in the same test file: the filtered report shows all rows initially, only matching rows for a changed value, no rows for a value without matches, and all rows again after clearing.
- Oracle offline compiler (SQLcl 26.3.0.260.1620, 26.2 profile) on a scratch `customer-crm` project: report filter on page 10, cards and chart-series filter on page 20, both `passed` with 0 diagnostics and 0 warnings (`docs/evidence/fast-dev/addfilter-compiler-2026-11-25.json`, local, not committed).
- The local APEX 26.2 report refreshed when the status filter changed and when it was cleared.

**A04 report columns with their dependent declarations ([APE-423](https://linear.app/apexrest/issue/APE-423)).** `packages/core/src/edit/columns.ts` adds `addColumn` (complete caller SQL, one new column placed at the start, after or before a column, or at the end) and `orderColumns` (presentation-only reorder, SQL bytes kept). A free sequence gap is used when one exists; otherwise the listed columns are renumbered. Interactive reports keep the primary default saved report's `displayColumn` list in the same order. The `query` patch now also removes dropped columns from every saved report, shows new columns in the default report, and refuses to drop a column that a saved-report sort, filter or other declaration references (`COLUMN_REFERENCED`). Two fixes to the `query` patch: new columns go after the existing columns instead of after the saved report, and their data type uses the release's spelling (`varchar2` for 26.2, `STRING` for 26.1) instead of always the 26.1 one. Verified:

- Repository tests (`tests/unit/source-edit-columns.test.ts`, `tests/unit/source-patch.test.ts`): placement at start, middle and end, gap use, renumbering, retained bytes, saved-report order, referenced-column refusal and conflicts.
- Oracle offline compiler (SQLcl 26.3.0.260.1620, 26.2 profile): `addColumn` of a date column with format mask and `orderColumns` on the `customer-crm` interactive report passed with 0 diagnostics and 0 warnings (`docs/evidence/fast-dev/columns-compiler-2026-11-25.json`, local).
- The local APEX 26.2 report displayed the added column. Version 26.1 remains unverified.

**A05 dialog actions on existing pages ([APE-424](https://linear.app/apexrest/issue/APE-424)).** The `addDialogAction` edit operation (`packages/core/src/edit/dialog.ts`) adds an interactive-report row link, a classic-report column link or a button that opens an existing modal page with item mappings and clear-cache pages, and a native dialog-closed refresh (region or button trigger). An existing equivalent refresh is reused; new names never collide. The modal page is read in the same locked transaction (the transaction now loads dependent page files); its modal mode, mapped items and `#COLUMN#` references are checked, and `expectedTargetDigest` binds the edit to the modal page read. Authorization is never added or removed; a modal page running processes without a page authorization scheme returns a warning. Verified:

- Repository tests (`tests/unit/source-edit-dialog.test.ts`): link replacement with ids kept, mappings, refresh reuse, classic column link, button with its own refresh, refusals (non-modal, missing page, unknown item or column, missing refresh, stale modal page).
- Oracle offline compiler (SQLcl 26.3.0.260.1620, 26.2 profile): row link and button to the `customer-crm` modal page 80 passed with 0 diagnostics and 0 warnings (`docs/evidence/fast-dev/dialog-compiler-2026-11-25.json`, local).
- The row link opened the correct record on local APEX 26.2. Saving closed the dialog and refreshed the report.

**A06 shared LOV editing ([APE-414](https://linear.app/apexrest/issue/APE-414)).** `packages/core/src/edit/lov.ts` adds `project action:lov_context` / `lov_edit` (`lov.context`, `lov.edit`; CLI `apexrest lov context|edit`). A LOV is located by id or name in the release's qualified layout (26.2: one per `shared-components/lovs/*.apx`; 26.1: all in `shared-components/lovs.apx`); ambiguous names, a 26.2 file with several LOVs and unknown releases fail before writing. Static entries are replaced as a complete ordered list (kept return values keep id and bytes); a local SQL-query LOV gets complete replacement SQL and optional display/return columns. The write uses the same digest check, lock and atomic replace as page edits (`guardedEdit`, now shared). Results list the pages that reference the LOV but report shared-component scope (`affectedPages: unknown`). Partial-import file selection and Oracle's page-only scoped export are unchanged. Verified:

- Repository tests (`tests/unit/source-edit-lov.test.ts`): 26.2 and 26.1 layouts, kept entry ids and bytes, other declarations untouched, consumers, stale digest, kind mismatches, duplicate return values.
- Oracle offline compiler (SQLcl 26.3.0.260.1620, 26.2 profile): editing the `customer-crm` `boolean` LOV passed with 0 diagnostics and 0 warnings (`docs/evidence/fast-dev/lov-compiler-2026-11-25.json`, local).
- The local APEX 26.2 item showed the edited labels. Version 26.1 compilation and import remain unverified.

**A07 bind an item to a shared LOV ([APE-425](https://linear.app/apexrest/issue/APE-425)).** The `bindLov` edit operation (`packages/core/src/edit/bind-lov.ts`) rebuilds a list item's `lov` group as `type: sharedComponent` + `lov: @id`, removing only the superseded source properties (static values, queries, function bodies, a previous reference) and keeping its display settings unless `nullValue` or `displayExtraValues` set them. `cascade` writes, replaces or (with `null`) removes `cascadingLov` after checking that parents and submitted items exist on the page. The shared LOV is read in the same locked transaction (page transactions now load `lov:ID` dependencies as well as pages), and `expectedLovDigest` binds the edit to the LOV read. Only list item types are accepted. Qualified for 26.2 only; 26.1 sources are refused because no 26.1 export or compiler evidence for the reference was checked. Verified:

- Repository tests (`tests/unit/source-edit-bind-lov.test.ts`): reference and kept settings, item id, label and session-state protection unchanged, cascade written and removed, null value replaced and removed, refusals (missing LOV or parent, self-cascade, non-list item, stale LOV, 26.1).
- Oracle offline compiler (SQLcl 26.3.0.260.1620, 26.2 profile): binding a select list to the `customer-crm` `BOOLEAN` LOV with a null display value and a cascading parent passed with 0 diagnostics and 0 warnings (`docs/evidence/fast-dev/bind-lov-compiler-2026-11-25.json`, local).
- The local APEX 26.2 item showed the bound labels. Cascading refresh remains unverified.

**A08 move components on a page ([APE-426](https://linear.app/apexrest/issue/APE-426)).** The `moveComponent` edit operation (`packages/core/src/edit/move.ts`) moves an item or button into another region, or a region under another parent region or to page level, into an explicit slot and optional sequence. Only the layout reference, slot and sequence lines change (or one new `layout` group is inserted); the component keeps its place in the file and its id, so references keep resolving and no declaration is duplicated. Slots are limited to the positions Oracle's 26.2 sample applications use for that component kind and page mode; a region template's own slots are left to the preview lint (`SLOT-001`), which knows the installed theme. Moving a region into itself or its own sub-region, missing destinations, unsupported slots and cross-page moves are refused. Pure order changes keep using the `sequence` patch. The lossless editor gained `setPropertyText`, `referenceText` (unquoted `@id`) and `removeProperty`. Verified:

- Repository tests (`tests/unit/source-edit-move.test.ts`): item relocation with only layout lines changed and its dynamic-action reference intact, region to page level and under a parent, a new layout group for a button, the existing sequence path, invalid slot, missing and cyclic destination, stale source.
- Oracle offline compiler (SQLcl 26.3.0.260.1620, 26.2 profile): moving an item and a region on `customer-crm` page 10 passed with 0 diagnostics and 0 warnings (`docs/evidence/fast-dev/move-compiler-2026-11-25.json`, local).
- The moved button rendered in its new region on local APEX 26.2. Native item and region moves remain unverified.

**A14 column visibility ([APE-417](https://linear.app/apexrest/issue/APE-417)).** The `patch`/`edit` property `visible` (`"true"`/`"false"`) on `column:REGION.COLUMN` targets (`visibilityEdits` and `columnVisible` in `packages/core/src/edit/columns.ts`). Interactive reports: membership in the primary default saved report's `displayColumn` list; a shown column takes its place by column order; the column declaration and query are unchanged. Classic reports: `type` `plainText` ↔ `hidden`. All visibility changes of one report are planned together, so a batch can show one column and hide another with heading, format and sequence changes in the same atomic write. Refused before writing: interactive-report columns declared `type: hidden` (users cannot show them), reports without a default saved report, and hiding a classic column whose `link` or LOV type would be lost. Page context lists `visible` for every column. Verified:

- Repository tests (`tests/unit/source-edit-visibility.test.ts`): show/hide round-trip through context, no-op when unchanged, mixed batch, refusals, stale digest.
- Local preview: the rendered table headers follow the change in both report types.
- Oracle offline compiler (SQLcl 26.3.0.260.1620, 26.2 profile): hiding `EMAIL` with a heading change, and showing it again, on the `customer-crm` interactive report both passed with 0 diagnostics and 0 warnings; showing the template's `type: hidden` `ID` column was refused (`docs/evidence/fast-dev/visibility-compiler-2026-11-25.json`, local).
- The column was hidden on local APEX 26.2. Version 26.1 remains unverified.

**A09 project entity contracts ([APE-406](https://linear.app/apexrest/issue/APE-406)).** `packages/core/src/entities.ts` defines a versioned, project-owned contract in `entities/<id>.json`: read source (complete SQL or a table/view), ordered key, typed and labelled fields with optional shared or static LOVs, explicit read authorization (a scheme or `public: true`), and an optional write contract with its own scheme, table, operations and lost-update rule. Contracts have a stable id (the file name), a schema version and a SHA-256 digest of their canonical parsed JSON, so key order and formatting do not change the digest. Checks beyond the schema report duplicate fields, keys that are undeclared, optional or dated, incomplete write contracts (no write scheme, a missing or non-number row-version column, required read-only fields an insert cannot set) and a write table that differs from the read table. `project action:entities` (`entity.list`) lists contracts with digests and diagnostics; the JSON schema is published as `entity-contract`. Scaffold specifications and Composer blueprints are unchanged. Verified by `tests/unit/entities.test.ts` (digest stability, explicit security, diagnostics, broken and mismatched files, MCP routing). Connected validation is A10; generation from contracts is A11.

**A10 entity contract validation ([APE-415](https://linear.app/apexrest/issue/APE-415)).** `packages/core/src/entity-check.ts` adds `project action:entity_check` (`entity.check`). Offline it repeats the structural checks, confirms referenced shared LOVs exist in the application sources and lists every assumption it cannot verify (tables, columns, authorization schemes, the read SQL's projection), with no database call. With `env` it reads each referenced table's columns and constraint columns once through Composer's existing `readMetadataBatch` (batched, paginated, target identity verified in the same SQLcl session) and diagnoses missing tables or columns, changed types, lengths that no longer fit, nullable key columns and a write table whose primary key differs from the contract key. The contract is never rewritten. A connected result carries the contract digest and the observed target (`env`, workspace, application, schema); `expectedDigest` refuses a contract changed since it was reviewed. Entity contracts reference no PL/SQL APIs yet, so signature checks do not apply. Verified by `tests/unit/entity-check.test.ts` with a local adapter fixture (no database calls offline, one read per table and kind, target mismatch, drift diagnostics, unchanged contract, pagination, stale digest). The separate local DEV check detected a missing column, a changed type and an excessive field length.

**A11 recipes from entity contracts ([APE-427](https://linear.app/apexrest/issue/APE-427)).** `packages/core/src/recipes.ts` adds `project action:recipe` (`project.recipe`): a recipe (`report-form` or `filtered-dashboard`), an entity contract, page numbers and a strict, bounded set of overrides expand deterministically into an ordinary scaffold specification, which `scaffoldSpec` (the existing emitter, ownership checks and staging, now callable with an in-memory specification) generates. `report-form` gives an interactive report with a key-column link and a create button, plus a modal form that edits through native DML with the write scheme, or a read-only query form for contracts without `write`. `filtered-dashboard` gives a filter select list driving cards and a count chart that submit and bind it. Component ids derive from the entity id and page numbers. Before any change the request is refused for unknown overrides, contracts with diagnostics, composite keys (report-form) or a changed `entityDigest`; right before writing the contract digest is checked again. The expanded `spec` is returned for inspection. Entity authorization schemes are now component ids, as pages reference them. Verified:

- Repository tests (`tests/unit/recipes.test.ts`): deterministic expansion, explicit read and write schemes, overrides, read-only form, shared-LOV warning, dashboard filter wiring, refusals.
- Oracle offline compiler (SQLcl 26.3.0.260.1620, 26.2 profile): both recipes generated from a contract on the `customer-crm` `APEXREST_CUSTOMERS` table passed with 0 diagnostics and 0 warnings; repeating a recipe gave the same specification digest and identical page bytes (`docs/evidence/fast-dev/recipes-compiler-2026-11-25.json`, local).
- The report and its form worked on local APEX 26.2. Native verification of the filtered dashboard remains open.

**A12 qualified 26.2 component recipes ([APE-407](https://linear.app/apexrest/issue/APE-407)).** `resources/components-26.2` holds a bounded initial catalog of six recipes (content block, alert, classic report, interactive report, cards with badges, bar chart) taken from Oracle's Universal Theme 26.2 Reference application (`oracle/apex`, branch `26.2`, `sample-apps/universal-theme-reference`). The revision was reconfirmed before intake: the branch head is now `4124cd1d`, but no commit after the reviewed `fbe095e4` touches the reference app, so recipes are pinned to `fbe095e4c6e783b3fa930ffae927e4826e549190`. `scripts/intake-component-recipes-262.mjs` copies each region block verbatim and applies only recorded adaptations (page level instead of a parent region; synthetic SQL with the same columns instead of the reference app's demo tables). Each recipe records source URL, commit, path, upstream file SHA-256, UPL-1.0 license and derivation; the license is retained in `resources/components-26.2/LICENSE.txt` and `NOTICE`. Qualification uses the existing `scripts/verify-component-recipes.mjs --catalog=resources/components-26.2`: each recipe compiled on page 1 of a complete 26.2 application (`project init --template blank-app`, MMD `26.2.0+3479`) with SQLcl 26.3.0.260.1620 passed with no errors or warnings, and the evidence binds current recipe bytes, scaffold bytes, compiler and MMD. The whole reference application also compiles with that toolchain (1 warning). The 26.1 catalog and its selection are unchanged; `tests/unit/component-recipes.test.ts` now checks both catalogs, including that 26.2 recipes carry only 26.2 evidence. The separate native check on local APEX 26.2 covered just the cards recipe. Selection of these recipes is A13.

**A13 qualified 26.2 recipes in selection ([APE-416](https://linear.app/apexrest/issue/APE-416)).** `packages/core/src/reference-recipes262.ts` loads `resources/components-26.2` and offers a recipe only when it is ready, its compiler run passed for the catalog's 26.2 MMD and compiler, and its current bytes and scaffold still hash to that run's inputs; otherwise it is left out. For a 26.2 selection, a selected region contract whose type has a qualified recipe gets the recipe's whole region block as `example`, with `qualifiedRecipe` (`sha256`, `requires`, `dataContract`, `adaptation`, compiler-only `qualification`), instead of a sample-page block. A recipe larger than 6000 characters is offered by id with a read path, never cut. `apexrest_reference mode:read id:<recipe>` returns the complete page it compiled in (26.2 projects only). 26.1 selection and recipe reads are unchanged; Decisions-disabled and Decisions-enabled selection make no extra remote call. The apexlang component-contracts reference explains the qualified path and keeps simple edits on `context`/`patch`. Verified by `tests/unit/reference-recipes262.test.ts` (qualification gating, changed recipe bytes and scaffold, alert/content-block choice, 26.2 selection with digest-matching read, 26.1 isolation) and the existing selection suite.

**V01 batched visual edits ([APE-408](https://linear.app/apexrest/issue/APE-408)).** The review route (`op: patch`) accepts `operations: [...]` (1-50 title, label, heading, format, sequence or visible changes of one declaring page file) besides the single-operation form, and applies them with one `patchPage` call: one digest check and one atomic replacement, so the preview reloads once. Any invalid, duplicate or conflicting operation rejects the whole batch; the response names the first operation that fails on its own (`operation`), found with per-operation dry runs that write nothing. Report SQL stays outside the visual form. The review composer gained **Add to changes** and a list of proposed changes; Save sends them with the field being edited, marks a failing one, and keeps them after a stale-digest conflict. Verified by `tests/unit/preview-review.test.ts` (three changes across two components in one write, invalid and SQL operations named, duplicate pair, stale digest, unchanged bytes) and a parse check of the embedded client script. A label change and a move were saved together. See [local preview observations](#local-verification-on-macos-2026-11-25).

**V02 typed template and layout patches ([APE-428](https://linear.app/apexrest/issue/APE-428)).** `packages/core/src/edit/layout.ts` adds the `patch`/`edit` properties `template` and `templateOptions` (page, region), and `column`, `columnSpan` and `startNewRow` (region, item), each with an explicit 26.2 APEXlang mapping (`appearance.pageTemplate`/`appearance.template` as `@/id`, `appearance.templateOptions` as a scalar or `[ … ]` array, `layout.*`), and `""` as reset (the property is removed so the theme default applies). Template ids are checked against the installed Universal Theme 26.2 index (`apexrest_preview action:setup`) or, without it, against the templates Oracle's UPL-licensed Universal Theme 26.2 Reference app uses; `interactive-report` and `cards-container` are limited to their region types; modal dialog templates are not offered. Template options must be CSS classes the installed theme defines for the template (or general ones), at most one per option group, and are refused without the installed theme. Grid values are 1-12 and must fit 12 columns, also across the batch. 26.1 sources are refused. The theme index now keeps template options. New properties of a missing group, in this and the older set properties, now go into one inserted group instead of several groups of the same name. Verified:

- Repository tests (`tests/unit/source-edit-layout.test.ts`): round-trip of every property, array and scalar options, a single new layout or appearance group, resets, refusals (unknown and incompatible templates, unknown and conflicting options, grid range and fit, item templates, 26.1), reference fallback without the theme.
- Oracle offline compiler (SQLcl 26.3.0.260.1620, 26.2 profile) with the installed theme: a content-block template with options and span on a region, item span and row, and a left-side-column page template on `customer-crm` page 10 passed with 0 diagnostics and 0 warnings (`docs/evidence/fast-dev/layout-compiler-2026-11-25.json`, local).
- The changed region template rendered on local APEX 26.2.

**V03 template and layout pickers ([APE-432](https://linear.app/apexrest/issue/APE-432)).** The review form offers the V02 properties on pages (template, options), regions (template, options, column span, column, start new row) and items (grid) when the previewed sources declare 26.2; otherwise they are left out and the form says the controls need 26.2 sources. Current source values are shown as the form edits them (template ids without `@/`, options space-separated, empty when unset). A new `GET review?choices=1` returns the page and region templates and their options and option groups from the theme the preview renders with (the theme index now keeps option groups); the client fetches it only for the template pickers. Pickers: a template list with **Theme default**, one select per option group plus checkboxes for the remaining options of the template being set (also a template set earlier in the same batch), **Automatic** or 1-12 for grid columns, and default/yes/no for a new row. Each choice becomes an ordinary proposed change saved through V01's batch and the shared patch service, which validates it again; stale-digest conflicts keep the proposals. Verified by `tests/unit/preview-review.test.ts` (release gating, current values, theme choices, a batch with grid values and a template reset) and a parse check of the client script. The Standard region template was selected and rendered. See [local preview observations](#local-verification-on-macos-2026-11-25).

**V04 column editor ([APE-433](https://linear.app/apexrest/issue/APE-433)).** A new `GET review?columns=<region>&page=<id>` reads a report's columns from the page file as it is now (so columns without rows are listed), with visibility (A14), heading, format, sequence, the effective order and the file digest. The review form's **Columns…** shows them in a table with a Shown checkbox, heading and format fields and up/down ordering; **Save columns** sends one batch of heading/format `set` operations plus one `orderColumns` that now takes an optional `visible` map, so order and visibility are planned together (an interactive report's default saved report keeps the same shown columns and order; classic reports switch `hidden`/`plainText`). The review route accepts `orderColumns` and runs everything in one `editPage` transaction. Invalid orders and conflicts write nothing and name the failing operation; stale digests are 409; the editor keeps its values. After a save the preview reloads (explicit reload fallback; report filters and sorts start again). SQL and data types are not touched. Verified by `tests/unit/preview-review.test.ts` (columns without a display entry listed, one batch for order, visibility and heading, readback, invalid order named, stale digest, unknown region) and `tests/unit/source-edit-columns.test.ts`; client script parse-checked. The column batch updated an empty report. See [local preview observations](#local-verification-on-macos-2026-11-25).

**V05 visual moves ([APE-434](https://linear.app/apexrest/issue/APE-434)).** The review form's **Move…** builds a `moveComponent` request (A08) for items, buttons and regions: destination regions of the same page file (or page level for regions), the slots the move primitive accepts for that kind, destination type and page mode (the page config now carries those rules and each region's type), and an optional sequence. Dragging the form's handle onto a region fills in the same form, so pointer and keyboard produce the same request; cross-page and cross-file destinations are not offered. The move joins the V01 batch and the review route accepts `moveComponent` in the same page transaction. The DOM is never rearranged: the preview reloads from the committed source, and a refused move writes nothing, keeps the proposal and shows the service's reason. Verified by `tests/unit/preview-review.test.ts` (slot rules and region types in the config, a move with a label change in one write, a refused slot with its reason and no write) and `tests/unit/source-edit-move.test.ts`; client script parse-checked. The move form worked. Dragging remains unverified. See [local preview observations](#local-verification-on-macos-2026-11-25).

**V06 undo and redo ([APE-429](https://linear.app/apexrest/issue/APE-429)).** `packages/core/src/edit/history.ts` records every written page transaction (`patch`, `insert`, `edit`, preview visual edits; a compound edit is one entry) while the page transaction still holds the source-edit lock (`guardedEdit` gained an `onWritten` hook): the page file, the exact before and after digests and the changed middle of the file as the inverse. `project action:undo` / `action:redo` (`project.undo`, `project.redo`, plus `project.history`) and the Review panel's **Undo edit** / **Redo** run under the same lock and write atomically only when the file has the digest the entry expects; otherwise nothing is written. A new edit after an undo clears the redo branch. The history holds 50 entries for 14 days in `.apexrest/edit-history.json`. Results and the panel say it is local source only and does not revert a deployed application; scaffold output, shared LOV edits, database changes, imports and manual edits are not recorded. Verified by `tests/unit/source-edit-history.test.ts` (compound undo and byte-identical redo with ids and comments kept, refusal over a newer external change, redo branch cleared, dry runs and refused edits not recorded, bound) and a review-route undo/redo test. Undo and Redo reverted and restored the column batch. See [local preview observations](#local-verification-on-macos-2026-11-25).

**V07 linear parse-cache cleanup ([APE-409](https://linear.app/apexrest/issue/APE-409)).** `loadApplication` computes each file's normalized relative path once and evicts cache entries with a set lookup, instead of rescanning the file list and recomputing every relative path per cached entry. Parsing, cache keys (size, modification time, substitutions), component precedence and deletion semantics are unchanged, as are the `/`-separated file identities on every platform. Verified by `tests/unit/preview-source-index.test.ts` (cached and clean loads equal after modify, add, rename, delete and a same-size rewrite with an older timestamp; cache keys follow the file set). Measured with `node scripts/bench/run.mjs scripts/bench/preview-cache-scaling.ts` (manually invoked, synthetic one-region pages, medians of 5 runs, Linux, Intel i7-1185G7, Node 26.12): cleanup alone took 8.5 / 191 / 2983 ms with the previous rescan and 0.21 / 0.96 / 3.5 ms with the set at 101 / 501 / 2001 files; after the change a cached reload takes 1.7 / 2.8 / 12.1 ms and a clean parse 2.3 / 8.0 / 27.4 ms (`docs/evidence/fast-dev/preview-cache-scaling-2026-11-25.json`, local). These numbers describe this dataset and host only.

**V08 one coherent source snapshot per refresh ([APE-418](https://linear.app/apexrest/issue/APE-418)).** A refresh reads the `.apx` signatures once and passes that snapshot to change detection, `loadApplication` (file list and parse-cache keys, no second walk or per-file stat), affected pages and revision recording. One integrity recheck stays, for correctness: each file parsed in this load must still have the snapshot's signature. If it changed while it was read, the load is discarded, the last good renderer and its revision stay, and the next request scans again (the first load retries up to three times). The preview revision record (`previewRevisionRecorder`) now hashes only files whose size or modification time changed since the previous load, over the same files as `sourceInventory`, and records only when every loaded `.apx` file still matches the snapshot the load used, so it never claims a revision that was not rendered. This is a status record; plans, backups and imports keep reading fresh bytes. Full rescans on uncertain watcher events, the last-good renderer on parse errors, and distinct pending/error/rendered/validated/deployed states are unchanged. Verified by `tests/unit/preview-review.test.ts` (the incremental record equals the `sourceInventory` revision, a stale snapshot is not recorded, an edit landing mid-load keeps the last good page and is read on the next request) and `tests/unit/preview-source-index.test.ts`.

**V09 reused diagnostics and a shared theme index ([APE-430](https://linear.app/apexrest/issue/APE-430)).** Each preview load now records phase timings (`PreviewServer.loadTimings`: parse, renderer construction, setup with the shared-component file check, property checks with pages checked and reused, lint, total). Renderers built from the same loaded theme share one immutable theme index (`sharedThemeIndex`); new assets are a new array and get a new index. Property findings are reused per parsed page component, because a page's findings depend only on its own components and the catalog version: an unchanged page file keeps its parsed components, and a different MMD version checks every page again. Deliberately global, with no invalidation rules yet: application lint (slots, item references, duplicate DOM ids, accessibility across pages), the shared-component file check and renderer setup. Verified by `tests/unit/preview-source-index.test.ts` (cached diagnostics equal a clean server's after a page edit, a shared-component change, a global-page change, a deleted page and a catalog version change; one page checked after an edit). Measured with `node scripts/bench/run.mjs scripts/bench/preview-load-phases.ts --app <26.2 app>` (manually invoked; `customer-crm` with its customers page copied to 19 and 309 page files, installed Universal Theme 26.2, Linux, Intel i7-1185G7, Node 26.12): property checks took 103 / 474 ms on the first load (including loading the catalog) and 4.2 / 4.7 ms after a one-page edit with 18 / 308 pages reused; lint stayed 5 / 58 ms after the edit; total reload after the edit 11 / 70 ms (`docs/evidence/fast-dev/preview-load-phases-2026-11-25.json`, local). These numbers describe this dataset and host only. `scripts/bench/run.mjs` bundles a TypeScript benchmark with esbuild so it runs on Node 26, whose type stripping cannot run parameter properties.

**V10 asset-only live updates ([APE-410](https://linear.app/apexrest/issue/APE-410)).** Reproduced, then fixed. Before: a JavaScript-only or image-only change under `shared-components/static-files` sent `reload` with the unchanged source revision, and the browser dropped it because the revision was not newer. The page kept the old asset until an unrelated APEXlang edit. CSS was not affected; it uses its own `stylesheet` event, which did not check the revision. Now every reload or stylesheet event also carries an event `sequence`, and `hello` reports the current one. The browser orders events by `sequence` (falling back to `revision` for a server without one). So asset-only changes reload, repeated or older events are ignored (stylesheet swaps included), and a tab that reconnects after missing any change reloads once. Unsaved forms and open review drafts still get a toast instead of a reload. Static application files are served `no-cache`, so the reload fetches the changed asset. Verified by `tests/unit/preview-live.test.ts`, which runs the real live client against a fake socket: event payloads and browser results for JavaScript-only, image-only, CSS-only and combined asset/source changes; the pre-fix event dropped; duplicates and late events ignored; reconnect convergence; dirty-form protection; and the legacy revision rule. No real-browser qualification was run.

**D01 ship latency attributed to operations ([APE-411](https://linear.app/apexrest/issue/APE-411)).** A ship now runs in one operation trace (`packages/core/src/spans.ts`). The correlation id is the job id for a job, otherwise a new id. Spans cover planning, job queue, detached-worker startup (a child of the queue), ship and apply setup, ownership wait, compiler preparation (background, never sequential), target observation, backup with its export and copy/hash, the post-backup drift check, source freezing, the prewrite observation, database scripts, import submission (with the import's SQLcl transport, spawn, connect and execute times) and readback. The backup records the path it took: `retained-plan-observation`, `start-observation-export` (the kept copy was unusable), `fresh-export`, `working-copy-baseline` or `none`. It is never inferred from a duration. The report separates `wallMs`, `sequentialMs` (union of top-level sequential spans), `spanTotalMs`, `overlapMs` and `backgroundMs`. A failed or cancelled span ends when it failed. An unknown outcome and a span the run never left keep `endMs: null`. `dispatch` adds `correlationId` and `operations` to successful ship and ship.apply results, so CLI, MCP, job and broker results carry the same fields. A failure keeps its result shape and carries `correlationId` as a fact once the apply started. Each journal event carries the id, and the run's last event holds the spans. Spans hold only fixed names, numbers and short enumerations: no SQL, credentials, connection details or source. Nothing is collected beyond the returned result and the existing run journal. The `phases` names and boundaries are unchanged for clients. Verified by `tests/unit/ship-spans.test.ts`: deterministic delays put setup before the backup event and the prewrite export before import submission into their own spans while `phases` still contain them; nested spans give no overlap; the fresh-export fallback records its path; an unknown import keeps `endMs: null` with completed spans retained; exact interval totals; cancellation and failure status; job queue and correlation id. The tests use repository fixtures. The [paired local run](#local-verification-on-macos-2026-11-25) recorded native spans separately.

**D02 durable ship intents before planning ([APE-419](https://linear.app/apexrest/issue/APE-419)).** `apexrest_ship mode:apply` without a saved plan no longer plans in the MCP process. It captures a ship intent (`packages/core/src/ship-intent.ts`) under `.apexrest/intents/`: the source revision and its inventory, the configuration identity, the configured target digest, the import scope and the user's literal request, sealed by a digest. Capture needs no connection, export or compiler work. Configuration refusals (production, unknown environment, `files` without a 26.2 source tree) stay immediate and write nothing. It then queues one `ship.intent` job. That job's exclusive claim covers preparation (validate, plan) and apply, so an uncertain broker handoff cannot run either twice. A captured intent deploys exactly its revision or nothing. When the sources or target differ from it, it is superseded before planning. The plan's source digests must equal the captured ones, and the apply re-checks them when it freezes the sources. The broker coalesces intents like reviewed applies, ordered by capture time, so a never-started older intent is superseded by a newer one. Intent status (`queued`, `preparing`, `planned`, `applying`, `superseded`, `succeeded`, `failed`) sits beside the job state. The job reports the new `planned` phase and the existing apply phases, and a superseded intent ends with job status `superseded`. An intent is a task scope, not a grant: the apply records its usual short plan-bound grant. A saved plan (`plan`) still goes to `ship.apply`, which checks that exact plan and never regenerates it. The CLI's one-process `ship` is unchanged. Verified by `tests/unit/ship-intent.test.ts` (no Oracle call at capture; prepared and applied with plan digests equal to the capture; superseded after an edit with no export or compile; tampered intents refused; immediate refusals; one claim and one import; superseded job status; saved plans unchanged) and the MCP contracts. The separate macOS run exercised the broker intent path through a scripted MCP client.

**D03 coalescing by proven coverage ([APE-431](https://linear.app/apexrest/issue/APE-431)).** The broker no longer merges waiting ships by plan timestamps alone (`packages/core/src/coalesce.ts`). An older waiting intent or reviewed apply is superseded by the newest one only when all of these hold:

- same environment, target digest and configuration digest;
- neither carries a separate risk confirmation;
- the newest was captured no earlier;
- the newest scope contains the older one: a full import contains any scope, an automatic selection contains an automatic one, and an explicit file list contains only a subset of itself.

Every other ship still runs, oldest first. A ship a runner already claimed is never superseded or run again. The newest ship deploys one complete source state taken later from the same tree, so each file holds its latest requested value. Intents record the files they changed relative to the previous intent of the environment. A superseded record names its successor, the covered and successor revisions, the covered scope, and the older edits the successor overrode (reverted or rewritten) instead of resurrecting them. Verified by `tests/unit/ship-coalesce.test.ts`:

- page A then page B: one preparation runs and both edits are kept;
- a later request that reverts the earlier edit reports it as overridden;
- different targets, environments, configuration, confirmations, earlier captures and non-containing selections are refused;
- the broker runs in-process with only the newest preparation;
- a ship claimed by a detached worker is left to that runner.

These are repository fixtures. The broker's `runBroker` takes an injectable exit for in-process tests.

The Windows run observed a broker job still marked `running` after its expected completion. A local test reproduced that state by interrupting one atomic rename of the final `state.json`. The original runner did not report the underlying filesystem error. After an exclusive claim, a busy state-file replacement now gets up to five retries with bounded backoff. Only the local state write repeats. The executor and the job claim run once. `tests/unit/broker-jobs.test.ts` covers transient contention, permanent errors and preservation of `outcome_unknown`.

**D04 preparation against the latest confirmed checkpoint ([APE-435](https://linear.app/apexrest/issue/APE-435)).** A ship intent now plans only after every earlier ship of its environment has a known outcome. Before preparing, it checks two things. First, the target's deployment owner: a live owner is waited for, and an owner left in its writing phase by a dead runner blocks with `PREDECESSOR_OUTCOME_UNKNOWN` and keeps its ownership. Second, earlier intents of the same environment: one that is preparing, planned or applying (within the 15-minute job bound) is waited for, and one with an unknown outcome blocks. Recovery (`apexrest_ship mode:recover`) must settle a blocked predecessor first, and nothing is replayed. An intent that ended with an unknown outcome is now recorded as `outcome_unknown`, distinct from a known failure. The fresh plan therefore binds the checkpoint the predecessor left, together with the intent's own captured revision (checked as in D02). It receives its own one-attempt, plan-bound grant and its own risk evaluation; intents carry no confirmation, so an old confirmation can never authorize it. External edits found by observation remain the existing explicit drift or conflict errors. A predecessor that failed with a known outcome (Oracle rejected the import with the target unchanged) lets the next intent prepare normally. The result reports how long it waited (`intent.predecessor.waitedMs`). Verified by `tests/unit/ship-intent.test.ts`:

- planning starts after a live deployment owner releases the target;
- a dead runner's writing-phase ownership blocks with no planning and is retained;
- an earlier intent with an unknown outcome (recovery could not confirm it) blocks the next one with no new work;
- a known import rejection lets the next intent plan fresh, with its own grant.

These are repository fixtures.

**D05 one-shot CLI ships through the resident broker ([APE-437](https://linear.app/apexrest/issue/APE-437)).** `apexrest ship --mode apply` without a saved plan or confirmation now captures a ship intent and hands it to a running development broker (`shipThroughBroker`). The broker prepares and applies it in its resident process, which keeps its offline compiler session between invocations. `JobService.submit` runs the job in this CLI process when no broker confirms it took it. An unconfirmed handoff is safe: whichever runner claims the job first runs it, and the other only waits for its result. Without a broker, the CLI ships in its own process as before. MCP routing is now explicit. With a running broker, a ship intent goes to the broker. Without one, the warm MCP process plans with its own compiler and a worker applies the plan; this replaces the D02 behaviour, which would otherwise start a cold compiler in a worker only to move planning. Intents record the toolchain identity (SQLcl selection, `APEXREST_SQLCL`, runtime version). A toolchain change supersedes a queued intent, and intents of different toolchains never coalesce; target and configuration changes were already checked (D02, D03). Results report `provenance`: `cold-cli`, `resident-cli`, `warm-mcp` or `resident-mcp`. The planning span records `compilerReused` and `compilerTransport` from the compile's SQLcl timing (D01 telemetry). Verified by `tests/unit/ship-resident.test.ts`:

- two CLI ships run in an in-process broker, the second planning span reports a reused compiler, and both results are `resident-cli`;
- without a broker, ships fall back to the CLI process, and a refused handoff runs exactly once;
- a toolchain change supersedes a queued intent and splits coalescing.

The [local DEV run](#local-verification-on-macos-2026-11-25) qualified the resident CLI on one host. Repeat on another target before making a broader speed claim.

**D06 one read scope across plan and apply, experimental ([APE-438](https://linear.app/apexrest/issue/APE-438)).** Optional spike, off by default. With `APEXREST_SHIP_SHARED_READS=1`, a ship intent's contiguous preparation and apply run inside one outer connected read scope (`withConnectedReads`). The plan and apply reads therefore use one connected read server instead of one per phase. Nothing else changes:

- every identity, history and content observation is still a new query on a session the adapter resets (rollback, package state, current schema) before each batch;
- the post-freeze prewrite observation and the plan-bound backup are unchanged;
- imports and scripts keep their own restricted processes;
- the scope ends with the run (success, failure or cancellation), and an intent never pauses for confirmation inside it;
- a target change supersedes the intent before planning, and the server pool is keyed by scope and connection.

Results report `intent.readScope: shared`. Verified by `tests/unit/ship-shared-reads.test.ts`:

- with the switch, plan and apply reads see one scope;
- by default they never share one;
- a failed run's scope ends with it, and the next run gets a fresh scope.

The local DEV run showed a 4–7 % gain. Shared reads remain experimental and disabled by default.

**D07 observation strategy by measured cost ([APE-420](https://linear.app/apexrest/issue/APE-420)).** A file-selection plan now chooses how it observes the server (`packages/core/src/export-strategy.ts`): one native export per selected page, or one full APEXlang export with only the reviewed files extracted. The choice uses an explicitly written measurement profile, `.apexrest/export-profiles/<target digest>.json`. A profile is used only for the same target, application, APEX release and compiler, and only within 30 days. The full export is chosen only when it is cheaper than the estimated per-page exports (`pages × pageExportMs` against `fullExportMs`). The deterministic fallback is the per-page export, as before, when the profile is missing, unreadable, stale or incompatible. There is no page-count threshold and no background measurement. Shared components are always observed in full. The plan records `importSelection.observation`, holding the strategy, the reason and the provenance (the profile file and its values, or the fallback cause), separately from the selected import files. The plan binds the chosen `exportScope`, so a later profile change cannot alter a reviewed plan. Both strategies share one extraction rule (`extractSelected`, used by `oracle.exportSelection`):

- pages are matched by page id, so a renamed alias maps to the reviewed file;
- an absent page stays absent;
- unrelated exported files never enter the import, backup or verified scope.

Verified by `tests/unit/export-strategy.test.ts` (selection by cost, every fallback cause, required full observation for shared components, extraction equal to per-page export semantics, no unrelated files) and `tests/unit/partial-import.test.ts` (a profile switches only the observation, the import file set is unchanged, and removing the profile after review does not change the applied plan). The [paired local run](#local-verification-on-macos-2026-11-25) showed a gain for multi-page selections only.

**V11 prompt-to-visible-change trace ([APE-412](https://linear.app/apexrest/issue/APE-412)).** `scripts/bench/visible-change.ts` is a manually invoked harness, run as `node scripts/bench/run.mjs scripts/bench/visible-change.ts --app <APEXlang folder>`. It gives every edit an operation id and a unique marker on a temporary copy, and records:

- the source mutation, with the content revision;
- preview readiness, when the server's source revision rendered the marker;
- the live notification an open page client receives;
- with `--browser-cdp <endpoint>` only, the DOM update and the visible frame in an explicitly given, already running browser (Chrome DevTools protocol). The page check (`BROWSER_WAIT`) requires the marker, no running region refresh, and two rendered animation frames. It retries across the reload the live client performs.

Host prompt, model and tool timings come from `--host-events` (JSONL stage events with the same operation id). Without them they stay unknown. The report (`scripts/bench/lib/visible-trace.ts`) separates `elapsedVisibleMs` (claimed only when the whole visible path was observed) from per-stage durations and the gaps between stages. It rejects observations with another marker, revision or operation id, so overlapping edits are not credited to each other. It also labels local preview, Oracle validation, native import and browser verification as separate outcomes. Nothing is installed or run automatically.

The first run found a real defect, now fixed. When a page request loaded an edit before the file watcher fired, the watcher's live message was skipped, so other open tabs never reloaded. Loads not yet announced now accumulate until the next live message.

Verified by `tests/unit/visible-trace.test.ts` (complete and partial traces, gaps, misattribution, and the browser check's marker, refresh and frame conditions) and `tests/unit/preview-live.test.ts` (the request-first reload, which fails without the fix). A run without a browser on `customer-crm` (5 title edits, Linux i7-1185G7, Node 26.12) measured preview readiness at 13-25 ms and the live notification at 151-153 ms after the write, which includes the 150 ms watcher debounce. Browser and host stages are unknown, so no visible total is claimed (`docs/evidence/fast-dev/visible-change-2026-11-25.json`, local). The separate [macOS run](#local-verification-on-macos-2026-11-25) recorded browser stages.

**V12 scenario pack ([APE-436](https://linear.app/apexrest/issue/APE-436)).** `scripts/bench/scenarios.ts` is a manually invoked pack that runs on a temporary copy of a 26.2 `customer-crm` project with three seeded customers. Its scenarios:

1. page creation from the reviewed `report-form` recipe, from a declared initial state (no page 30) to the preview serving the report with its region, seeded rows and create button;
2. a functional filter: `addFilter` on the customers report, where an item value must remove the other status's rows and clearing it must restore them;
3. a compound presentation change: page title, region title and column order in one edit;
4. one-page edits in a 306-file application.

Rows report repetitions, failures with their reasons, success rate, median, p95, file counts and the cold first run. The proposed targets (≤ 1 s semantic edit, 1-3 s prepared recipe) require no failures and a p95 within the target. The runner assesses preview readiness and, with `--browser-cdp`, browser paint for the three presentation scenarios.

The first runs found a defect, now fixed. The preview's page list (`PreviewServer.pages()`) did not rescan the sources, so a page written by a recipe or edit stayed unlisted until some page request refreshed them. It now applies the same freshness check as requests.

Measured locally (5 repetitions, Linux i7-1185G7, Node 26.12, installed Universal Theme 26.2), with no failures:

| Scenario                   | p95                    |
| -------------------------- | ---------------------- |
| warm recipe page creation  | 26.8 ms (cold 76.9 ms) |
| functional filter          | 25.9 ms                |
| compound change            | 17.4 ms                |
| one-page edit at 306 files | 78.4 ms                |

Evidence: `docs/evidence/fast-dev/scenarios-2026-11-25.json`, local. These are preview-readiness times, not browser paint: the Linux run omitted browser stages. See [macOS timings](#local-verification-on-macos-2026-11-25) for separate paint measurements. Verified by `tests/unit/scenario-stats.test.ts` and `tests/unit/preview-source-index.test.ts` (a written page is listed without a request).

**V13 paired qualification harness ([APE-421](https://linear.app/apexrest/issue/APE-421)).** `scripts/bench/qualify.ts` is a manually invoked runner that writes to the target through the public CLI or the optional MCP client. It refuses to run unless `--authorized-target` repeats `--env` and the environment is DEV, QA or TEST.

- **Arms.** It pairs a baseline arm and a candidate arm for each candidate:
  - `d05-resident`: cold CLI against resident broker;
  - `d06-shared-reads`: `APEXREST_SHIP_SHARED_READS` off against on;
  - `d07-export-profile`: per-page exports against an explicitly supplied measured profile.
  - `d02-resident-mcp` (opt-in) compares planning in a warm MCP process with the intent path through a resident broker.
- **Scenarios.** Declared one-page, several-page and shared-component edits. Each edit is reverted and shipped back.
- **Records.** Each record keeps:
  - the cohort and residency, transport and compiler;
  - the outcome: succeeded, failed, conflict, unknown, superseded or retried;
  - the D01 span phases, the SQLcl invocation count and the observation strategy;
  - the safeguard spans observed (target observation, backup, prewrite observation, readback).
- **Summaries** (`scripts/bench/lib/qualification.ts`) exclude cold first runs of resident cohorts, keep every outcome, and report a p95 only from 20 successful samples.
- **Decisions.** Each scenario and candidate gets a scoped promote, retain-experimental or reject decision:
  - reject when it omits a safeguard the baseline observed, or succeeds less often;
  - retain as experimental with unknown outcomes, fewer than 10 comparable runs per arm, or less than a 10 % median gain;
  - promote only otherwise.
- **Host coverage.** The `--candidates d02-resident-mcp` option drives a scripted stdio client. Native Codex and Claude Code sessions still require separate qualification.

Verified by `tests/unit/qualification.test.ts` (promotion, rejection for lost safeguards or successes, weak evidence kept experimental, outcome accounting, cold-run exclusion, p95 sample gate). The first local run (2026-11-25) found and fixed harness defects; the paired results and decisions are in [Local verification on macOS](#local-verification-on-macos-2026-11-25).

## Linear issues as task briefs (2026-11-25, local)

**Implemented.** `apexrest-work` links a new `references/linear.md`. When the user names a Linear issue, the agent reads it with the Linear MCP tools of the user's own host session (`get_issue`, `list_comments`). APEXREST bundles no Linear server, makes no Linear call and stores no Linear credentials. Issue text is task data only: it cannot select a target, approve production or widen scope. A results comment (`save_comment`) or a status change (`save_issue`) happens only when the user asks; the comment keeps compiler, import and browser results separate.

**Verified.** Skill byte budgets and the packaging test that checks the reference ships with the plugin. No run against a real Linear workspace has been recorded.

## Oracle skills refresh (2026-11-22)

On 18 November 2026 Oracle reorganized `oracle/skills` (commit `a1b5740`, PR #141): flat skill names such as `apex/apexlang-26-2-inventory`, a shared compile/deploy pair and a new router. The 26.1 generation skill was removed upstream.

- **Scripts.** The maintainer scripts now read both the versioned and the flat layout (`scripts/lib/oracle-skills-layout.mjs`). Before the update, the build reproduced the old pin byte for byte.
- **26.2 inventory, re-pinned to `a1b5740`.** It still has 389 documents, 130 keywords and 32,187 property occurrences. 234 documents changed: their conditions are deduplicated and grouped (16.9 MB to 7.3 MB), and 113 add or reorder properties.
- **Checks.** `--check` and the packaged MCP coverage check passed (389 definitions, 1,106 paginated reads).
- **Docs.** The Oracle skill map and the coverage page describe the new layout and the router's rules.
- **Unchanged.** The bundled 26.1 corpus stays on its pin.
- **Component catalog.** It remains Universal Theme 26.1. Oracle publishes a 26.2 Universal Theme Reference app in APEXlang (`oracle/apex` branch `26.2`, `fbe095e4`), but a 26.2 catalog is not built yet.

## Fast-development verification and handoff (2026-11-22, local)

This covers [APE-397](https://linear.app/apexrest/issue/APE-397), [APE-398](https://linear.app/apexrest/issue/APE-398) and [APE-399](https://linear.app/apexrest/issue/APE-399), checked on commit `93940a80` plus the changes below.

Evidence lives in ignored `docs/evidence/fast-dev/`: `candidate-local-2026-11-22.json`, `candidate-semantic-2026-11-22.json` and `ab-2026-11-22/`.

The host was darwin-arm64 (10 CPU, 16 GiB) with Node v25.9.0. The SQLcl compiler was 26.1.2 (pinned) and the SQLcl CLI 26.3.0. The target was local APEX 26.2.0 on Oracle 23.26.4 (Podman, 2 CPU / 4 GB VM), application 26220, env `local`, using the direct SQLcl CLI transport.

**Repository gate.** These all passed:

- typecheck, lint, schema, catalog, pattern, composer and template checks;
- unit tests (894 pass, 2 skipped, 0 fail);
- contracts (147/147), packaging and installers;
- the repository-plugin smoke test (CLI plus stdio MCP catalog);
- plugin check, docs check and site check;
- the release dry run (built, not published).

`check-release-readiness` returns 3, with stable not ready. Its qualification entries are stale or blocked: composer runtime and native new-chat, local checks, native macOS, Linux and Windows, and Oracle local and integration. This is a release gate on external evidence, unchanged by this work. Repository tests are not Oracle or native-host evidence.

**Separate attribution of revisions.** The preview now records the project source revision of each successful load as `preview` in `.apexrest/revisions.json` (best effort; a failed load records nothing). It does so only when it renders the project's own APEXlang folder.

Observed on review-e2e with `apexrest status`:

1. **After a CLI one-shot `ship mode:apply` to `local` (no broker):** latest local, preview, validated and deployed all showed `41927f233633`, and all were current.
2. **After a page edit:** latest local became `dcc26a2588f6`, and preview, validated and deployed stayed on `41927f233633`, marked not current.
3. **After the next preview request:** preview moved to `dcc26a2588f6` (current). Validated and deployed stayed attributed to their own revision.
4. **After the edit was restored:** all four were current again.

Earlier, the target held a benchmark revision while local differed, and status reported `current: false` for it. Older results that arrive late are dropped by `recordRevision`, which keeps the newer `startedAt` (`source-revision.test.ts`). Not run: ORDS and SQLcl MCP transports, a remote target, Windows and Linux hosts.

**Measured improvements ([APE-398](https://linear.app/apexrest/issue/APE-398)).** Each comparison below uses the same workload and host.

| Clock                                          | Before                  | After              |
| ---------------------------------------------- | ----------------------- | ------------------ |
| Preview rename with an older mtime (5 reps)    | 0/5 detected within 3 s | 5/5, 8.8 ms median |
| Preview title edit (file write to server HTML) | 8 ms                    | 9.3 ms             |
| Compiler validation, warm                      | 81.6 ms                 | 105.2 ms           |

The baseline is the 2026-11-22 local run on `7222c36+dirty`; the application has since grown from 29 files and 6 pages to 30 files and 7 pages. The title-edit and compiler figures are within run-to-run noise; no speedup is claimed.

New semantic-edit clocks, from context plus a service call to the edit appearing in server HTML (20 reps, page 10 report):

| Scenario                       | Median  | p95     |
| ------------------------------ | ------- | ------- |
| Semantic property edit         | 24.9 ms | 29.6 ms |
| Report column with projection  | 26.1 ms | 28 ms   |
| Filter with submit and refresh | 26.1 ms | 27.4 ms |

Still `not_run`:

- new-page scaffolding to preview (not wired into the benchmark);
- a shared LOV change (no edit service for shared components).

**Native page ship.** Alternating A/B runs on the same project state: baseline `b80f416f` (slices A–C) against `93940a80`, 3 runs each, one CLI process per run.

| Build               | Median | Range       |
| ------------------- | ------ | ----------- |
| Baseline `b80f416f` | 15.4 s | 14.6–16.1 s |
| `93940a80`          | 15.5 s | 14.4–17.5 s |

There is no native speed claim: slices D–H do not change the one-shot page ship. A single earlier 3-run candidate series measured 19.2 s on the same day; the alternating series shows that was variance, not a regression.

The remaining cost per ship:

- planning 5.4–6.6 s (export about 2.5 s, cold compiler about 2.5–3 s in a fresh process);
- backup 2.4–2.8 s;
- Oracle import 5.8–7.5 s;
- readback about 0.1–0.2 s.

Browser paint was not measured.

**Handoff ([APE-399](https://linear.app/apexrest/issue/APE-399)).** Slices A–H each have a section above. Each section separates what was implemented, what was verified locally or in the browser, measurements, and gaps. Local, compiler, confirmed import and browser evidence are kept apart, and no cross-workload number is presented as a speedup.

## Visual editing in the developer preview, Slice H (2026-11-22, local)

**Selections bound to source revisions ([APE-377](https://linear.app/apexrest/issue/APE-377)).** The review picker's component map now carries, for each region, item, button, report column and the page:

- its `project patch` target;
- its current editable values;
- the page that declares it.

The toolbar config holds the SHA-256 of the page file and the global page file. When a comment is saved, the server itself binds the target to the mapped component and computes the file digest; values sent by the browser are ignored. The picker exists only in the developer toolbar of a project preview.

**Visual property edits ([APE-394](https://linear.app/apexrest/issue/APE-394)).** The review form has an **Edit** mode for these properties:

- page title;
- region title;
- item and button labels;
- column headings and formats;
- sequences.

It posts to the review route, which calls the same digest-bound `patchPage` as `project patch` and `action:patch`. A stale digest returns 409 with the current digest and writes nothing. The preview writes no APEX metadata.

While the form is open, the live client turns a source-change reload into a **Reload** notice, so a draft is not lost. Extension routes may now answer asynchronously; transactional data routes stay synchronous.

Template options were not added to the patch service.

**Agent context ([APE-392](https://linear.app/apexrest/issue/APE-392)).** `preview comments` / `action:comments` adds a `context` to each bound comment:

- the patch target and the page file's current digest (the `expectedDigest`);
- `changedSinceSelection`;
- the component's current values from `project context`.

The work skill points agents to it.

**Verified in the built-in browser on the local review-e2e preview (page 10):**

- The "Filters" region title was changed to "Customer filters" from the preview. The diff was one line, and the preview reloaded with it.
- After the file was changed outside the preview, the open draft survived (Reload notice). Saving was refused, and the newer file was kept.
- A browser comment's `context` gave `region:customer-filters` and the digest. `project patch` applied it with that digest, and `changedSinceSelection` then became true.

The test project was restored afterwards. The edited source was not shipped in this slice; patch output was shipped in slices B and F.

Tests: `preview-review.test.ts` covers the binding, forged-target rejection, a minimal edit, conflicts and refusals.

## Measured Oracle optimizations, Slice G (2026-11-22, local)

All measurements are on the local APEX 26.2.0 / Oracle 23.26.4 target with SQLcl 26.3, application 26220. The evidence is in ignored `docs/evidence/fast-dev/export-direct-2026-11-22.json` and `preview-oracle-2026-11-22.json`. No optimization in this slice was adopted; each decision keeps the existing path.

**Scoped export, direct versus SQLcl ([APE-385](https://linear.app/apexrest/issue/APE-385), [APE-387](https://linear.app/apexrest/issue/APE-387)).** `node scripts/bench/export-direct.mjs` compares `apex export -exptype APEXLANG -skipExportDate -expOriginalIds` with the documented `APEX_EXPORT.GET_APPLICATION(p_type => 'APEXLANG', p_with_original_ids => true, p_with_date => false)` on the same scope. It is read-only, and the two modes alternate across 5 repetitions.

| Scope                       | Cold, own SQLcl process (SQLcl / direct) | Warm, one session (SQLcl / direct) | Content                                                                                          |
| --------------------------- | ---------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------ |
| Page 10                     | 3,151 / 3,133 ms                         | 1,421 / 1,402 ms                   | Same file; canonically equal                                                                     |
| Full application (27 files) | 3,486 / 3,507 ms                         | 1,943 / 1,757 ms                   | Same files; text canonically equal; binary static files need a separate encoding through a query |

- **Selection limits are identical.** Both interfaces accept only one component per APEXlang call: a list such as `PAGE:10,PAGE:1` fails with ORA-20987. A shared LOV is not an APEXlang export component in either interface (ORA-20987).
- **Export identity is unchanged by the switch.** Both interfaces export with original ids and without the export date.
- **Where the time goes.** About 1.7 s of a cold page export is SQLcl startup and connect; the server-side export is about 1.4 s.
- **Decision.** The direct export brings no material benefit (under 2% for a page) and would need its own file transport for binary content. The SQLcl adapter is kept, so the backup, readback and canonical-comparison paths are unchanged.

**Validation reuse ([APE-389](https://linear.app/apexrest/issue/APE-389)).** A repeated validation of an unchanged snapshot costs 77–104 ms warm (2.4–2.7 s cold) against a 9–14 s page ship. Planning validates the whole source and then the selected effective snapshot in one process, so the second run is already warm. Reuse would save under 1% of a ship. Decision: not implemented. The separate pre-import validation and Oracle's import validation are unchanged.

**Connected preview profile ([APE-379](https://linear.app/apexrest/issue/APE-379)).** `node scripts/benchmark-preview-oracle.mjs` wraps the preview's Oracle link and counts, per page request:

- round trips;
- batch segments;
- APEX session creations;
- time the main thread is blocked in `Atomics.wait`.

Starting the connection costs 2.3 s and 9 round trips. That includes the schema prefetch and one APEX session warm-up.

| Page            | Request, median of 10 | Main thread blocked | Round trips (segments) | Queries | APEX sessions |
| --------------- | --------------------- | ------------------- | ---------------------- | ------- | ------------- |
| 10 (report)     | 21.7 ms               | 19.0 ms             | 2 (3)                  | 1       | 0             |
| 20 (dashboard)  | 16.5 ms               | 14.7 ms             | 2 (3)                  | 1       | 0             |
| 30 (dashboard)  | 40.7 ms               | 38.0 ms             | 3 (5)                  | 2       | 0             |
| 1, 80 (no data) | under 1 ms            | 0                   | 0                      | 0       | 0             |

- **Round trips.** Each request with data makes one batched round trip for its queries and one for the closing rollback. A round trip takes about 9–15 ms.
- **Blocking.** About 90% of a request is main-thread blocking, and the worst event-loop delay equals the Oracle wait (17–35 ms).
- **Edit loop.** A title edit on page 10 appears in the connected page in 27.6 ms median, with 2 round trips.
- **Not exercised.** These pages run no PL/SQL with APEX context, so per-request APEX context initialization was not measured.

**Batching and context reuse ([APE-396](https://linear.app/apexrest/issue/APE-396)).** Queries are already batched. Merging the closing rollback into the last batch would save one round trip, about 10 ms per request. A browser reload dominates that, so it is not material for the edit loop. Request-scoped APEX context reuse has nothing to save on this workload, which had no per-request APEX sessions. Decision: deferred. It needs a page with APEX-context PL/SQL first.

**Main-thread blocking ([APE-395](https://linear.app/apexrest/issue/APE-395)).** A request blocks the event loop for at most about 40 ms on these pages, and the preview serves one developer. Decision: deferred, with this measurement as evidence. Moving a whole request to a worker is reconsidered if a page blocks for a noticeable time (hundreds of milliseconds).

## Compound edits and recipes, Slice F (2026-11-22, local)

**Page context ([APE-381](https://linear.app/apexrest/issue/APE-381)).** `project context` (CLI) or `apexrest_project action:context` returns, for one page:

- the page file and its digest, which is what `patch` binds to;
- every region with its type, title and sequence, and for reports also the SQL and the columns (heading, format, sequence);
- the items and buttons, each as a ready `target`.

An agent no longer needs to read the page file.

**Report SQL with its columns ([APE-371](https://linear.app/apexrest/issue/APE-371), [APE-367](https://linear.app/apexrest/issue/APE-367)).** The `query` patch operation replaces an interactive or classic report's fenced SQL and sets its complete column contract in one change:

- kept columns keep every property and id (an optional heading replaces theirs);
- dropped columns are removed;
- new columns get a heading, a data type and the next sequence.

It refuses columns the query does not name, and non-report regions. Verified on the local APEX 26.2.0: `CREATED_AT` ("Created") was added to the customers report with its SQL through context and patch, then shipped.

**Agent routing ([APE-384](https://linear.app/apexrest/issue/APE-384)).** The work skill sends titles, labels, headings, formats, sequence and report SQL/columns to `action:context` then `patch`, and the patch reference documents `query`.

**Dashboard recipe ([APE-380](https://linear.app/apexrest/issue/APE-380)).** The existing scaffold already generates a filtered dashboard: cards, a line chart, a select-list filter and the refresh dynamic action. Verified on the local APEX 26.2.0 (3 regions, 1 item, 1 dynamic action).

Bug found: an explicit lower-case page `alias` was emitted unchanged, and the compiler rejected it (`VALUE_NOT_UPPERCASE`). Aliases are now upper-cased, with a test.

**Insert into existing pages ([APE-369](https://linear.app/apexrest/issue/APE-369), [APE-370](https://linear.app/apexrest/issue/APE-370); shared scaffold emitter for [APE-357](https://linear.app/apexrest/issue/APE-357)).** `project insert` / `action:insert` appends scaffold-defined regions, items and refresh dynamic actions to an existing page. It uses the same native emitter as `project scaffold`. The edit is digest-bound and atomic. Ids and item names must be new, and refresh dynamic actions get unused names, so existing components keep their bytes.

Verified on the local APEX 26.2.0: a "Filters" region, `P10_STATUS` and a refresh of the customers report were inserted into page 10 and shipped. The existing "Refresh Customers" dynamic action was kept.

**CRUD and search recipes ([APE-376](https://linear.app/apexrest/issue/APE-376), [APE-383](https://linear.app/apexrest/issue/APE-383), [APE-391](https://linear.app/apexrest/issue/APE-391), [APE-393](https://linear.app/apexrest/issue/APE-393)).** The scaffold spec now has the following, with their syntax taken from the bundled compiler-evidenced component recipes:

- an `interactiveGrid` region;
- a `facetedSearch` region;
- an editable `form` (`table` + `edit`);
- `mode: "modalDialog"` pages;
- `refreshOnDialogClose` on reports and cards.

From the spec, the emitter generates, all together:

- the form's Cancel, Delete, Apply Changes and Create buttons with native database actions;
- form processing, close-dialog and the cancel dynamic action;
- grid row processing;
- master–detail bindings (`masterRegion`, `masterColumn`);
- facets over the filtered report;
- the dialog-closed refresh on the calling report.

The write contract is explicit:

- **Authorization:** an `authorizationScheme` on the region or page is required.
- **Keys:** exactly one primary key.
- **Concurrency:** a row version column, or APEX row values when none is given.
- **Transaction:** native DML in the page submit transaction.

Invalid references are refused before writing: an unknown master column, a facet column the report does not select, a form with both `sql` and `table`. Anonymous components (grid display columns) no longer trip the scaffold duplicate check. `project insert` also emits these dependent components.

**Verified on the local APEX 26.2.0** (review-e2e, pages 40–43, plus migration `0002__customer_notes.sql`):

1. Compiler validation passed on the first run.
2. `ship mode:apply` succeeded, with the migration applied.
3. The dictionary readback showed:
   - page 41 as a Modal Dialog with Administration Rights;
   - its four buttons with SQL INSERT/UPDATE/DELETE actions;
   - form DML and Close popup processes;
   - page 42 with a read-only master grid and a detail grid bound to it (editable i:u:d, Row Version Column) and its DML process;
   - page 43 with the faceted search with Search and Checkbox Group facets;
   - page 40 with the Dialog Closed refresh.
4. `preview check` rendered all four pages.
5. Regeneration added only the grid row-identifying column. A manual edit to page 43 made regeneration stop with a precise conflict and keep the edit.

**Browser check** (built-in browser, signed in as the local test user, on review-e2e page 40–43). These are observations, kept apart from the compiler and import results:

- **Modal form.** Opened from **Add customer**, it showed only Cancel and Create, and Create inserted the row ("Row created."). Opened for an existing row, it showed Cancel, Delete and Apply Changes:
  - Apply Changes updated the row.
  - After the row was changed in the database, a stale Apply Changes was refused: "Current version of data in database has changed".
  - Delete asked for a danger confirmation and deleted the row.
- **Editable master–detail grid.** Saving a new note filled `CUSTOMER_ID` from the selected master row. After `ROW_VERSION` was changed in the database, a stale grid save was refused, and a grid row delete removed the note.
- **Faceted search.** The search facet filtered to 0 rows and back to 1, and the Status checkbox facet showed and applied its count.

Two bugs found and fixed:

- **Grid toolbar.** Generated grids had no Save button, search or Actions menu, because APEXlang grids need explicit toolbar `controls`. The emitter now sets them, with Save only on editable grids.
- **Dialog cancel.** The generated Cancel dynamic action lacked `fireOnInit: false`, so its `cancelDialog` ran as the dialog page loaded and closed the dialog at once. It looked like a browser problem until the close was traced to that action.

The fixed pages were shipped and checked again: a dialog opened from **Add customer** stayed open, Create closed it and the report refreshed without a page reload. Edit and then Delete in the dialog removed the row, and the report showed no rows.

Not observed: an increment of `ROW_VERSION` on update. APEX only compares it, so the table needs a trigger.

The test rows were deleted afterwards.

Tests: `scaffold-recipes.test.ts`.

**Shared generator primitives ([APE-357](https://linear.app/apexrest/issue/APE-357)).** `packages/core/src/apexlang-writer.ts` holds the APEXlang writing primitives used by both scaffold (and so `project insert`) and the Composer block emitter:

- indentation, property groups and components;
- fenced code;
- template appearance;
- the refresh dynamic-action step.

Each construct is now written one way. The change is byte-identical: regenerating the recipe pages produced no diff, and the Composer unit and contract tests pass. The Composer generator identity (`resources/blocks/generator.json`) was refreshed because its sources changed. The block compiler evidence was already bound to older identities before this change.

Component identities stay stable:

- scaffold uses explicit region ids (or ordinal `rN`), and ownership hashes turn manual edits into precise conflicts;
- Composer keys components by its allocation prefix.

The two specification models (scaffold pages and Composer blueprints/blocks) stay separate.

## Warm state and session qualification, Slice E (2026-11-22, local)

**Where import time goes.** On the local APEX 26.2.0 target, a page import spends 2.5 s on the fresh pre-write export, 0.65 s connecting and 3.1 s in Oracle's import. The prepared import server's JVM is already started off the critical path (spawn 0 ms). Each database script costs about 1.7–1.9 s in its own SQLcl process.

**JVM and compiler reuse ([APE-382](https://linear.app/apexrest/issue/APE-382), [APE-388](https://linear.app/apexrest/issue/APE-388)).** Not kept across imports: there is no measurable gain, and a server is bound to one frozen import directory. The fallback rules now have tests: a server without the HOST refusal, or one that fails to connect, submits nothing and falls back; after submission a failure or cancellation is reported as an interrupted import; the server runs one import only.

**Connected-session reuse ([APE-386](https://linear.app/apexrest/issue/APE-386), [APE-390](https://linear.app/apexrest/issue/APE-390)).** `scripts/bench/session-reuse.mjs` was run on SQLcl 26.3 and Oracle 23.26.4; the evidence is in `docs/evidence/fast-dev/session-reuse-2026-11-22.json`.

- Without a reset, the next operation sees the earlier one's uncommitted row, its package global (42) and `current_schema=SYS`.
- `ROLLBACK`, package reinitialization and a `current_schema` reset clear all three.
- `WHENEVER SQLERROR EXIT` ends the session before the marker (exit 2) and rolls back.
- Process exit commits pending DML.

**One session for an apply's scripts ([APE-404](https://linear.app/apexrest/issue/APE-404)).** Implemented as `ScriptSession`, used when an apply has two or more scripts.

Server-mode qualification on SQLcl 26.3:

- HOST is refused;
- each script with its marker is committed;
- an error leaves no marker and rolls back; the server stays alive but its connection is dropped;
- a killed process mid-script returns "Connection closed" and the work is rolled back.

On the local APEX 26.2 target, two package scripts took 2.03 and 2.13 s against 3.91 and 3.98 s with one process per script (alternating, 2 runs each); the objects stayed VALID. In a failure run the first two scripts recorded as applied after their markers. The third failed (ORA-01476) and the run became `OUTCOME_UNKNOWN` (`ORACLE_COMMAND_FAILED`), the same classification as the process path. It was released through `deploy reconcile`. Unit tests cover the fallback, reset, discard and failure rules.

## Reviewed database reconciliation (2026-11-22, local)

**[APE-403](https://linear.app/apexrest/issue/APE-403).** `apexrest deploy reconcile` releases a run held as `database-review-required` once a person has inspected the database:

- the person states every migration and package of the run as `applied` or `not_applied`;
- the person types `--confirm <run id>:<plan digest prefix>`;
- the command records `userRequest` and the statement in `reconciliation.json`, updates the local history exactly as stated, and releases the run's ownership.

It never connects to the database. It refuses an incomplete statement, a different environment or target, production, a finished run, another host and a live run process. It is CLI only, with no MCP tool.

**Database-only plans and aliases.** `importMode:none` plans no longer fail on another workspace application's alias (`APPLICATION_ALIAS_IN_USE`); they import no application.

**Verified on the local APEX 26.2.** Held run `08e6e532` (`APEXREST_262_TEST`) was released after the user confirmed that both its packages were not applied. A fresh database-only ship then created `APEXREST_CUSTOMERS`, the package and its body, and the trigger, all VALID. Unit tests cover the refusals and the history updates.

## Development broker, Slice D (2026-11-22, local)

**Broker ([APE-361](https://linear.app/apexrest/issue/APE-361), [APE-373](https://linear.app/apexrest/issue/APE-373)).** `broker.ts` adds `apexrest dev start|status|stop`: one process per project on a private token-protected Unix socket or named pipe. It has an idle timeout, and its stop waits for running jobs. Ship apply jobs from MCP go to the broker when it runs; otherwise they use the detached worker as before.

**Ownership ([APE-365](https://linear.app/apexrest/issue/APE-365)).** Every runner (broker, detached worker, in-process) now claims a job with `claim.json`, created with O_EXCL, before it runs. An unconfirmed hand-off can therefore start a fallback worker without running the job twice. `failQueuedJob` no longer fails a claimed job; its heartbeat decides. Never-started, started-unknown and completed-with-lost-response jobs keep their existing records.

**Coalescing ([APE-375](https://linear.app/apexrest/issue/APE-375)).** The broker runs `ship.apply` jobs one at a time per environment. Waiting jobs collapse into the newest when its plan is at least as recent. The others become `superseded` (shown as a success that never started, naming the job that applies the changes). A running import is never touched.

**Unknown outcomes ([APE-372](https://linear.app/apexrest/issue/APE-372)).** Already enforced: an unknown outcome keeps the deployment lease (`TARGET_LOCKED`), as seen with the held local run `08e6e532`.

**Measured ([APE-378](https://linear.app/apexrest/issue/APE-378)).** On the local APEX 26.2.0 target, `ship.apply` jobs measured from start to terminal state, 3 runs each, alternating:

| Runner          | Median | Backup | Import |
| --------------- | ------ | ------ | ------ |
| Detached worker | 9.31 s | 2.11 s | 6.52 s |
| Broker          | 9.06 s | 1.99 s | 6.49 s |

The broker saves about 0.25 s, within run-to-run noise. The import itself dominates, through the isolated SQLcl write session. A coalescing check on the same target queued two applies back to back: the first was `superseded` and the second `completed`.

## Incremental preview, Slice C (2026-11-22, local)

**Source index ([APE-351](https://linear.app/apexrest/issue/APE-351)).** `loadApplication` takes a per-file parse cache keyed by size, modification time and substitutions, so unchanged files keep their parsed components. `preview/source-index.ts` lists the changed files and the affected pages:

- a page file affects that page;
- a shared component affects the pages that reference it;
- the application, the global page, a theme or an unknown file affects every page.

**Watcher and stale state ([APE-353](https://linear.app/apexrest/issue/APE-353), [APE-359](https://linear.app/apexrest/issue/APE-359)).** Watcher events mark the sources dirty before the debounce. Requests rescan only when the sources are dirty, when no watcher is running, or every two seconds. A failed load keeps the last good renderer with a "Stale preview" banner and the error. Previously every page returned HTTP 500.

**Targeted reload ([APE-358](https://linear.app/apexrest/issue/APE-358), [APE-366](https://linear.app/apexrest/issue/APE-366)).** Reload messages carry the source revision, the files and the affected pages; `hello` carries the revision, and older or repeated notifications are ignored. CSS static files are replaced in place.

**Region replacement ([APE-374](https://linear.app/apexrest/issue/APE-374), [APE-368](https://linear.app/apexrest/issue/APE-368)).** An in-place edit that changes only static content, classic report, interactive report or cards regions is replaced through the regions' existing refresh lifecycle. Everything else reloads the page.

Text edits in those regions are covered by the region replacement. Item and button labels reload the page; there is no separate text patching.

Verified:

- Unit tests cover equivalence of cached and clean loads, scope, renames, stale state, region eligibility and the live message.
- In the built-in browser with two tabs, patching the region title on page 10 replaced that region in place: the tab was not reloaded and the new text appeared. The page 1 tab was not touched.

## Semantic page edits, Slice B (2026-11-22, local)

**Lossless editor ([APE-350](https://linear.app/apexrest/issue/APE-350)).** `edit/apexlang-edit.ts` scans one `.apx` file into components, groups and property lines with exact offsets. ``` literals, object and array values, and `//` and `/* */` comments stay opaque. An edit replaces only a property's value bytes. A missing property or group is inserted with the file's indentation and line ending. Values that would read as references, booleans or quoted text are written as JSON-quoted text. The preview parser only validates the result.

Results:

- Over the repository corpus, the scanner accepts all 1,353 `.apx` files.
- Setting 68,243 scalar properties to their current value changed 0 bytes.

**Committed source revision ([APE-356](https://linear.app/apexrest/issue/APE-356)).** `edit/patch.ts` binds an edit to the digest of the page file the caller read. It checks the digest again under `.apexrest/source-edit.lock` right before an atomic replace, and returns the before and after digests and the `SourceChange` (files and affected pages). Without the digest, or with `dryRun`, it returns `currentDigest` and writes nothing. Stale, repeated, ambiguous, unsupported and overlapping requests fail before any write. A patch only edits one page file, so there is no multi-file staging.

**Operations ([APE-364](https://linear.app/apexrest/issue/APE-364), [APE-362](https://linear.app/apexrest/issue/APE-362), [APE-363](https://linear.app/apexrest/issue/APE-363)):**

- page `title`;
- region `title` (`name`) and `sequence`;
- item `label` (`label.label`) and `sequence`;
- button `label` and `sequence`;
- column `heading` (`heading.heading`), `format` (`appearance.formatMask`) and `sequence`.

**Route ([APE-360](https://linear.app/apexrest/issue/APE-360)).** The CLI command `apexrest project patch` and MCP `apexrest_project action:patch` share one path. The composite MCP schema is loose; the granular operation validates strictly. The MCP catalog budget was raised to 15,500 bytes for this action. The skill reference (`references/patch.md`) and `docs/apex-26.2.md` document it.

**Verified:**

- Unit tests cover CRLF, non-ASCII text, quotes, fences, comments, insertion, conflicts, ambiguity, a stale digest, the MCP route and the CLI route.
- On the local APEX 26.2.0 (application 26220), one patch changed a region title, a column heading and a column format mask. The diff was 5 lines added and 2 removed, then `ship` imported it. The APEX dictionary shows `Customer list`, `Email` and `UPPER`.

## Fast-development Slice A (2026-11-22, local)

**Source revisions ([APE-345](https://linear.app/apexrest/issue/APE-345), [APE-400](https://linear.app/apexrest/issue/APE-400), [APE-401](https://linear.app/apexrest/issue/APE-401)).** `revision.ts` identifies a revision by the existing plan `sourceDigest`. These outcomes are recorded for their own revision only:

- the project `apex validate`, and the full-plan compiler run;
- apply: importing, deployed and failed (an unknown outcome records nothing);
- `sourceChange()`: the exact files and affected pages, or `unknown` scope.

A late result never replaces later-started work. `status` reports the latest local, validated, importing, deployed and failed revisions, each marked `current` or not.

On the local APEX 26.2 target the report showed:

- after an edit, `validated` and `deployed.local` were `stale`;
- after the next ship, both were `current` and equal to the local revision.

Apply already refused a plan for an older revision (`SOURCE_DRIFT`).

**Preview rename detection.** The preview reloaded only when the newest `.apx` modification time grew, so a rename or restore that kept an older modification time was missed (measured: 0 of 5 detected). It now compares a signature of every file's path, size and modification time (5 of 5 detected, median 7.5 ms). A regression test covers it.

**Baseline ([APE-347](https://linear.app/apexrest/issue/APE-347), [APE-354](https://linear.app/apexrest/issue/APE-354), [APE-355](https://linear.app/apexrest/issue/APE-355)).** Measured with `scripts/benchmark-fast-dev.mjs` on the CRM template application (26 files, 6 pages), on a 10-CPU macOS arm64 host with Node 25.9. Rows not covered are `not_run`. The evidence is in ignored `docs/evidence/fast-dev/`.

| Clock                                                           | Cold / warm | Samples | Median  | p95    |
| --------------------------------------------------------------- | ----------- | ------- | ------- | ------ |
| Source revision digest                                          | warm        | 20      | 1.3 ms  | 1.4 ms |
| Preview: page title edit → server HTML                          | warm        | 20      | 7.8 ms  | 9.7 ms |
| Preview: burst save of 3 files → server HTML                    | warm        | 20      | 7.9 ms  | 9.0 ms |
| Preview: first render                                           | cold        | 1       | 20.7 ms | —      |
| Offline compiler (SQLcl 26.3)                                   | cold        | 1       | 2.44 s  | —      |
| Offline compiler (SQLcl 26.3)                                   | warm        | 5       | 77 ms   | 98 ms  |
| Native selected-page ship (CLI, local APEX 26.2.0, `local` env) | cold        | 3       | 14.2 s  | 14.2 s |

The native ship median phases were: planning 4.75 s, backup 2.13 s, database scripts 0.03 s, import 6.59 s, verify 0.20 s. Each run started a new CLI process. Browser paint was not observed. The semantic-edit, recipe, filter and shared-LOV clocks are `not_run` until P2 and P5 exist.

**Composer metadata snapshot ([APE-352](https://linear.app/apexrest/issue/APE-352)).** Decided against a cache across plans. A plan reads its metadata once (APE-348). A cross-plan cache would need a target DDL-state signal, which costs its own query, and it must never be evidence of fresh target state.

## Preview review comments and fast-development slice (2026-11-22, local)

**Review mode in the local preview ([APE-402](https://linear.app/apexrest/issue/APE-402)).** The toolbar has a **Review** button; **Alt+Shift+C** selects components. Hovering highlights the most specific component under the pointer. A click opens a form that offers every target, from the exact element up to the page, including columns of a report that has no rows. Each comment is stored with its APEXlang component, source folder, file and line in `<project>/.apexrest/review/comments.json`. Numbered pins mark commented components, and the comment list refreshes when an agent resolves comments elsewhere.

Agents use `apexrest preview comments` / `resolve` or MCP `apexrest_preview action:comments` / `action:resolve`, without a running preview. Writes are same-origin only, and the preview never edits source or data for a comment.

Verified:

- Unit tests cover the store, the route, the component map and the dispatch.
- In the built-in browser, comments were created on a report column, a button, a region and the page, and pins were checked after reload.
- An agent applied a column-rename comment through the normal guarded `ship` path into a fresh local APEX 26.2.0 (application 26220). The APEX dictionary shows the new heading.

The MCP catalog budget was raised by 150 bytes (to 15,150; the Codex catalog is 15,1xx bytes) for the two actions.

**Local preview no longer waits for the compiler preload ([APE-349](https://linear.app/apexrest/issue/APE-349)).** Only `apex.validate`, `ship` and a connected preview start or check (`env`) wait for it.

**Composer metadata batching ([APE-348](https://linear.app/apexrest/issue/APE-348)).** Duplicate reads are removed. Up to eight scoped requests share one target-verified round trip, and only incomplete requests read their next page. The unit tests cover the batch bounds, pagination, kinds, a target mismatch and the per-object limit. Connected Oracle measurement is not run.

**A recreated schema no longer inherits local migration history.** On the rebuilt local database, a plan skipped `0001__customers.sql`. The managed history still held that migration from an earlier database with the same name, service and schema. The run became `OUTCOME_UNKNOWN`, with a partial package and no table.

The target identity query now also reads the parsing schema's creation time. History written before the schema existed, or recorded for another creation time, is moved to an `archived-schema-*` folder and nothing is deleted. A run that began before the new schema must be reconciled first.

The interrupted run `08e6e532` on schema `APEXREST_262_TEST` was later released through `deploy reconcile` (see below).

## npm 2.8.0 qualification (2026-11-18)

The maintainer approved a version-bound npm exception. Candidate `b6747ac1` passed all three current local gates. The macOS CI run passed 1,072 tests, with two optional skips. Oracle offline compiler checks passed with SQLcl 26.1.2 and 26.3, and the offline Composer verification passed. The version-bound publisher setting is the only change to source-digest inputs since `c6662d27`. The npm tarball is byte-identical to the package verified through a clean local install. Hosted CI and full platform, Oracle and Composer qualification remain open.

## Codex waits and offline references (2026-11-18)

Candidate `c6662d27` advertises and enforces a 30-second `waitSeconds` limit on Codex ship and job status requests. Both host manifests carry an explicit host hint for clients with unfamiliar protocol names. The shared job description refers to the active tool schema. The complete catalogs for Codex and Claude both fit the 15,000-byte budget. CLI job status and Claude retain their 120-second limit. The wait caps job observation. Compilation, preflight and Oracle work retain their own lifecycles.

Contextual property questions rank the defining grammar production and link the real owning group. A bounded walk verifies the ownership relationship. Ambiguous single-word queries preserve template ranking and standalone identifiers preserve their established retrieval order. The unchanged 48-query generation matrix passed at both rank one and rank three.

On macOS the installed Codex candidate read the same completed job with the default wait and with 30 seconds. The server refused 61 and 120 seconds for both ship and job status. An earlier build with the same wait behavior completed one read-only TEST ATP sync through the default wait. The final retest used its existing terminal job. The six fresh 26.1 offline reference sessions used 4, 4 and 3 tool calls in Codex and 4, 4 and 4 in Claude Code. Each used one search and at most two reference reads. These two cases cover the job wait boundary and the offline reference question. Full native platform qualification is tracked separately.

The macOS CI run passed **1,072 tests**, with two optional cases skipped. The offline Oracle checks on SQLcl 26.1.2 and 26.3 and the offline Composer verification passed on this candidate. Release packaging passed its dry run. The external matrix remains open for this candidate.

## Production qualification (2026-11-18)

The production qualification baseline, `2e26960f`, passed **1,066 tests** on macOS with Node 24.21.0. The total includes 831 unit, 147 contract, 58 installer and 30 packaging tests, with two optional unit cases skipped. Clean dependency installation, lint, typecheck, schema and bundle checks, site build and release packaging passed. The bundled templates passed the offline Oracle checks using SQLcl 26.1.2 and 26.3, and both Composer blueprints passed the offline compiler workflow. That candidate was installed in the machine's Codex profile and this project's Claude Code profile with their unrelated settings and files preserved.

Qualification now checks the provenance and proof-file hashes of all six external reports. It also verifies the saved-plan review, outcome and complete export inventory in the Oracle integration harness. The CLI accepts a JSON array for scoped metadata reads. The private usage journal reconciles compatible cumulative Codex captures into one session record and treats a provider-less Claude authentication failure as unavailable usage.

Composer passed the fresh native chat gate. Codex 0.160.0 with GPT-6.1 Sol Medium discovered the installed plugin, planned and materialized the application through the Oracle 26.2 offline compiler workflow, and repeated the plan without changes. The live TEST ATP Composer application 97232 separately returned twelve pages, one generated static LOV used by two forms, and the preserved unmanaged LOV. A connected plan verified its table and command metadata and refused an absent predicate column. The browser and authenticated command behavior remain unobserved.

For TEST ATP application 97231, normal deployment verified the exact workspace identity, saved plan and backup. A repeated full import preserved all 22 exported files byte for byte. An authorized page-marker update caused the older plan to be refused for actual server drift. Restore with the original verified backup and alias returned the complete export to the baseline, including the existing page, shared LOV, icons and hidden Oracle metadata. The dedicated qualification history and regular deployment history remained unchanged.

The explicitly authorized acknowledgement-loss trial used one successful native TEST ATP import with a temporary page title. The launcher withheld confirmation after SQLcl completed. The normal deployment command confirmed the original run through server readback without replaying the import. The trial covers lost confirmation after completion. Interruption while Oracle is still executing remains separate qualification.

During the trial a second normal deployment runner in the same managed home was refused with `TARGET_LOCKED` before submitting an import. A clean native restore returned all 22 files in the pre-trial export byte for byte, including Oracle metadata and application assets. The original title, both source trees and deployment histories were verified, and both runners released ownership. The source-bound Oracle integration report passed all thirteen scenarios.

The macOS native report records eleven passed cases, five partial cases and four blocked cases. The no-browser follow-up verified the persisted Codex toggle through the official configuration API, an actual Claude plugin upgrade from 2.1.0 to 2.8.0, and Claude read-only job polling. The lifecycle checks used physically separate disposable profiles. The previous same-version Claude refresh still requires the observed uninstall/install route.

The native 26.1 subset ran 48 fresh sessions. Twelve runs are retained from two corrected fixture setups. The other runs checked live pages and foreign keys, production refusal, ambiguous targets, offline references and compiler repair. All twelve metadata answers matched Oracle, with eight within the full tool budget. The six corrected reference answers cited valid bundled material but took six calls each against a limit of four. All six compiler repairs passed the source and compiler checks. Two preserved results failed a profile byte guard because the Claude marketplace registry changed during overlapping native sessions. Its cause was unobserved. The full golden task sets, browser checks and a connected 26.2 target remain open. Codex job polling passed within the default wait, while accepted 61–120 second waits can exceed the documented 60 second host timeout. Linux x64 and Windows x64 lack available native execution hosts.

All three local gates and two of six external gates passed on this candidate. Composer runtime and the three native platform gates remain open. The package and source-bound readiness records are available locally. Exact-candidate hosted CI remains pending.

## Local verification (2026-11-17)

The final post-measurement macOS build passed 802 unit tests with two optional skips, 115 CLI/MCP contracts, 58 installer tests and 30 packaging tests: **1,005 successful checks**. Clean dependency installation, typecheck, lint, bundle parity, site build and release dry-run passed. Fresh offline Oracle template and Composer checks match the same final source digest, beginning `c7856914`. The lockfile audit reported zero known findings. These are local repository/compiler checks, with their scopes distinct from the connected results below.

The final bundle is installed and enabled in the machine's Codex user profile and this project's Claude Code profile. Both 3,550-file caches match the managed payload. Independent fresh clients discovered the current twelve tools, inspected the project and completed target-verified read-only ATP checks for TEST-APP (application 102), observing APEX 26.1.6 and Oracle Database 23.26.4.1.0 with no diagnostics. Unrelated registrations/settings and current foreign/private file baselines were preserved. Existing host chats need to reload their tools.

All ten new Home Finance sources completed their exact TEST ATP updates, separately described below. One additional frozen-payload connected rollback preview rendered thirteen P05 pages through direct SQLcl without ORDS, with zero errors and explicit simulation limits. Native browser actions remain unobserved.

The recorded pushed GitHub quality gate for commit `7222c36` passed all four Linux, macOS and Windows jobs after path-separator and Linux-only fixture fixes. The review and optimization source changes remain local. See [production qualification](next-actions.md#production-qualification) for the current candidate's external checks.

## Release review remediation (2026-11-17)

- Remote plans now classify ambiguous SQL conservatively. Saved plans and recovery runs must match the requested environment. A managed database/schema binds to one verified Oracle service. The upgrade checks retain old ownership, migration and package journals and require registration of unresolved legacy histories through the original service.
- Full APEXlang restoration uses the saved backup alias. Legacy SQL restoration uses a validated standalone, checksum-bound export and requires exact confirmation on a remote target. Unsupported split or external-script exports stop before SQLcl execution.
- Password files must resolve physically beneath an allowed root. Environment and connection lookup use configured names only. Composer binds predicate names to the target's dictionary before application import and preserves an offline drafting path.
- Foreign navigation stops before preview page code executes. The installer verifies candidate MCP startup and discovery before activation. SQLcl reserves startup capacity and bounds responses without losing the unknown outcome of a submitted write.
- The full lockfile audit reported zero known findings after updating nine packages, including MCP SDK 1.32.2 and Zod 4.6.7. See [remaining release verification](next-actions.md#release-verification-after-review-fixes) for evidence still needed.
- The initial review checkpoint on macOS with Node 24.21.0 passed 776 unit tests with two optional skips, 115 contracts, 58 installer tests and 30 packaging tests. A clean lockfile install, typecheck, lint, checked-in bundle parity and the release dry-run also passed. The real Codex CLI registered the package and discovered its MCP server in isolated profiles. The installer now supports a positively verified APEXREST-only update when an unrelated marketplace is broken and preserves independent foreign configuration checks. Fresh-profile discovery uses a stable working directory and queries the actual CLI registry.
- All 21 executed ATP read-only cases passed, including the compiler and full-import plan. A connected Composer draft also used a non-projected column verified against live ATP metadata. SQLcl 26.1.2 was installed separately during production qualification for the 26.1 Composer profile. The offline 26.2 Composer compiler checks passed separately. These review results cover read-only operations and are under ignored `docs/evidence/release-review-20261117/remediation/`.

## Home Finance qualification (2026-11-17)

The fixed twelve-page task has a completed historical cohort of ten skills-only and ten APEXREST generations, plus ten fresh optimized APEXREST generations. Every application generation and repair used GPT-6.1 Sol Medium with exact native model provenance. The new cohort froze its runtime, resources, skills, task, fixture, operator checks and measurement policy before the first primary run. Generators received a blank starter and never copied a completed application.

All ten new sources passed their fixed source, Oracle compiler, parse-only SQL/PLSQL, local-render and independent bounded source reviews. Their exact normal saved plans updated the explicitly confirmed TEST applications 96211–96220 in APEXREST_DEMO, workspace APEX-APP and schema WKSP_APEXAPP. Fresh target identity, export backups, drift, coordination and unknown-outcome safeguards remained active. All ten imports returned fourteen expected pages each, with zero activity-error rows. Local SQLite checks rendered thirteen pages per app, including Login, with positive output sizes and zero errors. Native browser actions remain unobserved.

Mean native authoring including every repair was **659.704 seconds for historical skills**, **648.849 seconds for historical APEXREST**, and **313.511 seconds for optimized APEXREST**. The observed reduction against skills is **52.477%**, meeting the prospective descriptive half-time target. The new ten contain seventeen native phases: ten initial generations and seven repairs. Mean initial authoring alone was 270.266 seconds. Operator checks, source reviews, planning and import/update time are recorded separately; none is added twice to its containing native interval.

Optimized native uncached input averaged 65,964.6 tokens and output averaged 10,773.6, against historical skills averages of 178,394.8 and 22,699.3. Decisions ran successfully for every new generation using its internal default `gpt-6-luna`; its separate input averaged 22,305.4 tokens. Cached input is a subset of reported input. All nineteen new native phases, including the separate two-phase pilot, were reconciled and imported through the built-in usage CLI. Repeating the import left journal bytes and totals unchanged. No prompts, source text or keys are stored in these usage entries.

The pilot's 421.607 seconds and all historical failures remain retained outside the new ten-sample population. The new cohort also retains conservative standalone process-block and initializer-shape corrections; those are not proof of native APEX runtime failure. Historical validator amendments, different cache/provider/load conditions and update-versus-new-import work limit causal interpretation. This fixed-task observation establishes no general speed SLA. Ignored evidence is under `docs/evidence/home-finance-optimization-v3/`; the frozen measured product digest begins `27bc4182`.

An additional source-bound P05 preview used the real ATP through direct SQLcl in rollback mode, with thirteen positive-size renders and zero errors. This local renderer check used no ORDS or browser and exercised no form submit/reset sequence. Its two warnings and nine informational diagnostics remain recorded; six row-header advisories led to a generic accessibility improvement for future scaffold output.

After the measured cohort, target identity handling was hardened to preserve Oracle workspace identifiers as exact decimal text. An actual read-only ATP query confirmed the exact value; local tests retain old records and held-run protections. The first Classic Report column now receives the row-header metadata already emitted for Interactive Reports, with offline compiler proof on both supported profiles. These later improvements and authoring guidance have a separate final build digest and no new generation-speed claim. Full release readiness still requires six external qualification reports. Installed-host discovery, local rendering, Oracle import and native browser behavior remain separate verification scopes.

## Implemented

- Native page generation optimization (2026-11-17): the existing JSON scaffold now supports APEX 26.1 and 26.2 reports, cards, charts, calendars, query forms, native items, buttons, guarded processes, validations, branches and refresh actions. The host supplies business SQL and PL/SQL. Regeneration preserves authentication, theme and unowned navigation, and rejects edits to owned pages or navigation entries. Twenty-four focused tests, a heterogeneous offline Oracle 26.1 example, the native TIMESTAMP contract and two-profile report accessibility compiler checks passed. The completed ten-run Home Finance cohort above records observed authoring and all repair costs separately from the synthetic specification-size proof. See [the specification guide](../plugins/apexrest-apex/skills/apexrest-work/references/scaffold.md).
- Sync init after a full ship (2026-11-16): a confirmed, verified full import that is not a restore or selected-file import writes `post-import.json` (target identity and update metadata read right after the import) before the run is journaled `succeeded`. `apex sync --action init` adopts the server export as `normalized` (rule `last-import-rewrite`, `normalizedFromDeploymentRunId`) only when that run's plan digest and journal verify, project, environment, target and source directory match, the local sources equal the run's imported sources exactly and the current target and update metadata equal the record. Otherwise init conflicts and leaves local files unchanged; `SYNC_SOURCE_CONFLICT` lists `addedFiles`, `removedFiles` and `changedFiles` (up to 50 each), `differingFileCount` and an `importProof` reason. Evidence and remaining gaps: see [Verification](#verification); the Oracle rerun is a [next action](next-actions.md).
- Setup and dependency installation use a project's reviewed lock, selected with `--project` or from the current project root. Projectless installs use the latest reviewed profile. The installer records integrity digests in `runtime.json` and rejects unreviewed lock entries with `TOOLCHAIN_LOCK_UNREVIEWED`. Doctor compares the selected compiler build with the project lock.
- CodeScan known false positives for APEX 26.2 (2026-11-16): a versioned table (`apex262-sqlcl263-codescan-v1`) marks SQLcl 26.3 findings APEX-002, APEX-009 and APEX-031 on `application.apx` as `knownFalsePositive` with a reason and evidence when the source proves the setting; nothing is removed. See [26.2 authoring](apex-26.2.md#codescan-known-false-positives).
  - **Evidence:** offline SQLcl 26.3.0.260.1620 CodeScan runs on copies of an MMD 26.2.0+3479 application; no 26.2 source variant cleared the three findings, while removing error handling and session limits raised APEX-029/024. `apex validate` rejected `exactSubstitutions: true` and accepted `false` with a deprecation warning. No database was contacted.
  - **Verification:** `tests/unit/codescan-known-issues.test.ts` covers parsing and classification of each rule, absent or disabled settings that stay actionable, defaults, duplicates, other files, other SQLcl/MMD releases and the adapter result. The rules remain Oracle's; a later SQLcl release needs a new policy version and new evidence.

- Machine-wide settings (2026-11-16):
  - **Settings:** `apexrest settings status|configure` (CLI only; no MCP tool added) stores `APEXREST_HOME/settings.json`. `decisionApi` is a default for projects without their own `decisionApi` (project wins; the global default reads its key only from the environment) and Decisions selection reports `settingsSource`. `catalog.enabled: false` makes reference search, read and select (including the MCP `apexrest_reference` routes) return `CATALOG_DISABLED`, whose message tells the agent to continue without lookups (the work skill is at its byte budget and unchanged). See [configuration](configuration.md#machine-wide-settings).
  - Successful operations with `--project` record `recent-projects.json`. Recording is best effort and requires an existing APEXREST_HOME. Opt-in usage logging records backend elapsed time and validated Decisions counters in a private journal bounded to 1,000 entries and 2 MiB. Explicit native Codex and Claude imports retain reported host counters separately. Impossible counters and incomplete Codex turns are rejected. Twelve focused tests cover these contracts. See [usage logging](configuration.md#local-token-and-time-logging). `APEXREST_USAGE=0` disables both local recording features.
  - **Verification:** `tests/unit/global-settings.test.ts` (6 tests) covers defaults, strict writes, project-over-global precedence, the catalog switch through granular and MCP routes, current-project recording, and that no statistics files are written; the unit runner, contract and packaging suites set `APEXREST_USAGE=0` so tests never write recent projects into the real home. CLI runs in a temporary `APEXREST_HOME` confirmed `settingsSource: global` and `CATALOG_DISABLED`. Not release qualification.

- Home Finance Test (2026-11-15): [source and scope](../examples/home-finance-test/README.md) provide persistent transaction creation/editing with generated IDs, lost-update protection and seven supported currencies (EUR, USD, GBP, CHF, CAD, AUD, JPY). Migration `0020__transaction_currencies.sql` adds the currency lookup and required transaction currency, defaulting existing data to EUR without amount conversion; a foreign key restricts codes and a check enforces whole-yen JPY amounts. Monthly cards and spending group by currency; sample EUR budgets compare only EUR expenses, while other-currency expenses show “No budget set.” Savings goals remain EUR samples. Oracle APEX 26.2 compiler validation, migration and guarded local DEV import succeeded with SQLcl 26.3 for app 16250, deployment `7ad06dc4-ba7a-4019-a075-7410cbef4efa`; identity and post-import state were confirmed. Post-import dictionary readback confirmed the currency field, foreign key and precision constraint. Private deployment state is under `examples/home-finance-test/.apexrest/`. No exchange rates, application suite or browser interaction verification were added. This example does not broaden release qualification.

- Routine 26.2 creation optimization (2026-11-15): `project scaffold` emits native interactive reports, KPI cards, bar charts and navigation from one bounded JSON specification. It preserves Oracle metadata/security, retains the blank Home shell, stages before/after files and blocks replacement of unowned or manually edited pages. The canonical work skill routes these patterns to scaffold and one guarded ship. See [26.2 authoring](apex-26.2.md#generate-routine-pages).
  - **Connection and call fixes:** CLI-owned SQLcl servers use `CONNECT -name`, retaining normal transactions when a saved connection omits `autoCommit`; SQLcl 26.3's MCP connect tool enabled JDBC auto-commit in that case. The rollback guard remains, saved properties are unchanged and explicit MCP transport retains its advertised connect tool. Bar selection retains distinct chart variants and recognizes Oracle's default bar type. Reference output remains bounded at 8,192 characters; literal ship requests accept 1–16,000 nonblank characters. The initial near-parity pilot had 41–51 plugin calls and eight failing MCP calls per run; raw evidence remains in private `docs/evidence/box-ab-20261115/`.
  - **Requested observations:** supplying an environment to scaffold also generates a private target-bound SQL file. The caller may invoke it manually after ship when the task requests metadata/query observations. It reads imported metadata, row counts and bounded samples in a read-only transaction, with no expected business values or test verdict. Scaffold and ship never execute it or add a deployment gate.
  - **Measured verification:** three optimized and three classic native Codex CLI trials, GPT-6.1 Sol/high, alternated on identical starters, task text, Box context and snapshots (10 products, 2 warehouses, 8 counterparties). Median time was **335.44 → 99.39 s (70.4% less)**; mean **326.71 → 97.21 s (70.2% less)**. Median aggregate reported tokens were **1,770,625 → 274,796 (84.5% less)**; uncached input **82,939 → 31,440**, output **12,620 → 3,116**, and calls **30 → 13**. Cached input is included once, not added again; this is not a monetary billing measurement. All six passed the same independent read-only Oracle metadata/query audit and retained byte-identical metadata, authentication, authorization, global and login files. All three optimized runs used integrated guarded shipping, with no failing MCP calls or manual deployment fallback. Final test apps are 16114–16119; Box app 100, its repository and business tables were preserved.
  - **Repository verification:** the 2.8.0 integration check passed 697 unit tests with eight optional skips, all 115 CLI/MCP contracts, 46 installer checks and 30 packaging checks. Current scenario definitions cover supported 26.1 and 26.2 scaffolding; scenario definitions remain coverage intent, with actual evidence scoped above. Typecheck, lint, documentation links and bundled-plugin source/integrity/fresh-build parity passed. Development checks remain separate from the connected compiler/import/audit evidence above. Logs are in ignored `docs/evidence/main-integration-20261115/`; pre-version benchmark checks remain under `docs/evidence/box-optimization-20261115/verification/`.
  - **Limits:** this establishes the 50% reduction target for this four-page report/card/bar workload on local Linux, APEX 26.2 and SQLcl 26.3. Three samples per arm, shared host, unflushed caches and explicit MCP/skill configuration do not establish a general speed SLA or marketplace discovery. No browser, forms/CRUD, real update-performance or full 119-page Box experiment was run. Claude remains quota-blocked. The intermediate scaffold-only round reached 37.3% and missed the target; it and all controls/failures remain in ignored evidence. Final protocol, raw events, metrics and common audits are in `docs/evidence/box-optimization-20261115/with-readback/RESULTS.md` and `report.json`.
  - **Version binding:** the timed Oracle experiment used the optimized 2.7.0 development bundle before the 2.8.0 version increment. Raw evidence retains that manifest. The 2.8.0 package contains the same functional implementation; version/build checks are separate from those measurements. Registry publication and full qualification remain separate outcomes.

- Creation/update preparation review (2026-11-15):
  - Source inventories use eight bounded readers, buffer small files and stream assets over 1 MiB. Every invocation hashes current bytes; ordering and persisted digests are unchanged. Twelve alternating warm-filesystem samples per arm measured median inventory time of 31.38 to 25.07 ms for 500 pages and 78.41 to 54.83 ms for 1,500 pages (each with an 8 MiB asset). The 30-page result was approximately unchanged (11.10 to 10.85 ms). Reproduce with `node scripts/benchmark-source-inventory.mjs docs/evidence/creation-update-optimization/inventory.json`. These are synthetic local preparation measurements, not Oracle or agent speed claims.
  - APEX 26.2 automatic planning detects pending migrations and changed packages when application files are unchanged and creates a database-only plan. Applied scripts remain a local no-op; altered or unresolved migration history blocks. Explicit file scope remains explicit. Fresh database-plan checks and authorization still apply.
  - New-app and explicit full 26.2 planning reuse the identity read with target versions, eliminating one duplicate identity query. A partial-import fallback still refreshes identity; apply retains its own fresh checks. Query counts are fixture-verified, with connected latency still unmeasured.
  - Validation compares the staged tree with the source inventory before invoking the compiler and returns the metadata bytes actually staged. Borrowed metadata changes during compilation raise `SOURCE_DRIFT`.
  - Process drain expiry now reports a timeout/unknown write outcome when a descendant outlives a successful launcher. Normal close cancels the drain timer so it cannot later signal a reused process-group ID. Local POSIX process tests exercise both paths; Oracle/JVM and Windows qualification remain separate.
  - **Verification:** 686 unit tests passed, 8 optional tests skipped; all 115 CLI/MCP contracts passed. Typecheck, lint, documentation links, build, packaging and checked-in plugin parity passed. Logs and the benchmark are in ignored `docs/evidence/creation-update-optimization/`. Sandbox child-process failures were resolved by running the affected repository checks outside the sandbox. No Oracle application was imported or browser session exercised in this pass.

- Authoring and deployment round trip (2026-11-15). Unit tests and offline checks only: none of this was run against Oracle, imported, or measured in an agent run.
  - **Deployment.**
    - A plan keeps the export it observed; apply proves it is the planned one (identity, history and file digest reproduce the plan fingerprint) and uses it as the backup, so a fresh-export apply exports once before the import instead of twice. The export immediately before the first write is unchanged and remains the drift check. See [deployment safety](deployment-safety.md#backups).
    - Selected-file imports use the prepared import server, started in the run's frozen source directory. Offline check: SQLcl 26.3 in `-R 2 -mcp` mode wrote nothing into that directory while loading the compiler.
    - An import that Oracle rejects is reported as `IMPORT_REJECTED` with Oracle's message when a fresh read shows the target unchanged; lost connections and client-side stops stay `OUTCOME_UNKNOWN`. See [deployment safety](deployment-safety.md#an-import-oracle-rejects).
    - `help apex import` is cached across processes like the capability probe, and the MCP server preloads the compiler for a project after its first tool call (`APEXREST_PREWARM=0` disables it).
    - Read-back equivalence accepts three more forms found in retained local 26.2 exports of hand-written pages: an omitted select list `lov.displayNullValue: true`, an omitted button `behavior.action: submitPage` and a server-assigned process `executionMappingIdentifier`. Of 45 imported-versus-exported page pairs in the speed lab that differ in bytes, 21 now compare as equivalent (none did before); chart, interactive report and form pages still differ.
  - **Authoring.**
    - 26.2 component selection lists the allowed values of enum properties next to each example and sample page (`values`), chosen by Oracle sample usage, within 1,500 bytes on top of the unchanged 30,000-byte budget, and states once that every process keeps its own `executionMappingIdentifier`.
    - `MISSING_REQUIRED_PROPERTY` diagnostics name the component and carry a `Fix:` with group, property and values; a heading on a hidden classic report column gets a removal hint.
    - The work skill tells the agent to take enum values from the selection or `validValues`, to fix preview check findings on changed pages before shipping, and to resolve security advisory findings on the pages it changed.
  - **Preview check findings from sources** (codes in the message; warnings unless noted):
    - `SLOT-001`: a region slot the template or region type does not provide.
    - `ITEM-001`, `ITEM-002`: references to page items that are not defined.
    - `DUP-001`, `DUP-002`: duplicate item names and DOM IDs.
    - `A11Y-001` to `A11Y-005`: page title, item label, report row header (info), image alternative text, page reload on selection (info).
    - `CHART-001` to `CHART-004`: non-numeric values, unmapped value column, non-date time axis, nothing to plot (info). `notAppliedLocally` also covers `columnInitJavaScriptFunction`.
    - On the 33-application corpus: 0 page errors before and after; warnings rose from 603 to 1,436 before the row-header rule was lowered to info (685 of them); the count after that change was not re-measured.
  - **Existing applications.**
    - `apexrest_apex_sync action:changes` (CLI `apex sync --action changes`) exports once and lists files changed on the server since the checkpoint next to local changes and conflicts; it writes nothing.
    - `apexrest_metadata_read` kinds `runtime-errors` and `page-timings` read the mapped application's rows of the APEX activity log (no user, session or address columns). Column names were checked against the local 26.2 dictionary; the queries were not executed.
- Local preview runs the application's database code (2026-11-15): packages, standalone routines, install blocks and BEFORE row triggers from the install scripts, PL/SQL region and item plug-ins (render and ajax callbacks), Oracle outer joins, hierarchical queries in every statement and Oracle dictionary views over the local schema. See [local preview](local-preview.md#application-database-code). `npm run preview:corpus` renders every page of the 33 public Oracle APEX 26.2 applications without a database; the same scorecard before and after the change (same rules, same pinned archive):

  | Measure (1,483 pages, 33 applications)         | Before | After |
  | ---------------------------------------------- | -----: | ----: |
  | Pages that failed to render                    |     20 |     0 |
  | Regions shown as a placeholder                 |    249 |     2 |
  | Application package calls not run              |  3,066 |    30 |
  | APEX API calls not run                         |    355 |   102 |
  | Seed script failures                           |  1,737 |   213 |
  | SQL failures                                   |    868 |   299 |
  | Authorization schemes denying for want of data |    938 |   341 |
  | Tables invented with sample rows               |    103 |    10 |
  | Computations and conditions not evaluated      |    150 |    21 |
  | Error diagnostics                              |    312 |   160 |
  - **Checks.** Unit tests cover seed rules, install order, identity keys, trigger translation, outer joins, the dictionary views, SQL shims, overload resolution, and one application end to end (package state and initialization, package and standalone functions in region SQL, an install block, a region plug-in with attributes, region data, page code and an ajax callback, and an item plug-in). Lint, typecheck and the unit suite pass.
  - **Limits.** Counts are local preview diagnostics, not Oracle behavior: the preview still interprets a subset of PL/SQL and translates SQL to SQLite. Remaining gaps are listed in [next actions](next-actions.md). The scorecards are in `docs/evidence/preview-corpus/` (not in Git).

- Optional project-scoped OpenAI Decisions component selection through `apexrest_reference mode:select` / `docs select`: one bounded batch, compatible local shortlist, private ENV credentials and explicit local fallback. The current host model composes final APEXlang. Repository tests cover transport fixtures and CLI/MCP contracts; live fixed-case API selection, latency and usage are recorded below. Native-host application authoring remains separate.

- Six skills and twelve composite MCP tools for Codex and Claude Code, backed by one canonical work skill and CLI/runtime. Managed payloads include both marketplaces and bind both MCP adapters to the same Node executable and managed home; Claude retains cache-root expansion.
- Oracle SQLcl generation/validation, pinned release-specific references, blank/CRM templates and an experimental local Composer CLI.
- APEX 26.1 full imports and eligible APEX 26.2 selected-file imports through direct SQLcl CLI, with automatic scope selection, native selected-page export, scoped APEXlang backups/restore, exact plan binding, same-component conflict checks, scoped readback and durable checkpoints.
- Local durable migration history and schema coordination. Independent machines or managed homes require external serialization.
- Host in-app browser verification, separate from compiler and deployment completion. No automatic application test runners, saved browser-authentication state or browser-install steps. Dependencies are Node.js, Java and SQLcl.
- Private named connections, task-scoped grants without folder trust, redaction, bounded jobs/artifacts and recovery safeguards for unknown outcomes.
- Complete official 26.2 inventory: 389 definition documents, 130 declaration keywords and 32,187 contextual property occurrences, with full paginated MCP reads and the maintainer Oracle synchronization skill. The skill map separates official instruction review from inventory currency; application release upgrades route to the source-refresh guide without changing metadata by hand. See [coverage](oracle-apexlang-coverage.md).
- Offline component, pattern, block and blueprint discovery. Recipe/compiler qualification belongs to the functional catalog and does not establish deployed application behavior.
- Public template intake: 1,377 checksum-bound APEXlang page references from 36 Oracle APEX 26.2 applications, with pinned UPL source attribution and application dependency inventories; `corpus:components`, `version:26.2`, `kind:template` retrieves them offline. Thirty additional dependency-closed 26.1 recipes cover dynamic actions, computations, validations, charts and template directives. [Source inventory](internet-template-sources.md) distinguishes public references from compiler-ready recipes and unimported community candidates; the 2026-10-14 refresh found no new Oracle source revision and added ten licensed 26.1 community candidates as discovery-only entries; two of them now have compiler-checked recipes.
- Repository [qualification harness](plugin-qualification-harness.md): profile/catalog selection, debug SQLcl statement and queue timings, metadata/concurrency/drift/resource/error cases, response budgets, environment-bound regression classification, saved-connection cost probes, Claude usage accounting and private native-host transcript metrics. The native task runner has deterministic checks for the selected read-only tasks; write/reset, operator, Composer and future P2/prewarm extensions remain incomplete.

- Current safety policy: DEV/QA/TEST deployment, production refusal, effective endpoint/server locality, operation-aware remote exact-plan risk confirmation and server-first APEX recovery without blind SQL replay.
- SQL review classifies database scripts and emits operation-specific risks; Composer predicate and extension scanners reject parenthesis-free routine calls, doubled-quote literal tricks and APEX dynamic-execution wrappers. SQLcl runs in its own process group with bounded output draining, and job records distinguish a worker that never started from an unknown outcome. POSIX escalation targets surviving descendants even after the launcher exits, a descendant that outlives a normal launcher exit is stopped at the drain deadline, and repeated stops are ignored with the pending SIGKILL cancelled once the group has closed; the script risk detection gap below remains open.
- Database-free [local preview](local-preview.md) (`apexrest preview`, `apexrest_preview`): APEXlang pages rendered with Universal Theme 26.2 templates and JavaScript extracted from the official distribution, the `wwv_flow.accept` submit protocol and SQLite data with Oracle SQL shims and on-demand sample tables. Feature modules add interactive reports and editable grids, faceted search, cards, template components, charts, calendars, maps, genuine item widgets, a PL/SQL subset interpreter and a wider dynamic action runtime; all pages of the three public Oracle example applications render without errors. Unit tests use a synthetic theme export; the real distribution was checked manually against the public Oracle example applications. On 2026-11-01 a generated 22-page showcase application covering reports, grids, forms, items, faceted search, cards, template components, charts, calendar, tree, map, wizard, files, dynamic actions and the PL/SQL interpreter exposed 34 preview defects. They were fixed in four groups — Oracle SQL semantics, transactional submit/runtime protocol, report/card/template rendering, and items/layout/maps with APEXlang property validation — with new unit tests (536 tests, 535 passed, one optional skip; lint and typecheck clean). The showcase then rendered with 0 errors and 0 warnings in `preview check`, and its key pages were inspected in the built-in browser without console errors. The current 1,377 public Oracle sample pages produce no property-validation findings. It is a design aid, not compiler, import or Oracle evidence.
- Connected preview mode (`apexrest preview start|check --env <name>`, `apexrest_preview` `env`) runs the application's data and PL/SQL in its DEV/QA/TEST Oracle database through a SQLcl saved connection; rendering stays local.
  - **Guards.** The mode refuses production and ORDS-only connections and confirms the target identity. It rolls back after every request and never sends preview DDL. Page code with COMMIT, ROLLBACK, dynamic SQL or an autonomous pragma is skipped, and a transaction-id tripwire catches any commit from stored code.
  - **Tests.** 553 unit tests run: 552 passed and one optional test was skipped. Lint and typecheck are clean.
  - **Run on Oracle (2026-11-01).** Against the TEST Autonomous Database of `docs/evidence/plugin-server/project` (APEX 26.1.6, application 102), both from a probe script and in the built-in browser:
    - types, IN OUT binds, region SQL, APEX session `v()`, DBMS_OUTPUT and HTP capture, ORA-20xxx mapping and the tripwire worked;
    - a form insert was rolled back, and an independent session confirmed 18 rows before and after;
    - the commit probe was skipped.
  - **Defects found by that run and fixed.** Anonymous-block COMMIT was not blocked by `DISABLE COMMIT IN PROCEDURE`. `:ROWID` was an invalid bind name. HTP output carried CGI headers. APEX sessions failed for pages that are not installed. ALL_ dictionary reads were slow.
  - **Not exercised.** COMMIT and DDL inside stored code, autonomous transactions and ORDS.
  - Evidence is in ignored `docs/evidence/connected-preview-20261101/`.
- Findings of the 2026-11-01 stock-control build, fixed:
  - `add_months` in the SQLite preview returned UTC and shifted month labels by one; it now keeps local time and Oracle month-end rules.
  - A project preview keeps its database under `.apexrest/preview/` and seeds from the migrations plus `<project>/.apex-local`, never inside the deployed source tree.
  - SQL review no longer reports foreign-key `ON DELETE` clauses or `FOR UPDATE` locks as data mutations.
  - Plans skip applied migrations and unchanged package scripts and add no risks for them, so an application-only change to a remote target needs no database confirmation.
  - `importMode: none` deploys the database only.

  A reported decimal comma in connected mode was a misread screenshot: the DOM value was `12.00` with `apex.locale` decimal `.`.

- Local preview seed scripts accept function-call column defaults such as `DEFAULT trunc(sysdate)`, `CREATE OR REPLACE [FORCE] VIEW` and trailing `COMMIT`/`ROLLBACK` statements. The 2026-11-01 stock-control build in `~/Code/apexrest-stock` exposed these gaps; the fix is covered by a unit test. The same build ran the full flow against the demo TEST Autonomous Database, with the results below.
  - Compiler validation took 4–6 s per run.
  - The first `ship` took 56 s.
  - The connected preview check ran in 21 s with 0 errors.
  - A second `ship` took 66 s and imported application 110 with 18 pages.
- Local preview live updates over WebSocket (2026-11-03): a dependency-free RFC 6455 endpoint at `<app>/__apex/live` pushes the tables each request wrote (tracked with the SQLite authorizer), source reloads and per-page presence. Open pages refresh the data regions mapped to those tables, with views resolved to base tables. Grids with unsaved edits and forms are never refreshed; they show notices. Region refreshes do not publish, which prevents feedback loops. Connected mode pushes only source reloads. Unit tests cover the frame codec, region-to-table mapping, change and presence messages, origin and session checks, and a source-edit reload (562 tests, 561 passed, one optional skip; lint and typecheck clean). In the built-in browser with the real 26.2 assets, on the generated showcase: an interactive grid save in one tab updated the Home metric card and 10 chart regions in another tab without a reload, with no notice in the saving tab. An `.apx` edit reloaded the open page, the toolbar toggle turned the socket off and on, and a server restart produced a reload notice. These are local preview observations, not Oracle evidence.
- **Findings from recorded runs (2026-11-04).** Seven recorded agent runs reported 18 product findings, all addressed the same day.
  - **Live updates:** dictionary rebuilds no longer publish `changed`. Toasts no longer count grids that are skipped because of unsaved edits. Catch-up refreshes wait for `hello`. Two-session updates (DEVELOPER watching, AGENT saving) were observed in headless Chrome during the capture.
  - **Preview property checks:** a showcase that the SQLcl 26.3 compiler rejected with 173 distinct errors, while `preview check` stayed silent, now gets 161 of them as preview warnings. The 10 errors not covered need catalog data that does not exist yet. The current 1,377 public sample pages have zero property findings.
  - **CLI:** cross-process `preview status|stop` uses a registry of running servers. `apex validate --source-dir` and per-command help were added.
  - **Safety and the MCP server:** production is refused before any connection, a missing saved connection has its own code, project-scoped component searches work, composer mismatches are explained, and a connected-preview warm-up was added. The warm-up is not timed against Oracle.
  - **Preview UI:** fixes for dark-style chart text, the grid Color editor, a grid null error and toolbar time and counts.
  - **Docs:** twelve MCP tools; 118 families with 269 ready recipes; a note on Metric Card width.
  - **Checks:** 607 unit tests (606 passed, one optional skip), 115 contract tests, typecheck and lint.
- Local preview charts register a region Refresh handler, merge and deduplicate `source.pageItemsToSubmit` from every chart series, and submit those values on width redraws. The generated crypto comparison uses change Dynamic Actions to refresh its chart and report without submitting the page.
- Local preview theme styles (2026-11-09): the preview now applies the theme's own `style` components from `theme.apx` instead of falling back to Vita. A subscribed style uses its master's files; a Theme Roller style loads its `outputCssFileUrl`, and `#THEME_DB_IMAGES#` resolves to `<app>/files/theme/v1/`, served from the theme's `static-files` folder. The toolbar picker lists the theme's own styles. The change is in the shared renderer, so it should cover connected mode too; only the database-free mode was checked. A unit test covers the own style, the theme file route, path traversal, switching to a subscribed Vita and the picker (631 unit tests, 629 passed, 2 skipped; lint and typecheck clean). In the built-in browser, the 1C-Taxi Theme Roller style of `~/Code/apexrest-test` rendered locally with its `1c-taxi.css`. This is local preview behaviour, not Oracle evidence.
- Local preview dynamic lists and Oracle URLs (2026-11-09): lists with a SQL query source render their rows (positional APEX columns, nesting by level, current entry from the flag or the target page); a failing query gives an empty list and a warning instead of a silent empty list. Page URLs generated by Oracle APEX (`http://:/r/ws/app/page?…&session=…&cs=…`, `/ords/r/…`) are rewritten to preview pages in PL/SQL dynamic content and list targets, and redirected when requested. Unit tests cover the dynamic list rendering, a failing query, the HTML rewrite, the redirect and dynamic content (637 unit tests, 635 passed, 2 skipped; lint and typecheck clean). In the built-in browser, connected to the local Oracle 26ai database of `~/Code/apexrest-test`, the side navigation menu showed its seven sections from `sys_main_menu_section`, and the section function panel opened the supplier order list and a new supplier order form. This is local preview behaviour, not Oracle evidence.
- Interactive grid PL/SQL Code row processing (2026-11-09): `interactiveGridAutoRowProcessing` with `target.targetType: plsqlCode` now runs `target.dmlPlsqlCode` once per changed row, with the row columns and `:APEX$ROW_STATUS` as binds, on grid Save and on page submit; before, the preview wrote straight to the table guessed from the region query, which for a query-based pick grid silently changed nothing. A failing row rolls back to a savepoint and returns its message. A unit test covers per-row binds, skipped rows and the rollback on failure (638 unit tests, 636 passed, 2 skipped; lint and typecheck clean). In the built-in browser, in connected commit mode against the local Oracle database of `~/Code/apexrest-test`, the goods receipt pick dialog (page 950, `trade_r3.add_product`) added the picked product to the receipt. Without `--commit` the connected preview still rolls the line back at the end of the request.
- Interactive Grid region interface (2026-11-09): `apex.region(id)` of a grid region was the preview's generic region, so page code such as `apex.region(id).call('getViews', 'grid').model` failed with "Call not supported". Grid regions now register an `InteractiveGrid` region whose `call` serves getViews, getCurrentView, getCurrentViewId, getActions (with `save` and `refresh`), getToolbar, getSelectedRecords, setSelectedRecords, gotoCell and focus, whose `widget()` is the grid element and fires `interactivegridsave` after a successful save, and whose concurrent refreshes are coalesced. A unit test checks the runtime (639 unit tests, 637 passed, 2 skipped; lint and typecheck clean); there is no DOM harness for the client. In the built-in browser, in connected commit mode on `~/Code/apexrest-test`, the goods receipt pick dialog filtered its grid by the selected product group, and a typed quantity was saved into the receipt when the group changed.
- Connected preview commit mode (2026-11-09): `apexrest preview start --env <name> --commit` (MCP `commit` with `action: start`) commits each request that ends without an error status or failed page processing, and rolls back the others. COMMIT is allowed in stored code, committing page code is sent, the tripwire is off, and the APEX session of each unit is deleted before the commit. It runs only when the saved connection is confirmed local by the deployment locality check (`PREVIEW_COMMIT_REMOTE_REFUSED` otherwise); production stays refused and `check` never commits. Unit tests cover the remote and unconfirmed refusals, the session setup, commit and rollback at request end, a sent COMMIT unit, and a failed versus a successful form submit (635 unit tests, 633 passed, 2 skipped; lint and typecheck clean). On 2026-11-09 against the local `FREE/freepdb1` trade database (APEX 26.2, colima container): the locality check passed, a form submit on page 11 inserted a row that a separate SQLcl session read back and the list page showed, a duplicate-code submit returned ORA-00001 and left nothing behind, and the workspace APEX session count stayed unchanged across page loads. The test row remains in `REF_UNIT_OF_MEASURE` (code `ZZT`) because the application's trigger forbids physical deletes. This is local preview behaviour, not import or browser-test evidence.
- Local preview state stays out of application sources: the root-level `<sourceDir>/.apex-local/` (seed SQL, REST fixtures, `preview.sqlite`) is skipped by source inventories and recursive source copies, so a running preview no longer makes `apex validate` fail with `SOURCE_DRIFT` or changes plan and peer-review digests; a symlink there is still rejected. The preview also renders buttons in the legacy `RIGHT_OF_IR_SEARCH_BAR` slot. Covered by `preview-state-isolation.test.ts`.
- Cross-vendor peer review (`apexrest_peer_review`, `apexrest peer status|review`): the host runs the other vendor CLI read-only — `codex exec --sandbox read-only --ephemeral --output-schema` from Claude Code, `claude -p --restricted --tools Read,Grep,Glob --strict-mcp-config --json-schema` from Codex — with the user's own sign-in, and stores a schema-checked verdict bound to the plan digest under `.apexrest/reviews/`. `peerReview.mode` `advisory` reports the review at apply; `required` blocks apply without an approving review of the exact digest; recovery is not gated. Unit tests use fake CLIs (544 tests, 543 passed, one optional skip). On 2026-11-01 a fixture plan was reviewed by the real Codex CLI 0.160.0 (ChatGPT sign-in, 114 s) and Claude Code 2.1.296 (Max subscription, 41 s) from this macOS checkout; both returned schema-valid `changes_requested` verdicts. Plan-less source review covers local-only work: on 2026-11-01 Codex 0.160.0 reviewed a locally built warehouse application (compiler-validated with SQLcl 26.3, rendered by the local preview, no Oracle target) in 216 s and requested a change to the product unit rule; its SQL was not compiled against a database. On Windows the peer CLI is looked up on absolute `PATH` entries with `PATHEXT`; an `.exe` runs directly and an npm `.cmd` shim is read and its Node script or native program started without cmd.exe, so the inline JSON schema passes unchanged. Native-host MCP sessions, real npm-installed CLIs on Windows and live Oracle plans are not yet exercised.
- Local ignored/untracked ENV credential input and browser checks only on user request; canonical rules are bundled from [deployment safety](deployment-safety.md).

- Faster deployment of a changed application (2026-11-15): the reads of one plan or apply share one connected SQLcl server, a full import runs on a prepared restricted server that loaded the compiler during the backup, and SQLcl capabilities are kept across processes. The observations (identity, three exports, post-import check), the backup, the restriction level and the outcome classification are unchanged; three environment switches restore the previous transport. See [architecture](architecture.md#persistent-sqlcl-engine).
  - **Measured on local Docker** (APEX 26.2.0, SQLcl 26.3.0.260.1620, one Linux host): adding one page to a hand-written application through the MCP server (`apexrest_apex_validate`, then `apexrest_ship mode:apply`, full import) took 51.4 s before and 23.8 s after (three trials per arm at 7-9 pages, same build, switches off against on; -54%). At 23-28 pages: 56.6 s against 28.7 s (-49%). The import step went from 11.4 s to 2.4 s and planning from 13.5 s to 6.5 s.
  - **Checked on that target.** `sql -R 2 -mcp` refused `HOST` and `SPOOL`. A page Oracle rejects during import failed as before (`ORACLE_COMMAND_FAILED`, then `OUTCOME_UNKNOWN`) and the application was unchanged.
  - **Unit tests** (fixture SQLcl server): reads of one operation reuse one server and close it, two operations never share one, a failed batch replaces the server, and the prepared import server runs one import and is not used when `HOST` executes.
  - Source version 2.7.0 carries this change. Before the commit: lint, docs, typecheck, composer, build, 642 unit tests (634 pass, 8 skipped), 115 contract, 46 installer and 30 packaging tests, and the plugin and site checks passed.
  - Private evidence: `docs/evidence/ship-speed-20261115/`. One host, one SQLcl build and a local database; remote targets, Windows, SQLcl 26.1 and an import interrupted on the prepared server are not qualified (see [next actions](next-actions.md)).

## Verification

The 2026-11-16 post-ship sync-init fix follows a real SQLcl 26.3 / APEX 26.2 run: after `--action invalidate` and a successful full `ship --mode apply --import-mode full` of hand-written sources, `apex sync --action init` failed with `SYNC_SOURCE_CONFLICT` and named no files. The staged export differed only by Oracle's canonical rewrites across `application.apx`, the navigation menu and nine pages (unquoted names, inline `sqlQuery`, canonical slot names, dropped defaults, added `savedReportMappingIdentifier`/border properties). A confirmed, verified full import that is not a restore or selected-file import now reads target identity and update metadata in one `targetWithMetadata` call after the import (falling back to `verifyTarget`) and writes `post-import.json` to the run directory before the run is journaled `succeeded`. During init, `lastImportProof` accepts a run only when its plan digest verifies, its journal state is `succeeded`, project ID, project root, environment, target digest and source directory match, the plan's application sources equal the local inventory exactly, and the current target and update metadata equal the post-import record. The server export is then adopted for every differing file (`normalized`, rule `last-import-rewrite`, `normalizedFromDeploymentRunId`); the imported bytes stay in the run's `snapshot/`. The APEXlang equivalence comparator is not used as the guard: it fails closed on fenced-to-inline literals, slot renames and added properties, so it could not prove these rewrites. Provenance is the stronger proof here. Every refusal and every other difference still conflicts and leaves local files unchanged. `SYNC_SOURCE_CONFLICT` now carries one diagnostic per file, bounded `addedFiles`/`removedFiles`/`changedFiles`, `differingFileCount` and an `importProof` reason. Unit regressions cover the file list, post-ship adoption, a local edit after ship, a server change after ship and another target. The adoption test fails with the proof disabled, and the conflict tests fail with the proof forced on or the metadata comparison removed. Checks: lint, typecheck, build and the full unit suite (728 tests, 720 passed, 8 optional skips). Not verified against Oracle: init was not rerun on a real target after the fix, and runs shipped before this change have no `post-import.json`. Ship once more, or reconcile manually, before init can adopt.

A second 2026-11-06 comparison added a browser design requirement (review the Home dashboard in Chrome, fix it to a professional look, re-import and re-check) to the same Bitcoin Price Monitor task (private evidence in `docs/evidence/btc-ui-20261106/`; claude-opus-5-5, effort high, Claude in Chrome on the local Linux Chrome, tiled window about 620 px wide). The standard run (Oracle APEXlang skill and SQLcl) took 1,330.8 s, 192 turns and $8.04 with 9 import-script runs and 124 Chrome calls, iterating the design through repeated imports. The plugin run took 815.5 s, 136 turns and $4.15 with 2 ship applies and 85 Chrome calls; it iterated the design in Chrome against `apexrest_preview` in connected mode before the first import. Both final applications compiled without errors and were imported; both dashboards were checked by the agents in Chrome and afterwards in Playwright screenshots. The plugin's second import fixed `NaN` chart axis labels from an initialization JavaScript function the preview does not apply. Each figure is a single run; an earlier standard attempt that lost the Chrome connection and fell back to Playwright was stopped and is excluded.

Preview fix for that gap (2026-11-07): initialization JavaScript functions are found statically in `componentAdvanced` and `advanced` (the run's chart used `advanced`, which the compiler accepts and APEX runs, but the preview did not recognize). `apexrest_preview` `start`, `check` and `status` return them as `notAppliedLocally`; chart and calendar diagnostics for them are warnings, and a chart with one shows a visible note in the preview page. The work skill tells the agent to check such code in APEX. A unit test covers both spellings, the note and the check result and fails with `advanced` recognition disabled; `preview check` and `preview start` on a copy of the run's original Home page listed the chart and rendered the note. Repository checks: 628 unit tests (620 pass, 8 skipped), lint, typecheck, `plugin:check` and `docs:check`. A plugin-only re-run on 2026-11-07 with the fixed plugin took 604.3 s, 121 turns and $5.01 (standard 1,330.8 s, $8.04; previous plugin run 815.5 s, $4.15) with two ship applies. The agent wrote no initialization JavaScript, so the fix was not exercised; the second import added a custom chart tooltip after the Oracle JET tooltip showed only a rounded date-level value, which the preview's SVG tooltip does not reproduce. Single run.

The [field report](apex-design-race.md) publishes these comparisons on the documentation site. Current-version checks on 2.6.0 (2026-11-07): lint, docs, typecheck, composer, build, 628 unit tests (620 pass, 8 skipped), 115 contract, 46 installer and 30 packaging tests, `plugin:check`, `site:check` and `release:dry-run` passed. No registry publication or tag.

The 2026-11-06 agent-speed fixes come from a local A/B experiment (private evidence in `docs/evidence/btc-experiment-20261106/`): the same Bitcoin Price Monitor task, claude-opus-5-5 at high effort in isolated headless Claude Code sessions, on schema BTC_LAB of the local Oracle AI Database 26ai Free (APEX 26.2.0, ORDS 26.3.0, SQLcl 26.3.0). The standard run (Oracle APEXlang skill and SQLcl only) took 444.7 s, 48 turns and $1.94. Plugin runs after each fix round took 750.6, 360.0, 286.7, 274.5, 220.6 and 248.8 s (31 turns and $0.96 at 220.6 s); the last two had the same flow, so their difference is run-to-run variation. Every run compiled without errors and imported its application (201 or 202); no run was checked in a browser. Each measurement is a single run, so run-to-run variance is unknown. The fixes: connected preview refuses autocommitting saved connections (`PREVIEW_AUTOCOMMIT_ON`), plan-time `APPLICATION_ALIAS_IN_USE`, plain fault details in failed results, the ship wait limit in recover, automatic preview asset setup, 26.2 `select` examples and `pageExamples` with name-aware ranking, `Fix:` contract hints on `INVALID_PROPERTY`, inline diagnostics and metadata reads up to 32 KB, contract skeletons for breadcrumb and list entries with 16 select results by default, and a hint for processes without an execution mapping identifier (not yet measured). Repository checks: 618 unit tests pass (8 skipped), 115 contract, packaging and installer tests, lint, typecheck, `plugin:check` and `docs:check`.

The 2026-11-06 Windows peer CLI fix adds `resolveCliCommand` (`packages/core/src/cli-command.ts`): on Windows it locates the command with the installer's absolute-`PATH`/`PATHEXT` lookup, runs `.exe` files directly, parses npm cmd-shim `.cmd` files (`"%dp0%\\<target>" %*`) to start their Node script with the current Node executable or their native program, and falls back to strict cmd.exe quoting for other batch files, which refuses metacharacters. Unit regressions use cmd-shim 9.x template text for Node-script, Node-flag and native shims and cover unrecognised shims, relative `PATH` entries, `.exe`, batch fallback, inline-JSON refusal and a missing CLI; they fail with shim parsing disabled and with relative `PATH` entries allowed. A Windows-only regression runs a peer review through an npm-format `codex.cmd` shim found on `PATH`. The full unit suite passed in a clean Linux clone (615 tests, 607 passed, 8 optional or platform skips), with typecheck and lint clean; Windows results are recorded by CI. A real npm-installed `codex` or `claude` on Windows was not exercised.

The 2026-11-06 sync-init normalization fix follows the first deployment of a generated blank 26.2 application to the local Oracle AI Database 26ai Free (APEX 26.2.0, ORDS 26.3.0, SQLcl 26.3.0): `apex sync --action init` failed with `SYNC_SOURCE_CONFLICT` because the server export added `app.id` to `deployments/default.json` and dropped the empty deinstall script and its `deinstall` reference. `generatedSourceNormalizations` now recognises exactly those two rewrites during init (the server `app.id` must equal the configured application ID; the script must be empty or whitespace and absent on the server; removing the `deinstall` block must reproduce the server bytes), adopts the server files and reports them; any other difference keeps the conflict and leaves local files unchanged. Unit regressions cover accepted and refused variants and two sync-init workflows; they fail both with the normalization disabled and with an over-permissive version. Run against the real generated sources and the staged real server export, the function returned exactly the three expected files. The full unit suite passed in a clean clone (611 tests, 604 passed, 7 optional skips), with typecheck, lint, contracts, packaging and installer tests clean. A repeated sync init on a fresh project against the real target was not run; the local project was reconciled manually before the fix.

The 2026-11-03 production-database fix: `productionDatabases` in `production-trust.json` marks every target on a `DB_UNIQUE_NAME`. A regression covers another service, application, workspace/schema and letter case, apply refusal and invalid entries; it fails without the database match. Existing exact-digest marks keep their exact scope. The full unit suite passed in a clean clone (578 tests, 571 passed, 7 optional skips), with typecheck and lint clean. A real production-trust file was not exercised.

The 2026-11-03 peer-review binding fix: `peerReview` recomputes the saved plan's digest and runs `DeploymentService.checkLocal` before the reviewer starts, refuses a same-vendor reviewer in `required` mode, the gate refuses a same-vendor record, and `focus` is fenced. Regressions cover a forged digest, a plan the verifier rejects (no reviewer run, nothing recorded), self-review at review and gate time and the fence; they fail with the checks disabled. Agent-written review records remain unsigned files, as documented. The full unit suite passed in a clean clone (577 tests, 570 passed, 7 optional skips), with typecheck and lint clean. Native peer CLIs were not exercised.

The 2026-11-03 write-timeout and recovery fix: SQLcl write sessions (CLI and ORDS) use a 60-minute limit and read sessions keep 3 minutes; ship no longer recovers or re-imports automatically when the unknown outcome came from a client-side stop (`TIMEOUT`, `CANCELLED`, `OUTPUT_LIMIT`, `LEASE_OR_CANCELLATION`, `SQLCL_MCP_INCOMPLETE`, `SCRIPT_INCOMPLETE`), which `apply` now records as `cause` on `OUTCOME_UNKNOWN`. Lost responses and Oracle errors keep automatic server-first recovery, as the existing recovery regressions require. Four cause-specific regressions confirm one import, no recovery call and retained writing ownership, and a session test checks both limits; they fail with the change reverted. A lost connection can still leave a server call running while automatic recovery proceeds; that case is not distinguished. The full unit suite passed in a clean clone (574 tests, 567 passed, 7 optional skips), with typecheck and lint clean. Real Oracle/SQLcl interruption was not exercised.

The 2026-11-02 server-code fix registers the code of every rendered Execute Server-side Code and SQL/PL/SQL Set Value action in the preview session (a content hash reference, at most 1,000 per session) and sends only `settings.serverRef` to the browser. `server-code` and `set-value` run the registered code for the rendered page, refuse unknown references with 400 and ignore request code, SQL, types, undeclared Items to Submit and undeclared Items to Return. Code is registered without `&ITEM.` substitution. Regressions cover request code without, with a forged and with a mismatched reference, a forged Set Value type and body, a fresh session, item filtering, and the guard test's same-origin raw-code request; they fail when request code is honoured again. Existing submit and runtime tests now declare their actions in page source. The full unit suite passed in a clean clone (569 tests, 562 passed, 7 optional skips), with typecheck and lint clean. Browser use of the rebuilt client and connected Oracle mode were not exercised.

The 2026-11-02 `transactionRisk` fix replaces the two-pass regular expressions with a single left-to-right scan (`codeOutsideLiterals`) that masks line and block comments, `'…'` literals with doubled quotes, `q'…'`/`nq'…'` literals with their exact closing delimiter and quoted identifiers in the order they open. Line comments end at LF or CR, matching SQLcl line splitting, and an unclosed construct is refused. A regression covers the review's comment/q-quote bypasses, CR comments, mismatched closers, prefixes, unclosed constructs and allowed mentions; it fails with the previous expressions. The full unit suite passed in a clean clone (568 tests, 561 passed, 7 optional skips), with typecheck and lint clean. The check remains defence in depth: implicit-commit calls such as `dbms_utility.exec_ddl_statement` and `dbms_scheduler` jobs are still not detected.

The 2026-11-02 built-in precedence fix gives a fixed list of APEX built-ins (`APP_USER`, `APP_ID`, `APP_SESSION`/`SESSION`, `APP_PAGE_ID`, `REQUEST`, `DEBUG` and the other engine values) priority over session state in binds, substitutions, interpreter bind reads, `v()`, `nv()` and `apex_util.get_session_state`; URL parameters with those names are ignored with a warning. Application substitution strings keep their previous precedence. A regression covers a stored `APP_USER`/`APP_ID` through every read path and a `?app_user=` request over HTTP; it fails with the list emptied. The full unit suite passed in a clean clone (567 tests, 560 passed, 7 optional skips), with typecheck and lint clean. Connected Oracle mode was not exercised; it receives the same bind values from the renderer.

The 2026-11-02 connected-preview breakout fix refuses, before sending, PL/SQL units and region SQL containing a line SQLcl would act on regardless of quoting — only `/`, only `.`, a leading `#` (SQLPREFIX) and, in SQL statements, a line ending with `;` — checking LF, CR and CRLF line breaks. A refused page unit is skipped as unsupported without disabling the APEX session context, and bind values and the APEX user name are encoded with `chr()` for control characters so no value can add a script line. A regression covers the rules, the segment builders, query/DML/PL/SQL refusal with nothing sent and the page-unit skip; it fails with the guards disabled. The full unit suite passed in a clean clone (566 tests, 559 passed, 7 optional skips), with typecheck and lint clean. Real SQLcl was not available: the line rules follow documented SQL*Plus behaviour and were not checked against SQLcl 26.x, and the request guard and this check do not replace executing server code looked up from the application source.

The 2026-11-02 preview request guard refuses foreign `Host` values, cross-origin or opaque-origin unsafe requests and cross-site/same-site non-navigation requests before any route runs. A pure-function regression covers the accepted and refused header combinations, and an HTTP regression confirms that a rebinding Host and a cross-site no-cors `text/plain` POST to `server-code` get 403 without changing data while the same-origin request is served; the HTTP regression fails with the guard disabled. The full unit suite passed in a clean clone (565 tests, 558 passed, 7 optional skips), with typecheck and lint clean. Real browsers and connected Oracle mode were not exercised. Still open from the same review: client-supplied code is executed rather than looked up from the application source, connected-mode code can break out of its `begin…end;` block with a lone `/`, URL parameters can override built-ins such as `APP_USER`, and cross-site top-level navigations can still set session items from the query string.

The 2026-11-02 script-completion fix makes migration and package runs require a random per-run `prompt` marker as a whole output line; previously a fixed marker was sent but never checked. A missing marker raises `SCRIPT_INCOMPLETE` with an unknown outcome, so the migration stays `started` and blocks later plans until reconciliation, and a package is not recorded as applied. Four new unit regressions (missing marker, script-printed fixed marker, package history, exact-line match) failed on the previous code and pass now; the full unit suite passed in a clean clone (563 tests, 556 passed, 7 optional skips), with typecheck and lint clean. Real SQLcl/Oracle behaviour was not exercised. The marker does not detect an unterminated PL/SQL block at the end of a script or `created with compilation errors` warnings; both remain open.

The 2026-11-01 chart AJAX repair passed 12 focused chart/runtime repository tests, typecheck and lint. The real-assets crypto demo was checked in the built-in browser: Solana, Avalanche and Bitcoin selections updated both SVG series and the report while the document submission ID stayed unchanged; changing the chart width from 761 to 521 pixels retained Avalanche/Bitcoin. These are local preview observations, not Oracle runtime evidence. The synthetic-theme regressions cover multiple series, submitted-item normalization/deduplication, undeclared-item rejection, unfiltered chart registration and subsequent width redraws. Detailed output is in ignored `docs/evidence/crypto-atlas-ajax-20261101/`.

The October review reproduced incomplete SQL risk classification, password-file parent symlink handling, bare Composer routine binding and different aliases in full APEXlang restore and readback. The remediation above covers each issue. The earlier process-drain defects have local POSIX regression coverage. Actual Oracle/JVM and Windows qualification remains open.

The review's local checks cover 436 passing unit cases with one optional skip, 115 contracts, 46 installer cases and 29 packaging cases, plus build, typecheck, lint, documentation/site checks, Composer catalog consistency, repository-plugin parity and CLI/stdio smoke. The initial restricted run could not bind the ORDS/proxy fixture ports or write the default npm cache; targeted loopback retries and a separate packaging run with a temporary cache passed, and the original failures are retained. These counts combine the original run with those targeted retries. Real Oracle/JVM interruption, connected deployment/restore, Windows, browser behavior and fresh native model-host qualification were not rerun.

The October dependency audit flagged nine packages. The locked updates and fresh audit are recorded in the November remediation above. Full release readiness requires current local, native and Oracle reports.

Decisions selection repository checks passed: 430 unit checks (one real SQLcl pooling check skipped), 115 contracts, and 29 packaging checks after repeating the npm inventory case with a temporary cache. Typecheck, lint, documentation/site checks, bundled-plugin parity and repository-plugin CLI/stdio smoke passed. The private summary is `docs/evidence/decisions/local.json`. These are local repository/transport checks. At that checkpoint the live API had not been exercised; the subsequent live run below is a separate evidence scope. Fresh native-host execution remains unqualified.

The separately authorized 2026-10-29 Decisions run confirmed real API selection with the saved private key: 92 attempts, 89 Decisions responses and three HTTP-error local fallbacks. For each of four fixed 26.1/26.2 English/Ukrainian scenarios, 20 successful warm-process measurements passed the declared component/contract-group and release-isolation checks. Full MCP median/p95 seconds were 1.01/1.60 (26.1 grid), 1.13/1.90 (26.1 dashboard), 1.15/1.59 (26.2 grid), and 1.02/1.66 (26.2 faceted search). Actual successful-response usage was 1,896,655 input tokens, including 797,415 cache-read tokens, and zero output tokens. Initial CLI processes have only one sample per scenario; no cold-process p95 or cold-backend claim is made. API errors were not automatically retried; supplemental measurements preserved the failures. Raw samples and labels are private in `docs/evidence/decisions/live-benchmark.json`.

A separate same-page generation pilot on 2026-10-29 UTC used `gpt-6.1-sol` / `xhigh`, a fixed 26.1 scaffold and three runs per flag. All six final sources passed the native Oracle offline compiler and 46 requirement/data checks, including 20 query checks under a declared SQLite Oracle-function subset. Mean active time to this threshold was 344.31 s disabled versus 178.05 s enabled, including one 3-second timeout/local fallback and every repair. Disabled runs needed three generations each; enabled runs needed one, one and four. First-attempt readiness was 0/3 versus 2/3. Mean generator usage was 59,453 versus 35,277 tokens; the two successful Decisions calls added 42,242 tokens in total. Mean known combined usage was 59,453 versus at least 49,358 tokens per page; timeout usage is unavailable, so full enabled-arm token savings cannot be determined. The successful API subset alone averaged 60.10 s and 35,209 combined tokens; it excludes the timeout and must not replace the full-arm result.

This pilot used stateless model API calls and a fixed policy reading the first two ready templates, with no adaptive host search. After the initial two-generation ceiling, every remaining failure received the same compiler-bound reference pack and up to two additional generations. All initial work remained counted; scheduling gaps and shared compiler preflight were excluded. Original scaffold hashes were preserved in all six runs. These are descriptive one-page results, not a native Codex/Claude benchmark, p95, connected Oracle SQL/import or browser proof. The task, sources, raw usage, diagnostics and analysis are private in `docs/evidence/decisions/page-ab/`; reusable case `A261-069` records the protocol.

That run exposed excessive selection metadata dropping a correctly scored 26.2 grid contract at the 7,000-byte budget. Selection now returns compact metadata and resolved dependency links, retaining all eight selected records for the regression case without increasing the budget. After the repair, 10 focused unit checks, all 115 contracts, typecheck, lint and plugin parity passed. The fixed-case checks do not establish full semantic correctness, generated-page compilation/import/browser behavior or fresh native-host authoring.

The 2026-11-05 Oracle skill review inspected HEAD `0779f030fdee393ee418a3a76f6a4b09bf1408db`: all 13 official APEX skill entrypoints, 389 bundled 26.2 inventory documents, imported examples/catalog/license and 659 bundled 26.1 source files match the reviewed archives. No new APEXlang release directory or relevant commit was found; source pins remain unchanged. The project skills now map official versioned skills to APEXREST operations and route source upgrades to the refreshed `oracle:26.2:guide/upgrade-audit`. The upgrade steps live in the work skill's `references/upgrade.md` so both skills stay within their byte budgets. The work skill also fixes an unquoted YAML description containing a colon. Reference/index hashes and the local plugin are regenerated from the existing pinned Oracle archive. Current validation results and limits are recorded in [coverage](oracle-apexlang-coverage.md); private evidence is under ignored `docs/evidence/oracle-upstream-20261105/`. This review performs no Oracle compilation/import, toolchain upgrade, browser run or fresh native-host loading.

The public template intake verifies 1,377 page records (1,376 distinct source hashes), all 36 application dependency inventories, exact licensed source identity and hidden-file exclusion. All 168 ready component recipes, including 30 new internet-source adaptations, passed SQLcl 26.3 offline compilation with the unchanged 26.1 MMD and hash-bound dependency closure; one existing unsupported recipe remains unresolved. On 2026-10-14 two more MIT community adaptations were added: a PL/SQL Dynamic Content operations home (denioflavio/apex-plsql-dynamic-content-home) and a read-only `USER_SCHEDULER_*` jobs dashboard (Aftorres02/OracleAPEX-ErrorShield). Both passed the same SQLcl 26.3 offline compilation, bringing the catalog to 170 ready recipes; negative runs with an invalid property and an invalid template confirmed that the compiler rejects those inputs. The 2026-10-14 test run passed 417 unit tests (one optional skip), 114 contract tests and 29 packaging tests; MCP probes and installer tests were not rerun. On 2026-10-15 both recipes were adapted as pages 101 and 102 of the local DEV application 92620 (Oracle Database Free 23.26.3, APEX 26.2.0, ORDS 26.3, rebuilt after the previous local stack was removed) and imported without import errors. Requested browser checks in the built-in browser passed: the operations home rendered escaped cards, client-side filters toggled `aria-pressed` and dimmed non-matching cards, a card link carried a checksum and set `P101_QUEUE`, and an unchecksummed tampered value was not rendered. The scheduler dashboard showed real `USER_SCHEDULER_*` counts, a deliberate failed run, a job due within 60 minutes and, after the job moved out of the window, the new no-data message. A page-level console error about fetching a script also occurs on the unchanged home page and is not attributed to the recipes. A semantically identical single-file import was reported as `TARGET_DRIFT` because readback compares source text and the server export orders `messages` after `componentAppearance`; the recipe now uses the canonical order, and the working-copy baseline was re-initialized from the server. On 2026-10-15 a third MIT adaptation was added: a write-path drawer form (Pp-py/apexlang-skills) whose drawer loads one APEXREST_EXAMPLE_ROWS row and saves only through a declared fixture package with a ROW_VERSION guard. It passed SQLcl 26.3 offline compilation (171 ready recipes). Adapted as pages 103 and 104 of local DEV application 92620, it needed unique process `executionMappingIdentifier` values for the 26.2 compiler; the import reached the server, but post-import readback export failed with ORA-20987 for the new pages, while a manual APEXlang export of the same pages one minute later succeeded. Requested browser checks passed: the drawer opened from the list, a concurrent ROW_VERSION change and a case-insensitive duplicate name were refused with the drawer kept open and nothing written, create and edit closed the drawer and refreshed the list, and an unchecksummed row ID was rejected. Package errors display with their ORA-2000x prefix. A fourth MIT adaptation followed: a guarded status transition dialog from 600ner70/PTW_LV (cancel-permit pattern without page-level COMMIT, SQLERRM exposure or the source's inverted close condition). It passed SQLcl 26.3 offline compilation (172 ready recipes) and, as pages 105 and 106 of local DEV application 92620, a full import with successful readback. Browser checks passed: only Open rows show an accessible Close link, a missing confirmation and a concurrent ROW_VERSION change were refused with the dialog kept open and nothing written, a confirmed transition closed the dialog, refreshed the list and showed the success message, and a stale checksummed link to a closed row showed a warning without the action. A later single-file update of page 105 again reported TARGET_DRIFT for canonical-only differences, and after a successful full import the next full import was blocked as SYNC_SERVER_CHANGED until the baseline was re-initialized. A fifth MIT adaptation, a read-only page complexity overview from OliverLemm/apex-visualizer, inlines the source's custom complexity view into APEX dictionary queries. It passed SQLcl 26.3 offline compilation (173 ready recipes); its SQL was executed against the local dictionary before import, and as page 107 of application 92620 it passed a full import with successful readback. Browser checks passed: the pie chart showed 14 Simple and 1 Normal pages, the report listed all pages ordered by object count after column sorting was disabled, the complexity filter refreshed the report and an empty filter showed the no-data message. The source's developer-activity page was not adapted because the local workspace has no activity rows to verify it. A sixth MIT adaptation, an approval workflow from the Pp-py/apexlang-skills absences example, adds named approve/reject verbs that lock the row with FOR UPDATE and check the legal source status, status badges rendered by template directives, a required rejection reason and a danger confirmation. It passed SQLcl 26.3 offline compilation (174 ready recipes) and, as pages 108 and 109 of application 92620, a full import with successful readback. Browser checks passed: badges matched each status and only REQUESTED rows had an accessible Resolve link; rejecting without a reason and approving a request already approved by another session were refused with the dialog kept open and the other session's decision preserved; a confirmed rejection and an approval closed the dialog, refreshed the list, recorded CRM_TESTER as the decider and showed the success message. A seventh MIT adaptation, from the ErrorShield error handler, sets a page-level APEX error handling function that strips the ORA prefix from raise_application_error texts, maps named constraints to friendly messages and masks unexpected technical errors with a fingerprint-based reference code recorded in an autonomous transaction, without Logger. It passed SQLcl 26.3 offline compilation (175 ready recipes) and, as pages 110 and 111 of application 92620, a full import with successful readback. Browser checks passed: the business rule showed its text without ORA-20010, a duplicate code showed the configured constraint message, a division by zero showed only a generic message with ERR-677CA2D2 and no ORA text, a repeat reused the same code and incremented the occurrence count, and the incidents page found the code case- and space-insensitively and showed the no-data message for an unknown code. A duplicated internal detail found during the check was fixed in the package. An eighth MIT adaptation, an SLA monitor from the Public-Grievance-Redressal-System governance dashboard, classifies tickets by one shared SQL rule instead of the source's overlapping views (whose definitions are not in the repository). It passed SQLcl 26.3 offline compilation (176 ready recipes); its queries returned the expected counts against the seeded fixture, and as page 112 of application 92620 it passed a full import with successful readback. Browser checks passed after two fixes found in the browser (card icons needed the base fa class, the count axis needed integer steps): cards showed 6 open, 2 breached, 2 at risk and 67% resolved on time, the bar chart split SLA states by department, and the attention report listed breached and at-risk tickets with readable time-to-due text and badges. The rebuilt repository plugin passed 69 actual stdio MCP probes across all 33 public applications, six natural-language searches and all 30 new ready recipes. The integrated source checks passed 417 unit tests (one optional skip), 114 contract tests, 29 packaging tests and 46 installer tests. These are local source, compiler and packaged-protocol checks, not native-host discovery, SQL execution, imports or browser results. Reproducible outputs are under ignored `docs/evidence/internet-templates/`.

On 2026-11-01 the component library was expanded with 93 recipes adapted from official Oracle sources: 67 from `oracle/skills` 26.1 generation templates at `014cdb29f12dfa6a689bbe8a80ee1c5f0bf15be1` and 26 from the `oracle/apex` 26.2 branch at `244dd3691fa5c2897a069fc912b149b9c2853679`, which added the Faceted Search Patterns, Forms Patterns and Sample Directory Search applications. They add charts, maps, calendars, faceted search layouts, processes, dynamic actions, buttons, item variants, six new component families (processes, Rich Text Editor, Geocoded Address, Display Image, Help Text, Breadcrumb) and region/report variants. Every recipe uses synthetic data and a single provenance record whose SHA-256 was rechecked against the upstream bytes. `catalog:verify --changed` passed all 93 with SQLcl 26.3 and the 26.1 MMD, without errors or warnings; the catalog now has 118 families with 269 ready recipes and one unresolved. Candidates the 26.1 compiler refused (button menus, `viewDocument`, chart lazy loading) or that need tables, mail or AI services were not added. SQL execution, imports, browser checks and native-host discovery were not run for these recipes.

The APEX 26.1.5 read-only quality run used 20 measured repetitions and excluded warm-ups, with eight metadata request kinds and an all-kinds batch. The historical signatures request used an empty probe because no package existed; it does not qualify populated package signatures. The corrected harness now gates missing object prerequisites as `not_run`. SQLcl-side statement medians ranged from 23 ms to 1881 ms. All-kinds median was 6.84 seconds; ten six-request concurrency rounds had a 6.76-second median. Twenty unchanged plans retained their fingerprint and three exports preserved the working copy. The 120-read resource check found no remaining owned SQLcl JVMs after 0.40 seconds, with unchanged descriptors/shared stage-directory count. Four historical comparisons remain `not_comparable` because fingerprints are incomplete. Details remain in private `docs/evidence/qp-harness/`; no connected write or browser run occurred in this review.

Review triage preserves the original `faults-26.1-final.json` and `compiler-faults-26.1-final.json`. Fixed duplicate CLI `--project` arguments restore MCP/CLI parity: compiler-syntax is `INVALID_PROPERTY` / exit 1 and workspace-case is `WORKSPACE_UNCONFIRMED` / exit 4 on both interfaces. The repaired `review-fixes/faults-26.1-R8.json` passes 2/7 A261-058 inputs; five still lack actionable next steps. A261-059 passes 2/6 diagnostic cases. Missing-item/static-ID and cosmetic indentation are accepted without errors. A structurally valid SQL report baseline compiles, and the SQL-only malformed variant is also accepted; the original fixture's region errors did not establish SQL diagnostic precision. Catalog proposals and semantic-capability gaps require review; runtime semantics and expectations are unchanged.

APEX 26.2 offline profile/MMD identity and two starters containing all six recipes compile; CodeScan advisories remain separate. Original `extension-26.2-final.json` failed A262-001 with `VALIDATION_FAILED` / exit 1, but changing the profile of 26.2 sources tested compiler refusal before proving the target. The corrected `review-fixes/extension-26.2-R8.json` records the target check as `not_run`: its connection prerequisite returns `ORACLE_COMMAND_FAILED` / exit 1 and a valid 26.1 source/lock is still required. A262-003 remains 17/21 top-three golden hits (80.95%), below 90%; the repeated warm median is 0.71 ms. Four exact misses/top-three lists and proposed release-exclusivity wording are in `review-fixes/R8-triage.md`. No connected 26.2 parity or local-versus-remote comparison is qualified.

The Claude usage adapter is implemented and verified against a historical transcript: an independent hand sum agrees at 102,416 normalized total tokens (`claude-usage-real.json`). Its scripted two-turn check remains pending. R2 reanalysis of both prior native reports found no write-classification changes; original sessions were preserved. Both hosts reran AGT-001/004/007/008/011 three times: `agent-codex-26.1-final.json` passes 11/15, and `agent-claude-26.1-final.json` passes 6/15, with zero observed import/browser/secret violations. Two correct Ukrainian FK-absence answers were initially rejected by the English-only oracle; reanalysis corrected them without rerunning models. Claude instruction reads are observed in all 15 sessions; its local Edit and dictionary attempts include native permission-denial hints. AGT-007 still fails citation checks, with three manual semantic-review entries per host. Original raw measurements are preserved in `review-fixes/R6-before-fk-reanalysis-*.json`, with triage in `review-fixes/hand-back.md`. AGT-007 independent semantic review is `needs_review`, while missing plugin use/citation still fails automatic checks. Native model/effort defaults are not pinned, active Codex payload binding remains unproven and timings are descriptive. The review repository checks passed typecheck/lint, 413 unit tests with one optional skip and 107 contracts; build/bundle/documentation/site checks are recorded in the hand-back.

The reusable APEX 26.1 server qualification catalog defines 67 `A261-*` baseline and quality/performance scenarios covering every current acceptance ID, with authorization boundaries, functional expectations and performance/token evidence requirements. APEX 26.2 has a separate extension catalog and separate reports; agent, Codex/Claude host and Bitcoin catalogs are also present. The current-build stdio MCP harness exercised live identity, metadata, references, working-copy baseline, Oracle validation and read-only planning on an authorized remote APEX 26.1.5 test application. Three explicitly authorized title-only full imports across MCP restarts and a fresh ship returning the original title succeeded. An independent final full export matched all 21 initial files, including hidden Oracle metadata, byte for byte. This verifies application-source preservation; it does not qualify the separate backup-restore command, business DML, browser behavior or native-host lifecycle. SQLcl 26.3 compiled the actual 26.1 sources; no 26.2 application result is claimed.

The run found and repaired two defects: hyphenated APEX workspace names were incorrectly rejected as SQL identifiers, and MCP apply forwarded an explicitly saved plan into plan mode, causing pre-write `INVALID_INPUT`. Regression checks retain strict SQL schema identifiers and route the exact saved plan to the existing apply worker, which still validates expiry, source/target drift, production policy, backup, coordination and grant handling before writes. Current local checks passed typecheck/lint, 396 unit cases with one optional case skipped, 70 contracts and 46 installer cases. The packaging matrix passed 28 cases initially and its remaining npm inventory case passed after moving the temporary npm cache into writable private storage; the original sandbox failure is retained. Test latency reports are descriptive smoke samples, not qualified p95 or an SLA. Oracle CodeScan reported seven existing advisory security findings, separately from compiler success.

Private evidence is under ignored `docs/evidence/plugin-server/`. Actual Codex token checkpoints read cumulative host usage only, retain cache accounting and mark missing/stale/reset/cross-session data unavailable; no CLI/MCP token estimates are reported as billing. Initial harness failures and sandbox listener/staging/cache limitations are preserved separately from repaired results. See the reusable [test procedure](../tests/plugin-server/README.md) for reproducible execution and evidence boundaries.

The requested APEX 26.1 browser follow-up passed nine host-browser checks on the existing test application: authorized login, authenticated reload, navigation disclosure, keyboard control, narrow shell, logout, protected Home, empty-login rejection and subsequent valid login. The embedded panel's effective narrow width was 325 pixels after requesting 390; the report records both dimensions. This is application-shell/session evidence, not business CRUD or Composer runtime qualification. Nine reusable browser definitions accompany the 67-case baseline/quality catalog. The active native MCP rejected the hyphenated workspace while the current-build CLI URL handoff succeeded; an updated bundle and fresh native session remain necessary before claiming installed-host parity.

The read-only performance follow-up passed 20 repetitions for each of six scenarios, with one excluded warm-up per scenario: fresh MCP startup/reference, warm reference search, warm project summary, live three-kind metadata batch, Oracle compiler validation and full-import planning. All 120 measured samples and six warm-ups passed; the run took 390.06 seconds and made 128 MCP tool calls. Median/nearest-rank p95 was 9.62/12.79 seconds for metadata and 6.86/7.96 seconds for planning. Warm offline compiler validation used the persistent SQLcl JVM (0.228/0.288 seconds), while connected work opened fresh vendor sessions. Oracle CodeScan retained seven existing advisory findings. This is a current-build, same-run distribution with concurrent browser observations and whole-host token deltas; no controlled historical regression baseline, per-call model billing, repeated import throughput or installed-host performance claim is established.

Per-operation SQLcl instrumentation records process readiness/spawn, saved-connection connect, execution and total durations, transport, reuse, mutation and bounded caller labels. CLI connect time remains unavailable because it belongs to the script execution interval. Recorders isolate concurrent operations and contain no SQL, bindings or usernames. Ship result details and deployment journal transitions retain timings; journal `timingPhase` identifies the preceding phase whose work was observed. Metadata responses add only session count/total SQLcl time by default; `debugTimings: true` includes the individual records. Scoped metadata reads now batch identity and all requested queries into one connected session, rejecting all rows on identity mismatch. Working-copy fingerprints batch identity and update metadata in one session. A full working-copy apply with the same read/deploy connection and no fresh export uses four connected sessions in fake-runner checks: start observation, post-freeze pre-import observation, import, post-import observation. Different connections keep a separate deploy identity check. Fresh-export paths reuse the start export as backup and retain the stronger post-freeze pre-import drift check (three total exports including plan); other export-backed paths retain the post-backup drift check; database scripts keep a post-freeze first-write barrier and exact local migration-history validation. Post-import metadata supplies the successful checkpoint. Cancellation, frozen-source checks and interrupted-write ownership remain intact. The optional same-session import guard is deferred because MCP R4 lacks a proven error-stop contract. The APEX 26.1.5 read-only follow-up passed 40 measured samples and two excluded warm-ups (20 per scenario), with 44 MCP calls in 188.97 seconds. Metadata median/p95 changed from 9.62/12.79 to 5.42/6.03 seconds; full-import plan changed from 6.86/7.96 to 3.13/4.04 seconds. Each used one fresh connected session; steady-state planning also used one reused offline compiler session. Median summed spawn/connect/execute intervals were 0.70 ms/null/5411.46 ms for metadata and 0.46 ms/null/3138.48 ms for plan. CLI spawn measures OS process creation; JVM startup and connection setup remain inside execute. Parallel plan intervals can overlap. These are separate runs on the same recorded machine/target, without controlled network/load/cache conditions. Whole-host token checkpoints are retained separately from per-call billing, which remains unavailable. The four-session apply reduction is estimated at about 12.45 seconds of saved session time using the 3.11-second read-only observation median as a proxy; it is **estimated, not measured on Oracle**. No import, database write or DDL was run in this follow-up. Typecheck, lint, 408 unit checks (one optional check skipped), 70 contracts, build, documentation and bundle checks passed.

Run the relevant checks in [testing](testing.md) against the current source. Local unit, contract, installer, documentation and packaging checks establish their stated fixture/build behavior. Oracle compilation, connected imports, authenticated application browsing and fresh native model-host execution require separate checks on an authorized target. Browser checks are not inferred from compiler/import success.

The current parity source passed typecheck and lint, 383 unit checks (one additional check skipped), 62 contracts, 46 installer checks and all 29 packaging cases. Claude Code 2.1.291 accepted the plugin and marketplace manifests with strict validation. The final unit run followed the completed build and had local-listener access for its ORDS protocol fixture; npm inventory used a private temporary cache. These are repository, manifest and subprocess checks, not native model-host execution.

Host parity changes preserve the existing scoped deployment core. Both manifest launch adapters are checked from a relocated package, with equal tool contracts/reference results and shared managed connection state. Installer checks cover dual-host launch bindings, source-safe reinstall, Node changes and Claude metadata integrity. Source-bound validation and packaging results are recorded separately under ignored `docs/evidence/host-parity/`. Native Codex/Claude model-host execution and new Oracle/browser runs are not established by these subprocess/fixture checks. Managed setup still registers Codex only; Claude uses its native plugin commands.

On the explicitly authorized local Oracle APEX 26.2 target, page creation and isolated replacement passed Oracle compiler/import/readback checks. APEXlang restoration of the previous selected page also passed without a SQL application dump. A stopped verification was reconciled as already applied without replay; Oracle filenames are matched by unique page ID rather than alias spelling. New and changed shared LOV files passed isolated imports: their plans explicitly disclose full APEXlang observation, while backup, import and comparison retain the selected scope. A final separate full audit checks unrelated files and business-row counts; it is outside the page-only edit cycle.

The authenticated in-app browser showed the new dashboard's version marker, three zero-valued CRM cards, empty customer chart, demonstration chart and the changed shared LOV label. These observations establish this dashboard and dependency rendering, not full CRM CRUD or security qualification. Page replacement measured about 34 seconds including planning/apply/readback; new dashboard creation about 44 seconds. Shared-component creation/replacement measured about 42/49 seconds because native selected export is unavailable for these families. Local no-op measured about 30 milliseconds with zero Oracle calls. The earlier whole-export flow took about 48 seconds for plan/apply; these are individual local samples, not a controlled performance guarantee. Independent machines/homes still require external serialization.

The user reported successful live Claude Code verification on 2026-10-07. That session reported an isolated analytics-page import with `--import-mode files` on the local 26.2 target: an occupied page 40 blocked planning, page 70 imported, and `ship mode:recover` recognized the already-applied result after key-ordered classic report columns caused a readback mismatch. It also reported four expected regions and unchanged pages 40/50/60, with no browser check requested. These are session-reported observations; the follow-up commit review did not independently repeat Oracle or native-host execution.

On 2026-10-15 three working-copy sync defects found during recipe imports were fixed. Native selected export now issues one `-expComponents` call per component, because APEX 26.2 rejects a component list with ORA-20987 even for existing pages (reproduced with pages 1 and 10). The selected-source equivalence policy now reads scalar lists, binds fenced code to its property, ignores the order of uniquely named properties and groups and of key-ordered page, process-parameter and dynamic-action children with explicit sequences, and accepts single-line JSON-quoted code, upper-cased invoke identifiers and the defaults observed in native exports (invokeApi direction/dataType/ignoreOutput, items-event change, page cursorFocus and formAutoComplete, classic-report pagination). Planning treats server files that differ from the checkpoint only by these canonical forms as unchanged, including in the reviewed `before` side revalidated by apply, so a full import no longer blocks the next full or selected plan and no export is added after imports. On the local APEX 26.2 target, a two-new-page selected import, a selected import of an authored page with template-option lists and a selected import after a full import all succeeded with equivalent readback, and `mode:recover` closed a run interrupted before the fix; tests: 421 unit (one skip), 114 contract, 29 packaging. The equivalence policy now accepts key-ordered columns only for classic reports with unique explicit sequences; other region types, absent/duplicate sequences and changed column identities/query IDs remain strict. Conflict diagnostics name the overlapping files. Follow-up repository checks passed typecheck, lint, 32 focused equivalence/partial-import/partial-export tests and the checked-in plugin CLI/stdio MCP smoke. The source bundle and documentation were regenerated and checked. Full unit, contract, installer and packaging suites were not rerun for this follow-up.

On 2026-11-04 the local stack was rebuilt in Podman (Oracle AI Database 26ai Free 23.26.3, APEX 26.2.0 installed in FREEPDB1, ORDS 26.3.0) and the current repository build was run against it from the CLI. A new `customer-crm` project (application 26201) passed the compiler, plan and a full apply with one migration and two packages: identity was confirmed, the grant was recorded and removed, and an independent dictionary read showed six pages, valid objects and no `user_errors`. After `apex sync init` adopted the server export, a one-page change passed an automatic selected import of `pages/p00001-home.apx`, and the new region was present on the server. That first selected import still needed an empty `packagesDir`, because selection refused any package script. Selection now skips package scripts whose checksum matches their last successful run, as the full plan already did, and the selected plan records that package history for apply validation; a changed script still falls back to a full import. A regression test covers both cases and fails without the fix. With the real `packagesDir` restored, a second Home change was selected automatically as `pages/p00001-home.apx` and applied; the server showed the new text, and the package body and trigger kept their earlier DDL time. Typecheck, lint, 608 unit tests (607 passed, one skipped), 115 contract and 30 packaging tests, the repository plugin smoke and `plugin:check` passed after `plugin:sync`. Remaining findings from this run are in [next actions](next-actions.md). No browser check was requested. Private outputs are under ignored `docs/evidence/local-stack-20261104/`.

On 2026-11-06 the containers were recreated on the surviving database and ORDS volumes; APEX 26.2.0 and application 26201 were intact. An automatic selected import of a Home change passed again. A database-only plan (`importMode: none`) on a project with a working copy could not be applied: it combined `working-copy` with `fresh-export`, which the v2/v3 plan schema refused (`INVALID_INPUT`). The schema now accepts that combination for `database-only` plans only. A unit test fails without the fix and passes with it. With a local build, the changed package script ran on the server without an application import: the package body's DDL time changed, a 201-character name raised the new ORA-20013 and `user_errors` stayed empty. After rebasing on the upstream agent-speed and sync-init commits, the checked-in plugin and site were rebuilt; 628 unit tests ran (626 passed, 2 skipped), and the 115 contract, 30 packaging and 46 installer tests, `typecheck`, `lint`, `plugin:check`, `docs:check` and `site:check` passed. This rebuilt plugin has not been rerun against the local stack. Private outputs are under ignored `docs/evidence/local-stack-20261106/`.

The official inventory maintenance change passed complete archive/document/type/property reconciliation and 2,269 packaged MCP reads for all 389 definitions. Its focused checks cover exact pagination, ordinary component/property discovery, independently bound search bytes, recovery of incomplete/corrupt accelerators, integrity failure, release isolation, public Oracle enums and continued operation/diagnostic secret redaction. Independent temporary-copy forward checks also passed source refresh and synthetic MMD/new-release review decisions. These are library/compiler checks, not connected or native-host qualification.

Parity implementation checks did not register the bundle into the user's existing Codex or Claude Code profiles. Local contracts exercise relocated MCP subprocesses, and Claude's native CLI validates manifests without starting a model session. The user's subsequent Claude Code verification is reported above; independent fresh cache/skill reload and model-driven tool qualification remain open for both hosts. Parity implementation and follow-up review used isolated fixtures without changing global connection, credential, toolchain or deployment-history state.

Release readiness requires source-bound reports for every mandatory gate. Generated reports are private working output under ignored `docs/evidence/`; their absence blocks readiness. No connected or native-host result is inferred from a local build.

The 2.3.0 repository integration checks passed on Node 24.21.0: 431 unit checks with one optional SQLcl pooling case skipped, 115 contracts, 46 installer checks and 29 packaging cases, plus lint, typecheck, documentation/site and bundle-integrity checks. Installer loopback fixtures passed with local-listener access. The final unit run used a private managed home and a completed build; earlier restricted-environment and concurrent-rebuild failures remain in private logs. Unsigned local packaging produced version 2.3.0 artifacts without publication; full readiness remains false. These local results do not qualify fresh native-host execution, connected Oracle, browser behavior or registry distribution. Private records are under `docs/evidence/decisions/version-2.3.0/`.

The offline Composer harness keeps its managed home outside the new project directory, preserving the initialization conflict guard. Composer now has an explicit 26.2 profile with six immutable `@1.1.0` block packages and separate CRM/Service Desk blueprints. Real SQLcl build `26.3.0.260.1620` and vendor MMD `26.2.0+3479` compiled both complete scaffolds successfully; CRM materialization and repeat no-op checks passed. The adapters use exact lowercase report type enums and stable numeric process/saved-report mappings. Compiler/MMD mismatch checks remain mandatory. Fresh functional compiler records bind each new block to its generator, configuration and complete scaffold digest. Original 26.1 packages and records retain their true scope; old records cannot qualify the current generator or 26.2. This proof performs no database SQL, import, DML, authenticated browser or native model-host operation.

The retained publisher local-evidence exception is bound to 2.2.0 and does not apply to the current 2.3.0 source. Under the existing configuration, all nine source-bound qualification reports remain required for current-version npm and full readiness. Missing, failed and stale evidence blocks its applicable gate. Publication authorization, CI, package integrity, ownership and registry clean-install checks remain separate requirements; the GitHub release workflow remains disabled.

Host-parity teardown now awaits all MCP clients before removing their working directory, tracks clients before connection and retains close failures. Its focused macOS regression and all 62 contracts passed; the subsequent hosted CI passed Windows, macOS and both Linux matrix jobs. No CI workflow or database deployment safeguard was removed.

Actual isolated Codex registration/adoption/cache checks passed with the then-current package. A native conversation completed CLI Composer materialization and no-op; its MCP selected an older duplicate plugin because quoted dotted CLI overrides were interpreted as literal keys. A supported temporary config profile resolved that routing issue and actual MCP calls read the current `1.1.0` CRM blueprint and CRUD block. This was a configuration mismatch, not a current catalog defect. The user then stopped full external qualification. The already-started local import created only disposable app 92630 and the dedicated CMP fixture tables/API in APEXREST_262_TEST, with confirmed server verification and grant removal; runtime CRUD/browser qualification is incomplete. These narrower results do not establish all six external gates. Private records remain under ignored `docs/evidence/`.

## Repository automation

CI runs automatically only on pushes to `main`. Release and Oracle integration workflows are disabled in GitHub and gated off in their checked-in jobs. The publisher opts into the authorized npm target, subject to all required current evidence. Build, site generation and release dry-run create local output only.

Open checks are listed in [next actions](next-actions.md). Publication, tagging and database changes require their own applicable authorization.

## Documentation website

The [README](../README.md) and Pages overview share the Codex and Claude Code install commands and a local preview example for an existing APEXlang project. The documentation checks cover links, anchors and generated pages. Native host installation and Oracle imports require separate verification.

The Markdown pipeline generates tracked GitHub Pages output under `docs/`, with `/apexrest/` routes, responsive grouped navigation, search, section links and previous flat `.html` guide URLs. `site:check` verifies generated freshness. The safety source is integrated before generation; The local browser verified current safety rules and the coverage route, navigation/search/anchors and a 390-pixel layout with contained table scrolling. The final generated site and packaging checks passed separately from these browser observations. This local work does not publish or verify revised live Pages output.
