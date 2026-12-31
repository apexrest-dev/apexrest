// Check the public numbers without credentials, screenshots or a live request.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
function table(name, count) {
  // All fields in these three tables are simple identifiers or numeric values.
  const [header, ...lines] = read(name + '.csv')
    .trimEnd()
    .split(/\r?\n/);
  const fields = header.split(',');
  assert.equal(new Set(fields).size, fields.length);
  assert.equal(lines.length, count);
  return lines.map((line) => {
    const values = line.split(',');
    assert.equal(values.length, fields.length);
    return Object.fromEntries(
      fields.map((f, i) => {
        const v = values[i];
        assert.match(v, /^(?:(?:3[12]-)?[a-zA-Z][a-zA-Z0-9-]*|\d+(?:\.\d+)?)$/);
        return [f, Number.isFinite(Number(v)) ? Number(v) : v];
      }),
    );
  });
}
const over = (rows, key) => rows.reduce((sum, row) => sum + row[key], 0);
const amount = (tokens) => ((tokens * 0.021) / 1e6).toFixed(9);
const selections = table('selection', 10);
const edits = table('edits', 10);
const rows = table('workflows', 9);
const byName = Object.fromEntries(rows.map((row) => [row.workflow, row]));
assert.equal(Object.keys(byName).length, 9);
for (const [i, row] of selections.entries()) {
  assert.equal(row.test, i + 1);
  assert.equal(row.seen_type, row.component);
  for (const mode of ['text', 'visual']) {
    assert.equal(row[mode + '_type'], row.component);
    assert.equal(row[mode + '_setting'], row.requested);
  }
}
assert.equal(selections.filter((row) => row.previous === row.seen_setting).length, 9);
assert.equal(selections.find((row) => row.component === 'textarea').seen_setting, 'unclear');
assert.equal(over(selections, 'text_tokens'), 22688);
assert.equal(over(selections, 'visual_tokens'), 68874);
for (const [i, row] of edits.entries()) {
  assert.equal(row.edit, i + 1);
  assert(row.targets >= 2 && row.targets <= 4);
  for (const key of ['text_correct', 'visual_correct', 'prior_types', 'prior_settings'])
    assert.equal(row[key], row.targets);
  assert.equal(row.per_component_calls, row.targets + 3);
  assert.equal(row.per_edit_calls, 4);
  for (const mode of ['text', 'visual']) {
    assert.equal(row[mode + '_calls'], 1);
    assert(row[mode + '_api_ms'] > 0 && row[mode + '_api_ms'] <= row[mode + '_ms']);
  }
}
assert.equal(over(edits, 'targets'), 30);
for (const row of rows) {
  assert.equal(Math.round((row.edits_ms + row.save_ms) * 10), Math.round(row.total_ms * 10));
  assert.equal(row.jev_requests, row.input_tokens > 0 ? edits.length : 0);
  assert(row.initial_ms > 0 && row.replay_total_ms > 0);
}
for (const [key, label] of Object.entries({
  per_component: '31-search',
  per_edit: '31-merged',
  text: '32-draft-text',
  visual: '32-draft-shot',
})) {
  const row = byName[label];
  assert.equal(Math.round(over(edits, key + '_ms') * 10), Math.round(row.edits_ms * 10));
  assert.equal(over(edits, key + '_calls') + (row.save_ms ? 1 : 0), row.plugin_calls);
  if (row.jev_requests) assert.equal(over(edits, key + '_tokens'), row.input_tokens);
  const samples = edits.map((e) => e[key + '_ms']).sort((a, b) => a - b);
  assert(Math.abs((samples[4] + samples[5]) / 2 - row.median_edit_ms) < 0.051);
}
const old = byName['31-search'],
  shared = byName['31-merged'],
  visual = byName['32-draft-shot'],
  text = byName['32-draft-text'];
assert.equal((old.total_ms / visual.total_ms).toFixed(2), '2.00');
assert.equal((shared.total_ms / visual.total_ms).toFixed(2), '1.14');
assert.equal(edits.filter((e) => e.per_component_ms >= 2 * e.visual_ms).length, 5);
assert.deepEqual([old.plugin_calls, visual.plugin_calls], [60, 11]);
// Keep the CSVs independently verifiable, including the two 3.1 baselines and the repeat.
const comparisons = [old, shared, visual];
const seconds = (ms) => (ms / 1000).toFixed(2);
assert.deepEqual(
  comparisons.map((row) => seconds(row.total_ms)),
  ['10.20', '5.78', '5.09'],
);
assert.deepEqual(
  comparisons.map((row) => row.replay_total_ms),
  [10891.1, 5979.8, 5064.8],
);
assert.equal(amount(text.input_tokens), '0.000215712');
assert.equal(amount(visual.input_tokens), '0.001684116');
console.log('Verified 10 selection cases, 10 consecutive edits and 9 workflow totals.');
console.log('Plugin time, including save (ms)', old.total_ms, '->', visual.total_ms);
console.log(
  'Draft input estimates (USD), text / visual',
  amount(text.input_tokens),
  amount(visual.input_tokens),
);
