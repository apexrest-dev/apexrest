import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { fixture } from '../fixtures/project.ts';
import { inventory, atomicWrite, hash, readJson } from '../../packages/core/src/fs.ts';
import {
  commitWrites,
  freezeWrites,
  planWrites,
  recoverWrites,
} from '../../packages/core/src/source-journal.ts';
import {
  assertReadable,
  assertReadableApplication,
  withSourceWriter,
} from '../../packages/core/src/source-lease.ts';
import { pageContext } from '../../packages/core/src/edit/patch.ts';
import { projectInspect } from '../../packages/core/src/project.ts';
import { loadApplication } from '../../packages/core/src/preview/apexlang.ts';
import { undoEdit } from '../../packages/core/src/edit/history.ts';
import { DeploymentService } from '../../packages/core/src/deploy.ts';

async function setup(t: test.TestContext) {
  const { ctx } = await fixture();
  t.after(() => rm(ctx.root, { recursive: true, force: true }));
  const prefix = ctx.config.application.sourceDir,
    root = path.join(ctx.root, prefix),
    f = prefix + '/pages/p00002-a.apx',
    g = prefix + '/pages/p00003-b.apx';
  const a = path.join(ctx.root, f),
    b = path.join(ctx.root, g);
  const old = 'page 2 (\n    name: Old\n)\n',
    next = old.replace('Old', 'New');
  await atomicWrite(a, old);
  const source = await inventory(root);
  const plan = await planWrites(ctx, {
    kind: 'changeSet',
    profile: 'unit',
    source,
    readSet: { 'toolchain.json': hash(await readFile(path.join(ctx.root, 'toolchain.json'))) },
    writes: { [f]: next, [g]: 'page 3 (\n    name: Other\n)\n' },
    details: {},
  });
  const frozen = await freezeWrites(ctx, plan);
  const journal = async () =>
    (await readJson(path.join(ctx.root, '.apexrest/authoring/journal.json'))) as {
      id: string;
      phase: string;
    };
  return { ctx, root, a, b, old, next, plan, ...frozen, journal };
}
test('an external alias to a managed application cannot bypass an interrupted journal', async (t) => {
  const { ctx, root } = await setup(t);
  const external = await mkdtemp(path.join(os.tmpdir(), 'apexrest-alias-'));
  t.after(() => rm(external, { recursive: true, force: true }));
  const alias = path.join(external, 'SOURCE~1');
  await symlink(root, alias, process.platform === 'win32' ? 'junction' : 'dir');
  assert.doesNotThrow(() => assertReadableApplication(alias));
  await atomicWrite(path.join(ctx.root, '.apexrest/authoring/journal.json'), '{"phase":"recovery-required"}');
  assert.throws(() => assertReadableApplication(alias), { code: 'RECOVERY_REQUIRED' });
  assert.throws(() => loadApplication(alias), { code: 'RECOVERY_REQUIRED' });
  assert.doesNotThrow(() => assertReadableApplication(external));
});

