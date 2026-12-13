import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { type ProjectContext, relativePath, parse } from './config.ts';
import { assertReadable } from './source-lease.ts';
import { atomicWrite, withLock } from './fs.ts';
import { bytes } from './composer/journal-writes.ts';
import { safePath } from './composer/formats.ts';
import { commitWrites, sha } from './source-journal.ts';
import { type AggregateCompiler, assertWorkerProof } from './worker-aggregate.ts';
import {
  graphInput,
  runOptions,
  workerId,
  workerError,
  workerHash,
  workerGraph,
  outputSchema,
  type WorkerGraph,
} from './worker-contract.ts';
import { packet, packetSchema, renderPacket, checkWorkers } from './worker-host.ts';
import { begin, critical, seal, saveRecord } from './worker-scheduler.ts';
import { coordinate, deadline } from './worker-coordinator.ts';

const id = z.uuid(),
  stamp = z.number().int().nonnegative();
const base = z.strictObject({ version: z.literal(1), kind: z.literal('exchange') });
const scoped = base.extend({ session: id });
const node = z.strictObject({
  id: workerId,
  capacity: z.number().int().min(1).max(8),
  allow: z.array(workerId).min(1).max(64),
});
const admission = z.strictObject({
  graph: graphInput,
  contractDigest: sha,
  nodes: z.array(node).min(1).max(16),
  ttlMs: z.number().int().min(1000).max(600000).default(60000),
  attempts: z.number().int().min(1).max(3).default(2),
});
// The session and monotone task epoch form a public fence. A ticket is not a bearer
// credential. Authenticate the node outside this local coordinator before forwarding results.
const ticket = z.strictObject({
  session: id,
  task: workerId,
  node: workerId,
  epoch: z.number().int().min(1).max(3),
  packetDigest: sha,
});
const owned = scoped.extend({ ticket });
export const exchangeRequest = z.discriminatedUnion('action', [
  base.extend({ action: z.literal('open'), ...admission.shape }),
  base.extend({ action: z.literal('status') }),
  scoped.extend({ action: z.literal('claim'), node: workerId, task: workerId.optional() }),
  owned.extend({ action: z.literal('heartbeat') }),
  owned.extend({ action: z.literal('submit'), output: outputSchema }),
  // All network transport and authentication belong to the explicitly selected host.
  base.extend({ action: z.literal('render'), ticket, packet: packetSchema }),
  scoped.extend({ action: z.literal('revoke'), task: workerId, epoch: ticket.shape.epoch }),
  scoped.extend({ action: z.literal('finish'), ...runOptions.shape }),
  scoped.extend({ action: z.literal('abort') }),
]);
type Input = z.infer<typeof exchangeRequest>;
const history = z.strictObject({
  node: workerId,
  start: stamp,
  end: stamp,
  outcome: z.enum(['expired', 'revoked', 'completed']),
});
const slot = z.strictObject({
  id: workerId,
  history: z.array(history).max(3),
  active: z.strictObject({ ticket, started: stamp, expires: stamp }).nullable(),
  handoff: z.strictObject({ file: relativePath, digest: sha }).nullable(),
});
const sessionSchema = z.strictObject({
  version: z.literal(1),
  id,
  project: z.string(),
  phase: z.enum(['open', 'prepared', 'completed', 'aborted']),
  definition: admission,
  started: stamp,
  last: stamp,
  peak: z.number().int().min(0).max(64),
  tasks: z.array(slot).min(1).max(64),
  planDigest: sha.optional(),
  committed: z.boolean(),
});
type Session = z.infer<typeof sessionSchema>;
type Slot = z.infer<typeof slot>;
const file = '.apexrest/authoring/exchange.json';
async function registry(ctx: ProjectContext) {
  const raw = await bytes(ctx, file);
  if (!raw) return;
  try {
    const { state, digest } = z
      .strictObject({ state: sessionSchema, digest: sha })
      .parse(JSON.parse(raw.toString('utf8')));
    if (state.project !== ctx.config.projectId || workerHash(state) !== digest)
      workerError('Changed registry.');
    return state;
  } catch {
    workerError('Coordinator registry is unreadable or has been modified.', 'WORKER_REGISTRY_INVALID');
  }
}
function present(s: Session) {
  return {
    kind: 'exchange',
    session: s.id,
    status: s.phase,
    contractDigest: s.definition.contractDigest,
    planDigest: s.planDigest,
    committed: s.committed,
    tasks: s.tasks.map((t) => ({
      id: t.id,
      owner: t.active?.ticket.node,
      expires: t.active?.expires,
      epoch: t.active?.ticket.epoch ?? t.history.length,
      status: t.handoff
        ? 'completed'
        : t.active
          ? 'running'
          : t.history.length >= s.definition.attempts
            ? 'failed'
            : s.phase === 'aborted'
              ? 'cancelled'
              : 'pending',
      history: t.history,
    })),
  };
}
function release(t: Slot, now: number, outcome: z.infer<typeof history>['outcome']) {
  const a = t.active!;
  t.history.push({ node: a.ticket.node, start: a.started, end: Math.min(now, a.expires), outcome });
  t.active = null;
}
function expire(s: Session, now: number) {
  for (const t of s.tasks) if (t.active && now >= t.active.expires) release(t, now, 'expired');
}
function ownership(s: Session, v: z.infer<typeof ticket>, now: number) {
  const target = s.tasks.find((t) => t.id === v.task);
  if (!target?.active || workerHash(target.active.ticket) !== workerHash(v) || now >= target.active.expires)
    workerError('Lost, expired or superseded task lease.', 'WORKER_LEASE_LOST');
  return target;
}
async function graphFor(ctx: ProjectContext, definition: Session['definition']) {
  const g = await workerGraph(ctx, definition.graph);
  if (g.contractDigest !== definition.contractDigest)
    workerError('The reviewed graph changed.', 'WORKER_CONTRACT_CHANGED');
  return g;
}
function open(ctx: ProjectContext, def: Session['definition'], g: WorkerGraph, now: number): Session {
  const ids = g.scope.tasks.map((t) => t.id),
    nodes = def.nodes;
  if (
    new Set(nodes.map((n) => n.id)).size !== nodes.length ||
    nodes.some(
      (n) => new Set(n.allow).size !== n.allow.length || n.allow.some((key) => !ids.includes(key)),
    ) ||
    ids.some((key) => !nodes.some((n) => n.allow.includes(key)))
  )
    workerError('Use unique nodes with explicit coverage of exactly the approved tasks.');
  return {
    id: randomUUID(),
    version: 1,
    project: ctx.config.projectId,
    phase: 'open',
    started: now,
    last: now,
    peak: 0,
    definition: def,
    tasks: ids.map((id) => ({ id, history: [], active: null, handoff: null })),
    committed: false,
  };
}
function claim(s: Session, g: WorkerGraph, input: Extract<Input, { action: 'claim' }>, now: number) {
  const node = s.definition.nodes.find((n) => n.id === input.node);
  if (!node || s.tasks.filter((t) => t.active?.ticket.node === input.node).length >= node.capacity)
    workerError('Unknown or full node.', 'WORKER_NODE_UNAVAILABLE');
  const target = s.tasks.find(
    (t) =>
      (!input.task || input.task === t.id) &&
      node.allow.includes(t.id) &&
      !t.active &&
      !t.handoff &&
      t.history.length < s.definition.attempts &&
      g.scope.tasks
        .find((x) => x.id === t.id)!
        .requires.every((dep) => s.tasks.find((p) => p.id === dep)?.handoff),
  );
  if (!target) workerError('No matching runnable task for this node.', 'WORKER_NODE_UNAVAILABLE');
  const msg = packet(
    g,
    g.scope.tasks.find((t) => t.id === target.id)!,
  );
  const permit = {
    session: s.id,
    task: target.id,
    node: node.id,
    epoch: target.history.length + 1,
    packetDigest: workerHash(msg),
  };
  target.active = { ticket: permit, started: now, expires: now + s.definition.ttlMs };
  s.peak = Math.max(s.peak, s.tasks.filter((t) => t.active).length);
  return {
    kind: 'exchange',
    status: 'assigned',
    ticket: permit,
    packet: msg,
    expires: target.active.expires,
  };
}
function transcript(s: Session, g: WorkerGraph, now: number) {
  const run = begin(g, 'coordinated-handoff');
  run.runId = s.id;
  run.startedAt = new Date(s.started).toISOString();
  run.peakConcurrency = s.peak;
  run.schedulerMs = now - s.started;
  for (const t of run.tasks) {
    const found = s.tasks.find((x) => x.id === t.id);
    if (!found?.handoff || found.active || found.history.at(-1)?.outcome !== 'completed')
      workerError('Every task must have an accepted handoff.', 'WORKER_INCOMPLETE');
    t.executor = found.history.at(-1)!.node;
    t.state = 'completed';
    t.handoff = found.handoff;
    t.attempts = found.history.map((a, i) => ({
      attempt: i + 1,
      startedMs: a.start - s.started,
      elapsedMs: a.end - a.start,
      state: a.outcome === 'completed' ? 'completed' : 'cancelled',
      code: a.outcome,
    }));
  }
  critical(run);
  return run;
}
/** Single trusted coordinator. Nodes have no database workflow, lock path or active-tree writer. */
export async function exchange(
  ctx: ProjectContext,
  input: Input,
  oracle: AggregateCompiler,
  external?: AbortSignal,
  clock: () => number = Date.now,
) {
  const signal = deadline(input.action === 'finish' ? input.timeoutMs : 120000, external);
  checkWorkers(signal);
  if (input.action === 'render') {
    if (input.packet.task !== input.ticket.task) workerError('Ticket belongs to another task.');
    const output = await renderPacket(ctx, input.packet, input.ticket.packetDigest, signal);
    return { kind: 'exchange', status: 'rendered', ticket: input.ticket, output };
  }
  return withLock(await safePath(ctx.root, file + '.lock'), async (held) => {
    const active = await registry(ctx);
    const time = () => {
      const now = clock();
      if (active && active.last > now)
        workerError('Coordinator clock moved backwards.', 'WORKER_CLOCK_DRIFT');
      return now;
    };
    const save = async (s: Session) => {
      s.last = time();
      const state = sessionSchema.parse(s);
      await atomicWrite(
        await safePath(ctx.root, file),
        JSON.stringify({ state, digest: workerHash(state) }) + '\n',
        held,
      );
      return present(s);
    };
    if (input.action === 'open') {
      if (active && ['open', 'prepared'].includes(active.phase))
        workerError('One session already owns the project.', 'WORKER_SESSION_ACTIVE');
      const { graph, contractDigest, nodes, ttlMs, attempts } = input,
        def = { graph, contractDigest, nodes, ttlMs, attempts };
      const g = await graphFor(ctx, def);
      checkWorkers(signal);
      return save(open(ctx, def, g, time()));
    }
    if (!active) {
      if (input.action === 'status') return { kind: 'exchange', status: 'idle' };
      workerError('Coordinator has no open session.', 'WORKER_LEASE_LOST');
    }
    if (input.action === 'status') {
      expire(active, time());
      return save(active);
    }
    if (input.session !== active.id) workerError('Session was superseded.', 'WORKER_LEASE_LOST');
    if (input.action === 'abort' && ['open', 'prepared'].includes(active.phase)) {
      if (active.phase === 'prepared') assertReadable(ctx.root);
      for (const t of active.tasks) if (t.active) release(t, time(), 'revoked');
      active.phase = 'aborted';
      return save(active);
    }
    if (input.action === 'finish' && active.phase === 'completed')
      return { ...present(active), reused: true };
    const commit = async () => {
      const r = await commitWrites(ctx, active.planDigest!, {
        signal,
        verify: async (p) => {
          await held();
          await assertWorkerProof(ctx, p, oracle, signal);
        },
      });
      active.phase = 'completed';
      active.committed = true;
      await save(active);
      return r;
    };
    if (input.action === 'finish' && active.phase === 'prepared') {
      if (!input.commit) return present(active);
      const result = await commit();
      return { ...present(active), commit: result };
    }
    if (active.phase !== 'open') workerError('The session is closed.', 'WORKER_LEASE_LOST');
    expire(active, time());
    if (input.action === 'revoke') {
      const t = active.tasks.find((t) => t.id === input.task);
      if (!t?.active || t.active.ticket.epoch !== input.epoch)
        workerError('Cannot revoke a stale owner.', 'WORKER_LEASE_LOST');
      release(t, time(), 'revoked');
      return save(active);
    }
    const graph = await graphFor(ctx, active.definition),
      now = time();
    expire(active, now);
    checkWorkers(signal);
    if (input.action === 'claim') {
      const grant = claim(active, graph, input, now);
      await save(active);
      return grant;
    }
    if (input.action === 'heartbeat' || input.action === 'submit') {
      const t = ownership(active, input.ticket, now);
      if (input.action === 'heartbeat') {
        t.active!.expires = now + active.definition.ttlMs;
      } else {
        const task = graph.scope.tasks.find((task) => task.id === t.id)!;
        if (workerHash(packet(graph, task)) !== input.ticket.packetDigest)
          workerError('Issued instructions differ.', 'WORKER_LEASE_LOST');
        const handoff = await seal(ctx, graph, task, active.id, input.output);
        const accepted = time();
        ownership(active, input.ticket, accepted);
        checkWorkers(signal);
        t.handoff = handoff;
        release(t, accepted, 'completed');
      }
      return save(active);
    }
    if (input.action !== 'finish') workerError('Invalid session transition.');
    const run = transcript(active, graph, now);
    const started = performance.now() - run.schedulerMs;
    const result = await coordinate(ctx, graph, { ...input, commit: false }, oracle, run, signal, started);
    active.planDigest = result.planDigest;
    active.phase = input.commit ? 'prepared' : 'completed';
    await save(active);
    if (!input.commit) return { ...result, session: active.id };
    const began = performance.now();
    const outcome = await commit();
    run.commits = outcome.reused ? 0 : 1;
    run.commitMs = performance.now() - began;
    run.elapsedMs = performance.now() - started;
    run.status = 'committed';
    const reportFile = await saveRecord(ctx, run).catch(() => undefined);
    return {
      ...result,
      session: active.id,
      status: 'committed',
      commit: outcome,
      execution: run,
      reportSaved: Boolean(reportFile),
      reportFile,
    };
  });
}
