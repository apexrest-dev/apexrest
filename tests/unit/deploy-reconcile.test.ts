import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { hostname, tmpdir } from 'node:os';
import path from 'node:path';
import { fixture } from '../fixtures/project.ts';
import { planDigest, type DeployPlan } from '../../packages/core/src/deploy.ts';
import { coordination } from '../../packages/core/src/deployment-control.ts';
import { journalBinding } from '../../packages/core/src/deployment-journal.ts';
import { canonical, hash } from '../../packages/core/src/fs.ts';
import { reconcileRun } from '../../packages/core/src/deploy-reconcile.ts';
import { LocalDeploymentControl } from '../../packages/core/src/deployment-control.ts';
import { targetDigest } from '../../packages/core/src/config.ts';
import { SyncStore } from '../../packages/core/src/sync.ts';

const RUN = '08e6e532-db75-4e14-9a35-ba79295ec15f';
const SHA = (c: string) => c.repeat(64);

async function held(t: import('node:test').TestContext, options: { pid?: number; state?: string } = {}) {
  const previous = process.env.APEXREST_HOME;
  process.env.APEXREST_HOME = await mkdtemp(path.join(tmpdir(), 'apexrest-home-'));
  const { ctx } = await fixture();
  t.after(async () => {
    if (previous === undefined) delete process.env.APEXREST_HOME;
    else process.env.APEXREST_HOME = previous;
    await rm(ctx.root, { recursive: true, force: true });
  });
  const env = ctx.config.environments.dev!;
  const runDir = path.join(ctx.root, '.apexrest/deployments', RUN);
  await mkdir(runDir, { recursive: true });
  const sources = {
    'src/db/migrations/0001__customers.sql': SHA('1'),
    'src/db/packages/0010__api.sql': SHA('2'),
  };
  const plan: DeployPlan = {
    schemaVersion: 1,
    id: '4989b16d-445e-4e15-8ce7-e5aa06663d2b',
    projectRoot: ctx.root,
    projectId: ctx.config.projectId,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 1_800_000).toISOString(),
    configurationDigest: SHA('3'),
    sourceDigest: hash(canonical(sources)),
    sources,
    toolchainDigest: SHA('4'),
    compiler: 'fixture',
    target: {},
    fingerprint: SHA('5'),
    migrationHistory: [],
    coordination: coordination(env),
    scope: 'full-application-import',
    risks: [],
    approval: 'task-authorized',
    backupRequired: true,
    digest: SHA('d'),
    environment: 'dev',
    targetDigest: targetDigest(env),
    operations: [
      { kind: 'migration', file: 'src/db/migrations/0001__customers.sql', sha256: SHA('1') },
      { kind: 'package', file: 'src/db/packages/0010__api.sql', sha256: SHA('2') },
      { kind: 'import' },
      { kind: 'verify' },
    ],
  };
  plan.digest = planDigest(plan);
  const confirm = RUN + ':' + plan.digest.slice(0, 12);
  const event = (state: string) => JSON.stringify({ ...journalBinding(RUN, plan), state });
  await writeFile(path.join(runDir, 'plan.json'), JSON.stringify(plan));
  await writeFile(
    path.join(runDir, 'state.json'),
    JSON.stringify({ runId: RUN, state: options.state ?? 'outcome_unknown' }),
  );
  await writeFile(
    path.join(runDir, 'journal.jsonl'),
    ['approved', 'backing_up', 'migrating', options.state ?? 'outcome_unknown'].map(event).join('\n') + '\n',
  );
  const control = new LocalDeploymentControl(env);
  await mkdir(control.directory, { recursive: true });
  await writeFile(
    control.file('active.json'),
    JSON.stringify({
      runId: RUN,
      pid: options.pid ?? 2147480000,
      hostname: hostname(),
      phase: 'writing',
      createdAt: new Date().toISOString(),
    }),
  );
  await writeFile(
    control.file('history.json'),
    JSON.stringify([{ version: '0001__customers.sql', checksum: SHA('1'), status: 'started', run_id: RUN }]),
  );
  return { ctx, control, runDir, confirm, event };
}

const statements = [
  { file: 'src/db/migrations/0001__customers.sql', outcome: 'not_applied' as const },
  { file: 'src/db/packages/0010__api.sql', outcome: 'applied' as const },
];
const base = {
  env: 'dev',
  run: RUN,
  statements,
  executionSettled: true,
  userRequest: 'I dropped the partial package and checked the table is absent.',
};

test('reconciliation needs every script stated and the exact typed confirmation', async (t) => {
  const { ctx, control, confirm } = await held(t);
  await assert.rejects(reconcileRun(ctx, { ...base, statements: statements.slice(0, 1) }), {
    code: 'RECONCILIATION_INCOMPLETE',
  });
  await assert.rejects(
    reconcileRun(ctx, {
      ...base,
      statements: [...statements, { file: 'src/db/migrations/0002__x.sql', outcome: 'applied' }],
    }),
    { code: 'RECONCILIATION_INCOMPLETE' },
  );
  await assert.rejects(
    reconcileRun(ctx, base),
    (error: { code: string; details?: { expected?: string } }) => {
      assert.equal(error.code, 'RECONCILIATION_CONFIRMATION_REQUIRED');
      assert.equal(error.details?.expected, confirm);
      return true;
    },
  );
  await assert.rejects(reconcileRun(ctx, { ...base, confirm: `${RUN}:wrong` }), {
    code: 'RECONCILIATION_CONFIRMATION_REQUIRED',
  });
  await assert.rejects(reconcileRun(ctx, { ...base, env: 'qa', confirm }), {
    code: 'PLAN_TARGET_MISMATCH',
  });
  assert.equal((await control.owner())?.runId, RUN, 'nothing was released');
});

