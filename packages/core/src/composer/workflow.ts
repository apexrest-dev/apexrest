import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { loadProject, relativePath, type ProjectContext } from '../config.ts';
import { sourceInventory } from '../deploy.ts';
import { exists, hash, inventory, readJson, withLock, writeJson } from '../fs.ts';
import {
  assertValidationInstallation,
  receiptMetrics,
  type validateEffective,
} from '../validation-receipts.ts';
import { type OracleAdapter } from '../oracle.ts';
import { applicationManifest, previewPages } from '../change-manifest.ts';
import { revisionOf, recordRevision } from '../revision.ts';
import { Fault } from '../result.ts';
import { correlationId, spanned } from '../spans.ts';
import { loadCatalog } from './catalog.ts';
import { readDocument, safePath, semanticDigest } from './formats.ts';
import { effectiveInventory, journal, readPlan } from './materializer.ts';
import { blueprintSchema, digest, type CompositionPlan } from './schemas.ts';
import { composeMaterialize, composePlan, composePlanInput } from './service.ts';

export const workflowInput = z.strictObject({
  project: composePlanInput.shape.project,
  intent: z.literal('local-generation'),
  outcome: z.enum(['compiler-valid', 'preview']),
  blueprint: relativePath.default('app.blueprint.yaml'),
  profile: composePlanInput.shape.profile,
  operationId: z.uuid().optional(),
});
export const resumeInput = z.strictObject({
  project: composePlanInput.shape.project,
  operationId: z.uuid(),
});

const operationSchema = z.strictObject({
  version: z.literal(1),
  id: z.uuid(),
  project: digest,
  request: workflowInput.omit({ project: true, operationId: true }),
  startedAt: z.string(),
  attempts: z.number().int().nonnegative(),
  plan: z
    .strictObject({
      file: relativePath,
      digest,
      artifactId: z.uuid(),
      validatedAt: z.string(),
      inputDigest: digest,
      compiler: z.string(),
      validationReceipt: receiptMetrics.optional(),
    })
    .optional(),
  written: z
    .strictObject({
      revision: digest,
      at: z.string(),
      status: z.enum(['materialized', 'no-op', 'reconciled']),
    })
    .optional(),
  preview: z
    .strictObject({
      status: z.enum(['failed', 'cancelled', 'ready']),
      at: z.string(),
      reason: z.string().optional(),
    })
    .optional(),
});
type Operation = z.infer<typeof operationSchema>;
const timestamp = () => new Date().toISOString();
function checkCancellation(signal: AbortSignal | undefined, id: string) {
  if (signal?.aborted)
    throw new Fault('CANCELLED', 'Local generation cancelled.', 6, 'cancelled', { operationId: id });
}
async function checkFinal(ctx: ProjectContext, plan: CompositionPlan, operation: Operation) {
  const app = await safePath(ctx.root, ctx.config.application.sourceDir);
  const proof = operation.plan!;
  if (
    proof.inputDigest !== revisionOf(effectiveInventory(ctx, plan)) ||
    proof.inputDigest !== revisionOf(await inventory(app)) ||
    plan.configurationDigest !== semanticDigest((await loadProject(ctx.root)).config) ||
    plan.toolchainDigest !== hash(await readFile(await safePath(ctx.root, ctx.config.toolchain.lockFile))) ||
    plan.blueprintDigest !==
      semanticDigest(await readDocument(ctx.root, plan.blueprintPath, blueprintSchema)) ||
    plan.catalogDigest !== (await loadCatalog(ctx.root)).digest
  )
    throw new Fault(
      'COMPOSITION_DRIFT',
      'Sources, blueprint, configuration or compiler input changed. Review a new plan.',
      5,
      'conflict',
    );
  const revision = revisionOf(await sourceInventory(ctx));
  if (operation.written && revision !== operation.written.revision)
    throw new Fault('COMPOSITION_DRIFT', 'Project revision changed since materialization.', 5, 'conflict');
  return revision;
}