test('source commit refuses a stale dependency, occupied absence and unrecognized plan before writing', async (t) => {
  const s = await setup(t);
  assert.equal(s.manifest.status, 'planned');
  await writeFile(s.b, 'manual');
  await assert.rejects(commitWrites(s.ctx, s.planDigest), { code: 'SOURCE_DRIFT' });
  await rm(s.b);
  await writeFile(path.join(s.ctx.root, 'toolchain.json'), '{}');
  await assert.rejects(commitWrites(s.ctx, s.planDigest), { code: 'SOURCE_DRIFT' });
  await writeFile(path.join(s.ctx.root, s.planFile), '{}');
  await assert.rejects(commitWrites(s.ctx, s.planDigest), { code: 'PLAN_TAMPERED' });
  assert.equal(await readFile(s.a, 'utf8'), s.old);
});
for (const action of ['resume', 'restore'] as const)
  test(
    'interruption blocks readers and writers, then explicitly reconciles ' + action + ' without replay',
    async (t) => {
      const s = await setup(t);
      await assert.rejects(
        commitWrites(s.ctx, s.planDigest, {
          boundary: async (phase) => {
            if (phase === 'after-write') throw new Error('injected');
          },
        }),
        { code: 'RECOVERY_REQUIRED' },
      );
      const log = await s.journal();
      assert.equal(log.phase, 'recovery-required');
      assert.throws(() => assertReadable(s.ctx.root), { code: 'RECOVERY_REQUIRED' });
      assert.throws(() => loadApplication(s.root), { code: 'RECOVERY_REQUIRED' });
      for (const read of [
        () => pageContext(s.ctx, '2'),
        () => projectInspect(s.ctx),
        () => undoEdit(s.ctx),
        () => new DeploymentService({} as never).plan(s.ctx, 'dev'),
      ])
        await assert.rejects(
          async () => {
            await read();
          },
          { code: 'RECOVERY_REQUIRED' },
        );
      const request = {
        kind: 'recover' as const,
        version: 1 as const,
        journalId: log.id,
        action,
        planDigest: s.planDigest,
      };
      const plan = await recoverWrites(s.ctx, request);
      assert.ok('recoveryDigest' in plan);
      assert.equal(plan.remaining.length, 1);
      const approval = { ...request, expectedRecoveryDigest: plan.recoveryDigest };
      await writeFile(s.a, 'manual');
      await assert.rejects(recoverWrites(s.ctx, approval), { code: 'RECOVERY_CONFLICT' });
      assert.equal(await readFile(s.a, 'utf8'), 'manual');
      await writeFile(s.a, s.next);
      const events: string[] = [];
      const done = await recoverWrites(s.ctx, approval, {
        boundary: async (phase) => {
          events.push(phase);
        },
      });
      assert.equal(events.filter((p) => p === 'after-recovery-write').length, 1);
      assert.equal(done.status, action === 'resume' ? 'materialized' : 'restored');
      assert.equal(await readFile(s.a, 'utf8'), action === 'resume' ? s.next : s.old);
      assert.doesNotThrow(() => assertReadable(s.ctx.root));
      const retry = await recoverWrites(s.ctx, approval);
      assert.ok('reused' in retry && retry.reused);
      if (action === 'resume') assert.ok((await commitWrites(s.ctx, s.planDigest)).reused);
    },
  );
test('lease loss keeps the new owner and prevents the stale process replacing bytes', async (t) => {
  const s = await setup(t),
    lock = path.join(s.ctx.root, '.apexrest/composer/ownership.lock');
  await assert.rejects(
    commitWrites(s.ctx, s.planDigest, {
      boundary: async (phase) => {
        if (phase === 'before-write') await writeFile(lock, 'successor');
      },
    }),
    { code: 'RECOVERY_REQUIRED' },
  );
  assert.equal(await readFile(s.a, 'utf8'), s.old);
  assert.equal(await readFile(lock, 'utf8'), 'successor');
});
test('an unrelated concurrent source writer cannot enter a prepared transaction', async (t) => {
  const s = await setup(t);
  const signal = () => {
    let resolve!: () => void;
    const promise = new Promise<void>((r) => {
      resolve = r;
    });
    return { promise, resolve };
  };
  const gate = signal(),
    ready = signal();
  const active = withSourceWriter(s.ctx, async () => {
    ready.resolve();
    await gate.promise;
  });
  await ready.promise;
  try {
    await assert.rejects(commitWrites(s.ctx, s.planDigest), { code: 'LOCKED' });
  } finally {
    gate.resolve();
    await active;
  }
  const done = await commitWrites(s.ctx, s.planDigest);
  assert.equal(done.revision, s.plannedRevision);
  assert.deepEqual(
    done.changedFiles,
    s.writeSet.map((e) => e.path),
  );
});

test('replacing the active checkpoint with equivalent JSON loses the writer lease', async (t) => {
  const s = await setup(t);
  const journal = path.join(s.ctx.root, '.apexrest/authoring/journal.json');
  await assert.rejects(
    commitWrites(s.ctx, s.planDigest, {
      boundary: async (phase) => {
        if (phase === 'before-write') await atomicWrite(journal, JSON.stringify(await s.journal()));
      },
    }),
    { code: 'RECOVERY_REQUIRED' },
  );
  assert.equal(await readFile(s.a, 'utf8'), s.old);
  await assert.rejects(readFile(s.b), { code: 'ENOENT' });
});
