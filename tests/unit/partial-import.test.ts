import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cp, mkdir, readFile, readdir, rm, stat } from 'node:fs/promises';
import { workingCopyFixture } from '../fixtures/working-copy.ts';
import { atomicWrite, canonical, hash, inventory, writeJson } from '../../packages/core/src/fs.ts';
import { deployPlanSchema, planDigest, type DeployPlan } from '../../packages/core/src/deploy.ts';
import { SyncStore, checkpoint } from '../../packages/core/src/sync.ts';
import { LocalDeploymentControl } from '../../packages/core/src/deployment-control.ts';
import { node, group, fence } from '../../packages/core/src/apexlang-writer.ts';
import { shipApply } from '../../packages/core/src/ship.ts';
import { currentReadScope, withConnectedReads } from '../../packages/core/src/sqlcl-read-scope.ts';
import { verifyMixedStep } from '../../packages/core/src/mixed-deployment.ts';
import { OracleAdapter } from '../../packages/core/src/oracle.ts';
import { evaluatePartialImportCompatibility } from '../../packages/core/src/compatibility.ts';
import { selectImport } from '../../packages/core/src/partial-import.ts';
import { Fault } from '../../packages/core/src/result.ts';

const page = 'pages/p00010-customers.apx';
const sibling = 'pages/p00020-orders.apx';
const lov = 'shared-components/lovs/status.apx';

/** Fake Oracle transport only. Real planning, grants, backups, merge and reconciliation run. */
async function initialized(t: import('node:test').TestContext) {
  const previousHome = process.env.APEXREST_HOME;
  const f = await workingCopyFixture();
  t.after(async () => {
    if (previousHome === undefined) delete process.env.APEXREST_HOME;
    else process.env.APEXREST_HOME = previousHome;
    await rm(f.ctx.root, { recursive: true, force: true });
  });
  const local = path.join(f.ctx.root, f.ctx.config.application.sourceDir);
  f.ctx.config.toolchain.profile = '26.2';
  f.controls.compilerVersion = 'SQLcl: Release 26.3.0.260.1620 Production';
  for (const source of [local, f.server]) {
    await writeJson(path.join(source, '.apex/apexlang.json'), { mmdVersion: '26.2.0+3479' });
    for (const file of [page, sibling, lov]) await atomicWrite(path.join(source, file), 'baseline ' + file);
  }
  const oracle = f.oracle as unknown as OracleAdapter;
  oracle.targetVersions = async () => ({ apexVersion: '26.2.0', databaseVersion: '23.26.0' });
  oracle.partialImportCapabilities = async () =>
    evaluatePartialImportCompatibility({
      apexVersion: '26.2.0',
      databaseVersion: '23.26.0',
      compilerVersion: f.controls.compilerVersion,
      mmdVersion: '26.2.0+3479',
      importFiles: true,
      mode: 'cli',
      databaseTransport: 'direct',
      helpHash: hash('fixture help'),
    });
  const imports: Array<string[] | undefined> = [];
  const hooks: { afterImport?: () => Promise<void> } = {};
  oracle.importApplication = async (_ctx, _env, _conn, source, _signal, files) => {
    f.calls.push('import');
    imports.push(files ? [...files] : undefined);
    if (f.controls.failImport)
      throw new Fault('PROCESS_TIMEOUT', 'Fixture import response lost.', 6, 'outcome_unknown');
    if (files) {
      for (const file of files) {
        await mkdir(path.dirname(path.join(f.server, file)), { recursive: true });
        await cp(path.join(source, file), path.join(f.server, file));
      }
    } else {
      await rm(f.server, { recursive: true });
      await cp(source, f.server, { recursive: true });
    }
    f.controls.metadata.lastUpdatedOn += '1';
    await hooks.afterImport?.();
    return 'Import successful';
  };
  await f.service.sync(f.ctx, 'dev', 'init');
  const store = new SyncStore(f.ctx, f.env, 'dev');
  const grant = async (plan: DeployPlan) =>
    writeJson(path.join(process.env.APEXREST_HOME!, 'policy.json'), {
      schemaVersion: 1,
      trustedProjects: [f.ctx.root],
      grants: [
        {
          projectRoot: f.ctx.root,
          targetDigest: plan.targetDigest,
          planDigest: plan.digest,
          operations: ['deploy'],
          expiresAt: plan.expiresAt,
        },
      ],
    });
  const apply = async (plan: DeployPlan) => {
    await grant(plan);
    return f.service.apply(f.ctx, plan);
  };
  const edit = async (file: string, content: string, server = false) => {
    await atomicWrite(path.join(server ? f.server : local, file), content);
    if (server) f.controls.metadata.lastUpdatedOn += 'r';
  };
  const content = (file: string, server = false) =>
    readFile(path.join(server ? f.server : local, file), 'utf8');
  f.calls.length = 0;
  return { ...f, local, oracle, imports, hooks, store, grant, apply, edit, content };
}

function selected(plan: DeployPlan) {
  assert.equal(plan.schemaVersion, 4);
  if (plan.schemaVersion !== 4) throw new Error('Expected selected-import plan');
  assert.equal(plan.importSelection.resolvedMode, 'files');
  return plan.importSelection;
}

test('automatic page import preserves remote sibling edits and repeated imports cannot revert them', async (t) => {
  const f = await initialized(t);
  await f.edit(page, 'local first page edit');
  await f.edit(sibling, 'remote sibling edit', true);
  const first = await f.service.plan(f.ctx, 'dev');
  assert.deepEqual(selected(first).files, [page]);
  assert.equal(first.backupRequired, true);
  assert.equal(first.schemaVersion !== 1 && first.backupStrategy, 'fresh-export');
  await f.apply(first);
  assert.deepEqual(f.imports, [[page]]);
  assert.equal(await f.content(page, true), 'local first page edit');
  assert.equal(await f.content(sibling, true), 'remote sibling edit');
  assert.equal(
    await f.content(sibling),
    'baseline ' + sibling,
    'unselected server content is not exported into local context',
  );
  assert.equal((await f.store.read())!.status, 'ready');
  assert.equal((await f.store.status()).dirty, false);
  await f.edit(page, 'local second page edit');
  const second = await f.service.plan(f.ctx, 'dev');
  assert.deepEqual(selected(second).files, [page]);
  await f.apply(second);
  assert.equal(await f.content(sibling, true), 'remote sibling edit');
  assert.equal(
    f.calls.filter((call) => call === 'export:SQL').length,
    0,
    'no SQL backups for selective imports',
  );
  assert.equal((await f.store.read())!.revision, 2);
});

test('shared-component imports bind full APEXlang observation and preserve unselected local work', async (t) => {
  const f = await initialized(t);
  await f.edit(page, 'page using updated LOV');
  await f.edit(lov, 'updated LOV');
  const combined = await f.service.plan(f.ctx, 'dev');
  assert.equal(combined.schemaVersion, 4);
  assert.deepEqual(selected(combined).files, [page, lov].sort());
  assert.equal(selected(combined).exportScope, 'full');
  assert.ok(selected(combined).reasons.includes('shared-components-require-full-apexlang-observation'));
  await f.apply(combined);
  assert.deepEqual(f.imports, [[page, lov].sort()]);
  await f.edit(page, 'second selected page edit');
  await f.edit(sibling, 'unselected local work');
  const explicit = await f.service.plan(f.ctx, 'dev', { importMode: 'files', files: [page] });
  assert.deepEqual(selected(explicit).files, [page]);
  await f.apply(explicit);
  assert.equal(await f.content(sibling), 'unselected local work');
  assert.equal(await f.content(sibling, true), 'baseline ' + sibling);
  assert.equal((await f.store.status()).dirty, true);
  const server = await inventory(f.server);
  assert.deepEqual(
    checkpoint((await f.store.read())!).files,
    server,
    'checkpoint records actual Oracle readback, not unselected local work',
  );
});

test('overlapping local and remote edits block before import rather than becoming a full import', async (t) => {
  const f = await initialized(t);
  await f.edit(page, 'local conflict');
  await f.edit(page, 'remote conflict', true);
  await assert.rejects(f.service.plan(f.ctx, 'dev'), {
    code: 'IMPORT_CONFLICT',
    message: `Local and server changes overlap; reconcile before planning: ${page}`,
  });
  assert.deepEqual(f.imports, []);
  assert.equal(await f.content(page, true), 'remote conflict');
  assert.equal((await f.store.read())!.status, 'ready');
});

