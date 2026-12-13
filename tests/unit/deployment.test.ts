import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { chmod, mkdir, readFile, readdir, rm, stat } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { hostname } from 'node:os';
import { runTypeScriptChild } from './child-runner.ts';
import { fixture } from '../fixtures/project.ts';
import { planPreview } from '../../packages/core/src/ship.ts';
import {
  DeploymentService,
  authorizePlan,
  planDigest,
  scriptCompleted,
  scriptCompletionMarker,
  targetDigest,
} from '../../packages/core/src/deploy.ts';
import type { DeployPlan } from '../../packages/core/src/deploy.ts';
import { OracleAdapter, SCRIPT_RESTRICT_LEVEL } from '../../packages/core/src/oracle.ts';
import { LocalDeploymentControl, coordination } from '../../packages/core/src/deployment-control.ts';
import { Fault, failure, success } from '../../packages/core/src/result.ts';
import { isProductionTarget } from '../../packages/core/src/config.ts';
import { writeJson, withLock, hash, canonical, inventory, atomicWrite } from '../../packages/core/src/fs.ts';
async function grant(home: string, root: string, plan?: DeployPlan) {
  await writeJson(path.join(home, 'policy.json'), {
    schemaVersion: 1,
    trustedProjects: [root],
    grants: plan
      ? [
          {
            projectRoot: root,
            targetDigest: plan.targetDigest,
            planDigest: plan.digest,
            expiresAt: plan.expiresAt,
            operations: ['deploy'],
            confirmedRisks: plan.risks,
            confirmationRequest: 'Test fixture explicitly authorizes this exact database plan',
          },
        ]
      : [],
  });
}
async function prepared(backup = false) {
  const { ctx, plan } = await fixture(),
    home = path.join(ctx.root, 'managed');
  await mkdir(home);
  process.env.APEXREST_HOME = home;
  plan.configurationDigest = hash(canonical(ctx.config));
  plan.coordination = coordination(ctx.config.environments.dev!);
  plan.digest = planDigest(plan);
  await writeJson(path.join(home, 'connections.json'), {
    read: { kind: 'sqlcl-store', name: 'read' },
    deploy: { kind: 'sqlcl-store', name: 'deploy' },
  });
  const calls: string[] = [];
  const app = { application_id: 123, alias: 'fixture' };
  plan.target = { identity: {}, workspace: {}, application: backup ? app : null };
  plan.backupRequired = backup;
  plan.fingerprint = hash(canonical({ target: plan.target, history: [], exportDigest: null }));
  plan.digest = planDigest(plan);
  await grant(home, ctx.root);
  const fake = {
    async requireMutationSupport() {},
    async verifyTarget() {
      calls.push('identity');
      return { application: app };
    },
    async requireCapability() {
      return { version: plan.compiler };
    },
    async validate() {
      return { compiler: { version: plan.compiler } };
    },
    async session(sql: string) {
      calls.push(sql);
      // Real SQLcl prints the completion prompt that follows a script.
      return { output: `fixture-only\n${String(sql).match(/APEXREST_SCRIPT_COMPLETE_\w+/)?.[0] ?? ''}` };
    },
    async importApplication() {
      calls.push('import');
    },
    async exportApplication() {
      calls.push('backup');
      const dir = path.join(ctx.root, 'fixture-backup');
      await atomicWrite(path.join(dir, 'f123.sql'), '-- fixture export, never executable against Oracle');
      const files = await inventory(dir);
      return { directory: dir, digest: hash(canonical(files)), files };
    },
  };
  const service = new DeploymentService(fake as unknown as OracleAdapter);
  // Emulates recording the user's authorization for the exact plan being applied.
  const apply = service.apply.bind(service);
  service.apply = async (context, value, signal) => {
    const reviewed = value as DeployPlan;
    if (!reviewed.restore) await grant(home, ctx.root, reviewed);
    return apply(context, value, signal);
  };
  service.fingerprint = async () => {
    const target = { identity: {}, workspace: {}, application: backup ? app : null };
    const history = await service.history(ctx.config.environments.dev!, {
      kind: 'sqlcl-store',
      name: 'read',
    });
    return {
      target,
      history,
      exported: null,
      versions: null,
      fingerprint: hash(canonical({ target, history, exportDigest: null })),
    } as Awaited<ReturnType<DeploymentService['fingerprint']>>;
  };
  return { ctx, plan, calls, fake, service };
}
test('fixture apply backs up before import and verifies before success', async () => {
  const { ctx, plan, service, calls } = await prepared(true);
  const result = await service.apply(ctx, plan);
  assert.equal(result.state, 'succeeded');
  assert.ok(calls.indexOf('backup') < calls.indexOf('import'));
  assert.ok(calls.indexOf('import') < calls.lastIndexOf('identity'));
  assert.ok(!calls.some((c) => /apexrest_(deploy_locks|migrations)/i.test(c)));
  const state = JSON.parse(await readFile(path.join(result.directory, 'state.json'), 'utf8'));
  assert.equal(state.state, 'succeeded');
});
test('migration and package scripts run in a restricted SQLcl session', async () => {
  const { ctx, service, fake } = await prepared();
  await atomicWrite(
    path.join(ctx.root, ctx.config.database.migrationsDir, '0001__fixture.sql'),
    'begin null; end;\n/',
  );
  const scripts: unknown[][] = [];
  fake.session = async (...args: unknown[]) => {
    if (String(args[0]).startsWith('@')) scripts.push(args);
    return { output: `fixture-only\n${String(args[0]).match(/APEXREST_SCRIPT_COMPLETE_\w+/)?.[0] ?? ''}` };
  };
  await service.apply(ctx, await service.plan(ctx, 'dev'));
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0]![6], SCRIPT_RESTRICT_LEVEL);
});
test('fixture target drift blocks before lease or write', async () => {
  const { ctx, plan, service, calls } = await prepared();
  service.fingerprint = async () =>
    ({ fingerprint: hash('changed') }) as Awaited<ReturnType<DeploymentService['fingerprint']>>;
  await assert.rejects(service.apply(ctx, plan), { code: 'TARGET_DRIFT' });
  assert.ok(!calls.includes('import'));
  assert.ok(!calls.some((c) => c.includes('apexrest_deploy_locks')));
});
test('fixture timeout after import starts retains local writing ownership and reports unknown', async () => {
  const { ctx, plan, service, calls, fake } = await prepared();
  fake.importApplication = async () => {
    calls.push('import');
    throw new Fault('TIMEOUT', 'fixture timeout', 6, 'outcome_unknown');
  };
  await assert.rejects(service.apply(ctx, plan), { code: 'OUTCOME_UNKNOWN' });
  const control = new LocalDeploymentControl(ctx.config.environments.dev!);
  assert.equal((await control.owner())!.phase, 'writing');
  await assert.rejects(control.acquire('another-run'), { code: 'TARGET_LOCKED' });
  assert.ok(!calls.includes('tests'));
  // Coordination never issues Oracle statements; only identity, backup and import reach the adapter.
  assert.deepEqual(
    calls.filter((c) => !['identity', 'backup', 'import'].includes(c)),
    [],
  );
});
test('forged execution map cannot add SQL even with a recomputed plan digest', async () => {
  const { ctx, plan, service } = await prepared();
  plan.operations.unshift({ kind: 'package', file: 'outside.sql', sha256: hash('evil') });
  plan.digest = planDigest(plan);
  await assert.rejects(service.checkLocal(ctx, plan), { code: 'PLAN_TAMPERED' });
});
test('source map itself is bound and cannot be replaced by a claimed sourceDigest', async () => {
  const { ctx, plan, service } = await prepared();
  plan.sources = {};
  plan.digest = planDigest(plan);
  await assert.rejects(service.checkLocal(ctx, plan), { code: 'PLAN_TAMPERED' });
});
test('lease acquisition, renewal and release are local and issue no Oracle statements', async () => {
  const { ctx, service, calls } = await prepared();
  const env = ctx.config.environments.dev!;
  await service.lease(env, 'fixture-run', true);
  await service.lease(env, 'fixture-run', false);
  assert.equal((await new LocalDeploymentControl(env).owner())!.runId, 'fixture-run');
  await assert.rejects(service.lease(env, 'other-run', false), { code: 'LEASE_LOST' });
  await service.releaseLease(env, 'fixture-run');
  assert.equal(await new LocalDeploymentControl(env).owner(), undefined);
  assert.deepEqual(calls, []);
});
test('same-host dead installer process lock is recovered without granting a live owner access', async () => {
  const { ctx } = await fixture();
  const lock = path.join(ctx.root, 'setup.lock');
  const child = spawnSync(process.execPath, ['-e', 'process.exit(0)']);
  assert.equal(child.status, 0);
  await writeJson(lock, { pid: child.pid, hostname: hostname(), createdAt: new Date().toISOString() });
  assert.equal(await withLock(lock, async () => 42), 42);
});
test('successful data responses recursively redact secrets including JSON key syntax', () => {
  const r = success('fixture', {
    token: 'sensitive',
    nested: [{ authorization: 'secret' }],
    message: '{"password":"credential"}',
  });
  assert.ok(!JSON.stringify(r).includes('credential'));
  assert.ok(!JSON.stringify(r).includes('sensitive'));
});
test('already cancelled deployment performs no Oracle calls', async () => {
  const { ctx, plan, service, calls } = await prepared();
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(service.apply(ctx, plan, controller.signal), { code: 'CANCELLED' });
  assert.equal(calls.length, 0);
});
test('already cancelled process never starts a child executable', async () => {
  const { runProcess } = await import('../../packages/core/src/process.ts');
  const { exists } = await import('../../packages/core/src/fs.ts');
  const { ctx } = await fixture();
  const target = path.join(ctx.root, 'should-not-exist');
  const controller = new AbortController();
  controller.abort();
  const result = await runProcess({
    executable: process.execPath,
    args: ['-e', `require('node:fs').writeFileSync(${JSON.stringify(target)},'unexpected')`],
    cwd: ctx.root,
    signal: controller.signal,
  });
  assert.equal(result.cancelled, true);
  assert.equal(await exists(target), false);
});

