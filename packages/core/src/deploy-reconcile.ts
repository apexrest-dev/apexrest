import path from 'node:path';
import { z } from 'zod';
import { environment, refuseProductionDeployment, targetDigest, type ProjectContext } from './config.ts';
import { LocalDeploymentControl, coordination } from './deployment-control.ts';
import { canonical, exists, hash, readJson, withLock } from './fs.ts';
import { Fault } from './result.ts';
import { SyncStore, syncPath } from './sync.ts';
import { deployPlanSchema, planDigest } from './deploy.ts';
import {
  appendJournal,
  coordinationBoundary,
  journalBinding,
  readAttestation,
  readDeploymentJournal,
  saveAttestation,
  scriptEvidence,
  type ScriptDecision,
} from './deployment-journal.ts';
import { recordRevision } from './revision.ts';

/** A person's exact resolution of ambiguous SQL effects or server activity. Makes no Oracle call. */
export interface ReconcileInput {
  env: string;
  run: string;
  statements: { file: string; checksum?: string | undefined; outcome: 'applied' | 'not_applied' }[];
  executionSettled?: boolean | undefined;
  confirm?: string | undefined;
  userRequest: string;
}
export async function reconcileRun(ctx: ProjectContext, input: ReconcileInput) {
  if (!z.uuid().safeParse(input.run).success)
    throw new Fault('INVALID_INPUT', 'Expected a deployment run UUID.', 2);
  if (!input.userRequest.trim())
    throw new Fault(
      'USER_REQUEST_REQUIRED',
      'Pass the literal instruction of the person who inspected the database.',
      2,
    );
  const directory = await syncPath(ctx, '.apexrest/deployments/' + input.run);
  if (!(await exists(path.join(directory, 'plan.json'))))
    throw new Fault('RUN_NOT_FOUND', 'No deployment run exists in this project.', 2, 'not_found');
  return withLock(await syncPath(ctx, '.apexrest/composer/ownership.lock'), async () => {
    const result = deployPlanSchema.safeParse(await readJson(path.join(directory, 'plan.json')));
    if (!result.success) throw new Fault('PLAN_TAMPERED', 'Original deployment plan is unreadable.', 5);
    const plan = result.data;
    const env = environment(ctx, plan.environment);
    await refuseProductionDeployment(env, plan.environment, plan.targetDigest);
    if (
      plan.environment !== input.env ||
      plan.targetDigest !== targetDigest(env) ||
      plan.projectId !== ctx.config.projectId ||
      plan.projectRoot !== ctx.root ||
      canonical(plan.coordination) !== canonical(coordination(env))
    )
      throw new Fault(
        'PLAN_TARGET_MISMATCH',
        'Reconciliation must use the original environment, project, target and coordination home.',
        5,
      );
    if (plan.digest !== planDigest(plan) || plan.sourceDigest !== hash(canonical(plan.sources)))
      throw new Fault('PLAN_TAMPERED', 'Original plan or source digest changed.', 5);
    const journal = await readDeploymentJournal(directory, input.run, plan);
    if (
      !['failed', 'outcome_unknown', 'importing', 'verifying', 'migrating'].includes(journal.originalState) ||
      journal.settling
    )
      throw new Fault('RUN_NOT_HELD', 'Only interrupted runs are reconciled.', 5);
    const control = new LocalDeploymentControl(env);
    const existing = await readAttestation(directory, input.run, plan);
    const { known, unknown } = await scriptEvidence(control, input.run, plan, journal);
    const stated = new Map(input.statements.map((s) => [s.file, s]));
    const scripts = plan.operations.filter((op) => op.kind === 'migration' || op.kind === 'package');
    const unresolved = unknown.map((op) => ({ file: op.file, checksum: op.sha256 }));
    if (
      stated.size !== input.statements.length ||
      input.statements.some((s) => !scripts.some((op) => op.file === s.file)) ||
      unknown.some((op) => !stated.has(op.file!))
    )
      throw new Fault(
        'RECONCILIATION_INCOMPLETE',
        'State every unresolved script exactly once as applied or not_applied (inspected and cleaned up).',
        2,
        'blocked',
        { unresolved },
      );
    const statements = scripts.map((op): ScriptDecision => {
      const file = op.file!,
        checksum = op.sha256!,
        entry = stated.get(file),
        confirmed = known.find((k) => k.file === file);
      if (
        entry &&
        (!['applied', 'not_applied'].includes(entry.outcome) ||
          (entry.checksum !== undefined && entry.checksum !== checksum))
      )
        throw new Fault(
          'RECONCILIATION_CHECKSUM_MISMATCH',
          'Decision must name the exact file and reviewed checksum.',
          5,
          'blocked',
          { file, checksum },
        );
      if (!confirmed && journal.phases.size && !entry?.checksum)
        throw new Fault(
          'RECONCILIATION_CHECKSUM_REQUIRED',
          'Pass each unknown script checksum with its decision.',
          2,
          'blocked',
          { unresolved },
        );
      if (confirmed && entry && confirmed.applied !== (entry.outcome === 'applied'))
        throw new Fault('RECONCILIATION_CONFLICT', 'Completion evidence cannot be reversed.', 5);
      return (
        confirmed ?? {
          kind: op.kind as ScriptDecision['kind'],
          file,
          version: path.basename(file),
          checksum,
          applied: entry!.outcome === 'applied',
        }
      );
    });
    const expected = input.run + ':' + plan.digest.slice(0, 12);
    if (input.confirm !== expected)
      throw new Fault(
        'RECONCILIATION_CONFIRMATION_REQUIRED',
        'Confirm the inspected run and target with --confirm ' + expected + '.',
        4,
        'blocked',
        { expected, unresolved, targetDigest: plan.targetDigest, planDigest: plan.digest },
      );
    if (!journal.executionSettled && !input.executionSettled && !existing)
      throw new Fault(
        'ORIGINAL_EXECUTION_UNSETTLED',
        'Verify the original Oracle execution has stopped before passing --execution-settled. ' +
          coordinationBoundary,
        4,
        'blocked',
      );
    if (
      existing &&
      (existing.userRequest !== input.userRequest ||
        canonical(existing.statements) !== canonical(statements) ||
        existing.importStarted !== journal.importStarted)
    )
      throw new Fault('RECONCILIATION_CONFLICT', 'A different statement already exists for this run.', 5);
    const sync = new SyncStore(ctx, env, input.env);
    const working = await sync.read(true);
    const held = working?.importingRunId === input.run;
    if (working?.importingRunId && !held)
      throw new Fault('TARGET_LOCKED', 'Another run owns the working copy.', 5);
    const workingCopy =
      existing?.workingCopy ??
      (journal.importStarted ? 'held-import-started' : held ? 'released' : 'not-held');
    const at = existing?.at ?? new Date().toISOString();
    const binding = journalBinding(input.run, plan);
    const owner = await control.owner();
    if (!owner && !existing && journal.reconciled && journal.importStarted) {
      // A pre-upgrade reconciliation may have released its lease. Require a fresh attestation.
      await control.claimReconciled(input.run, true);
    }
    if (!existing || owner?.runId === input.run) {
      await control.reconcileRun(input.run, ctx.config.projectId, statements, async (original) => {
        if (!existing)
          await saveAttestation(directory, {
            ...binding,
            schemaVersion: 2,
            environment: input.env,
            at,
            userRequest: input.userRequest,
            statements,
            executionSettled: true,
            importStarted: journal.importStarted,
            releasedOwner: original,
            workingCopy,
          });
      });
      if (!journal.reconciled || !existing)
        await appendJournal(
          directory,
          {
            ...binding,
            state: 'reconciled',
            at,
            statements,
            executionSettled: true,
            importStarted: journal.importStarted,
          },
          false,
        );
      if (!journal.importStarted) {
        await control.claimReconciled(input.run, true);
        await sync.lock(async () => {
          const latest = await sync.read(true);
          if (latest?.importingRunId === input.run)
            await sync.write({
              ...latest,
              status: 'ready',
              importingRunId: null,
              revision: latest.revision + 1,
            });
        });
        await recordRevision(ctx.root, 'failed', {
          revision: plan.sourceDigest,
          runId: input.run,
          environment: input.env,
          startedAt: plan.createdAt,
          finishedAt: at,
          detail: { code: 'DATABASE_RECONCILED' },
        });
        await control.release(input.run);
      }
    } else if (!journal.reconciled || journal.importStarted)
      throw new Fault('RUN_NOT_OWNER', 'The held run lost its ownership.', 5);
    return {
      run: input.run,
      released: !journal.importStarted,
      recorded: statements.map((s) => ({
        file: s.file,
        checksum: s.checksum,
        outcome: s.applied ? 'applied' : 'not_applied',
      })),
      workingCopy,
      coordination: coordinationBoundary,
      nextAction: journal.importStarted
        ? 'Use apexrest_ship mode:recover for a fresh observation under ownership. No SQL was replayed.'
        : 'Create a fresh plan for any remaining work.',
    };
  });
}