test('26.1 remains full and automatic ineligible changes expose reasons while explicit files refuse widening', async (t) => {
  const f = await initialized(t);
  await f.edit('application.apx', 'changed application metadata');
  const full = await f.service.plan(f.ctx, 'dev');
  assert.equal(full.schemaVersion, 4);
  if (full.schemaVersion !== 4) throw new Error('Expected versioned selection');
  assert.equal(full.importSelection.resolvedMode, 'full');
  assert.ok(full.importSelection.reasons.includes('unsupported-component-files'));
  await assert.rejects(f.service.plan(f.ctx, 'dev', { importMode: 'files', files: ['application.apx'] }), {
    code: 'PARTIAL_IMPORT_UNSUPPORTED',
  });
  await writeJson(path.join(f.local, '.apex/apexlang.json'), { mmdVersion: '26.1.0+3102' });
  await assert.rejects(f.service.plan(f.ctx, 'dev'), { code: 'APEX_PROFILE_MISMATCH' });
  f.ctx.config.toolchain.profile = '26.1';
  await assert.rejects(f.service.plan(f.ctx, 'dev', { importMode: 'full' }), {
    code: 'APEX_VERSION_MISMATCH',
    message: /26\.1.*26\.2\.0/,
  });
  f.oracle.targetVersions = async () => ({ apexVersion: '26.1.4', databaseVersion: '23.26.0' });
  const legacy = await f.service.plan(f.ctx, 'dev');
  assert.equal(legacy.scope, 'full-application-import');
  assert.ok(legacy.schemaVersion === 2 || legacy.schemaVersion === 3);
  f.oracle.targetVersions = async () => ({ apexVersion: '26.2.1', databaseVersion: '23.26.0' });
  await assert.rejects(f.apply(legacy), { code: 'APEX_VERSION_MISMATCH' });
  await assert.rejects(f.service.plan(f.ctx, 'dev', { importMode: 'files', files: [page] }), {
    code: 'PARTIAL_IMPORT_UNSUPPORTED',
  });
  assert.deepEqual(f.imports, []);
});

test('incompatible fresh 26.1 sources are rejected before creating an Oracle export', async (t) => {
  const f = await initialized(t);
  const state = (await f.store.read())!;
  await f.store.write({ ...state, status: 'invalidated', revision: state.revision + 1 });
  f.ctx.config.toolchain.profile = '26.1';
  await writeJson(path.join(f.local, '.apex/apexlang.json'), { mmdVersion: '26.1.0+3102' });
  const readVersions = t.mock.method(f.oracle, 'targetVersions');
  await assert.rejects(f.service.plan(f.ctx, 'dev'), { code: 'APEX_VERSION_MISMATCH' });
  assert.equal(readVersions.mock.callCount(), 1);
  assert.deepEqual(
    f.calls.filter((call) => call.startsWith('export:')),
    [],
  );
  assert.deepEqual(f.imports, []);
});

test('a configured source release cannot be bypassed with an unreadable MMD', async (t) => {
  const f = await initialized(t);
  await writeJson(path.join(f.local, '.apex/apexlang.json'), {});
  await assert.rejects(f.service.plan(f.ctx, 'dev', { importMode: 'full' }), {
    code: 'APEX_PROFILE_MISMATCH',
  });
  assert.deepEqual(f.calls, []);
});

test('full preflight always disposes its own export on compiler failure or server drift', async (t) => {
  const f = await initialized(t);
  const stages: string[] = [];
  const cleaned: string[] = [];
  const original = f.oracle.exportApplication.bind(f.oracle);
  f.oracle.exportApplication = async (...args) => {
    const data = await original(...args);
    const stage = 'export-' + stages.length;
    stages.push(stage);
    return { ...data, stage };
  };
  f.oracle.discardStage = async (stage) => {
    if (stage) cleaned.push(stage);
  };
  const fail = t.mock.method(f.oracle, 'validate', async () => {
    throw new Fault('COMPILER_FAILED', 'Fixture compiler failure.', 1);
  });
  await assert.rejects(f.service.plan(f.ctx, 'dev', { importMode: 'full' }), { code: 'COMPILER_FAILED' });
  fail.mock.restore();
  await f.edit(page, 'different server work', true);
  await assert.rejects(f.service.plan(f.ctx, 'dev', { importMode: 'full' }), { code: 'SYNC_SERVER_CHANGED' });
  assert.equal(stages.length, 2);
  assert.deepEqual(cleaned, stages);
  assert.deepEqual(f.imports, []);
  assert.ok((await f.store.read())?.baseline);
});

test('a late upgrade blocks a 26.1 working copy at the final prewrite barrier', async (t) => {
  const f = await initialized(t);
  await writeJson(path.join(f.local, '.apex/apexlang.json'), { mmdVersion: '26.1.0+3102' });
  f.ctx.config.toolchain.profile = '26.1';
  let release = '26.1.4';
  f.oracle.targetVersions = async () => ({ apexVersion: release, databaseVersion: '23.26.0' });
  const plan = await f.service.plan(f.ctx, 'dev');
  await f.grant(plan);
  await assert.rejects(
    f.service.apply(f.ctx, plan, undefined, (phase) => {
      if (phase === 'backing_up') release = '26.2.1';
    }),
    { code: 'APEX_VERSION_MISMATCH' },
  );
  assert.deepEqual(f.imports, []);
  assert.equal((await f.store.read())!.status, 'ready');
});

test('package scripts unchanged since their last run do not force a full import; changed ones do', async (t) => {
  const f = await initialized(t);
  const script = f.ctx.config.database.packagesDir + '/0010__customer_api.sql';
  await atomicWrite(path.join(f.ctx.root, script), 'create or replace package customer_api as end;\n/\n');
  await f.edit(page, 'local page edit');
  const unapplied = await f.service.plan(f.ctx, 'dev');
  assert.equal(unapplied.schemaVersion, 4);
  if (unapplied.schemaVersion !== 4) throw new Error('Expected versioned selection');
  assert.equal(unapplied.importSelection.resolvedMode, 'full');
  assert.ok(unapplied.importSelection.reasons.includes('database-operations-require-full-import'));
  await writeJson(new LocalDeploymentControl(f.env).file('packages.json'), {
    [f.ctx.config.projectId + ':' + script]: unapplied.sources[script],
  });
  const plan = await f.service.plan(f.ctx, 'dev');
  assert.deepEqual(selected(plan).files, [page]);
  assert.deepEqual(plan.operations, [{ kind: 'import' }, { kind: 'verify' }]);
  await f.apply(plan);
  assert.deepEqual(f.imports, [[page]]);
  assert.equal(await f.content(page, true), 'local page edit');
  await atomicWrite(
    path.join(f.ctx.root, script),
    'create or replace package customer_api as x number; end;\n/\n',
  );
  await f.edit(page, 'second page edit');
  await assert.rejects(f.service.plan(f.ctx, 'dev', { importMode: 'files', files: [page] }), {
    code: 'PARTIAL_IMPORT_UNSUPPORTED',
    message: 'database-operations-require-full-import',
  });
});

test('a database-only plan on a working copy loads, runs the pending migration and imports nothing', async (t) => {
  const f = await initialized(t);
  const scripts: string[] = [];
  (f.oracle as unknown as { session: (sql: string) => Promise<{ output: string }> }).session = async (
    sql,
  ) => {
    scripts.push(sql);
    // Real SQLcl prints the completion prompt that follows a script.
    return { output: `fixture-only\n${sql.match(/APEXREST_SCRIPT_COMPLETE_\w+/)?.[0] ?? ''}` };
  };
  const migration = f.ctx.config.database.migrationsDir + '/0001__fixture_rows.sql';
  await atomicWrite(path.join(f.ctx.root, migration), 'create table fixture_rows (id number);\n');
  const plan = await f.service.plan(f.ctx, 'dev', { importMode: 'none' });
  assert.equal(plan.scope, 'database-only');
  assert.equal(plan.schemaVersion !== 1 && plan.mode, 'working-copy');
  assert.deepEqual(
    plan.operations.map((o) => o.kind),
    ['migration'],
  );
  deployPlanSchema.parse(plan);
  // The database-only exemption covers only the fresh observation; mismatched plans still fail.
  const rejected = (change: Record<string, unknown>) =>
    assert.equal(deployPlanSchema.safeParse({ ...plan, ...change }).success, false, JSON.stringify(change));
  rejected({ backupStrategy: 'initial-backup' });
  rejected({ scope: 'full-application-import' });
  rejected({ mode: 'full-export' });
  rejected({
    scope: 'full-application-import',
    mode: 'full-export',
    workingCopy: null,
    backupStrategy: 'initial-backup',
  });
  await f.apply(plan);
  assert.ok(
    scripts.some((sql) => sql.includes('0001__fixture_rows.sql')),
    'the migration ran',
  );
  assert.deepEqual(f.imports, [], 'no application import');
  const rows = await new LocalDeploymentControl(f.env).history();
  assert.deepEqual(
    rows.map((row) => [row.version, row.status]),
    [['0001__fixture_rows.sql', 'succeeded']],
  );
  assert.equal((await f.store.read())!.status, 'ready');
});