test('clean APEX plan uses empty local history without a control-table query', async () => {
  const { ctx, service, calls } = await prepared();
  const plan = await service.plan(ctx, 'dev');
  assert.equal(plan.coordination.backend, 'local');
  assert.equal(plan.coordination.scope, 'managed-home-schema');
  assert.deepEqual(plan.migrationHistory, []);
  assert.deepEqual(
    plan.operations.map((o) => o.kind),
    ['import', 'verify'],
  );
  assert.ok(!calls.some((c) => /apexrest_(deploy_locks|migrations)/i.test(c)));
  await service.apply(ctx, plan);
  assert.ok(calls.includes('import'));
});

test('local migration history persists across service instances and rejects changed checksums', async () => {
  const { ctx, service, calls } = await prepared();
  const file = path.join(ctx.root, ctx.config.database.migrationsDir, '0001__fixture.sql');
  await atomicWrite(file, 'begin null; end;\n/');
  const plan = await service.plan(ctx, 'dev');
  await service.apply(ctx, plan);
  const rows = await new LocalDeploymentControl(ctx.config.environments.dev!).history();
  assert.equal(rows.length, 1);
  assert.equal(rows[0]!.status, 'succeeded');
  assert.equal(rows[0]!.checksum, hash(await readFile(file)));
  const repeated = await service.plan(ctx, 'dev');
  assert.ok(!repeated.operations.some((o) => o.kind === 'migration'));
  assert.ok(!calls.some((c) => /apexrest_(deploy_locks|migrations)/i.test(c)));
  await atomicWrite(file, 'begin null; null; end;\n/');
  await assert.rejects(service.plan(ctx, 'dev'), { code: 'MIGRATION_HISTORY_CONFLICT' });
});

