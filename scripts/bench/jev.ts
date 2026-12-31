// Development experiment on synthetic data. No environment, import or browser is invoked.
// Run from the repository root using scripts/bench/run.mjs. See docs/jev.md for the protocol.
import assert from 'node:assert/strict';
import path from 'node:path';
import { cp, mkdir, mkdtemp, readFile, writeFile, appendFile, lstat, realpath } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { loadProject } from '../../packages/core/src/config.ts';
import { canonical, hash, inventory } from '../../packages/core/src/fs.ts';
import { referenceSelect } from '../../packages/core/src/reference-selection.ts';
import { scaffold } from '../../packages/core/src/scaffold.ts';
import { previewCheck } from '../../packages/core/src/preview/service.ts';
import { readLocalEnv } from '../../packages/core/src/local-env.ts';
import { VERSION } from '../../packages/core/src/version.ts';
import { cases, expectedPage, grade, seedPage, targetFor, type Scenario } from './jev-cases.ts';

const flags = process.argv.slice(2);
const live = flags.includes('--live');
const group = flags.includes('--batch');
const combined = flags.includes('--combined');
const editing = flags.includes('--edit');
const legacy = VERSION.startsWith('3.1.');
const selectorOnly = flags.includes('--select-only');
const captures = flags.find((f) => f.startsWith('--images='))?.slice(9);
const tag = flags.find((f) => f.startsWith('--tag='))?.slice(6);
const single = flags.find((f) => f.startsWith('--id='))?.slice(5);
if (tag !== undefined && !/^[a-z0-9-]{1,28}$/u.test(tag)) throw Error('Use a lowercase --tag.');
if (single !== undefined && (!cases.some((c) => String(c.id) === single) || group))
  throw Error('--id needs one page in individual mode.');
if (captures !== undefined && (!captures || !live || !editing || selectorOnly))
  throw Error('--images=REVIEWED_DIR requires --live --edit.');
const offset = Number(flags.find((f) => f.startsWith('--offset='))?.split('=')[1] ?? '0');
const repeats = Number(flags.find((f) => f.startsWith('--repeat='))?.split('=')[1] ?? '1');
const limit = flags.includes('--first') ? 1 : 16;
const seed = path.resolve(flags.find((f) => f.startsWith('--seed='))?.slice(7) ?? '.apexrest/bench/jev-seed');
const output = path.resolve('docs/evidence/jev32');
if (
  !Number.isInteger(offset) ||
  offset < 0 ||
  !Number.isInteger(repeats) ||
  repeats < 1 ||
  repeats > 10 ||
  (combined && (!group || live || selectorOnly)) ||
  (selectorOnly && group) ||
  (live && legacy)
)
  throw Error('Use 1..10 repetitions. --combined requires offline --batch. --live requires 3.2.');
