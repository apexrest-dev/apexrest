import path from 'node:path';
import { rm } from 'node:fs/promises';
import { z } from 'zod';
import { type ProjectContext, relativePath } from './config.ts';
import { type OracleAdapter } from './oracle.ts';
import { compilerBinding } from './compiler-rules.ts';
import { type RepairCompiler, identify, repairRequest, propose } from './compiler-repair.ts';
import { makeReport, storeReport } from './compiler-report.ts';
import { validateEffective } from './validation-receipts.ts';
import { safePath } from './composer/formats.ts';
import { type Boundary, currentHash } from './composer/journal-writes.ts';
import { canonical, hash, atomicWrite, publishOnce } from './fs.ts';
import { type AuthorPlan, sha, planWrites, freezeWrites, projected, commitWrites } from './source-journal.ts';
import { taskPageDependencies } from './page-groups.ts';
import { Fault } from './result.ts';
import {
  type WorkerGraph,
  type RunOptions,
  workerError,
  workerHash,
  freshBaseline,
  describePage,
} from './worker-contract.ts';
import { assertTree, checkWorkers, copySource, staging } from './worker-host.ts';
import { collected, runFolder, type RunRecord } from './worker-scheduler.ts';

export type AggregateCompiler = RepairCompiler & Pick<OracleAdapter, 'validationInstallation'>;
type Changes = Record<string, string | null>;
const handoffs = z
  .array(z.strictObject({ file: relativePath, digest: sha }))
  .min(1)
  .max(64);