test('applied migrations and unchanged packages are neither re-run nor reported as risks', async () => {
  const { ctx, service } = await prepared();
  await atomicWrite(
    path.join(ctx.root, ctx.config.database.migrationsDir, '0001__fixture.sql'),
    'create table fixture_rows (id number);\ndelete from fixture_rows;\n',
  );
  const pkg = path.join(ctx.root, ctx.config.database.packagesDir, '0010__api.sql');
  await atomicWrite(pkg, 'create or replace procedure fixture_api is begin null; end;\n/\n');
  const first = await service.plan(ctx, 'dev');
  assert.deepEqual(
    first.operations.filter((o) => o.file).map((o) => o.kind),
    ['migration', 'package'],
  );
  assert.ok(first.risks.length > 0);
  await service.apply(ctx, first);
  const repeated = await service.plan(ctx, 'dev');
  assert.deepEqual(
    repeated.operations.map((o) => o.kind),
    ['import', 'verify'],
    'nothing in the database runs again',
  );
  assert.deepEqual(repeated.risks, [], 'an application-only change needs no database confirmation');
  assert.equal(repeated.packageHistory?.['src/db/packages/0010__api.sql'], hash(await readFile(pkg)));
  await atomicWrite(pkg, 'create or replace procedure fixture_api is begin null; null; end;\n/\n');
  const changed = await service.plan(ctx, 'dev');
  assert.deepEqual(
    changed.operations.filter((o) => o.file).map((o) => o.file),
    ['src/db/packages/0010__api.sql'],
  );
  await service.apply(ctx, changed);
});

test('a database-only plan runs scripts without backup or import and keeps every check', async () => {
  const { ctx, service, calls } = await prepared(true);
  await assert.rejects(service.plan(ctx, 'dev', { importMode: 'none' }), { code: 'NO_DATABASE_CHANGES' });
  await atomicWrite(
    path.join(ctx.root, ctx.config.database.migrationsDir, '0001__fixture.sql'),
    'create table fixture_rows (id number);\n',
  );
  const plan = await service.plan(ctx, 'dev', { importMode: 'none' });
  assert.equal(plan.scope, 'database-only');
  assert.equal(planPreview(ctx, plan).importSelection.resolvedMode, 'none');
  assert.equal(planPreview(ctx, plan, { importMode: 'none' }).importSelection.requestedMode, 'none');
  assert.equal(plan.backupRequired, false);
  assert.deepEqual(
    plan.operations.map((o) => o.kind),
    ['migration'],
  );
  const forged = { ...plan, operations: [...plan.operations, { kind: 'import' as const }] };
  forged.digest = planDigest(forged);
  await assert.rejects(service.apply(ctx, forged), { code: 'PLAN_TAMPERED' });
  calls.length = 0;
  const result = await service.apply(ctx, plan);
  assert.equal(result.state, 'succeeded');
  assert.ok(
    calls.some((call) => call.startsWith('@')),
    'the migration ran',
  );
  assert.ok(!calls.includes('import') && !calls.includes('backup'), 'no backup and no import');
  const rows = await new LocalDeploymentControl(ctx.config.environments.dev!).history();
  assert.equal(rows[0]!.status, 'succeeded');
});

test('script completion requires the exact per-run marker as a whole line', () => {
  const marker = scriptCompletionMarker();
  assert.notEqual(marker, scriptCompletionMarker());
  assert.ok(scriptCompleted(`Table created.\r\n  ${marker}  \n`, marker));
  assert.equal(scriptCompleted(undefined, marker), false);
  assert.equal(scriptCompleted('APEXREST_SCRIPT_COMPLETE', marker), false);
  assert.equal(scriptCompleted(`prefix ${marker}`, marker), false);
});

for (const [name, output] of [
  ['no marker (script exited early or consumed stdin)', () => 'Table created.'],
  ['a marker the script printed itself', () => 'APEXREST_SCRIPT_COMPLETE'],
] as const)
  test(`migration without the completion marker stays started and unknown: ${name}`, async () => {
    const { ctx, service, fake } = await prepared();
    await atomicWrite(
      path.join(ctx.root, ctx.config.database.migrationsDir, '0001__fixture.sql'),
      'begin null; end;\n/',
    );
    const plan = await service.plan(ctx, 'dev');
    fake.session = async () => ({ output: output() });
    await assert.rejects(service.apply(ctx, plan), { code: 'OUTCOME_UNKNOWN' });
    const control = new LocalDeploymentControl(ctx.config.environments.dev!);
    assert.equal((await control.owner())!.phase, 'writing');
    const history = await control.history();
    assert.equal(history.length, 1);
    assert.equal(history[0]!.status, 'started');
    await assert.rejects(service.plan(ctx, 'dev'), { code: 'MIGRATION_HISTORY_CONFLICT' });
  });

test('package script without the completion marker is not recorded as applied', async () => {
  const { ctx, service, fake } = await prepared();
  await atomicWrite(
    path.join(ctx.root, ctx.config.database.packagesDir, 'example.sql'),
    'begin null; end;\n/',
  );
  const plan = await service.plan(ctx, 'dev');
  assert.ok(plan.operations.some((operation) => operation.kind === 'package'));
  fake.session = async () => ({ output: 'Package created.' });
  await assert.rejects(service.apply(ctx, plan), { code: 'OUTCOME_UNKNOWN' });
  const control = new LocalDeploymentControl(ctx.config.environments.dev!);
  assert.deepEqual(await control.packages(ctx.config.projectId), {});
  assert.equal((await control.owner())!.phase, 'writing');
});

