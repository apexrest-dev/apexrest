import type { ProjectContext } from './config.ts';
import { Fault } from './result.ts';
import {
  graphInput,
  workerError,
  workerGraph,
  type WorkerRequest,
  type WorkerGraph,
  type RunOptions,
} from './worker-contract.ts';
import {
  begin,
  saveRecord,
  schedule,
  runFolder,
  type RunRecord,
  type SchedulerOptions,
} from './worker-scheduler.ts';
import { aggregate, type AggregateCompiler } from './worker-aggregate.ts';
import { checkWorkers } from './worker-host.ts';

export function deadline(ms: number, external?: AbortSignal) {
  const timeout = AbortSignal.timeout(ms);
  return external ? AbortSignal.any([external, timeout]) : timeout;
}
/** Both local and explicitly coordinated offline work have the same final reviewer, compiler and writer. */
export async function coordinate(
  ctx: ProjectContext,
  graph: WorkerGraph,
  options: RunOptions,
  oracle: AggregateCompiler,
  run: RunRecord,
  signal: AbortSignal,
  started: number,
  adapter: SchedulerOptions = {},
  dispatch?: () => Promise<void>,
) {
  const finish = async (status: string) => {
    run.status = status;
    run.elapsedMs = performance.now() - started;
    const reportFile = await saveRecord(ctx, run).catch(() => undefined);
    return { execution: run, reportFile, reportSaved: Boolean(reportFile), artifacts: runFolder(run.runId) };
  };
  try {
    checkWorkers(signal);
    await dispatch?.();
    await adapter.beforeMerge?.(structuredClone(run.tasks));
    const result = await aggregate(ctx, graph, run, options, oracle, signal, adapter.boundary);
    return { ...result, ...(await finish(result.status)) };
  } catch (error) {
    const fault =
      error instanceof Fault ? error : new Fault('WORKER_EXECUTION_FAILED', 'Worker execution failed.', 5);
    if (signal.aborted && fault.code !== 'RECOVERY_REQUIRED') {
      fault.code = signal.reason?.name === 'TimeoutError' ? 'WORKER_TIMEOUT' : 'CANCELLED';
      fault.exitCode = 6;
      fault.status = 'cancelled';
    }
    fault.details = {
      ...fault.details,
      ...(await finish(fault.code === 'RECOVERY_REQUIRED' ? 'recovery-required' : fault.status)),
    };
    throw fault;
  }
}
export async function workers(
  ctx: ProjectContext,
  request: WorkerRequest,
  oracle: AggregateCompiler,
  adapter: SchedulerOptions = {},
) {
  const start = performance.now(),
    signal = deadline(request.action === 'run' ? request.timeoutMs : 120000, adapter.signal);
  const graph = await workerGraph(
    ctx,
    graphInput.parse({ version: 1, kind: 'workers', planDigest: request.planDigest, tasks: request.tasks }),
  );
  checkWorkers(signal);
  if (request.action === 'plan')
    return {
      kind: 'workers',
      status: 'planned' as const,
      contractDigest: graph.contractDigest,
      contract: graph.scope,
      planningMs: performance.now() - start,
    };
  if (request.contractDigest !== graph.contractDigest)
    workerError('Reviewed worker contract differs.', 'WORKER_CONTRACT_CHANGED');
  const record = begin(graph, adapter.host?.name ?? 'deterministic-local');
  return coordinate(ctx, graph, request, oracle, record, signal, start, adapter, () =>
    schedule(ctx, graph, request, record, signal, adapter.host),
  );
}