async function startLocal(ctx: ProjectContext, pages?: string[], signal?: AbortSignal) {
  const { previewCheck, previewStart } = await import('../preview/service.ts');
  const check = await previewCheck(ctx.root, pages ? { pages } : {}, signal);
  if (check.counts.error || check.pages.length === 0 || check.pages.some((page) => page.error || !page.bytes))
    throw new Fault('PREVIEW_RENDER_FAILED', 'The local preview did not render the requested pages.', 1);
  const server = await previewStart(ctx.root, {});
  return {
    url: server.url,
    reused: server.reused,
    checkedPages: check.pages.map((p) => p.id),
    counts: check.counts,
    limitation: server.note,
  };
}

/** Run on the caller's existing job. A lost response resumes the same operation on disk. */
export async function composeWorkflow(
  ctx: ProjectContext,
  input: z.infer<typeof workflowInput> | z.infer<typeof resumeInput>,
  oracle: OracleAdapter,
  signal?: AbortSignal,
  startPreview = startLocal,
) {
  const { project: _project, operationId, ...request } = input;
  const id = operationId ?? z.uuid().safeParse(correlationId()).data ?? randomUUID();
  const file = await safePath(ctx.root, `.apexrest/composer/workflows/${id}.json`);
  const project = hash(ctx.root);
  return withLock(file + '.lock', async () => {
    let state: Operation;
    if (await exists(file)) {
      state = operationSchema.parse(await readJson(file));
      if (
        state.id !== id ||
        state.project !== project ||
        ('intent' in request && semanticDigest(request) !== semanticDigest(state.request))
      )
        throw new Fault(
          'OPERATION_CONFLICT',
          'The operation belongs to another request or project.',
          5,
          'conflict',
        );
    } else {
      if (!('intent' in request))
        throw new Fault('OPERATION_NOT_FOUND', 'No local workflow with this operation ID.', 2);
      state = { version: 1, id, project, request, startedAt: timestamp(), attempts: 0 };
    }
    const save = () => writeJson(file, state);
    state.attempts++;
    await save();
    checkCancellation(signal, id);
    if (!state.plan) {
      const out = `.apexrest/workflows/${id}/plan.json`;
      const planned = await spanned('planning', () =>
        composePlan(
          ctx,
          composePlanInput.parse({
            out,
            blueprint: state.request.blueprint,
            profile: state.request.profile,
          }),
          oracle,
          signal,
        ),
      );
      if (planned.status !== 'materializable' || planned.qualification !== 'offline-compiler')
        throw new Fault('PLAN_BLOCKED', 'Resolve Composer diagnostics before materializing.', 5, 'blocked', {
          operationId: id,
          planDigest: planned.planDigest,
          artifactId: planned.artifactId,
          diagnostics: planned.diagnostics,
        });
      const proof = planned.compiler as Awaited<ReturnType<typeof validateEffective>>;
      const plan = await readPlan(ctx, out, planned.planDigest);
      if (proof.status !== 'passed' || proof.sourceDigest !== revisionOf(effectiveInventory(ctx, plan)))
        throw new Fault('COMPOSITION_DRIFT', 'The compiler result is for different input.', 5, 'conflict');
      state.plan = {
        file: out,
        digest: planned.planDigest,
        artifactId: planned.artifactId,
        validatedAt: timestamp(),
        inputDigest: proof.sourceDigest,
        compiler: proof.compiler.version,
        ...(proof.validationReceipt ? { validationReceipt: proof.validationReceipt } : {}),
      };
      await save();
    }
    const plan = await readPlan(ctx, state.plan.file, state.plan.digest);
    if (
      plan.kind !== 'composition' ||
      plan.mode !== 'offline' ||
      plan.validation !== 'compiler' ||
      plan.status !== 'materializable' ||
      plan.blueprintPath !== state.request.blueprint ||
      revisionOf(effectiveInventory(ctx, plan)) !== state.plan.inputDigest
    )
      throw new Fault('PLAN_TAMPERED', 'Local workflow plan or proof changed.', 5);
    await assertValidationInstallation(
      oracle,
      state.plan.validationReceipt?.reference,
      state.plan.inputDigest,
    );
    const previous = await journal(ctx);
    if (previous && previous.phase !== 'completed')
      throw new Fault(
        'RECOVERY_REQUIRED',
        'Review the interrupted Composer journal and resume or restore it before continuing.',
        5,
        'conflict',
        { operationId: id },
      );
    if (!state.written) {
      checkCancellation(signal, id);
      // The process may have exited after the durable commit but before the workflow checkpoint.
      const receiptFile = await safePath(ctx.root, '.apexrest/composer/receipt.json');
      const receipt = (await exists(receiptFile))
        ? ((await readJson(receiptFile)) as { planDigest?: string })
        : null;
      const committed =
        receipt?.planDigest === plan.digest &&
        (previous?.plan.digest === plan.digest || !plan.operations.length);
      const result = committed
        ? 'reconciled'
        : (await composeMaterialize(ctx, { plan: state.plan.file, expectedDigest: plan.digest }, signal))
            .status;
      if (result !== 'no-op' && result !== 'materialized' && result !== 'reconciled')
        throw new Fault('RECOVERY_REQUIRED', 'Unexpected Composer outcome. Inspect the journal.', 5);
      const revision = await checkFinal(ctx, plan, state);
      state.written = { status: result, at: timestamp(), revision };
      await save();
      await recordRevision(ctx.root, 'validated', {
        revision,
        startedAt: state.startedAt,
        finishedAt: state.written.at,
        runId: id,
      }).catch(() => undefined);
    }
    await checkFinal(ctx, plan, state);
    const manifest = await applicationManifest(ctx, plan.sourceInventory, effectiveInventory(ctx, plan), id);
    const pages = previewPages(manifest, state.plan.inputDigest);
    const summary = {
      operationId: id,
      planDigest: plan.digest,
      artifactId: state.plan.artifactId,
      profile: plan.lock?.compatibilityProfile,
      compiler: {
        status: 'passed',
        version: state.plan.compiler,
        inputDigest: state.plan.inputDigest,
        at: state.plan.validatedAt,
        ...(state.plan.validationReceipt ? { validationReceipt: state.plan.validationReceipt } : {}),
      },
      materialization: state.written.status,
      revision: state.written.revision,
      manifest,
      changedPages: manifest.affectedPages,
      evidence: 'offline-compiler',
      deployment: 'not-run',
      browser: 'not-observed',
      attempts: state.attempts,
      startedAt: state.startedAt,
    };
    if (state.request.outcome === 'compiler-valid')
      return {
        ...summary,
        status: 'completed',
        completedAt: state.written.at,
        nextAction: 'Review the local sources.',
      };
    try {
      checkCancellation(signal, id);
      const preview = await startPreview(ctx, pages, signal);
      checkCancellation(signal, id);
      await checkFinal(ctx, plan, state);
      state.preview = { status: 'ready', at: timestamp() };
      await save();
      return {
        ...summary,
        status: 'completed',
        completedAt: state.preview.at,
        preview: { ...preview, status: 'ready', scope: pages ? 'pages' : 'full' },
        evidence: 'local-preview',
        nextAction: 'Review the local preview.',
      };
    } catch (error) {
      const cancelled = signal?.aborted || (error instanceof Fault && error.status === 'cancelled');
      const reason = error instanceof Fault ? error.code : 'PREVIEW_FAILED';
      state.preview = { status: cancelled ? 'cancelled' : 'failed', at: timestamp(), reason };
      await save();
      throw new Fault(
        reason,
        'Local sources were materialized. Preview did not complete.',
        cancelled ? 6 : 1,
        cancelled ? 'cancelled' : 'failed',
        {
          ...summary,
          previewStatus: state.preview.status,
          compilerStatus: 'passed',
          previewReason: reason,
          nextActions: [
            `After resolving the preview diagnostic, resume operationId ${id} in this project. Changed input requires a new plan.`,
          ],
        },
      );
    }
  });
}