test('a package script that ran to its end with compile errors fails without holding the run', async () => {
  const { ctx, service, fake, calls } = await prepared();
  await atomicWrite(
    path.join(ctx.root, ctx.config.database.packagesDir, 'example.sql'),
    'create or replace package body example as procedure p is begin x; end; end;\n/',
  );
  const plan = await service.plan(ctx, 'dev');
  fake.session = async (sql: string) => {
    const marker = String(sql).match(/APEXREST_SCRIPT_COMPLETE_\w+/)?.[0] ?? '';
    throw new Fault(
      'ORACLE_COMMAND_FAILED',
      `Package Body EXAMPLE compiled\n\nLINE/COL  ERROR\n1/40  PLS-00201: identifier 'X' must be declared\n${marker}`,
      1,
      'failed',
    );
  };
  calls.length = 0;
  await assert.rejects(service.apply(ctx, plan), (error: Fault) => {
    assert.equal(error.code, 'PACKAGE_SCRIPT_FAILED');
    assert.equal(error.status, 'failed');
    assert.match(error.message, /PLS-00201/u);
    assert.doesNotMatch(error.message, /APEXREST_SCRIPT_COMPLETE/u);
    return true;
  });
  assert.ok(!calls.includes('import'), 'no import after a failed package script');
  const control = new LocalDeploymentControl(ctx.config.environments.dev!);
  assert.deepEqual(await control.packages(ctx.config.projectId), {}, 'not recorded as applied');
  assert.equal(await control.owner(), undefined, 'the run is not held for reconciliation');
  fake.session = async (sql: string) => ({
    output: `Package Body EXAMPLE compiled\n${String(sql).match(/APEXREST_SCRIPT_COMPLETE_\w+/)?.[0] ?? ''}`,
  });
  const retry = await service.plan(ctx, 'dev');
  assert.ok(
    retry.operations.some((operation) => operation.kind === 'package'),
    'the next plan runs the package again',
  );
});

for (const [name, message] of [
  ['without the completion marker', () => 'ORA-00942: table or view does not exist'],
  [
    'after a lost connection',
    (marker: string) => `ORA-03113: end-of-file on communication channel\n${marker}`,
  ],
] as const)
  test(`a package script error ${name} stays an unknown outcome`, async () => {
    const { ctx, service, fake } = await prepared();
    await atomicWrite(
      path.join(ctx.root, ctx.config.database.packagesDir, 'example.sql'),
      'begin null; end;\n/',
    );
    const plan = await service.plan(ctx, 'dev');
    fake.session = async (sql: string) => {
      const marker = String(sql).match(/APEXREST_SCRIPT_COMPLETE_\w+/)?.[0] ?? '';
      throw new Fault('ORACLE_COMMAND_FAILED', message(marker), 1, 'failed');
    };
    await assert.rejects(service.apply(ctx, plan), { code: 'OUTCOME_UNKNOWN' });
    const control = new LocalDeploymentControl(ctx.config.environments.dev!);
    assert.equal((await control.owner())!.phase, 'writing');
  });

test('a migration that ran every statement with compile errors is applied and the run is released', async () => {
  const { ctx, service, fake, calls } = await prepared();
  await atomicWrite(
    path.join(ctx.root, ctx.config.database.migrationsDir, '0001__fixture.sql'),
    'create or replace trigger fixture_trg before insert on fixture_rows for each row begin x; end;\n/',
  );
  await atomicWrite(
    path.join(ctx.root, ctx.config.database.packagesDir, 'example.sql'),
    'create or replace package example as end;\n/',
  );
  const plan = await service.plan(ctx, 'dev');
  fake.session = async (sql: string) => {
    const marker = String(sql).match(/APEXREST_SCRIPT_COMPLETE_\w+/)?.[0] ?? '';
    throw new Fault(
      'ORACLE_COMMAND_FAILED',
      `Trigger FIXTURE_TRG compiled\n\nLINE/COL  ERROR\n1/71  PLS-00201: identifier 'X' must be declared\n${marker}`,
      1,
      'failed',
    );
  };
  calls.length = 0;
  await assert.rejects(service.apply(ctx, plan), (error: Fault) => {
    assert.equal(error.code, 'MIGRATION_COMPILED_WITH_ERRORS');
    assert.equal(error.status, 'failed');
    assert.match(error.message, /new migration/u);
    return true;
  });
  assert.ok(!calls.includes('import'), 'no import after a failed migration');
  const control = new LocalDeploymentControl(ctx.config.environments.dev!);
  const history = await control.history();
  assert.equal(history.length, 1);
  assert.equal(history[0]!.status, 'succeeded', 'every statement ran, so the migration is applied');
  assert.deepEqual(await control.packages(ctx.config.projectId), {}, 'the later package did not run');
  assert.equal(await control.owner(), undefined, 'the run is not held for reconciliation');
  fake.session = async (sql: string) => ({
    output: `ok\n${String(sql).match(/APEXREST_SCRIPT_COMPLETE_\w+/)?.[0] ?? ''}`,
  });
  const retry = await service.plan(ctx, 'dev');
  assert.deepEqual(
    retry.operations.filter((o) => o.kind === 'migration' || o.kind === 'package').map((o) => o.kind),
    ['package'],
    'the applied migration does not run again; the package does',
  );
});

test('local interrupted migration retains writing ownership and started journal without blind retry', async () => {
  const { ctx, service, fake } = await prepared();
  await atomicWrite(
    path.join(ctx.root, ctx.config.database.migrationsDir, '0001__fixture.sql'),
    'begin null; end;\n/',
  );
  const plan = await service.plan(ctx, 'dev');
  fake.session = async () => {
    throw new Fault('TIMEOUT', 'fixture interrupted DDL', 6, 'outcome_unknown');
  };
  await assert.rejects(service.apply(ctx, plan), { code: 'OUTCOME_UNKNOWN' });
  const control = new LocalDeploymentControl(ctx.config.environments.dev!);
  assert.equal((await control.owner())!.phase, 'writing');
  assert.equal((await control.history())[0]!.status, 'started');
  await assert.rejects(control.acquire('another-run'), { code: 'TARGET_LOCKED' });
  await assert.rejects(service.plan(ctx, 'dev'), { code: 'MIGRATION_HISTORY_CONFLICT' });
});