/** Rechecked under the source writer lease even if the user commits in a later invocation. */
export async function assertWorkerProof(
  ctx: ProjectContext,
  plan: AuthorPlan,
  oracle: RepairCompiler,
  signal?: AbortSignal,
) {
  if (plan.kind !== 'workers') return;
  const binding = compilerBinding.parse(plan.details.validated),
    id = z.uuid().parse(plan.details.runId);
  const check = await identify(ctx, plan.profile, projected(ctx, plan), oracle, signal);
  if (canonical(binding) !== canonical(check))
    workerError('Aggregate compiler or revision changed.', 'WORKER_PROOF_INVALID');
  for (const item of handoffs.parse(plan.details.handoffs))
    if (!item.file.startsWith(runFolder(id) + '/') || (await currentHash(ctx, item.file)) !== item.digest)
      workerError('Handoff changed after validation.', 'WORKER_OUTPUT_INVALID');
}
function revisedOwnership(writes: Changes, repairs: Record<string, string>) {
  for (const [key, text] of Object.entries(writes)) {
    if (!key.startsWith('.apexrest/') || !text) continue;
    const { digest, ...body } = JSON.parse(text);
    if (digest && workerHash(body) !== digest) workerError('Invalid ownership manifest.');
    for (const [file, content] of Object.entries(repairs))
      if (Object.hasOwn(body.files, file)) body.files[file] = hash(content);
    writes[key] = JSON.stringify(digest ? { ...body, digest: workerHash(body) } : body, null, 2) + '\n';
  }
}
async function assemble(ctx: ProjectContext, graph: WorkerGraph, run: RunRecord) {
  const outputs = await collected(ctx, graph, run);
  const writes: Changes = {};
  // The coordinator owns all other resources. No page is silently filled in from the plan.
  const shared = new Set(graph.scope.shared.map((s) => s.file));
  for (const entry of graph.plan.records) if (shared.has(entry.path)) writes[entry.path] = entry.content;
  for (const out of outputs)
    for (const f of out.files) {
      if (Object.hasOwn(writes, f.file)) workerError('Worker ownership conflict.');
      writes[f.file] = f.content;
    }
  if (
    graph.plan.records.length !== Object.keys(writes).length ||
    graph.plan.records.some((e) => writes[e.path] !== e.content)
  )
    workerError('Incomplete aggregate.', 'WORKER_OUTPUT_INVALID');
  return writes;
}
export async function aggregate(
  ctx: ProjectContext,
  graph: WorkerGraph,
  run: RunRecord,
  options: RunOptions,
  oracle: AggregateCompiler,
  signal: AbortSignal,
  boundary?: Boundary['boundary'],
) {
  const { plan, scope } = graph,
    start = performance.now(),
    prefix = ctx.config.application.sourceDir + '/';
  checkWorkers(signal);
  await freshBaseline(ctx, plan);
  const writes = await assemble(ctx, graph, run);
  const expected = projected(ctx, plan),
    seen = new Set<string>();
  const applied: Awaited<ReturnType<typeof propose>>['changes'] = [];
  const identity = await identify(ctx, plan.profile, expected, oracle, signal);
  run.mergeMs = performance.now() - start;
  const compiler: Pick<OracleAdapter, 'requireCapability' | 'validationInstallation' | 'validate'> = {
    validationInstallation: () => oracle.validationInstallation(),
    requireCapability: (...args) => oracle.requireCapability(...args),
    validate: async (...args) => {
      const began = performance.now();
      run.compilerCalls++;
      try {
        return await oracle.validate(...args);
      } finally {
        run.compilerMs += performance.now() - began;
      }
    },
  };
  return staging(ctx, async (base) => {
    for (;;) {
      checkWorkers(signal);
      const started = performance.now(),
        revision = workerHash(expected),
        stage = path.join(base, 'revision-' + run.repairPasses);
      if (seen.has(revision)) workerError('Repeated repair revision.', 'REPAIR_CYCLE');
      seen.add(revision);
      await copySource(ctx, stage, scope.sourceRevision);
      for (const [key, text] of Object.entries(writes)) {
        if (!key.startsWith(prefix)) continue;
        const target = await safePath(stage, key.slice(prefix.length));
        if (text === null) await rm(target);
        else await atomicWrite(target, text);
      }
      const verify = async () => {
        checkWorkers(signal);
        await assertTree(stage, revision);
        await freshBaseline(ctx, plan);
        await collected(ctx, graph, run);
        checkWorkers(signal);
      };
      await verify();
      run.mergeMs += performance.now() - started;
      const binding = { ...identity, sourceRevision: revision },
        previous = run.compilerCalls,
        began = performance.now();
      let failure: Fault | undefined,
        status = 'failed';
      run.validations++;
      try {
        const result = await validateEffective(ctx, compiler, stage, 'aggregate', signal, revision, verify);
        if (
          result.status !== 'passed' ||
          result.sourceDigest !== revision ||
          result.compiler.version !== binding.compiler ||
          result.compiler.helpHash !== binding.helpHash
        )
          workerError('The compiler did not confirm the requested aggregate.', 'WORKER_PROOF_INVALID');
        if (result.validationReceipt?.validationReused) {
          status = 'reused';
          run.receiptHits++;
        } else status = 'passed';
      } catch (error) {
        checkWorkers(signal);
        if (
          !(error instanceof Fault) ||
          !['VALIDATION_FAILED', 'VALIDATION_UNCONFIRMED', 'ORACLE_COMMAND_FAILED'].includes(error.code)
        )
          throw error;
        failure = error;
      } finally {
        const elapsedMs = performance.now() - began;
        run.validationMs += elapsedMs;
        run.revisions.push({
          sourceRevision: revision,
          status,
          compilerCalls: run.compilerCalls - previous,
          elapsedMs,
        });
      }
      await verify();
      if (canonical(await identify(ctx, plan.profile, expected, oracle, signal)) !== canonical(binding))
        workerError('Compiler changed during aggregate validation.', 'WORKER_PROOF_INVALID');
      if (failure) {
        const report = await makeReport(
          stage,
          expected,
          binding,
          failure.details?.diagnostics ?? [],
          String(failure.details?.output ?? failure.message),
        );
        const diff = plan.records.map((e) => ({ file: e.path, removed: e.preimage, added: writes[e.path] }));
        const file = runFolder(run.runId) + '/failure-' + run.repairPasses + '.json';
        const data = JSON.stringify({ revision, diff, report }) + '\n';
        await publishOnce(await safePath(ctx.root, file), data);
        if ((await currentHash(ctx, file)) !== hash(data)) workerError('Diagnostic artifact changed.');
        const stop = async (reason: string): Promise<never> => {
          throw new Fault(
            'WORKER_VALIDATION_FAILED',
            'The staged aggregate failed validation.',
            5,
            'blocked',
            {
              reason,
              revision,
              diff,
              diagnostics: failure.details?.diagnostics ?? [],
              file,
              digest: hash(data),
              ...(await storeReport(ctx, report)),
            },
          );
        };
        if (!options.repair || run.repairPasses >= options.repair.passes)
          return stop(options.repair ? 'pass-limit' : 'repair-off');
        const proposed = await propose(
          stage,
          expected,
          repairRequest.parse({
            version: 1,
            kind: 'repair',
            profile: scope.profile,
            sourceRevision: revision,
            ...options.repair,
          }),
          report,
        );
        if (!proposed.changes.length) return stop('no-applicable-rules');
        for (const [file, content] of Object.entries(proposed.files)) {
          const key = prefix + file,
            owner = scope.tasks.flatMap((t) => t.outputs).find((o) => o.file === key);
          if (!owner) return stop('unassigned-repair');
          const page = describePage(scope.project, key, owner.page, content);
          if (
            page.referenceDigest !== owner.referenceDigest ||
            page.allocationDigest !== owner.allocationDigest
          )
            return stop('changed-allocation');
          expected[file] = hash(content);
          writes[key] = content;
        }
        if (seen.has(workerHash(expected))) return stop('repeated-revision');
        revisedOwnership(writes, proposed.files);
        applied.push(...proposed.changes);
        run.repairPasses++;
        continue;
      }
      const next = await planWrites(ctx, {
        kind: 'workers',
        profile: plan.profile,
        source: plan.source,
        readSet: plan.readSet,
        writes,
        details: {
          pageDependencies: taskPageDependencies(
            scope.tasks.map((t) => ({ id: t.id, requires: t.requires, pages: t.outputs.map((o) => o.page) })),
          ),
          originDigest: scope.planDigest,
          contractDigest: graph.contractDigest,
          runId: run.runId,
          validated: binding,
          handoffs: run.tasks.map((t) => t.handoff),
          applied,
          compilerCalls: run.compilerCalls,
          repairPasses: run.repairPasses,
        },
      });
      await verify();
      if (workerHash(projected(ctx, next)) !== revision)
        workerError('Commit differs from staged validation.', 'WORKER_PROOF_INVALID');
      const frozen = await freezeWrites(ctx, next);
      await verify();
      if (!options.commit) return { ...frozen, status: 'ready-to-apply' as const };
      const committing = performance.now();
      try {
        const commit = await commitWrites(ctx, frozen.planDigest, {
          signal,
          boundary,
          verify: async (p) => {
            await assertTree(stage, revision);
            await assertWorkerProof(ctx, p, oracle, signal);
          },
        });
        run.commits = commit.reused ? 0 : 1;
        return { ...frozen, status: 'committed' as const, commit };
      } finally {
        run.commitMs += performance.now() - committing;
      }
    }
  });
}
