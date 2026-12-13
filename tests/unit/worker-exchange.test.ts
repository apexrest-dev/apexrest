import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cp, appendFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { loadProject } from '../../packages/core/src/config.ts';
import { sanitized } from '../../packages/core/src/result.ts';
import { inventory } from '../../packages/core/src/fs.ts';
import { workerFixture } from '../fixtures/workers.ts';
import { workerGraph } from '../../packages/core/src/worker-contract.ts';
import { exchange, exchangeRequest } from '../../packages/core/src/worker-exchange.ts';
async function setup(t: TestContext, kind: 'changeSet' | 'module' = 'changeSet') {
  const base = await workerFixture(t, kind),
    { ctx, input, oracle } = base;
  const { contractDigest, scope } = await workerGraph(ctx, input);
  let time = 123456;
  const advance = (by: number) => {
    time += by;
  };
  const clone = await mkdtemp(path.join(tmpdir(), 'node-'));
  t.after(() => rm(clone, { recursive: true, force: true }));
  await cp(ctx.root, clone, { recursive: true, filter: (f) => path.basename(f) !== '.apexrest' });
  const other = await loadProject(clone);
  const keys = scope.tasks.map((t) => t.id);
  const definition = {
    graph: input,
    contractDigest,
    ttlMs: 1000,
    attempts: 2,
    nodes: [
      { id: 'east', capacity: 1, allow: keys },
      { id: 'west', capacity: 1, allow: keys },
    ],
  };
  const call = async (action: string, params: Record<string, unknown> = {}, remote = false): Promise<any> =>
    exchange(
      remote ? other : ctx,
      exchangeRequest.parse({ version: 1, kind: 'exchange', action, ...params }),
      oracle,
      undefined,
      () => time,
    );
  const { session } = await call('open', definition);
  const send = (action: string, data: Record<string, unknown> = {}) => call(action, { session, ...data });
  const render = ({ ticket, packet }: any) => call('render', { ticket, packet }, true);
  const submit = ({ ticket, output }: any) => send('submit', { ticket, output });
  return { ...base, session, call, send, advance, definition, render, submit, keys, other };
}
test('coordinator fences simultaneous owners, stolen slots, stale epochs and late results, then commits once', async (t) => {
  const { call, send, definition, keys, advance, render, submit, run, stages, other, source, plan } =
    await setup(t);
  const serial = await run();
  await assert.rejects(call('open', definition), { code: 'WORKER_SESSION_ACTIVE' });
  const east = await send('claim', { node: 'east', task: keys[0] });
  assert.deepEqual(sanitized(east.ticket), east.ticket);
  for (const params of [{ node: 'east', task: keys[1] }, { node: 'west', task: keys[0] }, { node: 'absent' }])
    await assert.rejects(send('claim', params), { code: 'WORKER_NODE_UNAVAILABLE' });
  const late = await render(east);
  advance(900);
  await send('heartbeat', { ticket: east.ticket });
  advance(101);
  await assert.rejects(send('claim', { node: 'west', task: keys[0] }), { code: 'WORKER_NODE_UNAVAILABLE' });
  advance(900);
  await assert.rejects(submit(late), { code: 'WORKER_LEASE_LOST' });
  const west = await send('claim', { node: 'west', task: keys[0] });
  assert.equal(west.ticket.epoch, 2);
  assert.equal(west.ticket.packetDigest, east.ticket.packetDigest);
  await assert.rejects(send('revoke', { task: keys[0], epoch: 1 }), { code: 'WORKER_LEASE_LOST' });
  await assert.rejects(submit(late), { code: 'WORKER_LEASE_LOST' });
  const next = await send('claim', { node: 'east', task: keys[1] });
  const valid = await render(west);
  await assert.rejects(send('submit', { ticket: next.ticket, output: valid.output }), {
    code: 'WORKER_OUTPUT_INVALID',
  });
  await submit(valid);
  await assert.rejects(submit(valid), { code: 'WORKER_LEASE_LOST' });
  await assert.rejects(send('finish', { commit: true }), { code: 'WORKER_INCOMPLETE' });
  await submit(await render(next));
  const done = await send('finish', { commit: true });
  assert.equal(done.execution.commits, 1);
  assert.equal(done.execution.retries, 1);
  assert.equal(done.execution.peakConcurrency, 2);
  assert.equal(done.execution.executor, 'coordinated-handoff');
  assert.equal(done.commit.revision, plan.plannedRevision);
  assert.deepEqual(done.writeSet, serial.writeSet);
  assert.deepEqual(await inventory(path.join(other.root, other.config.application.sourceDir)), source);
  assert.equal((await send('finish', { commit: true })).reused, true);
  assert.equal(stages.length, 2);
});
test('revocation, limits, clock rollback and replacement invalidate prior authority', async (t) => {
  const { advance, send, call, definition, render, submit, keys } = await setup(t);
  const task = keys[0];
  const first = await send('claim', { task, node: 'east' });
  await send('revoke', { task, epoch: 1 });
  await assert.rejects(send('heartbeat', { ticket: first.ticket }), { code: 'WORKER_LEASE_LOST' });
  const second = await send('claim', { task, node: 'east' });
  advance(-1);
  await assert.rejects(send('heartbeat', { ticket: second.ticket }), { code: 'WORKER_CLOCK_DRIFT' });
  advance(1002);
  await assert.rejects(send('claim', { task, node: 'west' }), { code: 'WORKER_NODE_UNAVAILABLE' });
  assert.equal((await call('status')).tasks[0].status, 'failed');
  await send('abort');
  await assert.rejects(
    call('open', { ...definition, nodes: [{ id: 'missing', capacity: 1, allow: [task] }] }),
    { code: 'WORKER_SCOPE_INVALID' },
  );
  await call('open', definition);
  await assert.rejects(submit(await render(second)), { code: 'WORKER_LEASE_LOST' });
});
test('host enforces a pinned read set and a coordinator enforces dependencies before dispatch and merge', async (t) => {
  const { other, keys, send, render, submit, ctx, stages } = await setup(t, 'module');
  await assert.rejects(send('claim', { task: keys[1], node: 'west' }), { code: 'WORKER_NODE_UNAVAILABLE' });
  const first = await send('claim', { node: 'east' });
  const wrong = structuredClone(first);
  wrong.packet.task = 'stolen';
  await assert.rejects(render(wrong), { code: 'WORKER_SCOPE_INVALID' });
  await submit(await render(first));
  const second = await send('claim', { node: 'west' });
  const good = await render(second);
  await appendFile(path.join(other.root, 'entities/accounts.json'), ' ');
  await assert.rejects(render(second), { code: 'SOURCE_DRIFT' });
  await submit(good);
  await appendFile(path.join(ctx.root, 'entities/accounts.json'), ' ');
  await assert.rejects(send('finish', { commit: true }), { code: 'SOURCE_DRIFT' });
  assert.equal(stages.length, 0);
  await send('abort');
});
test('one claim survives a concurrent admission race, without publishing a second owner', async (t) => {
  const { send, keys, call } = await setup(t);
  const outcomes = await Promise.allSettled(
    ['east', 'west'].map((node) => send('claim', { node, task: keys[0] })),
  );
  assert.equal(outcomes.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal((await call('status')).tasks.filter((s: any) => s.owner).length, 1);
});
