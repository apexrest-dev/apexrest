import { z } from 'zod';
import { relativePath } from '../config.ts';
import path from 'node:path';
import { readFile, mkdir, mkdtemp, cp, rm, open } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { hash, inventory, exists, atomicWrite, withLock, withoutPreviewState } from '../fs.ts';
import { loadProject, type ProjectContext } from '../config.ts';
import { Fault } from '../result.ts';
import {
  planSchema,
  stateSchema,
  lockSchema,
  type CompositionPlan,
  type CompositionState,
} from './schemas.ts';
import {
  documentText,
  readDocument,
  safePath,
  semanticDigest,
  planDigest,
  parseDocumentData,
  validate,
  canonical,
  planLimits,
} from './formats.ts';
import { loadCatalog } from './catalog.ts';
import { blueprintSchema } from './schemas.ts';
import { applicationManifest } from '../change-manifest.ts';
import { verifySharedLovs } from './shared-lovs.ts';

const activeJournal = '.apexrest/composer/journal.json';
const journalSchema = z.strictObject({
  schemaVersion: z.literal(1),
  id: z.uuid(),
  phase: z.enum(['prepared', 'writing', 'completed']),
  plan: planSchema,
  previousReceipt: z.string().nullable(),
  records: z
    .array(
      z.strictObject({
        path: relativePath,
        before: z.string().nullable(),
        after: z.string().nullable(),
        preimage: z.string().nullable(),
        content: z.string().nullable(),
      }),
    )
    .max(2050),
  completed: z.array(relativePath),
});
export type Journal = z.infer<typeof journalSchema>;
function receiptFor(plan: CompositionPlan) {
  if (!plan.state || !plan.lock) throw new Fault('PLAN_BLOCKED', 'Plan lacks durable state.', 5);
  return {
    schemaVersion: 1,
    generationDigest: plan.state.generationDigest,
    planDigest: plan.digest,
    stateDigest: semanticDigest(plan.state),
    blueprintPath: plan.blueprintPath,
    blueprintDigest: plan.blueprintDigest,
    lockDigest: semanticDigest(plan.lock),
    qualification: plan.validation === 'compiler' ? 'offline-compiler' : 'source-only',
    deployment: 'not-run',
  };
}
/** Composer may write owned application source (never `.apex`), bases and tracked metadata. */
function requireWriteScope(
  ctx: ProjectContext,
  write: { path: string; after: string | null },
  metadata = false,
) {
  const sourceDir = ctx.config.application.sourceDir,
    base = write.path.match(/^\.apexrest-composer\/bases\/([a-f0-9]{64})\.apx$/);
  if (!(
    write.path.startsWith(sourceDir + '/') ||
    (base && (write.after === null || write.after === base[1])) ||
    (metadata && ['.apexrest-composer/state.json', '.apexrest-composer/lock.json'].includes(write.path))
  ))
    throw new Fault('COMPOSITION_SCOPE_DENIED', 'Plan writes outside Composer ownership.', 5);
  if (write.path.split('/').includes('.apex'))
    throw new Fault('COMPOSITION_SCOPE_DENIED', 'Oracle metadata cannot be overwritten.', 5);
}
async function requireFrozenPlan(ctx: ProjectContext, plan: CompositionPlan) {
  let frozen: CompositionPlan;
  try {
    frozen = await readDocument(
      ctx.root,
      `.apexrest/composer/plans/${plan.digest}.json`,
      planSchema,
      planLimits,
    );
  } catch {
    throw new Fault('JOURNAL_CORRUPT', 'Journal plan has no immutable reviewed plan record.', 5);
  }
  if (canonical(frozen) !== canonical(plan))
    throw new Fault('JOURNAL_CORRUPT', 'Journal plan differs from its immutable reviewed record.', 5);
}
async function bytes(ctx: ProjectContext, relative: string) {
  const file = await safePath(ctx.root, relative);
  return (await exists(file)) ? await readFile(file) : null;
}
async function durable(ctx: ProjectContext, relative: string, content: string | null) {
  const file = await safePath(ctx.root, relative);
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  if (content === null) await rm(file, { force: true });
  else await atomicWrite(file, content);
  try {
    const handle = await open(path.dirname(file), 'r');
    try {
      await handle.sync();
    } finally {
      await handle.close();
    }
  } catch (error) {
    if (process.platform !== 'win32') throw error;
  }
}
export async function journal(ctx: ProjectContext): Promise<Journal | null> {
  const file = await safePath(ctx.root, activeJournal);
  if (!(await exists(file))) return null;
  const value = validate(journalSchema, JSON.parse(await readFile(file, 'utf8')));
  if (
    value.schemaVersion !== 1 ||
    !['prepared', 'writing', 'completed'].includes(value.phase) ||
    !Array.isArray(value.records) ||
    !Array.isArray(value.completed)
  )
    throw new Fault('JOURNAL_CORRUPT', 'Composition journal requires explicit inspection.', 5);
  value.plan = validate(planSchema, value.plan);
  if (planDigest(value.plan) !== value.plan.digest)
    throw new Fault('JOURNAL_CORRUPT', 'Journal plan integrity failed.', 5);
  const paths = new Set(value.records.map((record) => record.path));
  if (
    paths.size !== value.records.length ||
    value.plan.operations.some((operation) => !paths.has(operation.path)) ||
    (value.plan.state &&
      value.plan.stateDigest !== semanticDigest(value.plan.state) &&
      !paths.has('.apexrest-composer/state.json'))
  )
    throw new Fault('JOURNAL_CORRUPT', 'Journal write set is incomplete or duplicated.', 5);
  if (
    new Set(value.completed).size !== value.completed.length ||
    value.completed.some((completed) => !paths.has(completed))
  )
    throw new Fault('JOURNAL_CORRUPT', 'Journal checkpoints do not match its write set.', 5);
  for (const record of value.records) {
    requireWriteScope(ctx, record, true);
    await safePath(ctx.root, record.path);
    const operation = value.plan.operations.find((op) => op.path === record.path);
    const metadata =
      record.path === '.apexrest-composer/state.json'
        ? value.plan.state
        : record.path === '.apexrest-composer/lock.json'
          ? value.plan.lock
          : null;
    if (
      operation
        ? operation.content !== record.content ||
          operation.after !== record.after ||
          operation.before !== record.before
        : !metadata || record.content !== documentText(metadata)
    )
      throw new Fault('JOURNAL_CORRUPT', 'Journal write differs from its immutable plan.', 5);
    if (
      (record.preimage === null ? null : hash(record.preimage)) !== record.before ||
      (record.content === null ? null : hash(record.content)) !== record.after
    )
      throw new Fault('JOURNAL_CORRUPT', 'Journal image integrity failed.', 5);
  }
  if (!value.plan.state || !value.plan.lock)
    throw new Fault('JOURNAL_CORRUPT', 'Journal plan lacks generation metadata.', 5);
  const lockDigest = semanticDigest(value.plan.lock);
  if (value.plan.state.lockDigest !== lockDigest)
    throw new Fault('JOURNAL_CORRUPT', 'Journal state does not bind its planned lock.', 5);
  const stateRecord = value.records.find((record) => record.path === '.apexrest-composer/state.json'),
    lockRecord = value.records.find((record) => record.path === '.apexrest-composer/lock.json'),
    previousStateText = stateRecord
      ? stateRecord.preimage
      : ((await bytes(ctx, '.apexrest-composer/state.json'))?.toString('utf8') ?? null);
  let previousState: CompositionState | null;
  try {
    previousState =
      previousStateText === null ? null : validate(stateSchema, parseDocumentData(previousStateText));
  } catch {
    throw new Fault('JOURNAL_CORRUPT', 'Journal state preimage is invalid.', 5);
  }
  if ((previousState ? semanticDigest(previousState) : null) !== value.plan.stateDigest)
    throw new Fault('JOURNAL_CORRUPT', 'Journal state preimage differs from the reviewed plan.', 5);
  if (lockRecord && previousState) {
    let previousLockDigest: string | null;
    try {
      previousLockDigest =
        lockRecord.preimage === null
          ? null
          : semanticDigest(validate(lockSchema, parseDocumentData(lockRecord.preimage)));
    } catch {
      throw new Fault('JOURNAL_CORRUPT', 'Journal lock preimage is invalid.', 5);
    }
    if (previousLockDigest !== previousState.lockDigest)
      throw new Fault('JOURNAL_CORRUPT', 'Journal lock preimage differs from the reviewed state.', 5);
  }
  if (!lockRecord) {
    // Older journals omit unchanged metadata. Its current exact image must already be
    // the desired one, and a reviewed prior state must not require a different lock.
    if (
      (previousState && previousState.lockDigest !== lockDigest) ||
      (await bytes(ctx, '.apexrest-composer/lock.json'))?.toString('utf8') !== documentText(value.plan.lock)
    )
      throw new Fault('JOURNAL_CORRUPT', 'Journal omits a required lock write.', 5);
  }
  return value;
}
async function checkPreconditions(ctx: ProjectContext, plan: CompositionPlan) {
  const sources = await inventory(await safePath(ctx.root, ctx.config.application.sourceDir));
  const stateFile = await safePath(ctx.root, '.apexrest-composer/state.json');
  const state = (await exists(stateFile))
    ? await readDocument(ctx.root, '.apexrest-composer/state.json', stateSchema)
    : null;
  if (
    plan.projectId !== ctx.config.projectId ||
    plan.configurationDigest !== semanticDigest(ctx.config) ||
    plan.configurationDigest !== semanticDigest((await loadProject(ctx.root)).config) ||
    plan.toolchainDigest !== hash(await readFile(await safePath(ctx.root, ctx.config.toolchain.lockFile))) ||
    semanticDigest(sources) !== semanticDigest(plan.sourceInventory) ||
    (state ? semanticDigest(state) : null) !== plan.stateDigest ||
    plan.blueprintDigest !==
      semanticDigest(await readDocument(ctx.root, plan.blueprintPath, blueprintSchema)) ||
    plan.catalogDigest !== (await loadCatalog(ctx.root)).digest
  )
    throw new Fault(
      'COMPOSITION_DRIFT',
      'Blueprint, catalog, state, source or configuration changed after review.',
      5,
    );
  if (
    state &&
    plan.kind === 'composition' &&
    state.lockDigest !==
      semanticDigest(await readDocument(ctx.root, '.apexrest-composer/lock.json', lockSchema))
  )
    throw new Fault('COMPOSITION_DRIFT', 'Tracked lock differs from state.', 5);
  for (const op of plan.operations) {
    requireWriteScope(ctx, op);
    const current = await bytes(ctx, op.path);
    if (
      (current ? hash(current) : null) !== op.before ||
      (op.content === null ? null : hash(op.content)) !== op.after
    )
      throw new Fault('COMPOSITION_DRIFT', 'Planned preimage or postimage changed.', 5);
  }
}
export function effectiveInventory(ctx: ProjectContext, plan: CompositionPlan) {
  const sources = { ...plan.sourceInventory };
  const prefix = ctx.config.application.sourceDir + '/';
  for (const op of plan.operations) {
    if (!op.path.startsWith(prefix)) continue;
    const file = op.path.slice(prefix.length);
    if (op.after === null) delete sources[file];
    else sources[file] = op.after;
  }
  return sources;
}

