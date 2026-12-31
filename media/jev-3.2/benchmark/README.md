# What the 2× result measures

The film compares ten consecutive edits to the same Oracle APEX 26.2 project. With one search per component, APEXREST 3.1 took **10.1981 seconds**. With TypeSafe Jev 1.16.0, visual drafts and one final save, APEXREST 3.2 took **5.0884 seconds**. That is a **2.00×** speedup. With one shared search per edit in 3.1, the baseline fell to 5.7757 seconds and the speedup was **1.14×**.

This comparison measures the combined effect of batching, local changes to the plugin, Jev decisions and deferred writes. It does not isolate the effect of the model. A prepared spec was faster when someone had already selected every setting.

## How the ten edits worked

Each edit changed two to four controls on a page with two charts and two date pickers. For example, the eighth edit changed one of two donut charts to a pie chart and moved the time picker to the other date field. The other chart stayed unchanged. The film uses the separate three-to-four-column card example to explain how a relative edit works.

The host supplied a reviewed image of the preceding state for each visual edit. The plugin asked Jev for bounded decisions, applied them to the local spec, and prepared the next preview. The initial state and all ten revisions had matching source digests across all nine workflows. The browser showed all eleven states in the original run. The saved visual project passed offline SQLcl validation with zero warnings. This series did not import an application.

| Workflow | Plugin calls | Ten edits | Extra save | Total |
| --- | ---: | ---: | ---: | ---: |
| 3.1, search per component | 60 | 10,198.1 ms | Included | 10,198.1 ms |
| 3.1, search per edit | 40 | 5,775.7 ms | Included | 5,775.7 ms |
| 3.1, prepared settings | 30 | 3,183.2 ms | Included | 3,183.2 ms |
| 3.2, shared search with prepared changes | 20 | 2,965.6 ms | Included | 2,965.6 ms |
| 3.2, prepared settings | 10 | 2,343.7 ms | Included | 2,343.7 ms |
| 3.2, Jev text, save each edit | 10 | 4,676.0 ms | Included | 4,676.0 ms |
| 3.2, Jev visual, save each edit | 10 | 5,727.3 ms | Included | 5,727.3 ms |
| 3.2, Jev text drafts | 11 | 3,965.2 ms | 314.7 ms | 4,279.9 ms |
| 3.2, Jev visual drafts | 11 | 4,788.2 ms | 300.2 ms | 5,088.4 ms |

Plugin calls count calls from the host. The 11 calls in the last row comprise ten edits and one local save. Only the ten edits called Jev. Five of the ten visual edits individually reached 2× against the per-component baseline before the final save. The headline uses the total time for the sequence.

The timer includes the plugin's lookups or Jev requests, source or draft generation, preview work and final save. It excludes initial creation, host reasoning, browser capture, human review, SQLcl and deployment. Windows x64 ran Node 24.21.0. The sample is small and depends on host load, network conditions and the starting workflow. A separate repeat reused the reviewed images and checked source digests. It recorded 10.8911 s, 5.9798 s and 5.0648 s for the per-component, shared-search and visual draft workflows respectively.

## Selection accuracy and estimated cost

We also tested ten independent English and Ukrainian requests, first as text and then with existing screenshots. The model chose the component and the requested setting on **10/10** tasks in each pass. It recognized the existing component on **10/10** images and the prior setting on **9/10**. The number of visible lines in a text area was unclear. These tasks used new prompts on known screens. In an earlier blind run, Jev recognized 9/10 component types in local previews and 9/10 in Oracle captures.

The consecutive editing series had 30 requested settings across ten edits. Both draft workflows selected 30/30 values. The visual drafts recognized 30/30 prior types and 30/30 prior values. These are separate samples with different tasks.

| Sample | Jev requests | Input tokens | Estimated input USD | Mean USD per request |
| --- | ---: | ---: | ---: | ---: |
| Independent selection, text | 10 | 22,688 | $0.000476448 | $0.000047645 |
| Independent selection, text and image | 10 | 68,874 | $0.001446354 | $0.000144635 |
| Consecutive drafts, text | 10 | 10,272 | $0.000215712 | $0.000021571 |
| Consecutive drafts, text and image | 10 | 80,196 | $0.001684116 | $0.000168412 |

The test used $0.021 per million input tokens. These estimates cover the listed requests only. They exclude agent usage, setup, retries, other experiments and infrastructure. They do not represent an invoice or a current price quote.

## Check the data offline

- [Selection](selection.csv) compares the requested component and setting with text and visual responses. The `seen_` fields describe the prior screen.
- [Consecutive edits](edits.csv) gives elapsed milliseconds, plugin calls, Jev latency, input tokens and counts of correct decisions. The `text_` and `visual_` fields refer to the draft workflows. Jev latency is already included in elapsed time.
- [Workflows](workflows.csv) includes the separate initial build, the final save and a second run using the reviewed images. `total_ms` includes `save_ms` and excludes `initial_ms`. A zero extra save means the edits were already written. `replay_total_ms` belongs to the repeat.

From this directory, run `node verify.mjs` with Node 24. The script checks the CSVs and both films' localized timing labels without any network access. The tables contain reviewed measurements only. Private run logs, credentials, source projects and browser images stay out of this kit.

See [implementation status](https://github.com/apexrest-dev/apexrest/blob/main/docs/implementation-status.md#ten-consecutive-edits-with-drafts) for the controls and limitations, and [Jev setup and development measurements](https://github.com/apexrest-dev/apexrest/blob/main/docs/jev.md#reproduce-the-development-measurement) for related experiments.
