import { z } from 'zod';
import { type ProjectContext, parse } from './config.ts';
import { inventory, canonical, hash } from './fs.ts';
import { revisionOf } from './revision.ts';
import { recipeProfile } from './recipe-catalog.ts';
import { Fault } from './result.ts';
import { safePath } from './composer/formats.ts';
import { bytes, currentHash } from './composer/journal-writes.ts';
import { scaffoldSchema } from './scaffold-spec.ts';
import { schemas } from './operations.ts';
import { assertReadable } from './source-lease.ts';
import { freezeWrites, planWrites, sha } from './source-journal.ts';

import { behaviorSpec, behaviorContext } from './edit/behavior-create.ts';
import { changeEdges, pageWork, renderPageGroups, checkAuthorSignal } from './page-authoring.ts';
import { renderChanges } from './page-transforms.ts';
const id = z.string().regex(/^[a-z][a-z0-9-]{0,62}$/u);
const ref = (kind: 'item' | 'lov' | 'region') =>
  z.union([z.string().min(1).max(255), z.strictObject({ handle: id, kind: z.literal(kind) })]);
export type Ref = z.infer<ReturnType<typeof ref>>;
const common = { id, after: z.array(id).max(32).default([]) };
const onPage = { ...common, page: z.number().int().min(1).max(99999), expectedDigest: sha.optional() };
const page = scaffoldSchema.shape.pages.element;
const newItem = page.shape.items.unwrap().element;
const action = z.discriminatedUnion('op', [
  z.strictObject({ ...onPage, op: z.literal('behavior'), spec: behaviorSpec }),
  z.strictObject({
    ...common,
    op: z.literal('staticLov'),
    identity: id,
    name: z.string().regex(/^[A-Z][A-Z0-9_]{0,90}$/u),
    values: z.array(z.string().min(1).max(128)).min(1).max(100),
  }),
  z.strictObject({ ...onPage, op: z.literal('item'), item: newItem.extend({ region: ref('region') }) }),
  z.strictObject({ ...onPage, op: z.literal('region'), region: page.shape.regions.element }),
  z.strictObject({
    ...onPage,
    op: z.literal('bind'),
    item: ref('item'),
    lov: ref('lov'),
    expectedLovDigest: sha.optional(),
    displayExtraValues: z.boolean().optional(),
    nullValue: z
      .union([
        z.literal(false),
        z.strictObject({ display: z.string().max(255), return: z.string().max(255).optional() }),
      ])
      .optional(),
  }),
  z.strictObject({
    ...onPage,
    op: z.literal('refresh'),
    items: z.array(ref('item')).min(1).max(30),
    regions: z.array(ref('region')).min(1).max(30),
  }),
  z.strictObject({
    ...onPage,
    op: z.literal('edit'),
    operation: schemas['project.edit'].shape.operations.element,
  }),
]);
export type Action = z.infer<typeof action>;
export const changeSetRequest = z.strictObject({
  version: z.literal(1),
  kind: z.literal('changeSet'),
  profile: z.string(),
  sourceRevision: sha,
  operations: z.array(action).min(1).max(50),
  pageConcurrency: z.number().int().min(1).max(8).optional(),
});
type ChangeSet = z.infer<typeof changeSetRequest>;
export async function authorSnapshot(ctx: ProjectContext) {
  assertReadable(ctx.root);
  const profile = await recipeProfile(ctx),
    source = await inventory(await safePath(ctx.root, ctx.config.application.sourceDir));
  const readSet: Record<string, string | null> = {
    'apexrest.json': await currentHash(ctx, 'apexrest.json'),
    [ctx.config.toolchain.lockFile]: profile.lockDigest,
  };
  assertReadable(ctx.root);
  return {
    profile: profile.profile,
    release: profile.release,
    sourceRevision: revisionOf(source),
    source,
    readSet,
  };
}
function references(op: Action): Ref[] {
  switch (op.op) {
    case 'bind':
      return [op.item, op.lov];
    case 'refresh':
      return [...op.items, ...op.regions];
    case 'item':
      return [op.item.region];
    default:
      return [];
  }
}
function ordered(ops: Action[]) {
  const byId = new Map(ops.map((o) => [o.id, o]));
  if (byId.size !== ops.length) throw new Fault('CHANGESET_DUPLICATE', 'Operation IDs must be unique.', 2);
  const order: Action[] = [],
    visiting = new Set<string>(),
    done = new Set<string>();
  const visit = (key: string) => {
    if (done.has(key)) return;
    const op = byId.get(key);
    if (!op) throw new Fault('CHANGESET_REFERENCE', 'Unknown operation ' + key, 2);
    if (visiting.has(key)) throw new Fault('CHANGESET_CYCLE', 'Cyclic dependency at ' + key, 2);
    visiting.add(key);
    const deps = [...op.after];
    for (const arg of references(op)) {
      if (typeof arg === 'string') continue;
      const target = byId.get(arg.handle);
      if (
        !target ||
        target.op !== (arg.kind === 'lov' ? 'staticLov' : arg.kind) ||
        ('page' in target && 'page' in op && target.page !== op.page)
      )
        throw new Fault(
          'CHANGESET_REFERENCE',
          'Unresolved, wrong-kind or cross-page handle ' + arg.handle,
          2,
        );
      deps.push(arg.handle);
    }
    for (const dependency of [...new Set(deps)].sort()) visit(dependency);
    visiting.delete(key);
    done.add(key);
    order.push(op);
  };
  for (const key of [...byId.keys()].sort()) visit(key);
  return order;
}

