// Offline only. Compare full dispatch wall time, including hashing, staging and advisory analysis.
import path from 'node:path';
import { cp, mkdtemp, mkdir, rm } from 'node:fs/promises';
import { loadProject } from '../../packages/core/src/config.ts';
import { safePath } from '../../packages/core/src/composer/formats.ts';
import { dispatch, shutdownOracle } from '../../packages/core/src/service.ts';
import { writeJson, withoutPreviewState } from '../../packages/core/src/fs.ts';
import type { ReceiptMetrics } from '../../packages/core/src/validation-receipts.ts';
const input = process.argv[2];
if (!input || !process.env.APEXREST_SQLCL || !process.env.APEXREST_JAVA_HOME)
  throw Error('Supply a disposable project path and explicit APEXREST_SQLCL and APEXREST_JAVA_HOME.');
const ctx = await loadProject(input);
const parent = path.resolve('.apexrest/bench');
await mkdir(parent, { recursive: true, mode: 0o700 });
const dir = await mkdtemp(path.join(parent, 'receipt-'));
process.env.APEXREST_USAGE = '0';
process.env.APEXREST_PREWARM = '0';
process.env.APEXREST_HOME = path.join(dir, 'private');
const file = path.resolve('docs/evidence/fast/validation-' + Date.now() + '.json');
const samples: {
  scope: string;
  root: number;
  attempt: number;
  wallMs: number;
  ok: boolean;
  diagnostic?: string;
  receipt?: ReceiptMetrics;
}[] = [];
let sourceDigest: string | undefined;
try {
  const original = await safePath(ctx.root, ctx.config.application.sourceDir);
  if (dir === original || dir.startsWith(original + path.sep))
    throw Error('Use an external application fixture.');
  for (const root of ['a', 'b']) {
    const target = path.join(dir, root);
    for (const name of ['apexrest.json', ctx.config.toolchain.lockFile, ctx.config.application.sourceDir]) {
      const from = await safePath(ctx.root, name);
      await cp(from, path.resolve(target, name), { recursive: true, filter: withoutPreviewState(from) });
    }
  }
  for (const scope of ['off', 'project', 'machine', 'off'] as const) {
    process.env.APEXREST_VALIDATION_REUSE = scope;
    for (const [root, project] of [path.join(dir, 'a'), path.join(dir, 'b')].entries()) {
      for (let attempt = 0; attempt < 3; attempt++) {
        const start = performance.now();
        const res = await dispatch('apex.validate', { project });
        const data = res.data as { sourceDigest?: string; validationReceipt?: ReceiptMetrics } | undefined;
        samples.push({
          scope,
          root,
          attempt,
          wallMs: performance.now() - start,
          ok: res.ok,
          ...(data?.validationReceipt ? { receipt: data.validationReceipt } : {}),
          ...(!res.ok ? { diagnostic: res.diagnostics[0]?.code ?? 'unknown' } : {}),
        });
        if (!res.ok || !data?.sourceDigest) throw Error('Compiler validation did not complete.');
        sourceDigest ??= data.sourceDigest;
        if (data.sourceDigest !== sourceDigest) throw Error('Different compiler inputs.');
      }
    }
    await shutdownOracle();
  }
  console.log(JSON.stringify({ file, samples: samples.length, sourceDigest }));
} finally {
  await writeJson(file, {
    schemaVersion: 1,
    sourceDigest,
    samples,
    scope: 'Local offline full project validation only. Include cold calls and every miss.',
  });
  await shutdownOracle();
  await rm(dir, { recursive: true, force: true });
}
