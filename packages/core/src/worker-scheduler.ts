import { randomUUID } from 'node:crypto';
import { type ProjectContext } from './config.ts';
import { type Boundary, bytes } from './composer/journal-writes.ts';
import { safePath } from './composer/formats.ts';
import { hash, publishOnce, writeJson } from './fs.ts';
import { Fault } from './result.ts';
import { checkWorkers, packet, renderPacket, type Packet } from './worker-host.ts';
import {
  type WorkerGraph,
  type WorkerRequest,
  type WorkTask,
  verifyWorkerOutput,
  workerHash,
  workerError,
  freshBaseline,
} from './worker-contract.ts';

export type TaskState = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
export type Attempt = {
  attempt: number;
  startedMs: number;
  elapsedMs: number;
  state: TaskState;
  code?: string;
};
export type Handoff = { file: string; digest: string };
export type Execution = {
  id: string;
  requires: string[];
  state: TaskState;
  attempts: Attempt[];
  executor: string;
  handoff?: Handoff;
};
export type HostExecutor = {
  name: string;
  execute: (p: Packet, digest: string, attempt: number, signal: AbortSignal) => Promise<unknown>;
};
export type SchedulerOptions = Boundary & {
  host?: HostExecutor;
  beforeMerge?: (records: Execution[]) => Promise<void>;
};
export type RunRequest = Extract<WorkerRequest, { action: 'run' }>;
export const runFolder = (id: string) => '.apexrest/authoring/workers/' + id;
export function begin(graph: WorkerGraph, executor: string) {
  const tasks: Execution[] = graph.scope.tasks.map(({ id, requires }) => ({
    id,
    requires,
    state: 'pending',
    attempts: [],
    executor,
  }));
  return {
    version: 1,
    runId: String(randomUUID()),
    contractDigest: graph.contractDigest,
    planDigest: graph.scope.planDigest,
    sourceRevision: graph.scope.sourceRevision,
    executor,
    startedAt: new Date().toISOString(),
    tasks,
    peakConcurrency: 0,
    criticalPathMs: 0,
    criticalPath: [] as string[],
    retries: 0,
    schedulerMs: 0,
    mergeMs: 0,
    compilerMs: 0,
    validationMs: 0,
    commitMs: 0,
    elapsedMs: 0,
    validations: 0,
    compilerCalls: 0,
    receiptHits: 0,
    repairPasses: 0,
    commits: 0,
    revisions: [] as { sourceRevision: string; status: string; compilerCalls: number; elapsedMs: number }[],
    handoffChecks: 0,
    status: 'pending',
  };
}
export type RunRecord = ReturnType<typeof begin>;
export async function saveRecord(ctx: ProjectContext, record: RunRecord) {
  const reportFile = runFolder(record.runId) + '/report.json';
  await writeJson(await safePath(ctx.root, reportFile), record);
  return reportFile;
}
export async function seal(
  ctx: ProjectContext,
  graph: WorkerGraph,
  task: WorkTask,
  runId: string,
  raw: unknown,
): Promise<Handoff> {
  const output = verifyWorkerOutput(graph, task, raw),
    data = JSON.stringify(output) + '\n';
  const file = runFolder(runId) + '/' + task.id + '-' + randomUUID() + '.json';
  await publishOnce(await safePath(ctx.root, file), data);
  const handoff = { file, digest: hash(data) };
  await unseal(ctx, graph, task, runId, handoff);
  return handoff;
}
async function unseal(
  ctx: ProjectContext,
  graph: WorkerGraph,
  task: WorkTask,
  runId: string,
  handoff: Handoff,
) {
  if (!handoff.file.startsWith(runFolder(runId) + '/' + task.id + '-'))
    workerError('Handoff owner differs.', 'WORKER_OUTPUT_INVALID');
  const raw = await bytes(ctx, handoff.file);
  if (!raw || hash(raw) !== handoff.digest)
    workerError('The handed-off file changed.', 'WORKER_OUTPUT_INVALID');
  return verifyWorkerOutput(graph, task, JSON.parse(raw.toString('utf8')));
}
export async function collected(ctx: ProjectContext, graph: WorkerGraph, run: RunRecord) {
  const outputs = [];
  if (run.tasks.length !== graph.scope.tasks.length || run.contractDigest !== graph.contractDigest)
    workerError('Incomplete run.');
  for (const task of graph.scope.tasks) {
    const found = run.tasks.find((t) => t.id === task.id);
    if (!found?.handoff || found.state !== 'completed')
      workerError('Missing completed handoff for ' + task.id);
    outputs.push(await unseal(ctx, graph, task, run.runId, found.handoff));
  }
  run.handoffChecks++;
  return outputs;
}
export function critical(run: RunRecord) {
  // Longest measured chain of dependencies, independent of scheduler queueing.
  const cost = new Map<string, { ms: number; ids: string[] }>();
  const longest = (id: string): { ms: number; ids: string[] } => {
    if (cost.has(id)) return cost.get(id)!;
    const task = run.tasks.find((t) => t.id === id)!;
    const prior = task.requires.map(longest).sort((a, b) => b.ms - a.ms)[0];
    const value = {
      ms: (prior?.ms ?? 0) + task.attempts.reduce((n, a) => n + a.elapsedMs, 0),
      ids: [...(prior?.ids ?? []), id],
    };
    cost.set(id, value);
    return value;
  };
  const peak = run.tasks.map((t) => longest(t.id)).sort((a, b) => b.ms - a.ms)[0]!;
  run.criticalPath = peak.ids;
  run.criticalPathMs = peak.ms;
  run.retries = run.tasks.reduce((n, t) => n + Math.max(0, t.attempts.length - 1), 0);
}
function errorCode(error: unknown) {
  return error instanceof Fault
    ? error.code
    : ['EAGAIN', 'EMFILE', 'EBUSY'].includes(String((error as NodeJS.ErrnoException)?.code))
      ? 'WORKER_TRANSIENT'
      : 'WORKER_EXECUTION_FAILED';
}
export async function schedule(
  ctx: ProjectContext,
  graph: WorkerGraph,
  request: RunRequest,
  run: RunRecord,
  external: AbortSignal,
  host?: HostExecutor,
) {
  const start = performance.now(),
    abort = new AbortController(),
    signal = AbortSignal.any([external, abort.signal]);
  const jobs = new Map<string, Promise<void>>();
  let failure: unknown;
  const execute = async (task: WorkTask, state: Execution) => {
    state.state = 'running';
    const original = packet(graph, task),
      digest = workerHash(original);
    for (let n = 1; n <= request.attempts; n++) {
      checkWorkers(signal);
      const started = performance.now(),
        a: Attempt = { attempt: n, startedMs: started - start, elapsedMs: 0, state: 'running' };
      state.attempts.push(a);
      try {
        if (n > 1) await freshBaseline(ctx, graph.plan);
        const out = await (host
          ? host.execute(structuredClone(original), digest, n, signal)
          : renderPacket(ctx, original, digest, signal));
        checkWorkers(signal);
        state.handoff = await seal(ctx, graph, task, run.runId, out);
        checkWorkers(signal);
        a.state = state.state = 'completed';
        return;
      } catch (error) {
        a.code = errorCode(error);
        a.state = signal.aborted ? 'cancelled' : 'failed';
        if (signal.aborted || n === request.attempts || a.code !== 'WORKER_TRANSIENT') throw error;
      } finally {
        a.elapsedMs = performance.now() - started;
      }
    }
  };
  try {
    for (;;) {
      checkWorkers(external);
      if (abort.signal.aborted) throw failure;
      const complete = new Set(run.tasks.filter((t) => t.state === 'completed').map((t) => t.id));
      if (complete.size === run.tasks.length) return;
      for (const state of run.tasks) {
        if (jobs.size >= request.concurrency) break;
        if (state.state !== 'pending' || !state.requires.every((d) => complete.has(d))) continue;
        const task = graph.scope.tasks.find((t) => t.id === state.id)!;
        const job = execute(task, state)
          .catch((error) => {
            state.state = signal.aborted ? 'cancelled' : 'failed';
            if (!signal.aborted) {
              failure = error;
              abort.abort();
            }
          })
          .finally(() => {
            jobs.delete(state.id);
          });
        jobs.set(state.id, job);
        run.peakConcurrency = Math.max(run.peakConcurrency, jobs.size);
      }
      if (!jobs.size) workerError('No runnable task in graph.', 'WORKER_DAG_INVALID');
      await Promise.race(jobs.values());
    }
  } finally {
    abort.abort();
    // Do not clean up a caller's staging while its adapter is still draining.
    await Promise.allSettled(jobs.values());
    for (const s of run.tasks) if (s.state === 'running' || s.state === 'pending') s.state = 'cancelled';
    critical(run);
    run.schedulerMs = performance.now() - start;
  }
}