test('selection tampering, source drift, target drift and backup failure stop before selected writes', async (t) => {
  const f = await initialized(t);
  await f.edit(page, 'selected edit');
  const plan = await f.service.plan(f.ctx, 'dev');
  selected(plan).files.push(sibling);
  await assert.rejects(f.apply(plan), { code: 'PLAN_TAMPERED' });
  const clean = await f.service.plan(f.ctx, 'dev');
  await f.edit(page, 'post-plan local drift');
  await assert.rejects(f.apply(clean), { code: 'SOURCE_DRIFT' });
  const remote = await f.service.plan(f.ctx, 'dev');
  await f.edit(page, 'post-plan selected server drift', true);
  await assert.rejects(f.apply(remote), { code: 'TARGET_DRIFT' });
  await f.edit(page, 'baseline ' + page, true);
  const backup = await f.service.plan(f.ctx, 'dev');
  const state = (await f.store.read())!;
  await atomicWrite(
    path.join(f.ctx.root, '.apexrest/backups', state.backup.backupId, 'application/application.apx'),
    'corrupt retained backup',
  );
  await assert.rejects(f.apply(backup), { code: 'BACKUP_INVALID' });
  assert.deepEqual(f.imports, []);
});

test('changing selection and recomputing a digest cannot reuse the original grant', async (t) => {
  const f = await initialized(t);
  await f.edit(page, 'selected edit');
  const plan = await f.service.plan(f.ctx, 'dev');
  await f.grant(plan);
  selected(plan).requestedMode = 'files';
  plan.digest = planDigest(plan);
  await assert.rejects(f.service.apply(f.ctx, plan), { code: 'DEPLOY_APPROVAL_REQUIRED' });
  assert.deepEqual(f.imports, []);
});

test('confirmed import with mismatched readback retains evidence and blocks further writes', async (t) => {
  const f = await initialized(t);
  await f.edit(page, 'selected edit');
  const plan = await f.service.plan(f.ctx, 'dev');
  f.hooks.afterImport = () => f.edit(page, 'unexpected selected edit after import', true);
  await assert.rejects(f.apply(plan), { code: 'POST_DEPLOY_CONTENT_FAILED' });
  const state = (await f.store.read())!;
  assert.equal(state.status, 'verification_failed');
  assert.ok(state.importingRunId);
  const observed = await inventory(
    path.join(
      f.ctx.root,
      '.apexrest/deployments',
      state.importingRunId!,
      'server',
      f.ctx.config.application.sourceDir,
    ),
  );
  assert.equal(observed[page], hash('unexpected selected edit after import'));
  await assert.rejects(f.service.plan(f.ctx, 'dev'), { code: 'SYNC_BLOCKED' });
});

async function lostPageAcknowledgement(t: import('node:test').TestContext) {
  const f = await initialized(t);
  await f.edit(page, 'calendar edit');
  const plan = await f.service.plan(f.ctx, 'dev');
  f.hooks.afterImport = async () => {
    throw new Fault('IMPORT_UNCONFIRMED', 'Lost response.', 6, 'outcome_unknown');
  };
  await assert.rejects(f.apply(plan), { code: 'OUTCOME_UNKNOWN' });
  const run = (await f.store.read())!.importingRunId!;
  f.calls.length = 0;
  return { ...f, run };
}

for (const recovered of [false, true])
  test(
    (recovered ? 'recovered' : 'successful') + ' selected run never recommends a retry after a later restore',
    async (t) => {
      const f = await initialized(t);
      await f.edit(page, 'approved page');
      const plan = await f.service.plan(f.ctx, 'dev');
      let run: string;
      if (recovered) {
        f.hooks.afterImport = async () => {
          throw new Fault('IMPORT_UNCONFIRMED', 'Lost response.', 6, 'outcome_unknown');
        };
        await assert.rejects(f.apply(plan), { code: 'OUTCOME_UNKNOWN' });
        run = (await f.store.read())!.importingRunId!;
        assert.equal((await f.service.recover(f.ctx, run)).status, 'succeeded');
      } else run = (await f.apply(plan)).runId;
      const before = await f.service.reconcile(f.ctx, run);
      assert.equal(before.recoveryStatus, 'already-applied');
      await f.edit(page, 'baseline ' + page, true);
      const old = await f.service.reconcile(f.ctx, run);
      assert.equal(old.retryAllowed, false);
      assert.equal(old.importedSourcesMatch, false);
      assert.equal(old.recoveryStatus, 'conflict');
      assert.deepEqual(old.conflictFiles, [page]);
      assert.equal(f.imports.length, 1);
    },
  );

for (const enabled of [false, true])
  test('status and recovery read scope, reuse ' + enabled, async (t) => {
    const previous = process.env.APEXREST_CONNECTED_READS;
    t.after(() => {
      if (previous === undefined) delete process.env.APEXREST_CONNECTED_READS;
      else process.env.APEXREST_CONNECTED_READS = previous;
    });
    process.env.APEXREST_CONNECTED_READS = enabled ? '1' : '0';
    const f = await lostPageAcknowledgement(t);
    const observed: (string | undefined)[] = [];
    const original = f.oracle.exportSelection.bind(f.oracle);
    f.oracle.exportSelection = async (...args) => {
      observed.push(currentReadScope());
      return original(...args);
    };
    const originalMetadata = f.oracle.targetWithMetadata.bind(f.oracle);
    f.oracle.targetWithMetadata = async (...args) => {
      observed.push(currentReadScope());
      return originalMetadata(...args);
    };
    await withConnectedReads(async () => {
      const parent = currentReadScope();
      const status = await f.service.reconcile(f.ctx, f.run);
      assert.ok(status.importedSourcesMatch);
      assert.equal(currentReadScope(), parent);
      const outcome = await f.service.recover(f.ctx, f.run);
      assert.equal(outcome.status, 'succeeded');
      assert.equal(currentReadScope(), parent);
      assert.equal(observed.length, 4, 'status exports once, recovery exports twice and reads metadata');
      if (enabled) {
        assert.ok(observed.every(Boolean));
        assert.notEqual(observed[0], parent);
        assert.notEqual(observed[1], parent);
        assert.notEqual(observed[0], observed[1]);
        assert.equal(new Set(observed.slice(1)).size, 1);
      } else assert.ok(observed.every((v) => v === undefined));
    });
    const calls = f.calls.length;
    assert.equal((await f.service.recover(f.ctx, f.run)).status, 'succeeded');
    assert.equal(f.calls.length, calls, 'an existing receipt needs no new Oracle call');
    assert.equal(f.imports.length, 1);
    assert.equal(currentReadScope(), undefined);
  });

for (const boundary of ['identity', 'release', 'second-export'] as const)
  test('selected recovery refuses late ' + boundary + ' drift before checkpoint publication', async (t) => {
    const f = await lostPageAcknowledgement(t);
    const original = f.oracle.targetWithMetadata.bind(f.oracle);
    const originalExport = f.oracle.exportSelection.bind(f.oracle);
    let count = 0;
    f.oracle.exportSelection = async (...args) => {
      const value = await originalExport(...args);
      if (boundary === 'second-export' && ++count === 1)
        f.oracle.targetVersions = async () => ({ apexVersion: '26.1.1', databaseVersion: '23.26.0' });
      return value;
    };
    f.oracle.targetWithMetadata = async (...args) => {
      const value = await original(...args);
      assert.ok(value.target.application);
      if (boundary === 'identity')
        return {
          ...value,
          target: {
            ...value.target,
            application: { ...value.target.application, alias: 'changed-during-recovery' },
          },
        };
      if (boundary === 'release')
        return { ...value, versions: { apexVersion: '26.2.9', databaseVersion: '23.26.0' } };
      return value;
    };
    await assert.rejects(f.service.recover(f.ctx, f.run), {
      code: boundary === 'second-export' ? 'APEX_VERSION_MISMATCH' : 'TARGET_DRIFT',
    });
    const held = await f.store.read();
    assert.equal(held?.status, 'outcome_unknown');
    assert.equal(held?.lastSuccessfulImport, null);
    assert.equal((await new LocalDeploymentControl(f.env).owner())?.runId, f.run);
    assert.equal(f.imports.length, 1);
    assert.equal(currentReadScope(), undefined);
  });

