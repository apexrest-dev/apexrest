import { Worker } from 'node:worker_threads';
import { Fault } from './result.ts';
import { pageInputs, usesLov, type PageInputs, type RenderedChanges } from './page-transforms.ts';
import { canonical } from './fs.ts';
import { pageGroups } from './page-groups.ts';
import type { Action } from './change-set.ts';

export type Assignment = {
  inputs: PageInputs;
  contents: Record<string, string>;
};
type Reply = { result: RenderedChanges; threadId: number; start: number; end: number };
export function changeEdges(operations: Action[]) {
  const edges: [number, number][] = [];
  const owners = new Map(operations.map((op) => [op.id, 'page' in op ? op.page : null]));
  for (const op of operations) {
    if (!('page' in op)) continue;
    for (const key of op.after) {
      const from = owners.get(key);
      if (from && from !== op.page) edges.push([from, op.page]);
    }
    if (op.op === 'edit' && op.operation.op === 'addDialogAction')
      edges.push([op.page, op.operation.target.page]);
  }
  return edges;
}

export function pageWork(order: Action[], limit: number) {
  const pages = [...new Set(order.flatMap((op) => ('page' in op ? [op.page] : [])))].sort((a, b) => a - b);
  const reason =
    pages.length < 2
      ? 'single-page'
      : limit === 1
        ? 'disabled'
        : order.some((op) => op.op === 'staticLov' || (op.op === 'behavior' && op.spec.kind === 'process'))
          ? 'shared-allocation'
          : undefined;
  const groups = pageGroups(pages, changeEdges(order), reason ? 1 : limit);
  return { pages, groups, reason: reason ?? (groups.length > 1 ? 'independent-pages' : 'linked-pages') };
}
export function checkAuthorSignal(signal?: AbortSignal) {
  if (signal?.aborted)
    throw new Fault(
      signal.reason?.name === 'TimeoutError' ? 'WORKER_TIMEOUT' : 'CANCELLED',
      'Page authoring stopped before publication.',
      6,
      'cancelled',
    );
}
export async function renderPageGroups(
  input: PageInputs,
  groups: number[][],
  read: (file: string) => Promise<string>,
  external?: AbortSignal,
) {
  const timeout = AbortSignal.timeout(120000);
  const signal = external ? AbortSignal.any([external, timeout]) : timeout;
  const { findPage, lovFiles, authorizationFiles } = pageInputs(input.source, input.prefix);
  const contents = new Map<string, string>();
  const assignments: Assignment[] = [];
  for (const pages of groups) {
    const order = input.order.filter((op) => 'page' in op && pages.includes(op.page));
    const files = new Set(pages.map(findPage));
    for (const op of order)
      if (op.op === 'edit' && op.operation.op === 'addDialogAction')
        files.add(findPage(op.operation.target.page));
    if (order.some(usesLov)) for (const file of lovFiles) files.add(file);
    if (order.some((op) => op.op === 'behavior')) for (const file of authorizationFiles) files.add(file);
    const assigned: Record<string, string> = {};
    for (const file of files) {
      checkAuthorSignal(signal);
      if (!contents.has(file)) contents.set(file, await read(file));
      assigned[file] = contents.get(file)!;
    }
    assignments.push({ inputs: { ...input, order }, contents: assigned });
  }
  // Start all renderers together after initialization. On one fault, terminate and join every sibling.
  const workers: Worker[] = [];
  let ready = 0;
  let cancel: () => void = () => {};
  try {
    checkAuthorSignal(signal);
    const abort = new Promise<never>((_, reject) => {
      cancel = () => {
        try {
          checkAuthorSignal(signal);
        } catch (e) {
          reject(e);
        }
      };
      signal.addEventListener('abort', cancel, { once: true });
    });
    const jobs = assignments.map(
      (workerData) =>
        new Promise<Reply>((resolve, reject) => {
          const worker = new Worker(new URL('./page-author-worker.mjs', import.meta.url), {
            workerData,
            env: {},
            execArgv: [],
          });
          workers.push(worker);
          worker.on('message', (message: Reply | 'ready' | { error: Fault }) => {
            if (message === 'ready') {
              if (++ready === assignments.length) for (const w of workers) w.postMessage('render');
            } else if ('error' in message) {
              const e = message.error;
              reject(new Fault(e.code, e.message, e.exitCode, e.status, e.details));
            } else resolve(message);
          });
          worker.once('error', () =>
            reject(new Fault('WORKER_EXECUTION_FAILED', 'Page renderer could not run.', 5)),
          );
          worker.once('exit', () =>
            reject(new Fault('WORKER_EXECUTION_FAILED', 'Page renderer exited before its response.', 5)),
          );
        }),
    );
    const replies = await Promise.race([Promise.all(jobs), abort]);
    checkAuthorSignal(signal);
    for (const [index, { result }] of replies.entries()) {
      const expected = groups[index]!.map(findPage).sort();
      if (
        canonical(Object.keys(result.writes).sort()) !== canonical(expected) ||
        canonical(result.operationResults.map((o) => o.id)) !==
          canonical(assignments[index]!.inputs.order.map((o) => o.id))
      )
        throw new Fault('WORKER_SCOPE_INVALID', 'Page outputs differ from their allocation.', 5);
    }
    const start = Math.min(...replies.map((r) => r.start));
    return {
      rendered: replies.map((r) => r.result),
      timings: replies.map(({ threadId, start: at, end }, i) => ({
        pages: groups[i]!,
        threadId,
        startedMs: at - start,
        elapsedMs: end - at,
      })),
    };
  } finally {
    signal.removeEventListener('abort', cancel);
    await Promise.allSettled(workers.map((w) => w.terminate()));
  }
}