async function buildChangeSet(ctx: ProjectContext, request: ChangeSet, signal?: AbortSignal) {
  checkAuthorSignal(signal);
  const started = performance.now();
  const snapshot = await authorSnapshot(ctx),
    { source, profile, readSet } = snapshot;
  if (snapshot.release !== '26.2' || request.profile !== profile)
    throw new Fault('RECIPE_PROFILE_MISMATCH', 'This change set requires the pinned 26.2 source profile.', 5);
  if (request.sourceRevision !== snapshot.sourceRevision)
    throw new Fault('SOURCE_DRIFT', 'The source revision has changed.', 5, 'conflict');
  const order = ordered(request.operations),
    prefix = ctx.config.application.sourceDir + '/';

  const { pages, groups, reason } = pageWork(order, request.pageConcurrency ?? 4);
  const input = {
    project: ctx.config.projectId,
    prefix,
    source,
    order,
    ...(order.some((op) => op.op === 'behavior') ? { behavior: behaviorContext(ctx, profile) } : {}),
  };
  const read = async (file: string) => {
    const original = await bytes(ctx, file);
    if (
      !original ||
      hash(original) !== source[file.slice(prefix.length)] ||
      !Buffer.from(original.toString('utf8')).equals(original)
    )
      throw new Fault('SOURCE_DRIFT', 'Expected the exact UTF-8 snapshot of ' + file, 5);
    return original.toString('utf8');
  };
  const { rendered, timings } =
    groups.length > 1
      ? await renderPageGroups(input, groups, read, signal)
      : { rendered: [await renderChanges(input, read)], timings: [] };
  checkAuthorSignal(signal);
  const writes: Record<string, string> = {},
    handles: Record<string, string> = {};
  for (const part of rendered) {
    for (const [file, text] of Object.entries(part.writes)) {
      if (Object.hasOwn(writes, file))
        throw new Fault('TRANSFORM_CONFLICT', 'More than one owner for ' + file, 5);
      writes[file] = text;
    }
    Object.assign(readSet, part.readSet);
    Object.assign(handles, part.handles);
  }
  // Restore topological order, independent of partitioning, timing or worker count.
  const positions = new Map(order.map((op, i) => [op.id, i + (op.op === 'refresh' ? order.length : 0)]));
  const allocations = rendered
    .flatMap((p) => p.allocations)
    .sort((a, b) => positions.get(a.operation)! - positions.get(b.operation)!)
    .map((a) => a.allocation);
  const results = new Map(rendered.flatMap((p) => p.operationResults).map((r) => [r.id, r]));
  const plan = await planWrites(ctx, {
    kind: 'changeSet',
    profile,
    source,
    readSet,
    writes,
    details: {
      operations: order,
      results: order.map((op) => results.get(op.id)!),
      allocations,
      handles,
      affectedPages: pages,
      pageDependencies: changeEdges(order),
    },
  });
  return {
    plan,
    execution: {
      strategy: groups.length > 1 ? 'worker-threads' : 'coordinator',
      reason,
      groups,
      timings,
      elapsedMs: performance.now() - started,
    },
  };
}
/** Called inside existing worker assignments. Do not start nested pools. */
export async function planChangeSet(ctx: ProjectContext, request: ChangeSet) {
  return (await buildChangeSet(ctx, { ...request, pageConcurrency: 1 })).plan;
}
export async function changeSet(ctx: ProjectContext, raw: unknown, signal?: AbortSignal) {
  const { plan, execution } = await buildChangeSet(ctx, parse(changeSetRequest, raw), signal);
  checkAuthorSignal(signal);
  return { ...(await freezeWrites(ctx, plan)), execution };
}