test('interrupted selected import observes unchanged server but read-only reconciliation retains ownership', async (t) => {
  const f = await initialized(t);
  await f.edit(page, 'selected edit');
  const plan = await f.service.plan(f.ctx, 'dev');
  f.controls.failImport = true;
  await assert.rejects(f.apply(plan), { code: 'OUTCOME_UNKNOWN' });
  const state = (await f.store.read())!;
  assert.equal(state.status, 'outcome_unknown');
  assert.equal((await new LocalDeploymentControl(f.env).owner())!.phase, 'writing');
  const reconciliation = await f.service.reconcile(f.ctx, state.importingRunId!);
  assert.equal(reconciliation.comparisonProvenance, 'explicit-live-export');
  assert.equal(reconciliation.recoveryStatus, 'safe-to-replan');
  assert.equal(reconciliation.importedSourcesMatch, false);
  assert.deepEqual(reconciliation.conflictFiles, []);
  assert.equal(reconciliation.targetUnchanged, true);
  assert.equal(reconciliation.retryAllowed, true, 'only a fresh unchanged server export permits a new plan');
  assert.equal(f.imports.length, 1, 'read-only reconciliation does not retry or release ownership');
  assert.equal((await new LocalDeploymentControl(f.env).owner())!.phase, 'writing');
  await assert.rejects(f.service.plan(f.ctx, 'dev'), { code: 'SYNC_BLOCKED' });
});

test('interrupted selected import can replan while preserving unrelated server changes', async (t) => {
  const f = await initialized(t);
  await f.edit(page, 'selected edit');
  const plan = await f.service.plan(f.ctx, 'dev');
  f.controls.failImport = true;
  await assert.rejects(f.apply(plan), { code: 'OUTCOME_UNKNOWN' });
  const run = (await f.store.read())!.importingRunId!;
  await f.edit(sibling, 'unrelated server change', true);
  const observed = await f.service.reconcile(f.ctx, run);
  assert.equal(observed.comparisonProvenance, 'explicit-live-export');
  assert.equal(observed.recoveryStatus, 'safe-to-replan');
  assert.equal(observed.retryAllowed, true);
  assert.deepEqual(observed.conflictFiles, []);
  const recovered = await f.service.recover(f.ctx, run);
  assert.equal(recovered.status, 'replan_required');
  assert.equal(f.imports.length, 1);
  assert.equal(await new LocalDeploymentControl(f.env).owner(), undefined);
  assert.equal(await f.content(sibling, true), 'unrelated server change');
});

test('concurrent local edits after confirmed import survive and require local reconciliation', async (t) => {
  const f = await initialized(t);
  await f.edit(page, 'selected edit');
  const plan = await f.service.plan(f.ctx, 'dev');
  f.hooks.afterImport = () => f.edit(sibling, 'concurrent local work');
  await assert.rejects(f.apply(plan), { code: 'LOCAL_RECONCILIATION_REQUIRED' });
  assert.equal(await f.content(sibling), 'concurrent local work');
  assert.equal(await f.content(page, true), 'selected edit');
  assert.equal((await f.store.read())!.status, 'verification_failed');
});

test('three-way selection preserves remote-only files and detects removal and unsupported component reasons', () => {
  const base = { [page]: 'a', [sibling]: 'b', [lov]: 'c' };
  const local = { ...base, [page]: 'new-a' };
  const remote = { ...base, [sibling]: 'remote-b' };
  const result = selectImport(base, local, remote, {});
  assert.deepEqual(result.files, [page]);
  assert.equal(result.effective[sibling], 'remote-b');
  assert.deepEqual(result.reasons, []);
  const removed: Record<string, string> = { ...local };
  delete removed[lov];
  assert.ok(selectImport(base, removed, remote, {}).reasons.includes('deleted-files-require-full-import'));
  assert.ok(
    selectImport(
      base,
      { ...local, 'shared-components/themes/theme.apx': 'changed' },
      remote,
      {},
    ).reasons.includes('unsupported-component-files'),
  );
  assert.equal(canonical(result.effective), canonical({ ...remote, [page]: 'new-a' }));
});

test('frozen selected sources are checked after the last target read and before any Oracle write', async (t) => {
  const f = await initialized(t);
  await f.edit(page, 'reviewed selected edit');
  const plan = await f.service.plan(f.ctx, 'dev');
  await f.grant(plan);
  let atImport = false;
  const verify = f.oracle.verifyTarget.bind(f.oracle);
  f.oracle.verifyTarget = async (env, connection) => {
    const target = await verify(env, connection);
    if (atImport) {
      atImport = false;
      const deployments = path.join(f.ctx.root, '.apexrest/deployments');
      const [run] = await readdir(deployments);
      await atomicWrite(
        path.join(deployments, run!, 'snapshot', f.ctx.config.application.sourceDir, page),
        'unreviewed frozen edit',
      );
    }
    return target;
  };
  await assert.rejects(
    f.service.apply(f.ctx, plan, undefined, (phase) => {
      if (phase === 'importing') atImport = true;
    }),
    { code: 'SOURCE_DRIFT' },
  );
  assert.deepEqual(f.imports, [], 'changed snapshot must never reach importApplication');
  assert.equal(await f.content(page, true), 'baseline ' + page);
});

test('v4 plans cannot mix explicit import modes or disguise a full SQL restore as selected-file import', async (t) => {
  const f = await initialized(t);
  await f.edit(page, 'reviewed selected edit');
  const plan = await f.service.plan(f.ctx, 'dev');
  const selection = selected(plan);
  const state = (await f.store.read())!;
  assert.equal(
    deployPlanSchema.safeParse({
      ...plan,
      restore: { backupId: state.backup.backupId, checksum: state.backup.checksum },
    }).success,
    false,
  );
  assert.equal(
    deployPlanSchema.safeParse({ ...plan, importSelection: { ...selection, requestedMode: 'full' } }).success,
    false,
  );
  const full = await f.service.plan(f.ctx, 'dev', { importMode: 'full' });
  assert.equal(full.schemaVersion, 4);
  if (full.schemaVersion !== 4) throw new Error('Expected versioned full plan');
  assert.equal(
    deployPlanSchema.safeParse({
      ...full,
      importSelection: { ...full.importSelection, requestedMode: 'files' },
    }).success,
    false,
  );
});

test('automatic full fallback does not discard a known remote delta when server timestamps collide', async (t) => {
  const f = await initialized(t);
  const originalMetadata = { ...f.controls.metadata };
  await f.edit('application.apx', 'unsupported local application edit');
  await f.edit(sibling, 'remote edit within the same metadata timestamp', true);
  Object.assign(f.controls.metadata, originalMetadata);
  await assert.rejects(f.service.plan(f.ctx, 'dev'), { code: 'SYNC_SERVER_CHANGED' });
  assert.deepEqual(f.imports, []);
  assert.equal(await f.content(sibling, true), 'remote edit within the same metadata timestamp');
});

test('page-only cycle performs no full or SQL exports, and unrelated post-plan edits survive', async (t) => {
  const f = await initialized(t);
  await f.edit(page, 'single page intent');
  const plan = await f.service.plan(f.ctx, 'dev');
  await f.edit(sibling, 'parallel editor', true);
  const result = await f.apply(plan);
  assert.equal(await f.content(sibling, true), 'parallel editor');
  assert.ok(
    f.calls.filter((call) => call.startsWith('export:')).every((call) => call === 'export:selection:' + page),
  );
  const report = JSON.parse(
    await readFile(path.join(result.directory, 'readback-verification.json'), 'utf8'),
  );
  assert.equal(report.scope, 'selected');
  assert.equal(report.unselectedServerContentChecked, false);
  assert.deepEqual(report.verifiedFiles, [page]);
  const backup = JSON.parse(
    await readFile(path.join(f.ctx.root, '.apexrest/backups', result.backupId!, 'backup.json'), 'utf8'),
  );
  assert.equal(backup.format, 'APEXLANG');
  assert.deepEqual(Object.keys(backup.files), [page]);
});

test('local no-op opens no Oracle session and makes no server freshness claim', async (t) => {
  const f = await initialized(t);
  await assert.rejects(f.service.plan(f.ctx, 'dev'), { code: 'NO_LOCAL_CHANGES' });
  assert.deepEqual(f.calls, []);
});