/** The digest names content. Only this call owns the temporary directory and its cleanup. */
export async function withStagedPlan<T>(
  ctx: ProjectContext,
  plan: CompositionPlan,
  compile: (directory: string) => Promise<T>,
  signal?: AbortSignal,
) {
  const checkCancelled = () => {
    if (signal?.aborted) throw new Fault('CANCELLED', 'Composer validation cancelled.', 6, 'cancelled');
  };
  checkCancelled();
  await checkPreconditions(ctx, plan);
  const source = await safePath(ctx.root, ctx.config.application.sourceDir);
  const parent = await safePath(ctx.root, '.apexrest/composer/staging');
  await mkdir(parent, { recursive: true, mode: 0o700 });
  const base = await mkdtemp(path.join(parent, 'plan-'));
  const directory = path.join(base, 'application');
  const expected = semanticDigest(effectiveInventory(ctx, plan));
  async function checkInput() {
    checkCancelled();
    if (semanticDigest(await inventory(directory)) !== expected)
      throw new Fault(
        'COMPOSITION_DRIFT',
        'Staged compiler input differs from the effective plan.',
        5,
        'conflict',
      );
    await checkPreconditions(ctx, plan);
    checkCancelled();
  }
  try {
    await cp(source, directory, { recursive: true, filter: withoutPreviewState(source) });
    if (semanticDigest(await inventory(directory)) !== semanticDigest(plan.sourceInventory))
      throw new Fault('COMPOSITION_DRIFT', 'Source changed while copying the compiler input.', 5, 'conflict');
    for (const op of plan.operations) {
      if (!op.path.startsWith(ctx.config.application.sourceDir + '/')) continue;
      const file = await safePath(directory, op.path.slice(ctx.config.application.sourceDir.length + 1));
      if (op.content === null) await rm(file, { force: true });
      else await atomicWrite(file, op.content);
    }
    await checkInput();
    const result = await compile(directory);
    await checkInput();
    return result;
  } finally {
    await rm(base, { recursive: true, force: true });
  }
}
export async function freeze(ctx: ProjectContext, plan: CompositionPlan, out: string) {
  const text = documentText(validate(planSchema, plan));
  const frozen = await safePath(ctx.root, `.apexrest/composer/plans/${plan.digest}.json`);
  if (await exists(frozen)) {
    if ((await readFile(frozen, 'utf8')) !== text)
      throw new Fault('PLAN_TAMPERED', 'Immutable plan record changed.', 5);
  } else await atomicWrite(frozen, text);
  const destination = await safePath(ctx.root, out);
  if (
    !out.endsWith('.json') ||
    out === ctx.config.toolchain.lockFile ||
    out === 'apexrest.json' ||
    [
      '.git',
      '.agents',
      '.codex',
      '.apexrest-composer',
      ctx.config.application.sourceDir,
      ...Object.values(ctx.config.database),
    ].some((p) => out === p || out.startsWith(p + '/')) ||
    (out.startsWith('.apexrest/composer/') &&
      !out.startsWith('.apexrest/composer/plans/') &&
      out !== '.apexrest/composer/panel-plan.json') ||
    (out.startsWith('.apexrest/composer/plans/') && destination !== frozen)
  )
    throw new Fault(
      'COMPOSITION_SCOPE_DENIED',
      'Plan output cannot overwrite application source or tracked state.',
      5,
    );
  if ((await exists(destination)) && destination !== frozen) {
    try {
      await readDocument(ctx.root, out, planSchema, planLimits);
    } catch {
      throw new Fault('COMPOSITION_SCOPE_DENIED', 'Existing output is not a Composer plan.', 5);
    }
  }
  await atomicWrite(destination, text);
}
export async function readPlan(ctx: ProjectContext, file: string, expectedDigest: string) {
  const plan = await readDocument(ctx.root, file, planSchema, planLimits);
  if (plan.digest !== expectedDigest || planDigest(plan) !== plan.digest)
    throw new Fault('PLAN_TAMPERED', 'Reviewed plan digest differs.', 5);
  const frozen = await readDocument(
    ctx.root,
    `.apexrest/composer/plans/${plan.digest}.json`,
    planSchema,
    planLimits,
  );
  if (semanticDigest(frozen) !== semanticDigest(plan))
    throw new Fault('PLAN_TAMPERED', 'Plan differs from its original immutable record.', 5);
  return plan;
}
export async function materialize(
  ctx: ProjectContext,
  plan: CompositionPlan,
  options: { signal?: AbortSignal; boundary?: (phase: string, file: string) => Promise<void> } = {},
) {
  if (plan.status !== 'materializable' || planDigest(plan) !== plan.digest)
    throw new Fault('PLAN_BLOCKED', 'Only an intact materializable plan can be applied.', 5);
  await readPlan(ctx, `.apexrest/composer/plans/${plan.digest}.json`, plan.digest);
  return withLock(await safePath(ctx.root, '.apexrest/composer/ownership.lock'), async () => {
    const previous = await journal(ctx);
    if (plan.kind !== 'composition') return applyRecovery(ctx, plan, previous, options);
    if (previous && previous.phase !== 'completed')
      throw new Fault(
        'RECOVERY_REQUIRED',
        'Inspect the interrupted composition and create an explicit recovery plan.',
        5,
      );
    await checkPreconditions(ctx, plan);
    if (options.signal?.aborted)
      throw new Fault('CANCELLED', 'Composition cancelled before committing.', 6, 'cancelled');
    if (!plan.state || !plan.lock)
      throw new Fault('PLAN_BLOCKED', 'Materializable plan lacks durable state.', 5);
    const stateText = documentText(plan.state),
      lockText = documentText(plan.lock);
    const requested = [
      ...plan.operations.map((op) => ({
        path: op.path,
        before: op.before,
        after: op.after,
        content: op.content,
      })),
    ];
    for (const [file, content] of [
      ['.apexrest-composer/lock.json', lockText],
      ['.apexrest-composer/state.json', stateText],
    ] as const) {
      const current = await bytes(ctx, file);
      if (current?.toString('utf8') !== content)
        requested.push({ path: file, before: current ? hash(current) : null, after: hash(content), content });
    }
    if (!requested.length) {
      const receiptFile = '.apexrest/composer/receipt.json',
        existing = await bytes(ctx, receiptFile);
      const receipt = receiptFor(plan);
      // A fresh checkout has tracked generation state but no private receipt, and a stale
      // receipt may name an older plan or qualification. Re-establish it only after the
      // reviewed plan has passed all current source/context checks.
      let current: unknown = null;
      try {
        current = existing ? JSON.parse(existing.toString('utf8')) : null;
      } catch {
        current = null;
      }
      if (current === null || canonical(current) !== canonical(receipt))
        await durable(ctx, receiptFile, documentText(receipt));
      return {
        status: 'no-op',
        manifest: await applicationManifest(ctx, plan.sourceInventory, plan.sourceInventory),
        generationDigest: plan.state.generationDigest,
        stateDigest: semanticDigest(plan.state),
        changedFiles: [],
        qualification: plan.validation === 'compiler' ? 'offline-compiler' : 'source-only',
      };
    }
    if (previous)
      await durable(
        ctx,
        `.apexrest/composer/journals/${previous.id}.json`,
        JSON.stringify(previous, null, 2) + '\n',
      );
    const record: Journal = {
      schemaVersion: 1,
      id: randomUUID(),
      phase: 'prepared',
      plan,
      records: [],
      completed: [],
      previousReceipt: (await bytes(ctx, '.apexrest/composer/receipt.json'))?.toString('utf8') ?? null,
    };
    for (const entry of requested) {
      const preimage = await bytes(ctx, entry.path);
      if (
        (preimage ? hash(preimage) : null) !== entry.before ||
        (preimage && !Buffer.from(preimage.toString('utf8')).equals(preimage))
      )
        throw new Fault(
          'COMPOSITION_DRIFT',
          'Expected exact UTF-8 preimages before journal preparation.',
          5,
          'conflict',
        );
      record.records.push({ ...entry, preimage: preimage?.toString('utf8') ?? null });
    }
    await durable(ctx, activeJournal, JSON.stringify(record, null, 2) + '\n');
    try {
      await options.boundary?.('prepared', activeJournal);
      record.phase = 'writing';
      await durable(ctx, activeJournal, JSON.stringify(record, null, 2) + '\n');
      await options.boundary?.('writing', activeJournal);
      for (const entry of record.records) {
        if (options.signal?.aborted)
          throw new Fault(
            'RECOVERY_REQUIRED',
            'Composition interrupted; inspect journal before retry.',
            6,
            'cancelled',
          );
        const current = await bytes(ctx, entry.path);
        if ((current ? hash(current) : null) !== entry.before)
          throw new Fault('RECOVERY_REQUIRED', 'Concurrent edits interrupted composition.', 5);
        await options.boundary?.('before-write', entry.path);
        const recheck = await bytes(ctx, entry.path);
        if ((recheck ? hash(recheck) : null) !== entry.before)
          throw new Fault('RECOVERY_REQUIRED', 'Concurrent edit before the write.', 5);
        await durable(ctx, entry.path, entry.content);
        await options.boundary?.('after-write', entry.path);
        const after = await bytes(ctx, entry.path);
        if ((after ? hash(after) : null) !== entry.after)
          throw new Fault('RECOVERY_REQUIRED', 'Postimage differs after local write.', 5);
        record.completed.push(entry.path);
        await durable(ctx, activeJournal, JSON.stringify(record, null, 2) + '\n');
        await options.boundary?.('checkpoint', entry.path);
      }
      const expectedSources = effectiveInventory(ctx, plan);
      const checkPostimages = async () => {
        for (const entry of record.records) {
          const after = await bytes(ctx, entry.path);
          if ((after ? hash(after) : null) !== entry.after)
            throw new Fault('RECOVERY_REQUIRED', 'Concurrent changes detected before completion.', 5);
        }
        if (
          semanticDigest(await inventory(await safePath(ctx.root, ctx.config.application.sourceDir))) !==
          semanticDigest(expectedSources)
        )
          throw new Fault('RECOVERY_REQUIRED', 'Application changed during materialization.', 5);
      };
      await checkPostimages();
      const receipt = receiptFor(plan),
        receiptText = JSON.stringify(receipt, null, 2) + '\n';
      await options.boundary?.('before-receipt', '.apexrest/composer/receipt.json');
      await durable(ctx, '.apexrest/composer/receipt.json', receiptText);
      await options.boundary?.('after-receipt', '.apexrest/composer/receipt.json');
      await options.boundary?.('before-complete', activeJournal);
      await checkPostimages();
      if ((await bytes(ctx, '.apexrest/composer/receipt.json'))?.toString('utf8') !== receiptText)
        throw new Fault('RECOVERY_REQUIRED', 'Composition receipt changed before completion.', 5);
      record.phase = 'completed';
      await durable(ctx, activeJournal, JSON.stringify(record, null, 2) + '\n');
      return {
        status: 'materialized',
        ...receipt,
        manifest: await applicationManifest(ctx, plan.sourceInventory, expectedSources, record.id),
        changedFiles: record.records.map((e) => e.path),
      };
    } catch (error) {
      if (error instanceof Fault && error.code === 'RECOVERY_REQUIRED') throw error;
      throw new Fault(
        'RECOVERY_REQUIRED',
        'Local writes may be partial. Preserve the journal and request explicit recovery.',
        5,
      );
    }
  });
}
export async function recoveryPlan(
  ctx: ProjectContext,
  action: 'resume' | 'restore',
): Promise<CompositionPlan> {
  const record = await journal(ctx);
  if (!record || record.phase === 'completed')
    throw new Fault('RECOVERY_NOT_REQUIRED', 'No interrupted composition requires recovery.', 5);
  await requireFrozenPlan(ctx, record.plan);
  for (const entry of record.records) {
    const current = await bytes(ctx, entry.path),
      digest = current ? hash(current) : null;
    if (digest !== entry.before && digest !== entry.after)
      throw new Fault('RECOVERY_CONFLICT', 'Recovery cannot overwrite an unrecognized concurrent edit.', 5);
  }
  const stateFile = await safePath(ctx.root, '.apexrest-composer/state.json');
  const state = (await exists(stateFile))
    ? await readDocument(ctx.root, '.apexrest-composer/state.json', stateSchema)
    : null;
  const plan = {
    ...record.plan,
    kind: action === 'resume' ? ('recovery-resume' as const) : ('recovery-restore' as const),
    sourceInventory: await inventory(await safePath(ctx.root, ctx.config.application.sourceDir)),
    stateDigest: state ? semanticDigest(state) : null,
    blueprintDigest: semanticDigest(await readDocument(ctx.root, record.plan.blueprintPath, blueprintSchema)),
    recovery: {
      journalId: record.id,
      sourcePlanDigest: record.plan.digest,
      recordsDigest: semanticDigest(record.records),
    },
    operations: await Promise.all(
      record.records.map(async (e) => {
        const current = await bytes(ctx, e.path),
          content = action === 'restore' ? e.preimage : e.content;
        return {
          path: e.path,
          before: current ? hash(current) : null,
          after: content === null ? null : hash(content),
          content,
          reason: 'recovery-' + action,
        };
      }),
    ),
    diagnostics: [
      {
        code: 'EXPLICIT_LOCAL_RECOVERY',
        severity: 'info' as const,
        message: `Reviewed ${action} of a partial filesystem composition. No database recovery is performed.`,
      },
    ],
  };
  plan.digest = planDigest(plan);
  return validate(planSchema, plan);
}
async function applyRecovery(
  ctx: ProjectContext,
  plan: CompositionPlan,
  record: Journal | null,
  options: { signal?: AbortSignal; boundary?: (phase: string, file: string) => Promise<void> },
) {
  if (!record || record.phase === 'completed')
    throw new Fault('RECOVERY_NOT_REQUIRED', 'No interrupted journal.', 5);
  if (
    plan.recovery?.journalId !== record.id ||
    plan.recovery.sourcePlanDigest !== record.plan.digest ||
    plan.recovery.recordsDigest !== semanticDigest(record.records)
  )
    throw new Fault('RECOVERY_CONFLICT', 'Recovery plan binds another journal.', 5);
  await requireFrozenPlan(ctx, record.plan);
  for (const entry of record.records) requireWriteScope(ctx, entry, true);
  for (const operation of plan.operations) requireWriteScope(ctx, operation, true);
  if (
    canonical(plan.operations.map((operation) => operation.path)) !==
    canonical(record.records.map((entry) => entry.path))
  )
    throw new Fault('RECOVERY_CONFLICT', 'Recovery plan write set differs from its journal.', 5);
  await checkPreconditions(ctx, { ...plan, operations: [] });
  const restore = plan.kind === 'recovery-restore';
  for (const entry of [...record.records].sort((a, b) =>
    restore
      ? record.records.indexOf(b) - record.records.indexOf(a)
      : record.records.indexOf(a) - record.records.indexOf(b),
  )) {
    if (options.signal?.aborted)
      throw new Fault('RECOVERY_REQUIRED', 'Recovery interrupted; preserve journal.', 6, 'cancelled');
    const current = await bytes(ctx, entry.path),
      actual = current ? hash(current) : null;
    if (actual !== entry.before && actual !== entry.after)
      throw new Fault('RECOVERY_CONFLICT', 'Unknown local edit blocks recovery.', 5);
    const content = restore ? entry.preimage : entry.content,
      expected = restore ? entry.before : entry.after;
    await options.boundary?.('before-recovery-write', entry.path);
    const recheck = await bytes(ctx, entry.path);
    if ((recheck ? hash(recheck) : null) !== actual)
      throw new Fault('RECOVERY_CONFLICT', 'Concurrent edit before recovery write.', 5);
    await durable(ctx, entry.path, content);
    await options.boundary?.('after-recovery-write', entry.path);
    const after = await bytes(ctx, entry.path);
    if ((after ? hash(after) : null) !== expected)
      throw new Fault('RECOVERY_CONFLICT', 'Recovery postimage differs.', 5);
  }
  for (const entry of record.records) {
    const current = await bytes(ctx, entry.path);
    if ((current ? hash(current) : null) !== (restore ? entry.before : entry.after))
      throw new Fault('RECOVERY_CONFLICT', 'Concurrent edit before recovery completion.', 5);
  }
  if (restore) await durable(ctx, '.apexrest/composer/receipt.json', record.previousReceipt);
  if (!restore && plan.state && plan.lock)
    await durable(ctx, '.apexrest/composer/receipt.json', documentText(receiptFor(record.plan)));
  record.phase = 'completed';
  await durable(ctx, activeJournal, JSON.stringify(record, null, 2) + '\n');
  return {
    status: restore ? 'restored' : 'materialized',
    databaseEffects: [],
    changedFiles: record.records.map((e) => e.path),
  };
}
export async function deploymentBinding(ctx: ProjectContext) {
  const pending = await journal(ctx);
  if (pending && pending.phase !== 'completed')
    throw new Fault('RECOVERY_REQUIRED', 'Interrupted composition must be recovered before deployment.', 5);
  const file = await safePath(ctx.root, '.apexrest/composer/receipt.json');
  const stateFile = await safePath(ctx.root, '.apexrest-composer/state.json');
  if (!(await exists(file))) {
    if (await exists(stateFile))
      throw new Fault(
        'COMPOSITION_RECEIPT_MISSING',
        'Tracked Composer state requires its local materialization receipt.',
        5,
      );
    return null;
  }
  const receipt = JSON.parse(await readFile(file, 'utf8')) as {
    generationDigest: string;
    blueprintPath: string;
    blueprintDigest: string;
    stateDigest: string;
    lockDigest: string;
    qualification: string;
  };
  if (receipt.qualification !== 'offline-compiler')
    throw new Fault(
      'COMPOSITION_UNQUALIFIED',
      'Source-only Composer drafts cannot bind into deployment plans; replan with compiler validation.',
      5,
    );
  const state = await readDocument(ctx.root, '.apexrest-composer/state.json', stateSchema);
  const blueprintDigest = semanticDigest(
    await readDocument(ctx.root, receipt.blueprintPath, blueprintSchema),
  );
  const lock = await readDocument(ctx.root, '.apexrest-composer/lock.json', lockSchema),
    lockDigest = semanticDigest(lock);
  if (lock.catalogDigest !== (await loadCatalog(ctx.root)).digest || state.lockDigest !== lockDigest)
    throw new Fault('COMPOSITION_DRIFT', 'Catalog or tracked lock changed.', 5);
  if (
    receipt.stateDigest !== semanticDigest(state) ||
    receipt.generationDigest !== state.generationDigest ||
    receipt.blueprintDigest !== blueprintDigest ||
    receipt.lockDigest !== lockDigest
  )
    throw new Fault('COMPOSITION_DRIFT', 'Composition receipt, blueprint, state or lock changed.', 5);
  for (const owner of Object.values(state.owners))
    if (owner.mode !== 'detached')
      for (const [file, digest] of Object.entries(owner.files)) {
        const source = await bytes(ctx, ctx.config.application.sourceDir + '/' + file);
        if (!source || hash(source) !== digest)
          throw new Fault(
            'COMPOSITION_DRIFT',
            'Managed source changed after materialization; replan before deployment.',
            5,
          );
      }
  if (Object.keys(state.sharedResources ?? {}).length) {
    const root = await safePath(ctx.root, ctx.config.application.sourceDir),
      sources: Record<string, string> = {};
    for (const file of Object.keys(await inventory(root)).filter((file) => file.endsWith('.apx'))) {
      const source = await bytes(ctx, ctx.config.application.sourceDir + '/' + file);
      if (!source || !Buffer.from(source.toString('utf8')).equals(source))
        throw new Fault('COMPOSITION_DRIFT', 'Shared resource source is missing or invalid UTF-8.', 5);
      sources[file] = source.toString('utf8');
    }
    verifySharedLovs(state.sharedResources!, sources);
  }
  return {
    generationDigest: receipt.generationDigest,
    blueprintDigest,
    stateDigest: receipt.stateDigest,
    lockDigest,
    catalogDigest: (await loadCatalog(ctx.root)).digest,
    blueprintPath: receipt.blueprintPath,
  };
}

export async function assessPlan(ctx: ProjectContext, file: string, digest: string) {
  try {
    const plan = await readPlan(ctx, file, digest);
    if (plan.status !== 'materializable') return false;
    await checkPreconditions(ctx, plan);
    const pending = await journal(ctx);
    return !pending || pending.phase === 'completed';
  } catch {
    return false;
  }
}