test('same-schema apps contend locally; an independent schema does not', async () => {
  const { ctx } = await prepared();
  const env = ctx.config.environments.dev!;
  const first = new LocalDeploymentControl(env);
  await first.acquire('first');
  const second = new LocalDeploymentControl({ ...env, applicationId: 999 });
  await assert.rejects(second.acquire('second'), { code: 'TARGET_LOCKED' });
  const independent = new LocalDeploymentControl({ ...env, parsingSchema: 'OTHER' });
  await independent.acquire('independent');
  await independent.release('independent');
  await first.release('first');
  await second.acquire('second');
  await second.release('second');
});
test('the canonical service preserves a legacy schema lease and migration history across aliases', async () => {
  const { ctx } = await prepared();
  const env = ctx.config.environments.dev!;
  const original = new LocalDeploymentControl(env);
  const alternate = new LocalDeploymentControl({
    ...env,
    databaseIdentity: { ...env.databaseIdentity, serviceName: 'another_service' },
  });
  const history = [
    {
      version: '0001__already_applied.sql',
      status: 'succeeded',
      checksum: '0'.repeat(64),
      run_id: 'earlier',
    },
  ];
  await writeJson(original.file('history.json'), history);
  const legacyOwner = {
    runId: 'interrupted',
    pid: process.pid,
    hostname: hostname(),
    phase: 'writing',
    createdAt: new Date().toISOString(),
  };
  await writeJson(original.file('active.json'), legacyOwner);
  await assert.rejects(alternate.acquire('different-service'), { code: 'LEGACY_CONTROL_OWNER_UNRESOLVED' });
  assert.deepEqual(await original.owner(), legacyOwner);
  await original.claimReconciled(legacyOwner.runId);
  await original.release(legacyOwner.runId);
  await assert.rejects(alternate.history(), { code: 'CONTROL_SERVICE_CHANGED' });
  await assert.rejects(alternate.acquire('different-service'), { code: 'CONTROL_SERVICE_CHANGED' });
  await assert.rejects(alternate.claimReconciled('different-service'), { code: 'CONTROL_SERVICE_CHANGED' });
  assert.deepEqual(await original.history(), history);
  await original.acquire('next');
  await original.release('next');
});

for (const legacyState of ['migrations', 'packages'] as const)
  test(`a new service cannot bind before the original store with completed ${legacyState} is registered`, async () => {
    const { ctx, service, calls } = await prepared();
    const env = ctx.config.environments.dev!;
    const original = new LocalDeploymentControl(env);
    const alternate = new LocalDeploymentControl({
      ...env,
      databaseIdentity: { ...env.databaseIdentity, serviceName: 'another_service' },
    });
    const unrelated = new LocalDeploymentControl({ ...env, parsingSchema: 'OTHER' });
    const checksum = '0'.repeat(64);
    const filename = legacyState === 'migrations' ? 'history.json' : 'packages.json';
    const prior =
      legacyState === 'migrations'
        ? [{ version: '0001__applied.sql', checksum, status: 'succeeded', run_id: 'complete' }]
        : { [`${ctx.config.projectId}:src/db/packages/applied.sql`]: checksum };
    await writeJson(original.file(filename), prior);
    await assert.rejects(alternate.acquire('alternate'), { code: 'LEGACY_CONTROL_HISTORY_UNREGISTERED' });
    await assert.rejects(unrelated.acquire('new-scope'), { code: 'LEGACY_CONTROL_HISTORY_UNREGISTERED' });
    assert.equal(await alternate.owner(), undefined);
    await service.plan(ctx, 'dev');
    assert.ok(!calls.includes('import'), 'registration via plan does not import');
    await assert.rejects(alternate.acquire('alternate'), { code: 'CONTROL_SERVICE_CHANGED' });
    assert.deepEqual(JSON.parse(await readFile(original.file(filename), 'utf8')), prior);
    await unrelated.acquire('new-scope');
    await unrelated.release('new-scope');
  });

test('planning rejects inherited environment names without probing Oracle', async () => {
  const { ctx, service, calls } = await prepared();
  for (const name of ['constructor', 'toString', '__proto__']) {
    await assert.rejects(service.plan(ctx, name), { code: 'UNKNOWN_ENVIRONMENT' });
  }
  assert.deepEqual(calls, []);
});

test('status reads tolerate a released local lease while corrupt leases still block', async () => {
  const { ctx } = await prepared(),
    control = new LocalDeploymentControl(ctx.config.environments.dev!);
  for (let i = 0; i < 30; i++) {
    await control.acquire('owner');
    await Promise.all([control.release('owner'), ...Array.from({ length: 8 }, () => control.owner())]);
    assert.equal(await control.owner(), undefined);
  }
  await atomicWrite(control.file('active.json'), 'broken JSON');
  await assert.rejects(() => control.owner());
});

test('local dead preparing owner recovers but dead writing owner requires reconciliation', async () => {
  const { ctx } = await prepared();
  const control = new LocalDeploymentControl(ctx.config.environments.dev!);
  const child = spawnSync(process.execPath, ['-e', 'process.exit(0)']);
  const owner = {
    runId: 'dead',
    pid: child.pid,
    hostname: hostname(),
    phase: 'preparing',
    createdAt: new Date().toISOString(),
  };
  await writeJson(control.file('active.json'), owner);
  await control.acquire('recovered');
  await control.release('recovered');
  await writeJson(control.file('active.json'), { ...owner, phase: 'writing' });
  await assert.rejects(control.acquire('unsafe-retry'), { code: 'TARGET_LOCKED' });
});

test('moving the durable history store invalidates a reviewed plan', async () => {
  const { ctx, plan, service } = await prepared();
  process.env.APEXREST_HOME = path.join(ctx.root, 'other-managed-home');
  await assert.rejects(service.checkLocal(ctx, plan), { code: 'CONTROL_STORE_CHANGED' });
});

