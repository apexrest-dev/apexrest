import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { appendFile, readFile, readdir } from 'node:fs/promises';
import { exact, workerFixture } from '../fixtures/workers.ts';
import { verifyWorkerOutput, workerGraph, workerHash } from '../../packages/core/src/worker-contract.ts';
import { packet, renderPacket } from '../../packages/core/src/worker-host.ts';
import { assertWorkerProof } from '../../packages/core/src/worker-aggregate.ts';
import { commitWrites, recoverWrites } from '../../packages/core/src/source-journal.ts';
import { inventory, hash } from '../../packages/core/src/fs.ts';
import { Fault } from '../../packages/core/src/result.ts';

test('stable preallocations, scoped names, exact mappings, unique coordinator and acyclic coverage', async (t) => {
  const { ctx, input } = await workerFixture(t);
  const tasks = [
    { id: 'one', pages: [1], requires: [] },
    { id: 'two', pages: [2], requires: ['one'] },
  ];
  const a = await workerGraph(ctx, { ...input, tasks }),
    b = await workerGraph(ctx, { ...input, tasks: tasks.slice().reverse() });
  assert.deepEqual(a, b);
  assert.deepEqual(
    a.scope.shared.map((s) => s.owner),
    ['coordinator'],
  );
  const assignments = a.scope.tasks.map((s) => s.outputs[0]!.declarations);
  assert.deepEqual(
    assignments.flat().flatMap((d) => d.executionMappingIdentifier ?? []),
    [exact],
  );
  const keys = assignments
    .flat()
    .filter((d) => d.id === 'orders')
    .map((d) => d.key);
  assert.equal(new Set(keys).size, 2);
  for (const invalid of [
    [tasks[0]!],
    [tasks[0]!, tasks[0]!],
    [tasks[0]!, { ...tasks[1]!, pages: [1, 2] }],
    [{ ...tasks[0]!, requires: ['two'] }, tasks[1]!],
    [{ ...tasks[0]!, id: 'coordinator' }, tasks[1]!],
  ]) {
    await assert.rejects(workerGraph(ctx, { ...input, tasks: invalid }), (e: any) =>
      e.code.startsWith('WORKER_'),
    );
  }
});
test('true mapping collisions are rejected before invoking any executor', async (t) => {
  const { ctx, input } = await workerFixture(t, 'collision');
  await assert.rejects(workerGraph(ctx, input), { code: 'ALLOCATION_CONFLICT' });
});
test('assignment cannot change profile, paths, output set, identity, source or shared references', async (t) => {
  const { ctx, input } = await workerFixture(t);
  const g = await workerGraph(ctx, input),
    task = g.scope.tasks[0]!,
    p = packet(g, task),
    signal = new AbortController().signal;
  const output = await renderPacket(ctx, p, workerHash(p), signal);
  assert.deepEqual(verifyWorkerOutput(g, task, output), output);
  assert.ok(!JSON.stringify(p).includes(ctx.root));
  const f = output.files[0]!;
  for (const wrong of [
    { task: 'another' },
    { sourceRevision: hash('wrong') },
    { profile: 'wrong' },
    { files: [f, f] },
    { diagnostics: [{ code: 'FAILED', severity: 'error' }] },
    ...[
      { file: '../outside' },
      { file: 'pages/p00002.apx' },
      { content: f.content.replace(exact, '1') },
      { allocationDigest: hash('x') },
      { referenceDigest: hash('x') },
    ].map((change) => ({ files: [{ ...f, ...change }] })),
  ])
    assert.throws(() => verifyWorkerOutput(g, task, { ...output, ...wrong }), {
      code: 'WORKER_OUTPUT_INVALID',
    });
  await assert.rejects(renderPacket(ctx, p, hash('no'), signal), { code: 'WORKER_OUTPUT_INVALID' });
  await appendFile(path.join(ctx.root, ctx.config.toolchain.lockFile), '\n');
  await assert.rejects(renderPacket(ctx, p, workerHash(p), signal), { code: 'SOURCE_DRIFT' });
});
for (const kind of ['changeSet', 'module'] as const)
  test('isolated serial and concurrent ' + kind + ' produce one identical plan and one commit', async (t) => {
    const { ctx, app, run, source, plan, stages, oracle } = await workerFixture(t, kind);
    const serial = await run(),
      parallel = await run({ concurrency: 2 });
    assert.equal(serial.execution.peakConcurrency, 1);
    assert.equal(parallel.execution.peakConcurrency, kind === 'module' ? 1 : 2);
    assert.equal(parallel.execution.criticalPath.length, kind === 'module' ? 2 : 1);
    assert.deepEqual(serial.writeSet, plan.writeSet);
    assert.deepEqual(parallel.diff, serial.diff);
    assert.equal(parallel.plannedRevision, plan.plannedRevision);
    assert.deepEqual(await inventory(app), source);
    assert.equal(new Set(stages).size, 2);
    assert.deepEqual(await readdir(path.join(ctx.root, '.apexrest/authoring/staging')), []);
    const result = await run({ commit: true, concurrency: 2 });
    assert.equal(result.status, 'committed');
    assert.equal(result.execution.commits, 1);
    assert.equal(result.execution.compilerCalls, 1);
    assert.equal(result.execution.validations, 1);
    assert.equal(
      result.execution.tasks.every((s) => s.state === 'completed'),
      true,
    );
    assert.equal(result.commit.revision, plan.plannedRevision);
    assert.equal(
      (await commitWrites(ctx, result.planDigest, { verify: (p) => assertWorkerProof(ctx, p, oracle) }))
        .reused,
      true,
    );
  });