for (const newApplication of [false, true])
  test(`26.2 ${newApplication ? 'new application' : 'explicit full'} planning reuses its versioned identity read`, async (t) => {
    const f = await initialized(t);
    if (newApplication) {
      await f.service.sync(f.ctx, 'dev', 'invalidate');
      f.controls.exists = false;
    } else await f.edit(page, 'changed page');
    f.calls.length = 0;
    let versionReads = 0;
    f.oracle.versionedTarget = async (env, connection) => {
      versionReads++;
      return {
        target: await f.oracle.verifyTarget(env, connection),
        versions: await f.oracle.targetVersions(connection),
      };
    };
    const plan = await f.service.plan(f.ctx, 'dev', { importMode: newApplication ? 'auto' : 'full' });
    assert.equal(plan.scope, 'full-application-import');
    assert.equal(versionReads, 1);
    assert.equal(f.calls.filter((call) => call === 'target').length, 1);
    assert.equal(f.calls.filter((call) => call === 'export:APEXLANG').length, newApplication ? 0 : 1);
    assert.equal(f.calls.filter((call) => call === 'validate').length, 1);
  });

test('auto plans and applies pending migrations without an application import', async (t) => {
  const f = await initialized(t);
  const file = f.ctx.config.database.migrationsDir + '/0001__fixture.sql';
  await atomicWrite(path.join(f.ctx.root, file), 'create table fixture_rows (id number);\n');
  const statements: string[] = [];
  f.oracle.session = async (sql) => {
    statements.push(sql);
    return { output: sql.match(/APEXREST_SCRIPT_COMPLETE_\w+/)?.[0] ?? '' } as Awaited<
      ReturnType<OracleAdapter['session']>
    >;
  };
  const plan = await f.service.plan(f.ctx, 'dev');
  assert.equal(plan.scope, 'database-only');
  assert.deepEqual(
    plan.operations.map((op) => op.kind),
    ['migration'],
  );
  assert.equal(plan.backupRequired, false);
  deployPlanSchema.parse(plan);
  await f.apply(plan);
  assert.ok(statements.some((sql) => sql.includes('0001__fixture.sql')));
  assert.deepEqual(f.imports, []);
  f.calls.length = 0;
  await assert.rejects(f.service.plan(f.ctx, 'dev'), { code: 'NO_LOCAL_CHANGES' });
  assert.deepEqual(f.calls, [], 'successful scripts are not planned again');
  await atomicWrite(path.join(f.ctx.root, file), '-- mutated applied migration');
  await assert.rejects(f.service.plan(f.ctx, 'dev'), { code: 'MIGRATION_HISTORY_CONFLICT' });
  assert.deepEqual(f.calls, []);
});

test('auto detects changed packages while explicit unchanged file selection stays a no-op', async (t) => {
  const f = await initialized(t);
  const file = f.ctx.config.database.packagesDir + '/fixture.sql';
  await atomicWrite(path.join(f.ctx.root, file), 'create or replace package fixture as x number; end;\n/\n');
  await assert.rejects(f.service.plan(f.ctx, 'dev', { importMode: 'files', files: [page] }), {
    code: 'NO_LOCAL_CHANGES',
  });
  assert.deepEqual(f.calls, []);
  const plan = await f.service.plan(f.ctx, 'dev');
  assert.equal(plan.scope, 'database-only');
  assert.deepEqual(
    plan.operations.map((op) => op.kind),
    ['package'],
  );
  const control = new LocalDeploymentControl(f.env);
  await control.acquire('fixture');
  await control.packageApplied('fixture', f.ctx.config.projectId, file, plan.sources[file]!);
  await control.release('fixture');
  f.calls.length = 0;
  await assert.rejects(f.service.plan(f.ctx, 'dev'), { code: 'NO_LOCAL_CHANGES' });
  assert.deepEqual(f.calls, []);
});

test('auto no-op refuses unresolved local migration history before opening Oracle', async (t) => {
  const f = await initialized(t);
  const control = new LocalDeploymentControl(f.env);
  await writeJson(control.file('history.json'), [
    { version: '0001__fixture.sql', checksum: hash('fixture'), status: 'started', run_id: 'fixture' },
  ]);
  await assert.rejects(f.service.plan(f.ctx, 'dev'), { code: 'MIGRATION_HISTORY_CONFLICT' });
  assert.deepEqual(f.calls, []);
});

test('a selected APEXlang restore batches release and identity, keeps prewrite checks and never needs local privileges', async (t) => {
  const f = await initialized(t);
  await f.edit(page, 'calendar title');
  const applied = await f.apply(await f.service.plan(f.ctx, 'dev'));
  f.calls.length = 0;
  let batches = 0,
    localProbes = 0,
    prepared = 0,
    closed = 0;
  f.oracle.versionedTarget = async (env, conn) => {
    batches++;
    return { target: await f.oracle.verifyTarget(env, conn), versions: await f.oracle.targetVersions(conn) };
  };
  const versions = t.mock.method(f.oracle, 'targetVersions');
  const plan = await f.service.restorePlan(f.ctx, applied.backupId!);
  assert.equal(versions.mock.callCount(), 1);
  assert.equal(batches, 1);
  assert.deepEqual(plan.risks, ['application-restore']);
  f.oracle.connectionLocality = async () => {
    localProbes++;
    return { local: false, evidence: 'remote-fixture' };
  };
  f.oracle.prepareImport = async (_source, _connection, dir) => {
    assert.ok(dir?.endsWith(f.ctx.config.application.sourceDir.split('/').join(path.sep)));
    assert.deepEqual(await readdir(dir!), []);
    prepared++;
    return {
      close: async () => {
        closed++;
      },
    };
  };
  await assert.rejects(f.service.apply(f.ctx, plan), { code: 'DEPLOY_APPROVAL_REQUIRED' });
  f.calls.length = 0;
  const response = await shipApply(f.ctx, plan, 'Restore the selected page in this fixture', f.service);
  assert.equal(response.status, 'succeeded');
  assert.equal(response.grant.removed, true);
  assert.equal(localProbes, 0);
  assert.equal(prepared, 1);
  assert.equal(closed, 1);
  assert.ok(batches >= 3);
  assert.ok(f.calls.indexOf('target') >= 0 && f.calls.indexOf('target') < f.calls.indexOf('import'));
  assert.ok(f.calls.lastIndexOf('export:selection:' + page) > f.calls.indexOf('import'));
  assert.equal(await f.content(page, true), 'baseline ' + page);
});

test('a selected restore refuses changed backup bytes during its local plan check', async (t) => {
  const f = await initialized(t);
  await f.edit(page, 'changed title');
  const applied = await f.apply(await f.service.plan(f.ctx, 'dev'));
  const plan = await f.service.restorePlan(f.ctx, applied.backupId!);
  await atomicWrite(
    path.join(f.ctx.root, '.apexrest/backups', applied.backupId!, 'application', page),
    'different bytes',
  );
  f.calls.length = 0;
  await assert.rejects(f.service.checkLocal(f.ctx, plan), { code: 'BACKUP_INVALID' });
  assert.deepEqual(f.calls, []);
});

for (const mode of ['selected', 'full'] as const)
  test(mode + ' APEXlang restore retains the security review of the actual backed-up page', async (t) => {
    const f = await initialized(t);
    const original = (await f.store.read())!.backup.backupId;
    f.oracle.connectionLocality = async () => ({ local: true, evidence: 'fixture' });
    await f.edit(page, 'page 10 (\n  authorizationScheme: @staff\n)\n');
    const applied = await f.apply(await f.service.plan(f.ctx, 'dev'));
    f.oracle.connectionLocality = async () => ({ local: false, evidence: 'fixture' });
    const plan = await f.service.restorePlan(f.ctx, mode === 'selected' ? applied.backupId! : original);
    assert.ok(plan.risks.includes('application-restore'));
    assert.ok(plan.risks.includes('authentication-or-authorization-change'));
    await assert.rejects(shipApply(f.ctx, plan, 'Restore this fixture page', f.service), {
      code: 'DATABASE_CONFIRMATION_REQUIRED',
    });
    assert.equal(f.imports.length, 1);
    // A previous version did not carry over this risk from planning. Recheck
    // the actual live page even with a grant matching such a plan.
    plan.risks = ['application-restore'];
    plan.digest = planDigest(plan);
    await assert.rejects(f.apply(plan), { code: 'PLAN_TAMPERED' });
    assert.equal(f.imports.length, 1);
    assert.match(await f.content(page, true), /authorizationScheme: @staff/);
  });

for (const mode of ['selected', 'full'] as const)
  test(mode + ' APEXlang restore rechecks backup target and scope before opening Oracle', async (t) => {
    const f = await initialized(t);
    const original = (await f.store.read())!.backup.backupId;
    await f.edit(page, 'title change');
    const applied = await f.apply(await f.service.plan(f.ctx, 'dev'));
    const id = mode === 'selected' ? applied.backupId! : original;
    const plan = await f.service.restorePlan(f.ctx, id);
    const file = path.join(f.ctx.root, '.apexrest/backups', id, 'backup.json');
    const metadata = JSON.parse(await readFile(file, 'utf8'));
    f.calls.length = 0;
    for (const change of [
      { targetDigest: hash('other') },
      { scope: mode === 'selected' ? 'full' : 'selected' },
      { files: {} },
    ]) {
      await writeJson(file, { ...metadata, ...change });
      await assert.rejects(f.service.checkLocal(f.ctx, plan), { code: 'BACKUP_INVALID' });
    }
    await writeJson(file, metadata);
    await f.service.checkLocal(f.ctx, plan);
    assert.deepEqual(f.calls, []);
  });

