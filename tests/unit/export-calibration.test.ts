import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { rm, readFile } from 'node:fs/promises';
import { workingCopyFixture } from '../fixtures/working-copy.ts';
import { atomicWrite, canonical, hash, inventory, writeJson } from '../../packages/core/src/fs.ts';
import { targetDigest } from '../../packages/core/src/config.ts';
import { calibrateExports } from '../../packages/core/src/export-calibration.ts';
import {
  exportCohort,
  exportBinding,
  replayExportProfile,
  exportProfilePolicy,
  observeExport,
  type ExportObservation,
} from '../../packages/core/src/export-observations.ts';
import {
  readExportProfile,
  profileFile,
  chooseObservation,
  type ExportProfile,
} from '../../packages/core/src/export-strategy.ts';
import {
  recordSqlclTiming,
  executionTiming,
  withSqlclTimings,
} from '../../packages/core/src/sqlcl-timings.ts';
import type { OracleAdapter } from '../../packages/core/src/oracle.ts';

async function setup(t: import('node:test').TestContext) {
  const previous = process.env.APEXREST_HOME;
  const f = await workingCopyFixture();
  t.after(async () => {
    if (previous) process.env.APEXREST_HOME = previous;
    else delete process.env.APEXREST_HOME;
    await rm(f.ctx.root, { recursive: true, force: true });
  });
  const page = 'pages/p00010.apx',
    app = path.join(f.ctx.root, f.ctx.config.application.sourceDir);
  await atomicWrite(path.join(f.server, page), 'page 10 ()');
  const control = { abort: new AbortController(), mode: 'ok', clock: 0 };
  const version = 'SQLcl test';
  const oracle = {
    ...f.oracle,
    settings: async () => ({ mode: 'cli', databaseTransport: control.mode === 'ords' ? 'ords' : 'direct' }),
    requireCapability: async () => ({ version }),
    versionedTarget: async () => ({
      target: await f.oracle.verifyTarget(),
      versions: { apexVersion: '26.2.0', databaseVersion: '23.26' },
    }),
    partialImportCapabilities: async () => ({ supported: true, compilerVersion: version }),
    exportApplication: async () => {
      control.clock += 300;
      return { ...(await f.oracle.exportApplication({}, {})), compiler: { version } };
    },
    exportSelection: async () => {
      control.clock += 100;
      if (control.mode === 'cancel') control.abort.abort();
      if (control.mode === 'drift') f.controls.metadata.lastUpdatedOn += 'x';
      const result = await f.oracle.exportSelection({}, {}, [page]);
      if (control.mode === 'tamper') await atomicWrite(path.join(result.directory, page), 'corrupt');
      return { ...result, compiler: { version } };
    },
  } as unknown as OracleAdapter;
  const input = { env: 'dev', pages: ['10'], attempts: 12, timeoutSeconds: 10 };
  const run = () => calibrateExports(f.ctx, input, oracle, control.abort.signal, () => control.clock);
  return { ...f, run, control, app, page, digest: targetDigest(f.env) };
}

test('direct bounded calibration skips warmups, publishes a compatible median and preserves source bytes', async (t) => {
  const f = await setup(t);
  const before = await inventory(f.app);
  const result = await f.run();
  assert.equal(result.attempts, 8);
  assert.equal(result.samples.filter((s) => s.phase === 'warmup').length, 2);
  assert.equal(result.crossoverPages, 4);
  assert.equal(result.profile.pageExportMs, 100);
  assert.equal(result.profile.fullExportMs, 300);
  const profile = await readExportProfile(f.ctx, f.digest);
  assert.equal(profile.status, 'found');
  assert.equal(chooseObservation({ ...result.profile, profile, files: [f.page] }).provenance.kind, 'profile');
  assert.deepEqual(await inventory(f.app), before);
  assert.equal(f.calls.includes('import'), false);
});
for (const [mode, code] of Object.entries({
  cancel: 'CANCELLED',
  drift: 'CALIBRATION_APPLICATION_DRIFT',
  tamper: 'CALIBRATION_ARTIFACT_INVALID',
  ords: 'CALIBRATION_TRANSPORT_UNSUPPORTED',
}))
  test('calibration retains previous profile on ' + mode, async (t) => {
    const f = await setup(t);
    const initial = await f.run(),
      file = path.join(f.ctx.root, initial.profileFile),
      previous = await readFile(file);
    f.control.mode = mode;
    await assert.rejects(f.run(), { code });
    assert.deepEqual(await readFile(file), previous);
  });