test('a separate Node runner cannot acquire an active local schema owner', async () => {
  const { ctx } = await prepared();
  const env = ctx.config.environments.dev!;
  const control = new LocalDeploymentControl(env);
  await control.acquire('parent');
  try {
    const script = `import {LocalDeploymentControl} from './packages/core/src/deployment-control.ts';
      try { await new LocalDeploymentControl(JSON.parse(process.argv[2])).acquire('child'); process.exitCode=1; }
      catch(e) { if(e.code==='TARGET_LOCKED') console.log(e.code); else throw e; }`;
    const child = await runTypeScriptChild(script, [JSON.stringify(env)]);
    assert.equal(child.status, 0, child.stderr);
    assert.equal(child.stdout.trim(), 'TARGET_LOCKED');
  } finally {
    await control.release('parent');
  }
});

test('a re-signed plan claiming an absent application cannot skip the live backup', async () => {
  const { ctx, plan, service, calls } = await prepared(true);
  plan.target = { identity: {}, workspace: {}, application: null };
  plan.backupRequired = false;
  plan.digest = planDigest(plan);
  await assert.rejects(service.apply(ctx, plan), { code: 'PLAN_TAMPERED' });
  assert.ok(!calls.includes('import'));
  // Even with a consistent target claim, a live application forces a backup.
  const live = await prepared(true);
  live.service.fingerprint = async () =>
    ({
      target: { identity: {}, workspace: {}, application: null },
      history: [],
      exported: null,
      fingerprint: live.plan.fingerprint,
    }) as unknown as Awaited<ReturnType<DeploymentService['fingerprint']>>;
  live.plan.target = { identity: {}, workspace: {}, application: null };
  live.plan.backupRequired = false;
  live.plan.digest = planDigest(live.plan);
  await live.service.apply(live.ctx, live.plan);
  assert.ok(live.calls.indexOf('backup') >= 0 && live.calls.indexOf('backup') < live.calls.indexOf('import'));
});

test('plans with forged migration history or an overlong lifetime are rejected', async () => {
  const { ctx, plan, service } = await prepared();
  const history = { ...plan, migrationHistory: [{ version: '0001__x.sql', status: 'succeeded' }] };
  history.digest = planDigest(history);
  await assert.rejects(service.apply(ctx, history), { code: 'PLAN_TAMPERED' });
  const long = { ...plan, expiresAt: new Date(Date.parse(plan.createdAt) + 31 * 60000).toISOString() };
  long.digest = planDigest(long);
  await assert.rejects(service.checkLocal(ctx, long), { code: 'PLAN_TAMPERED' });
  // Only the local coordination store exists; a plan claiming another backend is not a valid plan.
  const foreign = {
    ...plan,
    coordination: { ...plan.coordination, backend: 'database' },
  } as unknown as DeployPlan;
  foreign.digest = planDigest(foreign);
  await assert.rejects(service.checkLocal(ctx, foreign));
});

test('backups are private copies and Oracle staging exports are discarded', async () => {
  const { ctx, plan, service, fake } = await prepared(true);
  const discarded: (string | undefined)[] = [];
  Object.assign(fake, {
    async discardStage(stage?: string) {
      discarded.push(stage);
    },
  });
  const exportApplication = fake.exportApplication;
  fake.exportApplication = async () => ({ ...(await exportApplication()), stage: 'fixture-stage' });
  await service.apply(ctx, plan);
  assert.ok(discarded.includes('fixture-stage'));
  const backups = path.join(ctx.root, '.apexrest/backups');
  const [backupId] = await readdir(backups);
  const backup = JSON.parse(await readFile(path.join(backups, backupId!, 'backup.json'), 'utf8'));
  assert.equal(backup.alias, 'fixture');
  if (process.platform !== 'win32')
    assert.equal((await stat(path.join(backups, backupId!, 'application/f123.sql'))).mode & 0o777, 0o600);
});

async function writeLegacyBackup(
  ctx: Awaited<ReturnType<typeof prepared>>['ctx'],
  scripts: Record<string, string>,
) {
  const backupId = randomUUID();
  const directory = path.join(ctx.root, '.apexrest/backups', backupId);
  for (const [name, sql] of Object.entries(scripts))
    await atomicWrite(path.join(directory, 'application', name), sql);
  const files = await inventory(path.join(directory, 'application'));
  await writeJson(path.join(directory, 'backup.json'), {
    schemaVersion: 1,
    backupId,
    targetDigest: targetDigest(ctx.config.environments.dev!),
    environment: 'dev',
    digest: hash(canonical(files)),
    files,
    alias: 'fixture',
  });
  return backupId;
}

const legacyExport = [
  'prompt --application/set_environment',
  'set define off verify off feedback off',
  'whenever sqlerror exit sql.sqlcode rollback',
  'begin null; end;',
  '/',
  'set verify on feedback on define on',
  'prompt ...done',
].join('\n');