test('APEXlang selected backup restores the previous page without replacing siblings or SQL', async (t) => {
  const f = await initialized(t);
  await f.edit(page, 'page version two');
  const applied = await f.apply(await f.service.plan(f.ctx, 'dev'));
  await f.edit(sibling, 'remote sibling before restore', true);
  const plan = await f.service.restorePlan(f.ctx, applied.backupId!);
  assert.equal(plan.restore?.format, 'APEXLANG');
  assert.deepEqual(selected(plan).files, [page]);
  await f.apply(plan);
  assert.equal(await f.content(page, true), 'baseline ' + page);
  assert.equal(await f.content(sibling, true), 'remote sibling before restore');
  assert.equal((await f.store.read())!.status, 'ready');
  assert.equal(f.calls.filter((call) => call === 'export:SQL' || call === 'restore').length, 0);
});

test('new page needs no previous source and its absence backup cannot pretend to restore deletion', async (t) => {
  const f = await initialized(t);
  const created = 'pages/p00050-new-dashboard.apx';
  await f.edit(created, 'new dashboard');
  const result = await f.apply(await f.service.plan(f.ctx, 'dev'));
  const backup = JSON.parse(
    await readFile(path.join(f.ctx.root, '.apexrest/backups', result.backupId!, 'backup.json'), 'utf8'),
  );
  assert.deepEqual(backup.files, {});
  assert.deepEqual(backup.absentFiles, [created]);
  await assert.rejects(f.service.restorePlan(f.ctx, result.backupId!), {
    code: 'RESTORE_LAYOUT_UNSUPPORTED',
  });
});

const authoredPage = (message: string, canonical = false) => {
  const appearance =
    '        appearance {\n            templateOptions: [\n                #DEFAULT#\n            ]\n        }\n';
  const messages = `        messages {\n            whenNoDataFound: ${message}\n        }\n`;
  return (
    'page 10 (\n    region rows (\n        type: staticContent\n        layout {\n            sequence: 10\n        }\n' +
    (canonical ? appearance + messages : messages + appearance) +
    '    )\n)\n'
  );
};

test('canonical-only server rewrites after an import are not remote changes; real ones still are', async (t) => {
  const f = await initialized(t);
  await f.edit(page, authoredPage('None'));
  await f.apply(await f.service.plan(f.ctx, 'dev'));
  assert.equal(await f.content(page, true), authoredPage('None'));
  // Oracle re-exports the imported page in its canonical member order.
  await f.edit(page, authoredPage('None', true), true);
  await f.edit(page, authoredPage('No rows'));
  const next = await f.service.plan(f.ctx, 'dev');
  assert.deepEqual(selected(next).files, [page]);
  const full = await f.service.plan(f.ctx, 'dev', { importMode: 'full' });
  assert.equal(full.schemaVersion, 4);
  // Apply revalidates the reviewed three-way comparison against the same remote side.
  await f.apply(next);
  assert.equal(await f.content(page, true), authoredPage('No rows'));
  // A semantic server change keeps blocking both paths.
  await f.edit(page, authoredPage('Changed on server', true), true);
  await f.edit(page, authoredPage('Local again'));
  await assert.rejects(f.service.plan(f.ctx, 'dev'), (error: Fault) =>
    ['IMPORT_CONFLICT', 'SYNC_SERVER_CHANGED'].includes(error.code),
  );
  await assert.rejects(f.service.plan(f.ctx, 'dev', { importMode: 'full' }), { code: 'SYNC_SERVER_CHANGED' });
});

test('selected apply reuses the selection export the plan kept: one export before import, one read-back', async (t) => {
  const f = await initialized(t);
  await f.edit(page, 'kept selection export');
  const plan = await f.service.plan(f.ctx, 'dev');
  f.calls.length = 0;
  const result = await f.apply(plan);
  assert.deepEqual(
    f.calls.filter((call) => call.startsWith('export:')),
    ['export:selection:' + page, 'export:selection:' + page],
    'pre-import barrier and read-back only',
  );
  const backup = JSON.parse(
    await readFile(path.join(f.ctx.root, '.apexrest/backups', result.backupId!, 'backup.json'), 'utf8'),
  );
  assert.deepEqual(Object.keys(backup.files), [page]);
  assert.equal(
    await readFile(path.join(f.ctx.root, '.apexrest/backups', result.backupId!, 'application', page), 'utf8'),
    'baseline ' + page,
  );
});

test('a selected import gets a prepared import server started in the directory it later imports from', async (t) => {
  const f = await initialized(t);
  await f.edit(page, 'warm selected import');
  const plan = await f.service.plan(f.ctx, 'dev');
  const prepared: Array<{ directory: string | undefined; inode: bigint; empty: boolean }> = [];
  let closed = 0;
  f.oracle.prepareImport = async (_source, _connection, importDirectory) => {
    prepared.push({
      directory: importDirectory,
      inode: (await stat(importDirectory!, { bigint: true })).ino,
      empty: !(await readdir(importDirectory!)).length,
    });
    return { close: async () => void closed++ };
  };
  const importApplication = f.oracle.importApplication.bind(f.oracle);
  const imported: Array<{ source: string; inode: bigint; content: string }> = [];
  f.oracle.importApplication = async (ctx, env, connection, source, signal, files) => {
    imported.push({
      source,
      inode: (await stat(source, { bigint: true })).ino,
      content: await readFile(path.join(source, page), 'utf8'),
    });
    return importApplication(ctx, env, connection, source, signal, files);
  };
  const result = await f.apply(plan);
  assert.equal(prepared.length, 1);
  assert.equal(
    prepared[0]!.directory,
    path.join(result.directory, 'snapshot', f.ctx.config.application.sourceDir),
  );
  assert.equal(prepared[0]!.empty, true, 'the server starts before any source is frozen');
  assert.equal(imported[0]!.source, prepared[0]!.directory);
  assert.equal(imported[0]!.inode, prepared[0]!.inode, 'the directory is filled in place, never replaced');
  assert.equal(imported[0]!.content, 'warm selected import');
  assert.equal(closed, 1);
});

test('a selected apply that stops before freezing leaves no empty run directory', async (t) => {
  const f = await initialized(t);
  await f.edit(page, 'stopped early');
  const plan = await f.service.plan(f.ctx, 'dev');
  f.oracle.prepareImport = async () => ({ close: async () => {} });
  await f.edit(page, 'remote change after plan', true);
  await assert.rejects(f.apply(plan), { code: 'TARGET_DRIFT' });
  const runs = path.join(f.ctx.root, '.apexrest/deployments');
  for (const run of await readdir(runs).catch(() => [] as string[]))
    assert.ok((await readdir(path.join(runs, run))).includes('journal.jsonl'), 'only journaled runs remain');
  assert.deepEqual(f.imports, []);
});

test('sync changes lists server edits since the checkpoint next to local edits and writes nothing', async (t) => {
  const f = await initialized(t);
  const before = await f.store.read();
  await f.edit(sibling, 'page designer edit', true);
  await f.edit(page, 'local edit');
  await f.edit(lov, 'server lov', true);
  await f.edit(lov, 'local lov');
  const changes = (await f.service.serverChanges(f.ctx, 'dev')) as {
    baseline: string;
    serverChanged: Array<{ file: string; change: string }>;
    localChanged: Array<{ file: string; change: string }>;
    conflicts: string[];
    nextAction: string;
  };
  assert.equal(changes.baseline, 'initial-baseline');
  assert.deepEqual(changes.serverChanged, [
    { file: sibling, change: 'modified' },
    { file: lov, change: 'modified' },
  ]);
  assert.deepEqual(changes.localChanged, [
    { file: page, change: 'modified' },
    { file: lov, change: 'modified' },
  ]);
  assert.deepEqual(changes.conflicts, [lov]);
  assert.match(changes.nextAction, /Reconcile/);
  assert.deepEqual(f.imports, []);
  assert.deepEqual(await f.store.read(), before, 'sync state is untouched');
  assert.equal(await f.content(sibling), 'baseline ' + sibling, 'local sources are untouched');
});

