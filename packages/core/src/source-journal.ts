import { randomUUID } from 'node:crypto';
import { scaffoldSchema, type ScaffoldSpec } from './scaffold-spec.ts';
import { z } from 'zod';
import { relativePath, type ProjectContext } from './config.ts';
import { Fault } from './result.ts';
import { hash, canonical, inventory, publishOnce, parallelFiles } from './fs.ts';
import { safePath } from './composer/formats.ts';
import {
  bytes,
  currentHash,
  durable,
  journalEntry,
  prepareEntry,
  writeEntry,
  type Boundary,
  type WriteEntry,
} from './composer/journal-writes.ts';
import { withSourceWriter, assertReadable, assertSourceLease } from './source-lease.ts';
import { applicationManifest } from './change-manifest.ts';
import { committedView } from './preview/authoring-view.ts';
import { revisionOf } from './revision.ts';

export const sha = z.string().regex(/^[a-f0-9]{64}$/u);
const reads = z.record(relativePath, sha.nullable());
const origin = z.enum(['changeSet', 'module', 'repair', 'workers', 'scaffold']);
const shape = z.strictObject({
  version: z.literal(1),
  kind: origin,
  project: z.string(),
  root: sha,
  configuration: sha,
  profile: z.string(),
  source: z.record(relativePath, sha),
  readSet: reads,
  records: z.array(journalEntry).max(256),
  details: z.record(z.string(), z.unknown()),
  emission: scaffoldSchema.optional(),
});
export type AuthorPlan = z.infer<typeof shape>;
const active = '.apexrest/authoring/journal.json';
const frozen = (digest: string) => '.apexrest/authoring/plans/' + sha.parse(digest) + '.json';
const log = z.strictObject({
  schemaVersion: z.literal(1),
  id: z.uuid(),
  phase: z.enum(['prepared', 'writing', 'completed', 'recovery-required']),
  planDigest: sha,
  action: z.enum(['write', 'resume', 'restore']),
  records: z.array(journalEntry).max(256),
  completed: z.array(relativePath),
  observed: reads,
  revision: sha.nullable(),
});
type Log = z.infer<typeof log>;
const digest = (a: unknown) => hash(canonical(a));
const pathFor = (ctx: ProjectContext, file: string) => ctx.config.application.sourceDir + '/' + file;
function assertScope(ctx: ProjectContext, plan: AuthorPlan) {
  if (
    plan.project !== ctx.config.projectId ||
    plan.root !== hash(ctx.root) ||
    plan.configuration !== digest(ctx.config)
  )
    throw new Fault('SOURCE_DRIFT', 'Plan belongs to another project configuration.', 5, 'conflict');
  const paths = new Set<string>();
  for (const entry of plan.records) {
    const file = entry.path,
      within = file.startsWith(pathFor(ctx, '')),
      app = within ? file.slice(pathFor(ctx, '').length) : '';
    const module = ['module', 'scaffold', 'workers'].includes(plan.kind);
    const local =
      module &&
      (file === '.apexrest/scaffold.json' || /^\.apexrest\/modules\/[a-z][a-z0-9-]{0,62}\.json$/u.test(file));
    const allowed =
      within &&
      app.endsWith('.apx') &&
      (module || /^pages\/[^/]+\.apx$/u.test(app) || /^shared-components\/lovs\/[^/]+\.apx$/u.test(app));
    if (
      (!local && !allowed) ||
      file.includes('\\') ||
      file.split('/').some((s) => ['', '.', '..', '.apex', '.apex-local'].includes(s)) ||
      paths.has(file) ||
      entry.before !== (entry.preimage === null ? null : hash(entry.preimage)) ||
      entry.after !== (entry.content === null ? null : hash(entry.content)) ||
      entry.before !== plan.readSet[file] ||
      (within && (plan.source[app] ?? null) !== entry.before)
    )
      throw new Fault('AUTHOR_SCOPE_INVALID', 'Invalid planned identity or bytes: ' + file, 5);
    paths.add(file);
  }
}
export async function planWrites(
  ctx: ProjectContext,
  options: {
    kind: AuthorPlan['kind'];
    profile: string;
    source: Record<string, string>;
    readSet: Record<string, string | null>;
    writes: Record<string, string | null>;
    details: Record<string, unknown>;
    emission?: ScaffoldSpec;
  },
) {
  assertReadable(ctx.root);
  const { kind, profile, source, details } = options;
  const readSet: Record<string, string | null> = { ...options.readSet };
  const changes: Omit<WriteEntry, 'preimage'>[] = [];
  for (const file of Object.keys(options.writes).sort(
    (a, b) => Number(a.startsWith('.apexrest/')) - Number(b.startsWith('.apexrest/')) || a.localeCompare(b),
  )) {
    const content = options.writes[file]!,
      after = content === null ? null : hash(content);
    const before = file.startsWith(pathFor(ctx, ''))
      ? (source[file.slice(pathFor(ctx, '').length)] ?? null)
      : readSet[file];
    if (before === undefined || (Object.hasOwn(readSet, file) && before !== readSet[file]))
      throw new Fault('SOURCE_DRIFT', 'Missing or inconsistent preimage for ' + file, 5);
    readSet[file] = before;
    if (before !== after) changes.push({ path: file, before, after, content });
  }
  const records = await parallelFiles(changes, (entry) => prepareEntry(ctx, entry));
  const plan = shape.parse(
    JSON.parse(
      JSON.stringify({
        version: 1,
        kind,
        profile,
        source,
        project: ctx.config.projectId,
        root: hash(ctx.root),
        configuration: digest(ctx.config),
        readSet,
        records,
        details,
        ...(options.emission ? { emission: options.emission } : {}),
      }),
    ),
  );
  assertScope(ctx, plan);
  if (Buffer.byteLength(JSON.stringify(plan)) > 16 * 1024 * 1024)
    throw new Fault(
      'AUTHOR_PLAN_LIMIT',
      'Split the operation into smaller independently reviewable changes.',
      2,
    );
  await inspect(ctx, plan, 'before');
  assertReadable(ctx.root);
  return plan;
}
export function projected(ctx: ProjectContext, plan: AuthorPlan) {
  const next = { ...plan.source };
  for (const entry of plan.records) {
    if (!entry.path.startsWith(pathFor(ctx, ''))) continue;
    const file = entry.path.slice(pathFor(ctx, '').length);
    if (entry.after === null) delete next[file];
    else next[file] = entry.after;
  }
  return next;
}
export async function freezeWrites(ctx: ProjectContext, plan: AuthorPlan) {
  assertScope(ctx, plan);
  const planDigest = digest(plan),
    planFile = frozen(planDigest);
  const file = await safePath(ctx.root, planFile);
  await publishOnce(file, JSON.stringify(plan, null, 2) + '\n');
  const stored = await bytes(ctx, planFile);
  try {
    if (!stored || digest(JSON.parse(stored.toString('utf8'))) !== planDigest) throw Error('Different plan');
  } catch {
    throw new Fault('PLAN_TAMPERED', 'Stored authoring plan changed.', 5);
  }
  const diff = plan.records.map(({ path, before, after, preimage, content }) => ({
    file: path,
    before,
    after,
    removed: preimage,
    added: content,
  }));
  const manifest = await applicationManifest(ctx, plan.source, projected(ctx, plan), planDigest, true);
  return {
    kind: plan.kind,
    planFile,
    planDigest,
    profile: plan.profile,
    sourceRevision: revisionOf(plan.source),
    plannedRevision: revisionOf(projected(ctx, plan)),
    manifest: { ...manifest, readSet: plan.readSet },
    noOp: !plan.records.length,
    writeSet: plan.records.map(({ path, before, after }) => ({ path, before, after })),
    details: plan.details,
    diff,
  };
}
export async function readAuthorPlan(ctx: ProjectContext, expected: string) {
  const raw = await bytes(ctx, frozen(expected));
  if (!raw) throw new Fault('PLAN_NOT_FOUND', 'Review and freeze the authoring plan first.', 5);
  let plan: AuthorPlan;
  try {
    plan = shape.parse(JSON.parse(raw.toString('utf8')));
  } catch {
    throw new Fault('PLAN_TAMPERED', 'Invalid frozen authoring plan.', 5);
  }
  if (digest(plan) !== expected)
    throw new Fault('PLAN_TAMPERED', 'Frozen authoring bytes differ from the reviewed digest.', 5);
  assertScope(ctx, plan);
  return plan;
}
export async function inspect(ctx: ProjectContext, plan: AuthorPlan, expect: 'before' | 'after' | 'either') {
  const current = await inventory(await safePath(ctx.root, ctx.config.application.sourceDir));
  const expected = { ...plan.source },
    observed: Record<string, string | null> = {},
    entries = new Map(plan.records.map((e) => [e.path, e]));
  const inputs = await parallelFiles(Object.entries(plan.readSet), async ([file, before]) => {
    // The full inventory above just read every application file through
    // the symlink-rejecting walker. Resolve each existing path from this
    // same observation. Missing and external inputs still need a path check.
    const relative = file.startsWith(pathFor(ctx, '')) ? file.slice(pathFor(ctx, '').length) : '';
    const actual =
      relative && Object.hasOwn(current, relative) ? current[relative]! : await currentHash(ctx, file);
    return { file, before, actual };
  });
  for (const { file, before, actual } of inputs) {
    const entry = entries.get(file);
    if (
      !entry
        ? actual !== before
        : expect === 'either'
          ? actual !== before && actual !== entry.after
          : actual !== entry[expect]
    )
      throw new Fault(
        expect === 'before' ? 'SOURCE_DRIFT' : 'RECOVERY_CONFLICT',
        'Changed or unknown bytes at ' + file,
        5,
        'conflict',
        { file },
      );
    if (entry) {
      observed[file] = actual;
      if (file.startsWith(pathFor(ctx, ''))) {
        const relative = file.slice(pathFor(ctx, '').length);
        if (actual === null) delete expected[relative];
        else expected[relative] = actual;
      }
    }
  }
  if (digest(current) !== digest(expected))
    throw new Fault(
      expect === 'before' ? 'SOURCE_DRIFT' : 'RECOVERY_CONFLICT',
      'Application inventory differs from the frozen source snapshot.',
      5,
      'conflict',
    );
  return { observed, revision: revisionOf(current) };
}
async function existing(ctx: ProjectContext): Promise<Log | null> {
  const raw = await bytes(ctx, active);
  if (!raw) return null;
  try {
    const record = log.parse(JSON.parse(raw.toString('utf8')));
    const names = new Set(record.records.map((e) => e.path));
    if (
      record.completed.some((p) => !names.has(p)) ||
      new Set(record.completed).size !== record.completed.length ||
      (record.phase === 'completed' &&
        (!record.revision || record.completed.length !== record.records.length))
    )
      throw new Error();
    return record;
  } catch {
    throw new Fault('JOURNAL_CORRUPT', 'Authoring journal needs manual inspection.', 5);
  }
}
function pageScope(ctx: ProjectContext, plan: AuthorPlan) {
  const prefix = pathFor(ctx, '');
  const records = plan.records.filter((r) => r.path.startsWith(prefix));
  if (
    !records.length ||
    records.some(
      (r) => !r.before || !r.after || !/^pages\/p\d{5}[-\w]*\.apx$/u.test(r.path.slice(prefix.length)),
    )
  )
    return;
  return records.map((r) => r.path.slice(prefix.length)).sort();
}