test('restoring an absent application from legacy SQL requires exact remote confirmation and verifies the backup alias', async () => {
  const { ctx, service, fake, calls } = await prepared(true);
  const backupId = await writeLegacyBackup(ctx, { 'f123.sql': legacyExport });
  const absent = { identity: {}, workspace: {}, application: null };
  service.fingerprint = async () =>
    ({ target: absent, history: [], exported: null, fingerprint: hash('absent') }) as unknown as Awaited<
      ReturnType<DeploymentService['fingerprint']>
    >;
  let restored = false;
  Object.assign(fake, {
    async verifyTarget() {
      return { application: restored ? { application_id: 123, alias: 'FIXTURE' } : null };
    },
  });
  Object.assign(fake, {
    async restoreApplication(_env: unknown, _connection: unknown, received: Buffer) {
      assert.deepEqual(received, Buffer.from(legacyExport));
      calls.push('restore');
      restored = true;
    },
  });
  const plan = await service.restorePlan(ctx, backupId);
  assert.equal(plan.restore?.alias, 'fixture');
  assert.equal(plan.databaseReview?.operations[0]?.action, 'legacy-sql-restore');
  assert.equal(plan.databaseReview?.operations[0]?.dangerous, true);
  const old = { ...plan, risks: ['application-restore'] };
  old.digest = planDigest(old);
  await assert.rejects(service.checkLocal(ctx, old), { code: 'PLAN_TAMPERED' });
  const hiddenReview = { ...plan, databaseReview: { ...plan.databaseReview!, operations: [] } };
  hiddenReview.digest = planDigest(hiddenReview);
  await assert.rejects(service.checkLocal(ctx, hiddenReview), { code: 'PLAN_TAMPERED' });
  await writeJson(path.join(process.env.APEXREST_HOME!, 'policy.json'), {
    schemaVersion: 1,
    grants: [
      {
        projectRoot: ctx.root,
        targetDigest: plan.targetDigest,
        planDigest: plan.digest,
        expiresAt: plan.expiresAt,
        operations: ['deploy'],
      },
    ],
  });
  await assert.rejects(service.apply(ctx, plan), { code: 'DATABASE_CONFIRMATION_REQUIRED' });
  assert.ok(!calls.includes('restore'));
  await grant(process.env.APEXREST_HOME!, ctx.root, plan);
  const result = await service.apply(ctx, plan);
  assert.equal(result.state, 'succeeded');
  assert.ok(calls.includes('restore'));
});

test('legacy restore denies client commands and split exports before target access', async () => {
  const { ctx, service, calls } = await prepared(true);
  for (const sql of [
    '@external.sql\n' + legacyExport,
    legacyExport.replace('begin null;', 'begin\r\n#host external\r\nnull;'),
    legacyExport.replace('begin null;', 'begin\nHOST external\nnull;'),
    legacyExport.replace('begin null;', 'begin\nCONNECT external\nnull;'),
    legacyExport.replace('begin null;', 'begin\nset sqlprefix @\nnull;'),
    legacyExport.replace('begin null;', 'begin\n/ trailing command\nnull;'),
    legacyExport.replace('whenever sqlerror exit sql.sqlcode rollback', 'whenever sqlerror continue'),
    legacyExport + '\nbegin null; end;\n/\n',
  ]) {
    const backup = await writeLegacyBackup(ctx, { 'f123.sql': sql });
    await assert.rejects(service.restorePlan(ctx, backup), { code: 'UNSUPPORTED_SQL_CLIENT_COMMAND' });
  }
  const split = await writeLegacyBackup(ctx, {
    'f123.sql': legacyExport,
    'pages/page_1.sql': 'begin null; end;\n/',
  });
  await assert.rejects(service.restorePlan(ctx, split), { code: 'RESTORE_LAYOUT_UNSUPPORTED' });
  assert.deepEqual(calls, []);
});

test('legacy restore refuses modified backup bytes before execution', async () => {
  const { ctx, service } = await prepared(true);
  const backup = await writeLegacyBackup(ctx, { 'f123.sql': legacyExport });
  const plan = await service.restorePlan(ctx, backup);
  await atomicWrite(
    path.join(ctx.root, '.apexrest/backups', backup, 'application/f123.sql'),
    legacyExport + '\n',
  );
  await assert.rejects(service.checkLocal(ctx, plan), { code: 'BACKUP_INVALID' });
});

test('deploy grants must bind the exact plan digest and expire no later than the plan', async () => {
  const { ctx, plan } = await prepared();
  const env = ctx.config.environments.dev!;
  const home = process.env.APEXREST_HOME!;
  const write = (g: Record<string, unknown>) =>
    writeJson(path.join(home, 'policy.json'), {
      schemaVersion: 1,
      trustedProjects: [ctx.root],
      grants: [
        {
          projectRoot: ctx.root,
          targetDigest: plan.targetDigest,
          expiresAt: plan.expiresAt,
          operations: ['deploy'],
          ...g,
        },
      ],
    });
  await write({});
  await assert.rejects(authorizePlan(ctx, plan, env), { code: 'DEPLOY_APPROVAL_REQUIRED' });
  await write({ planDigest: hash('another plan') });
  await assert.rejects(authorizePlan(ctx, plan, env), { code: 'DEPLOY_APPROVAL_REQUIRED' });
  await write({
    planDigest: plan.digest,
    expiresAt: new Date(Date.parse(plan.expiresAt) + 3600000).toISOString(),
  });
  await assert.rejects(authorizePlan(ctx, plan, env), { code: 'DEPLOY_APPROVAL_REQUIRED' });
  await write({ planDigest: plan.digest });
  await authorizePlan(ctx, plan, env);
});

test('targets listed in production trust are production regardless of apexrest.json', async () => {
  const { ctx, plan, service } = await prepared();
  const env = ctx.config.environments.dev!;
  await grant(process.env.APEXREST_HOME!, ctx.root, plan);
  await writeJson(path.join(process.env.APEXREST_HOME!, 'production-trust.json'), {
    schemaVersion: 1,
    approvalKeys: [],
    productionTargets: [plan.targetDigest],
  });
  const original = process.env.CI;
  delete process.env.CI;
  try {
    await assert.rejects(authorizePlan(ctx, plan, env), { code: 'PRODUCTION_DEPLOY_DENIED' });
    await assert.rejects(service.sync(ctx, 'dev', 'init'), { code: 'SYNC_SCOPE_UNSUPPORTED' });
  } finally {
    if (original !== undefined) process.env.CI = original;
  }
});