test('an export profile changes only the observation strategy; the reviewed plan binds it', async (t) => {
  const f = await initialized(t);
  await f.edit(page, 'profiled page edit');
  const plain = await f.service.plan(f.ctx, 'dev');
  assert.equal(selected(plain).exportScope, 'selected');
  assert.deepEqual(selected(plain).observation?.provenance, { kind: 'fallback', profile: 'missing' });
  const { writeJson } = await import('../../packages/core/src/fs.ts');
  const capabilities = selected(plain).capabilities as { apexVersion: string; compilerVersion: string };
  const profileFile = path.join(f.ctx.root, '.apexrest/export-profiles', `${plain.targetDigest}.json`);
  await writeJson(profileFile, {
    schemaVersion: 1,
    targetDigest: plain.targetDigest,
    applicationId: f.ctx.config.environments.dev!.applicationId,
    apexVersion: capabilities.apexVersion,
    compilerVersion: capabilities.compilerVersion,
    pageExportMs: 5000,
    fullExportMs: 1000,
    measuredAt: new Date().toISOString(),
    source: 'test profile',
  });
  const profiled = await f.service.plan(f.ctx, 'dev');
  assert.equal(selected(profiled).exportScope, 'full');
  assert.equal(selected(profiled).observation?.strategy, 'full-export-extraction');
  assert.equal(selected(profiled).observation?.provenance.kind, 'profile');
  // The ship plan summary reports the same strategy and its provenance.
  const { planPreview } = await import('../../packages/core/src/ship.ts');
  const preview = planPreview(f.ctx, profiled) as { importSelection: { observation?: { strategy: string } } };
  assert.equal(preview.importSelection.observation?.strategy, 'full-export-extraction');
  // The import file set is unchanged by the strategy.
  assert.deepEqual(selected(profiled).files, selected(plain).files);
  // Removing the profile after review cannot change the bound plan.
  await rm(profileFile);
  await f.apply(profiled);
  assert.deepEqual(f.imports.at(-1), [page]);
});

test('freeze copies the effective tree exactly once, preserving prepared cwd and external files', async (t) => {
  const { freezeSources } = await import('../../packages/core/src/source-freeze.ts');
  const f = await initialized(t);
  await f.edit(page, 'reviewed edit');
  await f.edit(sibling, 'not selected');
  const plan = await f.service.plan(f.ctx, 'dev', { importMode: 'files', files: [page] });
  const effective = selected(plan).effective!;
  const dest = path.join(f.ctx.root, '.apexrest/freeze-fixture');
  const app = path.join(dest, f.ctx.config.application.sourceDir);
  await mkdir(app, { recursive: true });
  const original = await stat(app);
  const controller = new AbortController();
  const result = await freezeSources(f.ctx, dest, plan.sources, effective, controller.signal);
  assert.equal((await stat(app)).ino, original.ino);
  assert.deepEqual(await inventory(app), effective.files);
  assert.equal(result.applicationFiles, Object.keys(effective.files).length);
  assert.ok(result.applicationBytes > 0);
  assert.notEqual(await readFile(path.join(app, sibling), 'utf8'), 'not selected');
  for (const [name, sha] of Object.entries(plan.sources))
    if (!name.startsWith(f.ctx.config.application.sourceDir + '/'))
      assert.equal(hash(await readFile(path.join(dest, name))), sha);
  controller.abort();
  await assert.rejects(freezeSources(f.ctx, dest + '-cancel', plan.sources, effective, controller.signal), {
    code: 'CANCELLED',
  });
  await assert.rejects(freezeSources(f.ctx, dest, plan.sources, effective, new AbortController().signal), {
    code: 'SOURCE_DRIFT',
  });
  await atomicWrite(path.join(f.ctx.root, effective.directory, page), 'tamper');
  await assert.rejects(
    freezeSources(f.ctx, dest + '-tampered', plan.sources, effective, new AbortController().signal),
    { code: 'SYNC_ARTIFACT_INVALID' },
  );
});

const processPage = (plsql: string) =>
  node('page', '10', node('process', 'save-customer', group('source', 'plsqlCode:' + fence('plsql', plsql))));
async function packagePage(t: import('node:test').TestContext) {
  const f = await initialized(t);
  const control = new LocalDeploymentControl(f.env);
  const file = f.ctx.config.database.packagesDir + '/0010__customer_api.sql';
  const sql = 'create or replace package customer_api as procedure save_customer; end customer_api;\n/\n';
  const mixedFile = '.apexrest/review/package-page.json';
  await atomicWrite(path.join(f.ctx.root, file), sql);
  await writeJson(control.file('packages.json'), { [f.ctx.config.projectId + ':' + file]: hash('previous') });
  const manifest = {
    schemaVersion: 1,
    kind: 'package-page',
    page,
    recovery: 'Restore the reviewed package separately if needed.',
    steps: [
      {
        file,
        checksum: hash(sql),
        object: 'CUSTOMER_API',
        action: 'replace-package',
        requires: [],
        consequence: 'Replaces customer API specification.',
      },
    ],
  };
  await writeJson(path.join(f.ctx.root, mixedFile), manifest);
  await f.edit(page, processPage('begin customer_api.save_customer; end;'));
  await f.edit(sibling, 'other author');
  const mode = { valid: true, marker: true, drift: false };
  f.oracle.connectionLocality = async () => ({ local: true, evidence: 'fixture' });
  f.oracle.jsonQuery = async (_sql, _connection, binds) => {
    f.calls.push('object-read');
    return ['PACKAGE', 'PACKAGE BODY'].map((object_type) => ({
      object_name: binds?.p_object,
      object_type,
      status: mode.valid || !f.calls.includes('sql') ? 'VALID' : 'INVALID',
    }));
  };
  f.oracle.session = async (command) => {
    f.calls.push('sql');
    if (mode.drift) await f.edit(page, 'unexpected application change', true);
    return {
      output: mode.marker ? String(command).match(/APEXREST_SCRIPT_COMPLETE_\w+/u)?.[0] : '',
    } as never;
  };
  const make = () => f.service.plan(f.ctx, 'dev', { importMode: 'files', files: [page], mixedFile });
  return { ...f, make, mode, manifest, mixedFile, file, sql, control };
}

test('mixed page cannot rely on a package name found only in comments or literals', async (t) => {
  const f = await packagePage(t);
  for (const text of [
    'begin null; end; -- CUSTOMER_API.SAVE_CUSTOMER',
    "begin log_text('CUSTOMER_API.SAVE_CUSTOMER'); end;",
    '/* CUSTOMER_API.SAVE_CUSTOMER */ begin null; end;',
    'begin other_owner.customer_api.save_customer; end;',
    'begin :CUSTOMER_API.SAVE_CUSTOMER := 1; end;',
    'title: CUSTOMER_API',
    'begin CUSTOMER_API_V2.SAVE_CUSTOMER; end;',
  ]) {
    await f.edit(page, processPage(text));
    await assert.rejects(f.make(), { code: 'MIXED_DEPENDENCY_UNSUPPORTED' });
  }
  assert.equal(f.calls.includes('sql'), false);
});

test('mixed replacement of a callable package checks its body before the APEX import', async (t) => {
  const f = await packagePage(t);
  const plan = await f.make();
  const prior = f.oracle.jsonQuery.bind(f.oracle);
  f.oracle.jsonQuery = async (...args) =>
    (await prior(...args)).filter((row) => !f.calls.includes('sql') || row.object_type !== 'PACKAGE BODY');
  await assert.rejects(f.apply(plan), { code: 'MIXED_DEPENDENCY_CHECK_FAILED' });
  assert.equal(f.calls.filter((call) => call === 'sql').length, 1);
  assert.deepEqual(f.imports, []);
  assert.equal((await f.control.packages(f.ctx.config.projectId))[f.file], hash(f.sql));
});

test('a mixed replacement rejects duplicate specs and a specification following a body', async (t) => {
  const f = await packagePage(t);
  const body =
    'create or replace package body customer_api as procedure save_customer is begin null; end; end customer_api;\n/\n';
  for (const sql of [f.sql + f.sql, body + f.sql]) {
    await atomicWrite(path.join(f.ctx.root, f.file), sql);
    await writeJson(path.join(f.ctx.root, f.mixedFile), {
      ...f.manifest,
      steps: [{ ...f.manifest.steps[0]!, checksum: hash(sql) }],
    });
    await assert.rejects(f.make(), { code: 'MIXED_DEPENDENCY_UNSUPPORTED' });
  }
  assert.equal(f.calls.includes('sql'), false);
  const both = f.sql + body;
  await atomicWrite(path.join(f.ctx.root, f.file), both);
  await writeJson(path.join(f.ctx.root, f.mixedFile), {
    ...f.manifest,
    steps: [{ ...f.manifest.steps[0]!, checksum: hash(both) }],
  });
  assert.equal((await f.make()).schemaVersion, 5);
});