/** Resolve one committed author result, never the whole dirty working tree. */
export async function committedPages(ctx: ProjectContext, digest: string) {
  const record = await existing(ctx);
  if (!record || record.phase !== 'completed' || record.action === 'restore' || record.planDigest !== digest)
    throw new Fault('AUTHOR_REVISION_CHANGED', 'Expected the last completed author plan on this project.', 5);
  const plan = await readAuthorPlan(ctx, digest),
    files = pageScope(ctx, plan);
  if (!files)
    throw new Fault(
      'AUTHOR_SCOPE_INVALID',
      'A page delivery requires changes to existing page files only.',
      5,
    );
  const state = await inspect(ctx, plan, 'after').catch((error: unknown) => {
    if (error instanceof Fault && error.code === 'RECOVERY_CONFLICT')
      throw new Fault(
        'SOURCE_DRIFT',
        'Sources changed since the author commit. Review a new page change set.',
        5,
        'conflict',
      );
    throw error;
  });
  if (state.revision !== record.revision)
    throw new Fault('AUTHOR_REVISION_CHANGED', 'The completed author revision changed.', 5);
  return { files, source: plan.source, revision: state.revision };
}

/** Only a completed authoring journal on the exact application revision can supply ordering hints. */
export async function currentAuthorPlan(ctx: ProjectContext, files: Record<string, string>) {
  const record = await existing(ctx);
  if (
    !record ||
    record.phase !== 'completed' ||
    record.action === 'restore' ||
    record.revision !== revisionOf(files)
  )
    return;
  const plan = await readAuthorPlan(ctx, record.planDigest);
  if (canonical(projected(ctx, plan)) !== canonical(files))
    throw new Fault('SOURCE_DRIFT', 'Completed authoring revision differs from its plan.', 5);
  return plan;
}
async function writeLog(ctx: ProjectContext, record: Log) {
  const serialized = JSON.stringify(record, null, 2) + '\n';
  await durable(ctx, active, serialized);
  return hash(serialized);
}
async function result(ctx: ProjectContext, record: Log, plan: AuthorPlan, reused = false) {
  const restore = record.action === 'restore';
  const after = projected(ctx, plan);
  const manifest = await applicationManifest(
    ctx,
    restore ? after : plan.source,
    restore ? plan.source : after,
    record.id,
  );
  if (!reused) committedView(ctx, manifest, plan.records, restore);
  return {
    status: restore ? 'restored' : plan.records.length ? 'materialized' : 'no-op',
    journalId: record.id,
    journal: active,
    planDigest: record.planDigest,
    reused,
    revision: record.revision,
    changedFiles: record.completed,
    ...(!restore && pageScope(ctx, plan) ? { ship: { authorPlan: record.planDigest } } : {}),
    observed: record.observed,
    manifest: { ...manifest, readSet: plan.readSet },
    databaseEffects: [],
    compiler: 'not-run',
    preview: 'not-run',
  };
}
async function execute(ctx: ProjectContext, plan: AuthorPlan, record: Log, options: Boundary) {
  const restore = record.action === 'restore';
  await writeLog(ctx, record);
  try {
    await options.boundary?.('prepared', active);
    record.phase = 'writing';
    let checkpoint = await writeLog(ctx, record);
    const verify = async (final = false) => {
      await assertSourceLease(ctx);
      // Compare fresh bytes with exactly what this writer durably published.
      // Fresh/recovery callers still parse and validate the entire journal.
      const persisted = await bytes(ctx, active);
      if (!persisted || hash(persisted) !== checkpoint)
        throw new Fault('LEASE_LOST', 'Active journal changed.', 5);
      const { observed, revision } = await inspect(
        ctx,
        plan,
        final ? (restore ? 'before' : 'after') : 'either',
      );
      if (digest(observed) !== digest(record.observed))
        throw new Fault('RECOVERY_CONFLICT', 'Source changed after its previous checkpoint.', 5);
      if (final) record.revision = revision;
    };
    for (const entry of restore ? [...record.records].reverse() : record.records) {
      // writeEntry runs the full check immediately before a replacement.
      // Keep the earlier check for hooks and recovery (which can skip a file).
      if (options.boundary || record.action !== 'write') await verify();
      const post = await writeEntry(ctx, entry, record.action, options, verify);
      record.observed[entry.path] = post;
      record.completed.push(entry.path);
      checkpoint = await writeLog(ctx, record);
      await options.boundary?.('checkpoint', entry.path);
    }
    await options.boundary?.('before-complete', active);
    // The final observation verifies both the durable checkpoint and the exact projected state.
    await verify(true);
    record.phase = 'completed';
    await writeLog(ctx, record);
  } catch (error) {
    const current = await existing(ctx).catch(() => null);
    if (
      current?.id === record.id &&
      current.phase !== 'completed' &&
      current.planDigest === record.planDigest &&
      digest(current.records) === digest(plan.records)
    )
      await writeLog(ctx, { ...current, phase: 'recovery-required' }).catch(() => {});
    throw new Fault(
      'RECOVERY_REQUIRED',
      'Inspect the interrupted authoring journal before an explicit resume or restore.',
      options.signal?.aborted ? 6 : 5,
      options.signal?.aborted ? 'cancelled' : 'blocked',
      {
        journal: active,
        journalId: record.id,
        planDigest: record.planDigest,
        cause: error instanceof Fault ? error.code : 'INTERRUPTED',
      },
    );
  }
  return result(ctx, record, plan);
}
export function commitWrites(
  ctx: ProjectContext,
  expected: string,
  options: Boundary & { verify?: (plan: AuthorPlan) => Promise<void> } = {},
) {
  return withSourceWriter(ctx, async () => {
    const plan = await readAuthorPlan(ctx, expected),
      previous = await existing(ctx);
    if (
      previous?.phase === 'completed' &&
      previous.planDigest === expected &&
      previous.action !== 'restore'
    ) {
      await inspect(ctx, plan, 'after');
      return result(ctx, previous, plan, true);
    }
    if ((plan.kind === 'repair' || plan.kind === 'workers') && !options.verify)
      throw new Fault('REPAIR_PROOF_INVALID', 'Recheck the compiler identity before commit.', 5);
    await options.verify?.(plan);
    const { observed } = await inspect(ctx, plan, 'before');
    if (options.signal?.aborted)
      throw new Fault('CANCELLED', 'Cancelled before journal preparation.', 6, 'cancelled');
    if (previous)
      await durable(
        ctx,
        '.apexrest/authoring/journals/' + previous.id + '.json',
        JSON.stringify(previous, null, 2) + '\n',
      );
    return execute(
      ctx,
      plan,
      {
        schemaVersion: 1,
        id: randomUUID(),
        phase: 'prepared',
        planDigest: expected,
        records: plan.records,
        action: 'write',
        completed: [],
        observed,
        revision: null,
      },
      options,
    );
  });
}
export const recoveryRequest = z.strictObject({
  version: z.literal(1),
  kind: z.literal('recover'),
  journalId: z.uuid(),
  planDigest: sha,
  action: z.enum(['resume', 'restore']),
  expectedRecoveryDigest: sha.optional(),
});
export function recoverWrites(
  ctx: ProjectContext,
  input: z.infer<typeof recoveryRequest>,
  options: Boundary = {},
) {
  return withSourceWriter(
    ctx,
    async () => {
      const record = await existing(ctx),
        plan = await readAuthorPlan(ctx, input.planDigest);
      if (
        !record ||
        record.planDigest !== input.planDigest ||
        record.id !== input.journalId ||
        digest(record.records) !== digest(plan.records)
      )
        throw new Fault('RECOVERY_CONFLICT', 'Recovery does not identify this frozen journal.', 5);
      if (record.phase === 'completed') {
        if (record.action !== input.action)
          throw new Fault('RECOVERY_NOT_REQUIRED', 'This operation has already completed.', 5);
        await inspect(ctx, plan, input.action === 'restore' ? 'before' : 'after');
        return result(ctx, record, plan, true);
      }
      const { observed, revision } = await inspect(ctx, plan, 'either');
      const review = {
        journalId: record.id,
        planDigest: record.planDigest,
        action: input.action,
        observed,
        revision,
        remaining: record.records
          .filter((e) => observed[e.path] !== e[input.action === 'resume' ? 'after' : 'before'])
          .map((e) => e.path),
      };
      const recoveryDigest = digest(review);
      if (!input.expectedRecoveryDigest) return { ...review, recoveryDigest, status: 'planned' };
      if (input.expectedRecoveryDigest !== recoveryDigest)
        throw new Fault('RECOVERY_CONFLICT', 'Recovery projection changed since review.', 5);
      return execute(
        ctx,
        plan,
        { ...record, phase: 'prepared', action: input.action, observed, completed: [], revision: null },
        options,
      );
    },
    'author',
  );
}