function replayFixture(target: string) {
  const now = Date.now();
  const profile: ExportProfile = {
    schemaVersion: 1,
    targetDigest: target,
    apexVersion: '26.2.0',
    compilerVersion: 'SQLcl test',
    applicationId: 123,
    measuredAt: new Date(now - 86400000).toISOString(),
    pageExportMs: 100,
    fullExportMs: 400,
    source: 'fixture',
  };
  const samples: ExportObservation[] = Array.from({ length: 10 }, (_, i) => ({
    capturedAt: new Date(now - (10 - i) * 1000).toISOString(),
    binding: exportBinding(profile),
    host: exportCohort(),
    operation: i % 2 ? 'full' : 'page',
    mode: 'warm',
    transport: 'direct-cli',
    fileCount: i % 2 ? 7 : 1,
    durationMs: i % 2 ? 300 : 200,
    status: 'ok',
    verified: true,
  }));
  return { now, profile, samples };
}
test('replay keeps cold, warm, stale, failed, unverified and one-sided measurements separate', () => {
  const { now, profile, samples } = replayFixture('a'.repeat(64));
  const replay = replayExportProfile(profile, samples, now);
  assert.deepEqual(replay, replayExportProfile(profile, [...samples].reverse(), now));
  assert.equal(replay.candidate?.pageExportMs, 200);
  assert.equal(replay.candidate?.measuredAt, samples.at(-2)?.capturedAt);
  for (const change of [
    { mode: 'cold' },
    { host: 'z'.repeat(64) },
    { binding: 'z'.repeat(64) },
    { verified: false },
    { operation: 'shared' },
    { status: 'cancelled' },
    { status: 'incomplete' },
    { status: 'truncated' },
    { capturedAt: new Date(now - 8 * 86400000).toISOString() },
  ]) {
    const other = samples.map((s) =>
      s.operation === 'full' ? { ...s, ...change } : s,
    ) as ExportObservation[];
    assert.equal(replayExportProfile(profile, other, now).candidate, undefined);
  }
});
test('policy requires observed drift, counts one normal export, publishes only on opt-in and rolls back', async (t) => {
  const f = await setup(t);
  const { profile, samples } = replayFixture(f.digest);
  const file = path.join(f.ctx.root, profileFile(f.digest));
  await writeJson(file, profile);
  const admissionFile = '.apexrest/calibration-demand.json';
  await writeJson(path.join(f.ctx.root, admissionFile), { profileDigest: hash(canonical(profile)), samples });
  const change = (action: Parameters<typeof exportProfilePolicy>[1]['action']) =>
    exportProfilePolicy(f.ctx, { env: 'dev', action, admissionFile });
  assert.equal((await change('observe')).mode, 'observe');
  let calls = 0;
  const run = () =>
    withSqlclTimings(() =>
      observeExport(f.ctx, profile, [f.page], 'selected', async () => {
        calls++;
        recordSqlclTiming('export', { ...executionTiming('cli', false, true), reused: true });
        const files = { [f.page]: hash('page') };
        return { files, digest: hash(canonical(files)) };
      }),
    );
  await run();
  assert.equal(calls, 1);
  assert.equal((await change('status')).attempts, 11);
  assert.deepEqual((await change('status')).profile, profile);
  assert.equal((await change('automatic')).mode, 'automatic');
  assert.notDeepEqual((await change('status')).profile, profile);
  assert.deepEqual((await change('rollback')).profile, profile);
  await run();
  assert.equal((await change('status')).attempts, 11);
  assert.equal(calls, 2);
});
