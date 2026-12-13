import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { workingCopyFixture } from '../fixtures/working-copy.ts';
import { atomicWrite, readJson, writeJson } from '../../packages/core/src/fs.ts';
import { shipApply, shipPlan, fallbackCompilerDiagnostics } from '../../packages/core/src/ship.ts';
import { LocalDeploymentControl } from '../../packages/core/src/deployment-control.ts';
import { reconcileRun } from '../../packages/core/src/deploy-reconcile.ts';
import { SyncStore } from '../../packages/core/src/sync.ts';
import { Fault } from '../../packages/core/src/result.ts';
import type { OracleAdapter } from '../../packages/core/src/oracle.ts';

async function interrupted(t: import('node:test').TestContext, applied: boolean, unknownSql = false) {
  const prev = process.env.APEXREST_HOME;
  const f = await workingCopyFixture();
  t.after(async () => {
    if (prev) process.env.APEXREST_HOME = prev;
    else delete process.env.APEXREST_HOME;
    await rm(f.ctx.root, { recursive: true, force: true });
  });
  const adapter = f.oracle as unknown as OracleAdapter;
  adapter.connectionLocality = async () => ({ local: true, evidence: 'fixture' });
  adapter.session = async (command) => {
    f.calls.push('script');
    return {
      output: unknownSql ? '' : (String(command).match(/APEXREST_SCRIPT_COMPLETE_\w+/u)?.[0] ?? ''),
    } as never;
  };
  await f.service.sync(f.ctx, 'dev', 'init');
  const file = f.ctx.config.database.migrationsDir + '/0001__orders.sql';
  await atomicWrite(path.join(f.ctx.root, file), 'create table sample_orders (id number);');
  await atomicWrite(
    path.join(f.ctx.root, f.ctx.config.application.sourceDir, 'application.apx'),
    'application desired (\n)\n',
  );
  const { plan } = await shipPlan(f.ctx, 'dev', f.service, fallbackCompilerDiagnostics);
  const submit = f.oracle.importApplication;
  f.oracle.importApplication = async (...args) => {
    if (applied) await submit(...args);
    else f.calls.push('import');
    throw new Fault('TIMEOUT', 'Unknown fixture server execution.', 6, 'outcome_unknown');
  };
  await assert.rejects(shipApply(f.ctx, plan, 'Update fixture application', f.service), {
    code: 'OUTCOME_UNKNOWN',
  });
  const control = new LocalDeploymentControl(f.env);
  const run = (await control.owner())!.runId;
  const directory = path.join(f.ctx.root, '.apexrest/deployments', run);
  const confirm = run + ':' + plan.digest.slice(0, 12);
  const store = new SyncStore(f.ctx, f.env, 'dev');
  const attest = {
    run,
    env: 'dev',
    userRequest: 'I verified that the original server execution stopped.',
    confirm,
    executionSettled: true,
    statements: [],
  };
  return { ...f, store, control, attest, plan, file, run, directory };
}

for (const applied of [true, false])
  test(
    'mixed recovery requires settlement before ' +
      (applied ? 'accepting readback' : 'replanning the residual import'),
    async (t) => {
      const f = await interrupted(t, applied);
      const observation = await f.service.reconcile(f.ctx, f.run);
      assert.equal(observation.importedSourcesMatch, applied);
      assert.equal(observation.recoveryStatus, 'execution-unsettled');
      assert.equal(observation.retryAllowed, false);
      await assert.rejects(f.service.recover(f.ctx, f.run), { code: 'ORIGINAL_EXECUTION_UNSETTLED' });
      assert.equal((await f.control.owner())?.phase, 'writing');
      const held = await f.store.read();
      assert.equal(held?.importingRunId, f.run);
      await assert.rejects(
        reconcileRun(f.ctx, { ...f.attest, statements: [{ file: f.file, outcome: 'not_applied' }] }),
        { code: 'RECONCILIATION_CONFLICT' },
      );
      const decision = await reconcileRun(f.ctx, f.attest);
      assert.equal(decision.released, false);
      const inspect = f.oracle.exportApplication;
      let observed = 0;
      f.oracle.exportApplication = async (...args) => {
        assert.equal((await f.control.assertOwner(f.run)).phase, 'writing');
        observed++;
        return inspect(...args);
      };
      const results = await Promise.allSettled([
        f.service.recover(f.ctx, f.run),
        f.service.recover(f.ctx, f.run),
      ]);
      assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1, JSON.stringify(results));
      const recovered = await f.service.recover(f.ctx, f.run);
      assert.equal(recovered.status, applied ? 'succeeded' : 'replan_required');
      if (recovered.status === 'replan_required')
        assert.deepEqual(recovered.retryPlan.operations, [{ kind: 'import' }, { kind: 'verify' }]);
      assert.ok(observed >= 2);
      assert.equal((await f.store.read())!.revision, held!.revision + 1);
      assert.equal((await f.store.read())!.status, 'ready');
      assert.equal((await f.control.history())[0]?.status, 'succeeded');
      assert.equal(await f.control.owner(), undefined);
      assert.equal(f.calls.filter((c) => c === 'script').length, 1);
      assert.equal(f.calls.filter((c) => c === 'import').length, 1);
      const journal = await readFile(path.join(f.directory, 'journal.jsonl'), 'utf8');
      for (const phase of ['prepared', 'submitted', 'confirmed', 'unknown'])
        assert.ok(journal.includes('"status":"' + phase + '"'));
      assert.equal(journal.split('"state":"settling"').length, 2);
    },
  );