test('bounded transient retries preserve packet and DAG allocations', async (t) => {
  const { ctx, run } = await workerFixture(t);
  const attempts: string[] = [];
  const result = await run(
    { attempts: 2 },
    {
      host: {
        name: 'fixture',
        async execute(p, digest, n, signal) {
          attempts.push(digest);
          if (n === 1) throw new Fault('WORKER_TRANSIENT', 'retry');
          return renderPacket(ctx, p, digest, signal);
        },
      },
    },
  );
  assert.equal(result.execution.retries, 2);
  assert.equal(attempts[0], attempts[1]);
  assert.equal(attempts[2], attempts[3]);
  assert.equal(result.execution.executor, 'fixture');
  await assert.rejects(
    run(
      { attempts: 3 },
      {
        host: {
          name: 'broken',
          async execute() {
            return {};
          },
        },
      },
    ),
    (e: any) =>
      e.code === 'WORKER_OUTPUT_INVALID' &&
      e.details.execution.retries === 0 &&
      e.details.execution.tasks[1].state === 'cancelled',
  );
});
test('same digest cancellation drains only the cancelled caller and preserves successful artifacts', async (t) => {
  const { ctx, run, app, source } = await workerFixture(t);
  const abort = new AbortController();
  const [cancelled, ok] = await Promise.allSettled([
    run(
      { concurrency: 2 },
      {
        signal: abort.signal,
        host: {
          name: 'abort',
          async execute(p, d, n, signal) {
            abort.abort();
            return renderPacket(ctx, p, d, signal);
          },
        },
      },
    ),
    run({ concurrency: 2 }),
  ]);
  assert.equal(cancelled.status, 'rejected');
  assert.equal(cancelled.reason.code, 'CANCELLED');
  assert.equal(ok.status, 'fulfilled');
  assert.equal(ok.value.execution.contractDigest, cancelled.reason.details.execution.contractDigest);
  assert.notEqual(ok.value.execution.runId, cancelled.reason.details.execution.runId);
  assert.equal(ok.value.reportSaved, true);
  for (const s of ok.value.execution.tasks)
    assert.equal(hash(await readFile(path.join(ctx.root, s.handoff!.file))), s.handoff!.digest);
  assert.deepEqual(await inventory(app), source);
  await assert.rejects(
    run(
      { timeoutMs: 1 },
      {
        host: {
          name: 'late',
          async execute() {
            await new Promise((r) => setTimeout(r, 15));
            return {};
          },
        },
      },
    ),
    { code: 'WORKER_TIMEOUT' },
  );
});
test('post-handoff mutation, post-compile drift and delayed commit are independently rejected', async (t) => {
  const { ctx, app, run, oracle, source } = await workerFixture(t);
  await assert.rejects(
    run(
      { commit: true },
      { beforeMerge: async (tasks) => appendFile(path.join(ctx.root, tasks[0]!.handoff!.file), ' ') },
    ),
    { code: 'WORKER_OUTPUT_INVALID' },
  );
  const validate = oracle.validate;
  oracle.validate = async (root) => {
    const proof = await validate(root);
    await appendFile(path.join(root, 'application.apx'), 'changed');
    return proof;
  };
  await assert.rejects(run({ commit: true }), { code: 'SOURCE_DRIFT' });
  oracle.validate = validate;
  const frozen = await run();
  await assert.rejects(commitWrites(ctx, frozen.planDigest), { code: 'REPAIR_PROOF_INVALID' });
  oracle.compilerInstallation = async () => hash('other compiler');
  await assert.rejects(
    commitWrites(ctx, frozen.planDigest, { verify: (p) => assertWorkerProof(ctx, p, oracle) }),
    { code: 'WORKER_PROOF_INVALID' },
  );
  assert.deepEqual(await inventory(app), source);
});
test('validation failure exposes exact staged diff and explicit repair starts another frozen revision', async (t) => {
  const { app, run, oracle, source, plan } = await workerFixture(t, 'broken');
  const validate = oracle.validate,
    staged: string[] = [];
  oracle.validate = async (root) => {
    staged.push(root);
    const file = 'pages/p00001.apx';
    if ((await readFile(path.join(root, file), 'utf8')).includes('\n        sequence: 17'))
      throw new Fault('VALIDATION_FAILED', 'invalid', 1, 'failed', {
        diagnostics: [
          { file, line: 5, column: 8, type: 'INVALID_PROPERTY', message: 'Invalid property: sequence' },
        ],
      });
    return validate(root);
  };
  await assert.rejects(run({ commit: true }), (e: any) => {
    assert.equal(e.code, 'WORKER_VALIDATION_FAILED');
    assert.equal(e.details.execution.compilerCalls, 1);
    assert.deepEqual(
      e.details.diff,
      plan.diff.map(({ file, added, removed }) => ({ file, added, removed })),
    );
    return true;
  });
  assert.deepEqual(await inventory(app), source);
  const result = await run({ commit: true, repair: { allow: ['move-property'], passes: 1 } });
  assert.equal(result.execution.compilerCalls, 2);
  assert.equal(result.execution.repairPasses, 1);
  assert.equal(result.execution.commits, 1);
  assert.equal(new Set(staged).size, 3);
  assert.notEqual(result.plannedRevision, plan.plannedRevision);
});
test('interrupted aggregate remains recoverable through the common journal', async (t) => {
  const { ctx, run, app, source } = await workerFixture(t);
  let issue: any;
  await assert.rejects(
    run(
      { commit: true },
      {
        boundary: async (phase) => {
          if (phase === 'after-write') throw Error('interrupted');
        },
      },
    ),
    (e: any) => {
      issue = e.details;
      return e.code === 'RECOVERY_REQUIRED' && issue.execution.status === 'recovery-required';
    },
  );
  assert.notDeepEqual(await inventory(app), source);
  const input = {
    version: 1,
    kind: 'recover',
    journalId: issue.journalId,
    planDigest: issue.planDigest,
    action: 'restore',
  } as const;
  const review = await recoverWrites(ctx, input);
  assert.ok('recoveryDigest' in review);
  await recoverWrites(ctx, { ...input, expectedRecoveryDigest: review.recoveryDigest });
  assert.deepEqual(await inventory(app), source);
});