test('a production database mark covers every service, workspace, schema and application on it', async () => {
  const { ctx, plan, service } = await prepared();
  const env = ctx.config.environments.dev!;
  const trust = path.join(process.env.APEXREST_HOME!, 'production-trust.json');
  // An exact-target mark registered through another service name does not match this target...
  const viaOtherService = targetDigest({
    ...env,
    databaseIdentity: { ...env.databaseIdentity, serviceName: 'PROD_high' },
  });
  await writeJson(trust, { schemaVersion: 1, productionTargets: [viaOtherService] });
  assert.equal(await isProductionTarget(env), false);
  // ...a database mark does, whatever the service, workspace, schema, application or letter case.
  await writeJson(trust, {
    schemaVersion: 1,
    productionTargets: [viaOtherService],
    productionDatabases: [env.databaseIdentity.dbUniqueName.toLowerCase()],
  });
  for (const variant of [
    env,
    { ...env, databaseIdentity: { ...env.databaseIdentity, serviceName: 'PROD_low' } },
    { ...env, applicationId: 4242 },
    { ...env, workspace: 'OTHER_WS', parsingSchema: 'OTHER_SCHEMA' },
  ])
    assert.equal(await isProductionTarget(variant as typeof env), true, JSON.stringify(variant));
  assert.equal(
    await isProductionTarget({
      ...env,
      databaseIdentity: { ...env.databaseIdentity, dbUniqueName: 'DEVDB' },
    }),
    false,
  );
  await grant(process.env.APEXREST_HOME!, ctx.root, plan);
  await assert.rejects(authorizePlan(ctx, plan, env), { code: 'PRODUCTION_DEPLOY_DENIED' });
  await assert.rejects(service.apply(ctx, plan), { code: 'PRODUCTION_DEPLOY_DENIED' });
  // An unreadable list still fails closed.
  await writeJson(trust, { schemaVersion: 1, productionTargets: [], productionDatabases: [''] });
  await assert.rejects(isProductionTarget(env), { code: 'PRODUCTION_TRUST_INVALID' });
});

test('production never deploys with a local grant or legacy external approval flags', async () => {
  const { ctx, plan } = await prepared();
  await grant(process.env.APEXREST_HOME!, ctx.root, plan);
  const before = process.env.CI;
  process.env.CI = 'true';
  try {
    await assert.rejects(authorizePlan(ctx, plan, { ...ctx.config.environments.dev!, kind: 'production' }), {
      code: 'PRODUCTION_DEPLOY_DENIED',
    });
  } finally {
    if (before === undefined) delete process.env.CI;
    else process.env.CI = before;
  }
});

test('migrations reject nested, duplicate-version and out-of-order files and run numerically', async () => {
  const { ctx, service } = await prepared();
  const dir = path.join(ctx.root, ctx.config.database.migrationsDir);
  await atomicWrite(path.join(dir, 'nested/0001__a.sql'), 'begin null; end;\n/');
  await assert.rejects(service.plan(ctx, 'dev'), { code: 'INVALID_MIGRATION_LAYOUT' });
  await rm(path.join(dir, 'nested'), { recursive: true });
  await atomicWrite(path.join(dir, '0002__a.sql'), 'begin null; end;\n/');
  await atomicWrite(path.join(dir, '00002__b.sql'), 'begin null; end;\n/');
  await assert.rejects(service.plan(ctx, 'dev'), { code: 'DUPLICATE_MIGRATION_VERSION' });
  await rm(path.join(dir, '00002__b.sql'));
  await atomicWrite(path.join(dir, '10000__c.sql'), 'begin null; end;\n/');
  await atomicWrite(path.join(dir, '9999__b.sql'), 'begin null; end;\n/');
  const plan = await service.plan(ctx, 'dev');
  assert.deepEqual(
    plan.operations.filter((o) => o.kind === 'migration').map((o) => path.basename(o.file!)),
    ['0002__a.sql', '9999__b.sql', '10000__c.sql'],
  );
  await service.apply(ctx, plan);
  await atomicWrite(path.join(dir, '0003__late.sql'), 'begin null; end;\n/');
  await assert.rejects(service.plan(ctx, 'dev'), { code: 'MIGRATION_OUT_OF_ORDER' });
});

test('an alias another workspace application uses is refused at plan time, before any import', async () => {
  const { ctx, service, fake, calls } = await prepared();
  const asked: string[] = [];
  (
    fake as unknown as { aliasHolders: (e: unknown, c: unknown, alias: string) => Promise<number[]> }
  ).aliasHolders = async (_env, _connection, alias) => {
    asked.push(alias);
    return [201];
  };
  await assert.rejects(service.plan(ctx, 'dev'), (error: Fault) => {
    assert.equal(error.code, 'APPLICATION_ALIAS_IN_USE');
    assert.match(error.message, /already used by application 201/u);
    assert.deepEqual(error.details?.usedBy, [201]);
    return true;
  });
  assert.deepEqual(asked, [ctx.config.application.alias]);
  assert.ok(!calls.includes('import'));
  // The failure result passes the plain facts on, so the caller can act without guessing.
  const result = failure('ship', await service.plan(ctx, 'dev').catch((error: unknown) => error));
  assert.deepEqual((result.data as { usedBy?: number[] }).usedBy, [201]);
});

test('a database-only plan ignores the alias of other workspace applications', async () => {
  const { ctx, service, fake } = await prepared();
  let asked = false;
  (
    fake as unknown as { aliasHolders: (e: unknown, c: unknown, alias: string) => Promise<number[]> }
  ).aliasHolders = async () => {
    asked = true;
    return [201];
  };
  await atomicWrite(
    path.join(ctx.root, ctx.config.database.migrationsDir, '0001__a.sql'),
    'begin null; end;\n/',
  );
  const plan = await service.plan(ctx, 'dev', { importMode: 'none' });
  assert.equal(plan.scope, 'database-only');
  assert.equal(asked, false);
});

test('recover names the identifier it needs when the run does not exist', async () => {
  const { ctx, service } = await prepared();
  await assert.rejects(service.recover(ctx, randomUUID()), (error: Fault) => {
    assert.equal(error.code, 'DEPLOYMENT_RUN_NOT_FOUND');
    assert.match(error.message, /data\.deploymentRunId/u);
    return true;
  });
});