test('a mixed column check proves the table exists even when the column should be absent', async () => {
  const oracle = new OracleAdapter();
  const step = {
    file: 'src/database/migrations/0004__hint.sql',
    checksum: hash('alter'),
    object: 'CUSTOMERS',
    column: 'HINT',
    requires: [],
    consequence: 'Test table-state predicate',
  };
  let rows: Record<string, unknown>[] = [];
  oracle.jsonQuery = async (sql, _c, bindings) => {
    assert.match(sql, /all_objects/i);
    assert.match(sql, /left join all_tab_columns/i);
    assert.deepEqual(bindings, { p_owner: 'FIXTURE', p_object: 'CUSTOMERS', p_column: 'HINT' });
    return rows;
  };
  const verify = (action: 'add-column' | 'drop-column', phase: 'before' | 'after') =>
    verifyMixedStep(oracle, { kind: 'sqlcl-store', name: 'test' }, 'FIXTURE', { ...step, action }, phase);
  const table = { table_name: 'CUSTOMERS', table_status: 'VALID', object_name: null, column_state: 'ABSENT' };
  for (const result of [
    [],
    [{ table_name: 'CUSTOMERS', table_status: 'VALID' }],
    [{ ...table, object_name: 'HINT' }],
    [{ ...table, table_status: 'INVALID' }],
    [{ ...table, table_name: 'ORDERS' }],
    [table, table],
  ]) {
    rows = result;
    await assert.rejects(verify('add-column', 'before'), { code: 'MIXED_DEPENDENCY_CHECK_FAILED' });
    await assert.rejects(verify('drop-column', 'after'), { code: 'MIXED_DEPENDENCY_CHECK_FAILED' });
  }
  rows = [table];
  await verify('add-column', 'before');
  await verify('drop-column', 'after');
  await assert.rejects(verify('add-column', 'after'), { code: 'MIXED_DEPENDENCY_CHECK_FAILED' });
  rows = [{ ...table, object_name: 'HINT', object_type: 'VARCHAR2', column_state: 'PRESENT' }];
  await verify('add-column', 'after');
  await verify('drop-column', 'before');
  await assert.rejects(verify('drop-column', 'after'), { code: 'MIXED_DEPENDENCY_CHECK_FAILED' });
});

test('mixed v5 package-page freezes one page, backs it up and executes SQL once before native import', async (t) => {
  const f = await packagePage(t);
  const plan = await f.make();
  if (plan.schemaVersion !== 5) throw new Error('need v5');
  assert.equal(plan.scope, 'selected-file-import');
  assert.deepEqual(
    plan.operations.map((op) => op.kind),
    ['package', 'import', 'verify'],
  );
  assert.deepEqual(plan.importSelection.files, [page]);
  assert.equal(plan.mixed.verification, 'pending-server-checks');
  assert.deepEqual(plan.mixed.requiredPackageBodies, [f.file]);
  assert.equal(f.calls.includes('sql'), false);
  assert.equal(plan.mixed.recoveryVersion, 1);
  const result = await f.apply(plan);
  assert.ok(result.backupId);
  assert.deepEqual(f.imports, [[page]]);
  assert.ok(f.calls.lastIndexOf('object-read') > f.calls.indexOf('sql'));
  assert.ok(f.calls.lastIndexOf('object-read') < f.calls.indexOf('import'));
  assert.equal(await f.content(sibling), 'other author');
  assert.equal(await f.content(sibling, true), 'baseline ' + sibling);
  assert.equal((await f.control.packages(f.ctx.config.projectId))[f.file], hash(f.sql));
  assert.deepEqual((await f.store.read())!.lastSuccessfulImport!.verifiedFiles, [page]);
  await f.edit(page, processPage('begin customer_api.save_customer; end; -- followup'));
  const next = await f.make();
  assert.deepEqual(next.operations, [{ kind: 'import' }, { kind: 'verify' }]);
  await f.apply(next);
  assert.equal(f.calls.filter((call) => call === 'sql').length, 1);
});
test('mixed dependencies are explicit, checksum bound, single-page and never silently widened', async (t) => {
  const f = await packagePage(t);
  const plan = await f.make();
  if (plan.schemaVersion !== 5) throw new Error('need v5');
  assert.equal(deployPlanSchema.safeParse({ ...plan, schemaVersion: 4, mixed: undefined }).success, false);
  await writeJson(path.join(f.ctx.root, f.mixedFile), { ...f.manifest, recovery: 'changed advice' });
  await assert.rejects(f.apply(plan), { code: 'PLAN_TAMPERED' });
  const replacement = await f.make();
  assert.notEqual(replacement.digest, plan.digest);
  await f.edit(page, 'unrelated edit');
  await assert.rejects(f.make(), { code: 'MIXED_DEPENDENCY_UNSUPPORTED' });
  await f.edit(page, processPage('customer_api.save_customer;'));
  await atomicWrite(
    path.join(f.ctx.root, f.ctx.config.database.migrationsDir, '0001__orders.sql'),
    'drop table orders;',
  );
  await assert.rejects(f.make(), { code: 'MIXED_DEPENDENCY_UNSUPPORTED' });
  assert.equal(f.calls.includes('sql'), false);
  assert.deepEqual(f.imports, []);
});
for (const fault of ['marker', 'valid', 'drift'] as const)
  test('mixed package stops before import on ' + fault, async (t) => {
    const f = await packagePage(t);
    const plan = await f.make();
    f.mode[fault] = fault === 'drift';
    await assert.rejects(f.apply(plan), (e: Fault) => {
      if (fault === 'valid') {
        assert.equal(e.code, 'MIXED_DEPENDENCY_CHECK_FAILED');
        assert.ok(e.details?.committedScripts);
      } else if (fault === 'marker') assert.equal(e.code, 'OUTCOME_UNKNOWN');
      else assert.equal(e.code, 'TARGET_DRIFT');
      return true;
    });
    assert.equal(f.calls.filter((c) => c === 'sql').length, 1);
    assert.deepEqual(f.imports, []);
    assert.equal(
      (await f.control.packages(f.ctx.config.projectId))[f.file],
      fault === 'marker' ? hash('previous') : hash(f.sql),
    );
    if (fault === 'marker') assert.equal((await f.control.owner())?.phase, 'writing');
  });
test('mixed migration steps require prior package qualification and verify each irreversible boundary', async (t) => {
  const f = await packagePage(t);
  const first = await f.make();
  const prior = await f.apply(first);
  const migration = f.ctx.config.database.migrationsDir + '/0001__drop_orders.sql';
  const ddl = 'drop table orders;';
  await atomicWrite(path.join(f.ctx.root, migration), ddl);
  await f.edit(page, 'orders retired');
  const manifest = {
    schemaVersion: 1,
    kind: 'migrations',
    page,
    recovery: 'Use the separate database backup before DDL.',
    steps: [
      {
        file: migration,
        checksum: hash(ddl),
        action: 'drop-table',
        object: 'ORDERS',
        requires: [],
        consequence: 'Irreversibly drops ORDERS including business rows.',
      },
    ],
  };
  await writeJson(path.join(f.ctx.root, f.mixedFile), manifest);
  await assert.rejects(f.make(), { code: 'MIXED_DEPENDENCY_UNSUPPORTED' });
  await writeJson(path.join(f.ctx.root, f.mixedFile), { ...manifest, qualificationRun: prior.runId });
  await assert.rejects(f.make(), { code: 'MIXED_DEPENDENCY_UNSUPPORTED' });
  // Isolated fixture only: this simulates a separate qualification audit, never live evidence.
  await writeJson(path.join(prior.directory, 'qualification.json'), {
    runId: prior.runId,
    targetDigest: first.targetDigest,
    planDigest: first.digest,
    unselectedBefore: hash('stable'),
    unselectedAfter: hash('stable'),
    oracleVerified: true,
  });
  let exists = true;
  f.oracle.databaseDependencies = async () => [];
  f.oracle.jsonQuery = async () =>
    exists ? [{ object_name: 'ORDERS', object_type: 'TABLE', status: 'VALID' }] : [];
  f.oracle.session = async (command) => {
    exists = false;
    return { output: String(command).match(/APEXREST_SCRIPT_COMPLETE_\w+/u)?.[0] } as never;
  };
  const plan = await f.make();
  assert.equal(exists, true);
  assert.ok(plan.risks.includes('database-mutation:' + migration));
  assert.equal(plan.databaseReview?.operations[0]?.dangerous, true);
  await f.apply(plan);
  assert.equal(exists, false);
  assert.equal((await f.control.history())[0]?.checksum, hash(ddl));
  assert.equal(f.imports.length, 2);
});
