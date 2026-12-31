// Read-only analysis for the paired Jev scaffold benchmark. Reads local records only.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { cases, grade } from './jev-cases.ts';
import { canonical, hash } from '../../packages/core/src/fs.ts';
import { jevListPrice } from '../../packages/core/src/jev/client.ts';

const dir = 'docs/evidence/jev32';
const tag = process.argv.find((s) => s.startsWith('--tag='))?.slice(6);
if (!tag || !/^[a-z0-9-]{1,28}$/u.test(tag))
  throw Error('Use --tag=NAME for one complete experiment. Reuse run numbers only across different arms.');
type Decision = { component: string; settings: Record<string, unknown> };
type RecordRow = {
  mode: string;
  run: number;
  time: string;
  ids: number[];
  digest: string;
  fixture: string;
  seed: string;
  totalMs: number;
  previewMs: number;
  inputTokens: number;
  failed?: string;
  choices?: Array<
    Decision & {
      page: number;
      target: string;
      componentSource: string;
      review?: { observed?: Decision | null };
    }
  >;
  selections: Array<{ meta: { usage?: { input_tokens: number }; apiDurationMs?: number; model?: string } }>;
};
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const round = (x: number) => Math.round(x * 1000) / 1000;
const median = (values: number[]) => {
  const a = values.toSorted((x, y) => x - y);
  assert(a.length);
  return round((a[Math.floor((a.length - 1) / 2)]! + a[Math.floor(a.length / 2)]!) / 2);
};
const fixture = hash(canonical(cases));
let seed: string | undefined, runs: string[] | undefined;
const results: Record<string, unknown> = {};
const sets = new Map<string, RecordRow[]>();
const byRun = (row: RecordRow) => [row.run, ...row.ids].join('/');
for (const filename of (await readdir(dir)).sort()) {
  if (
    !filename.endsWith('-' + tag + '.jsonl') ||
    !/^\d+\.\d+\.\d+-(?:jev|offline)-(?:combined|batch|page)-(?:new|edits|visual)-(?:1|16)-/u.test(filename)
  )
    continue;
  const mode = filename.slice(0, -6);
  const rows: RecordRow[] = (await readFile(join(dir, filename), 'utf8'))
    .trim()
    .split(/\r?\n/u)
    .map((line) => JSON.parse(line));
  rows.sort((a, b) => a.run - b.run || a.ids[0]! - b.ids[0]!);
  const keys = rows.map(byRun);
  assert.equal(new Set(keys).size, keys.length, mode + ' contains duplicate trials');
  runs ??= keys;
  assert.deepEqual(keys, runs, mode + ' has unmatched run numbers or page IDs');
  const live = mode.includes('-jev-'),
    visual = mode.includes('-visual-'),
    editing = visual || mode.includes('-edits-');
  let correct = 0,
    all = 0,
    predicted = 0,
    classified = 0,
    observed = 0,
    recognized = 0,
    unknown = 0,
    nanoUsd = 0;
  const apiMs: number[] = [];
  for (const row of rows) {
    assert(
      !row.failed,
      mode +
        ' failed on ' +
        byRun(row) +
        ' (' +
        row.failed +
        '). Keep failed attempts and start a fresh tagged experiment.',
    );
    assert.equal(row.mode, mode);
    assert.equal(row.fixture, fixture, 'Scenario definitions changed');
    assert(
      Number.isSafeInteger(row.run) && row.run >= 0 && row.totalMs > 0 && row.previewMs > 0 && row.digest,
    );
    assert.deepEqual(row.ids, mode.includes('-page-') ? [row.ids[0]] : cases.map((c) => c.id));
    seed ??= row.seed;
    assert.equal(row.seed, seed, 'Different seed projects');
    if (!live) continue;
    assert.equal(row.selections.length, 1);
    const meta = row.selections[0]!.meta;
    assert.equal(meta.model, 'jev-1.16.0');
    assert.equal(meta.usage?.input_tokens, row.inputTokens);
    assert(row.inputTokens > 0 && Number.isFinite(Date.parse(row.time)));
    apiMs.push(meta.apiDurationMs!);
    const price = jevListPrice(row.inputTokens, Date.parse(row.time));
    nanoUsd += Math.round(row.inputTokens * price.inputUsdPerMillion * 1000);
    assert.equal(row.choices?.length, row.ids.length);
    for (const [index, id] of row.ids.entries()) {
      const task = cases.find((t) => t.id === id)!;
      const choice: NonNullable<RecordRow['choices']>[number] = row.choices![index]!;
      assert.equal(choice.page, id);
      assert.equal(choice.target, task.target);
      const type = choice.component === task.component;
      if (choice.componentSource === 'jev') {
        predicted++;
        if (type) classified++;
      }
      if (type && grade(editing ? task.updated : task.settings, choice.settings)) correct++;
      all++;
      if (visual) {
        const seen = choice.review?.observed;
        if (seen?.component === task.component) {
          recognized++;
          if (grade(task.settings, seen.settings)) observed++;
        }
        if (!seen || !Object.keys(seen.settings).length) unknown++;
      }
    }
  }
  const name = mode.slice(0, -1 - tag.length);
  sets.set(name, rows);
  const total = rows.map((r) => r.totalMs);
  results[name] = {
    samples: rows.length,
    medianMs: median(total),
    minMs: Math.min(...total),
    maxMs: Math.max(...total),
    sumMs: round(sum(total)),
    ...(live
      ? {
          medianApiMs: median(apiMs),
          inputTokens: sum(rows.map((r) => r.inputTokens)),
          estimatedCostUsd: nanoUsd / 1e9,
          exactSettings: correct,
          targets: all,
          predictedTypes: predicted,
          correctPredictedTypes: classified,
          ...(visual
            ? { recognizedTypes: recognized, observedPriorSettings: observed, unknownPriorSettings: unknown }
            : {}),
        }
      : {}),
  };
}
assert(sets.size, 'No benchmark logs matched --tag');
const pairs: Record<string, unknown> = {},
  comparisons: Record<string, unknown> = {};
const times = (rows: RecordRow[], second?: RecordRow[]) =>
  rows.map((r, i) => r.totalMs + (second?.[i]?.totalMs ?? 0));
for (const [name, first] of sets) {
  if (name.includes('-jev-')) {
    const control = sets.get(name.replace('-jev-', '-offline-').replace('-visual-', '-edits-'));
    if (control)
      assert.deepEqual(
        first.map((r) => r.digest),
        control.map((r) => r.digest),
        name + ' and its local control produced different sources',
      );
  }
  if (!name.includes('-new-')) continue;
  const second = sets.get(name.replace('-new-', name.includes('-jev-') ? '-visual-' : '-edits-'));
  const total = times(first, second);
  pairs[name] = { passes: second ? 2 : 1, medianMs: median(total), runMs: total.map(round) };
  if (!name.includes('-jev-')) continue;
  for (const [other, base] of sets) {
    if (!other.includes('-offline-') || !other.includes('-new-')) continue;
    const edits = sets.get(other.replace('-new-', '-edits-'));
    if (!!second !== !!edits) continue;
    const baseline = times(base, edits);
    const ratios = total.map((t, i) => baseline[i]! / t);
    comparisons[other + ' vs ' + name] = {
      ratioOfMedians: round(median(baseline) / median(total)),
      ratioOfSums: round(sum(baseline) / sum(total)),
      medianPairedSpeedup: median(ratios),
      atLeastTwiceAsFast: ratios.filter((v) => v >= 2).length,
      pairs: ratios.length,
    };
  }
}
console.log(JSON.stringify({ tag, fixture, seed, results, pairs, comparisons }, null, 2));