test('a confirmed statement updates the history as stated, keeps evidence and releases the run', async (t) => {
  const { ctx, control, runDir, confirm } = await held(t);
  const result = await reconcileRun(ctx, { ...base, confirm });
  assert.equal(result.released, true);
  assert.equal(await control.owner(), undefined);
  assert.deepEqual(await control.history(), [], 'the migration stated not applied runs again');
  assert.deepEqual(await control.packages(ctx.config.projectId), {
    'src/db/packages/0010__api.sql': SHA('2'),
  });
  const evidence = JSON.parse(await readFile(path.join(runDir, 'reconciliation.json'), 'utf8'));
  assert.equal(evidence.userRequest, base.userRequest);
  assert.equal(evidence.releasedOwner.runId, RUN);
  assert.equal(JSON.parse(await readFile(path.join(runDir, 'state.json'), 'utf8')).state, 'outcome_unknown');
  assert.match(await readFile(path.join(runDir, 'journal.jsonl'), 'utf8'), /"state":"reconciled"/u);
  assert.deepEqual(await reconcileRun(ctx, { ...base, confirm }), result);
  assert.equal(
    (await readFile(path.join(runDir, 'journal.jsonl'), 'utf8')).match(/"state":"reconciled"/gu)?.length,
    1,
  );
});

test('a live run process and a production target are refused', async (t) => {
  const alive = await held(t, { pid: process.ppid });
  await assert.rejects(reconcileRun(alive.ctx, { ...base, confirm: alive.confirm }), {
    code: 'RUN_STILL_ALIVE',
  });
  const production = await held(t);
  production.ctx.config.environments.dev!.kind = 'production';
  await assert.rejects(reconcileRun(production.ctx, { ...base, confirm: production.confirm }), {
    code: 'PRODUCTION_DEPLOY_DENIED',
  });
  assert.equal((await production.control.owner())?.runId, RUN);
});

test('succeeded runs are not reconciled', async (t) => {
  const done = await held(t, { state: 'succeeded' });
  await assert.rejects(reconcileRun(done.ctx, { ...base, confirm: done.confirm }), {
    code: 'RUN_NOT_HELD',
  });
});

async function holdWorkingCopy(ctx: Awaited<ReturnType<typeof held>>['ctx']) {
  const env = ctx.config.environments.dev!;
  const store = new SyncStore(ctx, env, 'dev');
  const digest = targetDigest(env);
  await store.write({
    schemaVersion: 1,
    syncId: 'a6b0c1d2-3e4f-4a5b-8c6d-7e8f9a0b1c2d',
    revision: 3,
    projectRoot: ctx.root,
    projectId: ctx.config.projectId,
    environment: 'dev',
    targetDigest: digest,
    target: {},
    sourceDir: ctx.config.application.sourceDir,
    toolchainDigest: SHA('e'),
    runtimeVersion: 'fixture',
    compilerVersion: 'fixture',
    exportedAt: new Date().toISOString(),
    baseline: { directory: `.apexrest/sync/${digest}/baselines/x/application`, files: {}, digest: SHA('f') },
    backup: { backupId: 'b6b0c1d2-3e4f-4a5b-8c6d-7e8f9a0b1c2d', checksum: SHA('a') },
    observedMetadata: { lastUpdatedOn: null, lastUpdatedBy: null },
    lastSuccessfulImport: null,
    status: 'outcome_unknown',
    importingRunId: RUN,
  });
  return store;
}

test('a run stopped before its import also releases the working copy it held', async (t) => {
  const { ctx, confirm } = await held(t);
  const store = await holdWorkingCopy(ctx);
  const result = await reconcileRun(ctx, { ...base, confirm });
  assert.equal(result.workingCopy, 'released');
  const working = await store.read(true);
  assert.equal(working?.status, 'ready');
  assert.equal(working?.importingRunId, null);
  assert.equal(working?.revision, 4);
});

test('a run that reached its import keeps the working copy held for import recovery', async (t) => {
  const { ctx, control, runDir, confirm, event } = await held(t);
  await writeFile(
    path.join(runDir, 'journal.jsonl'),
    ['approved', 'backing_up', 'migrating', 'importing', 'outcome_unknown'].map(event).join('\n') + '\n',
  );
  const store = await holdWorkingCopy(ctx);
  const result = await reconcileRun(ctx, { ...base, confirm });
  assert.equal(result.workingCopy, 'held-import-started');
  assert.match(result.nextAction, /mode:recover/u);
  assert.equal((await control.owner())?.runId, RUN, 'mixed lease is retained until terminal recovery');
  assert.equal(result.released, false);
  const working = await store.read(true);
  assert.equal(working?.status, 'outcome_unknown');
  assert.equal(working?.importingRunId, RUN);
});

test('unsettled legacy execution and malformed evidence cannot clear a held run', async (t) => {
  const { ctx, control, runDir, confirm } = await held(t);
  await assert.rejects(reconcileRun(ctx, { ...base, executionSettled: false, confirm }), {
    code: 'ORIGINAL_EXECUTION_UNSETTLED',
  });
  await assert.rejects(
    reconcileRun(ctx, {
      ...base,
      statements: [{ ...base.statements[0]!, checksum: SHA('3') }, base.statements[1]!],
      confirm,
    }),
    { code: 'RECONCILIATION_CHECKSUM_MISMATCH' },
  );
  await writeFile(path.join(runDir, 'journal.jsonl'), '{"runId":');
  await assert.rejects(reconcileRun(ctx, { ...base, confirm }), { code: 'RECOVERY_JOURNAL_INVALID' });
  assert.equal((await control.owner())?.runId, RUN);
});
