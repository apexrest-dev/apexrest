import path from 'node:path';
import { canonical, hash, inventory } from './fs.ts';
import type { PageDelivery } from './partial-import.ts';
import { pageErrorCode, pageResultsSchema, type PageResults } from './page-results.ts';
export { pageResultsSchema, type PageResults } from './page-results.ts';
import { Fault } from './result.ts';

export const connectionLost =
  /ORA-(?:03(?:113|114|135|136)|00028|0101[23]|01089|12170|125\d\d|17\d{3}|254\d\d)|not connected|(?:closed|lost|reset) connection|connection (?:lost|reset|closed)|(?:IO|I\/O) Error|broken pipe|socket|timed? out|timeout/iu;

export function pageRoot(runDir: string, index: number) {
  return index === 0 ? path.join(runDir, 'snapshot') : path.join(runDir, 'page-imports', String(index + 1));
}
export function pageRoots(runDir: string, delivery?: PageDelivery) {
  return delivery?.strategy === 'parallel' ? delivery.groups.map((_, i) => pageRoot(runDir, i)) : [];
}
/** Never start a write if another source tree failed to freeze. Drain all readers on failure. */
export async function together<T>(jobs: Promise<T>[]) {
  const results = await Promise.allSettled(jobs);
  return results.map((r) => {
    if (r.status === 'rejected') throw r.reason;
    return r.value;
  });
}
export async function checkPageDirectories(directories: string[], expected: Record<string, string>) {
  await together(
    directories.map(async (directory) => {
      if (canonical(await inventory(directory)) !== canonical(expected))
        throw new Fault('SOURCE_DRIFT', 'A private page import source differs from the frozen review.', 5);
    }),
  );
}

/**
 * Exactly one wave. The parent operation is durably submitted for ALL groups before dispatch.
 * A sibling failure never kills an in-flight write or causes a replay. Only fresh readback can
 * determine what committed, even when SQLcl returned a definitive command error.
 */
export async function runPageImports(
  groups: string[][],
  signal: AbortSignal,
  submit: (files: string[], index: number) => Promise<unknown>,
) {
  const startedAt = new Date().toISOString(),
    start = performance.now();
  const settled = await Promise.allSettled(
    groups.map(async (files, index) => {
      const at = performance.now();
      let status: PageResults['groups'][number]['status'] = 'confirmed',
        code: string | undefined;
      let diagnostics: string[] = [];
      try {
        if (signal.aborted)
          throw new Fault('CANCELLED', 'Import interrupted before submission.', 6, 'cancelled');
        await submit([...files], index);
      } catch (error) {
        code =
          error instanceof Fault && pageErrorCode.safeParse(error.code).success
            ? error.code
            : 'UNEXPECTED_FAILURE';
        // Persist bounded Oracle codes without SQL, credentials, connection details or application payloads.
        const output = error instanceof Fault ? error.message : '';
        diagnostics = [
          ...new Set(output.toUpperCase().match(/\b(?:ORA|PLS|SP2|SQLCL)-\d{4,5}\b/gu) ?? []),
        ].slice(0, 5);
        // A child exit code alone says nothing about whether Oracle has finished.
        const definite =
          error instanceof Fault &&
          error.code === 'ORACLE_COMMAND_FAILED' &&
          error.exitCode === 1 &&
          error.status === 'failed' &&
          /\b(?:ORA-|PLS-)\d{4,5}\b|\b(?:Compilation|Validation) failed/iu.test(error.message) &&
          !connectionLost.test(error.message) &&
          !signal.aborted;
        status = definite ? 'command-failed' : 'unknown';
      }
      return {
        files,
        status,
        ...(code ? { code } : {}),
        ...(diagnostics.length ? { diagnostics } : {}),
        startedMs: at - start,
        elapsedMs: performance.now() - at,
      };
    }),
  );
  const results = settled.map((r) => {
    if (r.status === 'rejected') throw r.reason;
    return r.value;
  });
  return pageResultsSchema.parse({ startedAt, groups: results, elapsedMs: performance.now() - start });
}
export function pageProof(planDigest: string, runId: string, results: PageResults) {
  return hash(canonical({ planDigest, runId, results }));
}
