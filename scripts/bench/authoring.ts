// Compare identical input bytes in alternating order. No user project or server access.
import path from 'node:path';
import { mkdtemp, readdir, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { hash } from '../../packages/core/src/fs.ts';
import { sourceOf } from '../../packages/core/src/component-examples.ts';
import { sourceUnit } from '../../packages/core/src/preview/authoring-view.ts';
import { contextDelta, contextOf } from '../../packages/core/src/edit/context.ts';
const input = 'resources/public-templates/26.2/documents/strategic-planner';
const dir = await mkdtemp(path.resolve('.apexrest/bench/authoring-'));
const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;
const previous = process.env.APEXREST_AUTHORING_INDEX;
const samples = [];
try {
  const files = (await readdir(input)).filter((f) => /^p\d+.*\.md$/u.test(f)).sort();
  const roots = [path.join(dir, 'base'), path.join(dir, 'shared')];
  for (const root of roots) await mkdir(root);
  let selected = '',
    original = '';
  for (const file of files) {
    const text = await readFile(path.join(input, file), 'utf8'),
      source = sourceOf(text);
    if (!source || hash(source) !== /Original source SHA-256: ([0-9a-f]{64})/u.exec(text)?.[1])
      throw Error('Sample identity changed: ' + file);
    if (file.startsWith('p00158-')) {
      original = source;
      selected = file;
    }
    for (const root of roots) await writeFile(path.join(root, file), source);
  }
  if (!selected || !original.includes('name: Kanban Board')) throw Error('Reviewed page unavailable.');
  for (let step = 0; step < 16; step++) {
    const proofs = [];
    for (const mode of step % 2 ? [1, 0] : [0, 1]) {
      const root = roots[mode]!;
      process.env.APEXREST_AUTHORING_INDEX = String(mode);
      const start = performance.now(),
        file = path.join(root, selected),
        before = await readFile(file, 'utf8');
      const after = original.replace('name: Kanban Board', 'name: Kanban Board ' + step);
      await writeFile(file, after);
      const delta = contextDelta(before, after, selected);
      let readMs = 0,
        parseAndHashMs = 0,
        hits = 0,
        unsupported = 0,
        bytes = 0,
        entries = 0;
      const identities = [];
      for (const f of files) {
        const t = performance.now(),
          body = await readFile(path.join(root, f), 'utf8'),
          p = performance.now();
        const unit = sourceUnit(root, 'pages/' + f.replace(/\.md$/u, '.apx'), body, '26.2');
        readMs += p - t;
        parseAndHashMs += performance.now() - p;
        if (unit.observation.path === 'warm') hits++;
        if (!unit.document) unsupported++;
        entries += unit.parsed[0]?.children.length ?? 0;
        bytes += Buffer.byteLength(body);
        identities.push(unit.digest);
      }
      const context = contextOf(after, selected);
      proofs.push(hash(JSON.stringify([identities, delta, context, entries, unsupported])));
      samples.push({
        mode,
        step,
        bytes,
        entries,
        unsupported,
        reads: files.length,
        hits,
        readMs,
        parseAndHashMs,
        elapsedMs: performance.now() - start,
      });
    }
    if (proofs[0] !== proofs[1]) throw Error('Authoring output changed.');
  }
  const comparison = [0, 1].map((mode) => {
    const arm = samples.filter((s) => s.mode === mode),
      warm = arm.slice(1);
    return {
      mode,
      coldMs: arm[0]!.elapsedMs,
      medianWarmMs: median(warm.map((s) => s.elapsedMs)),
      warmParseAndHashMs: median(warm.map((s) => s.parseAndHashMs)),
      medianHits: median(warm.map((s) => s.hits)),
    };
  });
  const evidence = path.resolve('docs/evidence/fast/authoring-' + Date.now() + '.json');
  await mkdir(path.dirname(evidence), { recursive: true });
  await writeFile(evidence, JSON.stringify({ input, comparison, samples }, null, 2) + '\n');
  console.log(JSON.stringify({ comparison, evidence }));
} finally {
  if (previous === undefined) delete process.env.APEXREST_AUTHORING_INDEX;
  else process.env.APEXREST_AUTHORING_INDEX = previous;
  await rm(dir, { recursive: true, force: true });
}