test('unknown script stays held even after readback and requires its exact inspected checksum', async (t) => {
  const f = await interrupted(t, false, true);
  await assert.rejects(f.service.recover(f.ctx, f.run), { code: 'DATABASE_RECOVERY_REQUIRED' });
  await assert.rejects(reconcileRun(f.ctx, f.attest), { code: 'RECONCILIATION_INCOMPLETE' });
  const statement = { file: f.file, outcome: 'not_applied' as const };
  await assert.rejects(reconcileRun(f.ctx, { ...f.attest, statements: [statement] }), {
    code: 'RECONCILIATION_CHECKSUM_REQUIRED',
  });
  const result = await reconcileRun(f.ctx, {
    ...f.attest,
    statements: [{ ...statement, checksum: f.plan.sources[f.file] }],
  });
  assert.equal(result.released, true);
  assert.equal(f.calls.includes('import'), false);
  assert.equal(f.calls.filter((c) => c === 'script').length, 1);
  assert.deepEqual(await f.control.history(), []);
});
test('mixed conflict, changed script or corrupt journal cannot clear ownership', async (t) => {
  const f = await interrupted(t, true);
  await reconcileRun(f.ctx, f.attest);
  await atomicWrite(path.join(f.server, 'application.apx'), 'foreign');
  await assert.rejects(f.service.recover(f.ctx, f.run), { code: 'TARGET_DRIFT' });
  const source = path.join(f.directory, 'plan.json');
  const plan = (await readJson(source)) as typeof f.plan;
  plan.operations[0]!.sha256 = '0'.repeat(64);
  await writeJson(source, plan);
  await assert.rejects(f.service.recover(f.ctx, f.run), { code: 'PLAN_TARGET_MISMATCH' });
  await writeJson(source, f.plan);
  await writeFile(path.join(f.directory, 'journal.jsonl'), 'bad');
  await assert.rejects(f.service.recover(f.ctx, f.run), { code: 'RECOVERY_JOURNAL_INVALID' });
  assert.equal((await f.control.owner())?.runId, f.run);
});

for (const applied of [true, false])
  test(
    'recovery resumes after working-copy checkpoint without incrementing twice, applied=' + applied,
    async (t) => {
      const f = await interrupted(t, applied);
      await reconcileRun(f.ctx, f.attest);
      const start = (await f.store.read())!.revision;
      const write = SyncStore.prototype.write;
      let injected = false;
      SyncStore.prototype.write = async function (state) {
        await write.call(this, state);
        if (state.status === 'ready' && !injected) {
          injected = true;
          throw new Error('injected crash after durable sync');
        }
      };
      try {
        await assert.rejects(f.service.recover(f.ctx, f.run), /injected crash/u);
      } finally {
        SyncStore.prototype.write = write;
      }
      assert.equal((await f.control.owner())?.runId, f.run);
      const result = await f.service.recover(f.ctx, f.run);
      assert.equal(result.status, applied ? 'succeeded' : 'replan_required');
      assert.equal((await f.store.read())!.revision, start + 1);
      assert.equal(await f.control.owner(), undefined);
      assert.equal(f.calls.filter((c) => c === 'script').length, 1);
    },
  );
test('terminal checkpoint survives a failed release and does not repeat server work', async (t) => {
  const f = await interrupted(t, true);
  await reconcileRun(f.ctx, f.attest);
  const release = LocalDeploymentControl.prototype.release;
  LocalDeploymentControl.prototype.release = async () => {
    throw new Error('injected lease failure');
  };
  try {
    await assert.rejects(f.service.recover(f.ctx, f.run), /injected lease failure/u);
  } finally {
    LocalDeploymentControl.prototype.release = release;
  }
  const calls = f.calls.length;
  assert.equal((await f.service.recover(f.ctx, f.run)).status, 'succeeded');
  assert.equal(f.calls.length, calls);
  assert.equal(await f.control.owner(), undefined);
});