const config = JSON.parse(await readFile(path.join(seed, 'apexrest.json'), 'utf8'));
assert.equal(config.application.alias, 'JEV32LAB');
assert.equal(config.application.sourceDir, 'src/apex/JEV32LAB');
assert.equal(config.toolchain.profile, '26.2');
assert.equal(Object.keys(config.environments).length, 0);
assert(!config.decisionApi);
const seedFiles = await inventory(path.join(seed, config.application.sourceDir));
assert(!Object.keys(seedFiles).some((f) => /^pages\/p000(?:1[1-9]|20)-/.test(f)));
await mkdir(output, { recursive: true });
await mkdir('.apexrest/bench', { recursive: true });
const base = await mkdtemp(path.resolve('.apexrest/bench/jev-'));
process.env.APEXREST_HOME = path.join(base, 'home');
process.env.APEXREST_USAGE = 'off';
process.env.APEXREST_RESOURCES ??= path.resolve('plugins/apexrest-apex/resources');
if (live) {
  const key = process.env.TYPESAFE_API_KEY || (await readLocalEnv('.env.typesafe.local')).TYPESAFE_API_KEY;
  if (!key?.trim()) throw Error('Use a TypeSafe API key only for --live.');
  process.env.TYPESAFE_API_KEY = key;
  config.decisionApi = { provider: 'typesafe', enabled: true, allowScreenshots: !!captures, timeoutMs: 8000 };
}
const mode = [
  VERSION,
  live ? 'jev' : 'offline',
  group ? (combined ? 'combined' : 'batch') : selectorOnly ? 'selection' : 'page',
  captures ? 'visual' : editing ? 'edits' : 'new',
  limit,
  ...(tag ? [tag] : []),
].join('-');
const log = path.join(output, mode + '.jsonl');
const elapsed = (from: number) => Math.round((performance.now() - from) * 10) / 10;
const request = (c: Scenario) => (editing ? c.edit : c.request);
const options = (project: string, c: Scenario) => ({
  project,
  request: request(c),
  limit,
  ...(editing && live ? { component: c.component } : {}),
});
const file = (dir: string, f: string, data: unknown) => writeFile(path.join(dir, f), JSON.stringify(data));
async function fresh() {
  const project = await mkdtemp(path.join(base, 'app-'));
  await cp(path.join(seed, 'src'), path.join(project, 'src'), { recursive: true });
  await cp(path.join(seed, config.toolchain.lockFile), path.join(project, config.toolchain.lockFile));
  await file(project, 'apexrest.json', config);
  return project;
}
async function run(tasks: Scenario[], run: number) {
  const project = await fresh();
  const ids = tasks.map((c) => c.id);
  const targetPages = tasks.map((c) => expectedPage(c, legacy, editing));
  const supplied = live ? tasks.map((c) => (editing ? expectedPage(c) : seedPage(c))) : targetPages;
  if (editing && !selectorOnly) {
    await file(project, 'before.json', { pages: tasks.map((c) => expectedPage(c, legacy)) });
    await scaffold(await loadProject(project), 'before.json');
  }
  await file(project, 'bindings.json', { pages: supplied });
  const targets = tasks.map((c) => ({
    ...targetFor(c, editing),
    ...(captures ? { screenshot: c.id + '.jpg' } : {}),
  }));
  if (captures) {
    for (const { id } of tasks) {
      const source = path.resolve(captures, id + '.jpg');
      const info = await lstat(source);
      if (
        !info.isFile() ||
        info.nlink !== 1 ||
        info.size > 4 * 1024 * 1024 ||
        (await realpath(source)) !== source
      )
        throw Error('Expected reviewed ordinary JPEG files in --images.');
      await cp(source, path.join(project, id + '.jpg'), { errorOnExist: true, force: false });
    }
  }
  if (live) await file(project, 'design.json', { version: 1, targets });
  type Build = Awaited<ReturnType<typeof scaffold>>;
  const selections: Array<{
    meta: Awaited<ReturnType<typeof referenceSelect>>['selection'] | NonNullable<Build['selection']>;
    hits: { id: string; component: unknown; settings: unknown }[];
  }> = [];
  const started = performance.now();
  if (!live || selectorOnly) {
    for (const input of combined
      ? [{ project, request: tasks.map(request).join(' '), limit }]
      : tasks.map((c) => options(project, c))) {
      const result = await referenceSelect(input);
      selections.push({
        meta: result.selection,
        hits: result.results.map(({ id, component, settings }) => ({ id, component, settings })),
      });
    }
  }
  const lookupMs = elapsed(started);
  let generationMs = 0,
    previewMs = 0,
    digest: string | undefined,
    choices: Build['choices'];
  if (!selectorOnly) {
    const t = performance.now();
    let report;
    try {
      report = await scaffold(
        await loadProject(project),
        'bindings.json',
        undefined,
        live ? 'design.json' : undefined,
      );
    } catch (error) {
      const failure = error as {
        code?: string;
        details?: { task?: string; selection?: { usage?: { input_tokens?: number } } };
      };
      const meta = failure.details?.selection;
      await appendFile(
        log,
        JSON.stringify({
          time: new Date().toISOString(),
          mode,
          run,
          ids,
          failed: failure.code ?? 'unknown',
          task: failure.details?.task,
          inputTokens: meta?.usage?.input_tokens ?? 0,
          totalMs: elapsed(started),
        }) + '\n',
      );
      throw error;
    }
    generationMs = elapsed(t);
    if (report.selection) selections.push({ meta: report.selection, hits: [] });
    choices = report.choices;
    digest = report.sourceDigest;
    const t1 = performance.now();
    const check = await previewCheck(project, { pages: ids.map(String), expectedRevision: digest });
    previewMs = elapsed(t1);
    assert.equal(check.status, 'checked');
    assert.equal(check.applicationRevision, digest);
    assert.deepEqual(check.checkedPages, ids.map(String));
  }
  const totalMs = elapsed(started);
  const exact = live
    ? tasks.map((c, i) => {
        const choice = selectorOnly ? selections[i]?.hits[0] : choices?.[i];
        return (
          !!choice &&
          choice.component === c.component &&
          grade(editing ? c.updated : c.settings, choice.settings)
        );
      })
    : undefined;
  const row = {
    time: new Date().toISOString(),
    mode,
    run,
    ids,
    lookupMs,
    generationMs,
    previewMs,
    totalMs,
    digest,
    exact,
    inputTokens: selections.reduce((n, r) => n + (r.meta.usage?.input_tokens ?? 0), 0),
    selections,
    choices,
    seed: hash(canonical(seedFiles)),
    fixture: hash(canonical(cases)),
  };
  await appendFile(log, JSON.stringify(row) + '\n');
  console.log(
    mode,
    run,
    ids.join(','),
    totalMs,
    'ms',
    live ? (exact!.every(Boolean) ? 'exact' : 'review') : '',
  );
}
for (let n = 0; n < repeats; n++) {
  const iteration = offset + n;
  const rotated = cases.slice(iteration % cases.length).concat(cases.slice(0, iteration % cases.length));
  if (group) await run(cases, iteration);
  else
    for (const task of rotated.filter((c) => !single || c.id === Number(single)))
      await run([task], iteration);
}
