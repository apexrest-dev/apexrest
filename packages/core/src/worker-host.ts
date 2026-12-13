import path from 'node:path';
import { mkdir, mkdtemp, cp, rm, readFile } from 'node:fs/promises';
import { z } from 'zod';
import { type ProjectContext, relativePath, parse } from './config.ts';
import { Fault } from './result.ts';
import { addressSchema } from './edit/address.ts';
import { canonical, hash, inventory, withoutPreviewState, atomicWrite } from './fs.ts';
import { safePath } from './composer/formats.ts';
import { bytes, currentHash } from './composer/journal-writes.ts';
import { sha } from './source-journal.ts';
import { assertReadable } from './source-lease.ts';
import { authorSnapshot, changeSetRequest, planChangeSet } from './change-set.ts';
import { processMappings } from './authoring-identities.ts';
import { standalonePage, scaffoldSchema } from './scaffold.ts';
import { renderPageBody } from './scaffold-renderer.ts';
import { recipeProfile } from './recipe-catalog.ts';
import { COMPOSER_262_PROFILE } from './composer/profiles.ts';
import {
  workerId,
  workerError,
  workerHash,
  outputSchema,
  describePage,
  type WorkerGraph,
  type WorkTask,
} from './worker-contract.ts';

const decimal = z.string().regex(/^[1-9]\d{0,37}$/u);
const allocated = addressSchema.extend({
  namespace: z.literal('apexlang'),
  key: sha,
  positions: z
    .array(z.strictObject({ level: z.number().int().nonnegative(), ordinal: z.number().int().nonnegative() }))
    .optional(),
  executionMappingIdentifier: decimal.optional(),
  savedReportMappingIdentifier: decimal.optional(),
});
const assigned = z.strictObject({
  file: relativePath,
  page: z.number().int().min(1).max(99999),
  before: sha.nullable(),
  after: sha,
  declarations: z.array(allocated).min(1),
  references: z.array(z.string()),
  allocationDigest: sha,
  referenceDigest: sha,
});
const instructions = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('module'),
    pages: scaffoldSchema.shape.pages,
    shells: z.record(relativePath, z.string()),
  }),
  z.strictObject({ kind: z.literal('changeSet'), operations: changeSetRequest.shape.operations }),
]);
// This is an offline source contract. Never send a compiler, connection, absolute path or deploy grant.
export const packetSchema = z.strictObject({
  version: z.literal(1),
  task: workerId,
  contractDigest: sha,
  sourceRevision: sha,
  profile: z.literal(COMPOSER_262_PROFILE),
  planDigest: sha,
  project: z.string(),
  requires: z.array(workerId),
  toolchain: z.strictObject({
    profile: z.string(),
    release: z.string(),
    mmd: z.string(),
    sqlcl: z.string(),
    lockDigest: sha,
    configurationDigest: sha,
  }),
  readSet: z.record(relativePath, sha.nullable()),
  outputs: z.array(assigned).min(1).max(32),
  shared: z.array(
    z.strictObject({
      file: relativePath,
      before: sha.nullable(),
      after: sha.nullable(),
      owner: z.literal('coordinator'),
    }),
  ),
  completion: z.literal('exact-allocated-files-and-no-errors'),
  instructions,
});
export type Packet = z.infer<typeof packetSchema>;
function materialize(graph: WorkerGraph, task: WorkTask) {
  const { plan } = graph,
    pages = new Set(task.outputs.map((o) => o.page));
  if (plan.kind === 'module') {
    const state = plan.records.find((e) => e.path === '.apexrest/scaffold.json')?.content;
    const all = state
      ? z.object({ shells: z.record(relativePath, z.string()) }).parse(JSON.parse(state)).shells
      : {};
    const shells = Object.fromEntries(
      Object.entries(all).filter(([file]) => task.outputs.some((o) => o.file.endsWith('/' + file))),
    );
    return { kind: 'module', pages: plan.emission!.pages.filter((p) => pages.has(p.id)), shells };
  }
  const ops = changeSetRequest.shape.operations
    .parse(plan.details.operations)
    .filter((o) => !('page' in o) || pages.has(o.page));
  const ids = new Set(ops.map((o) => o.id));
  return {
    kind: 'changeSet',
    operations: ops.map((o) => ({ ...o, after: o.after.filter((id) => ids.has(id)) })),
  };
}
export function packet(graph: WorkerGraph, task: WorkTask) {
  const { scope } = graph;
  return parse(packetSchema, {
    version: 1,
    task: task.id,
    requires: task.requires,
    outputs: task.outputs,
    project: scope.project,
    contractDigest: graph.contractDigest,
    sourceRevision: scope.sourceRevision,
    planDigest: scope.planDigest,
    toolchain: scope.toolchain,
    profile: scope.profile,
    readSet: scope.readSet,
    shared: scope.shared,
    completion: scope.completion,
    instructions: materialize(graph, task),
  });
}
export function checkWorkers(signal: AbortSignal) {
  if (signal.aborted)
    throw new Fault(
      signal.reason?.name === 'TimeoutError' ? 'WORKER_TIMEOUT' : 'CANCELLED',
      'Worker operation interrupted.',
      6,
      'cancelled',
    );
}
export async function staging<T>(ctx: ProjectContext, run: (dir: string) => Promise<T>) {
  const base = await safePath(ctx.root, '.apexrest/authoring/staging');
  await mkdir(base, { recursive: true, mode: 0o700 });
  const dir = await mkdtemp(path.join(base, 'workers-'));
  try {
    return await run(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
export async function assertTree(dir: string, digest: string) {
  if (workerHash(await inventory(dir)) !== digest)
    workerError('Frozen application snapshot changed.', 'SOURCE_DRIFT');
}
export async function copySource(ctx: ProjectContext, target: string, digest: string) {
  const src = await safePath(ctx.root, ctx.config.application.sourceDir);
  await cp(src, target, {
    recursive: true,
    errorOnExist: true,
    force: false,
    filter: withoutPreviewState(src),
  });
  await assertTree(target, digest);
}
async function confirm(ctx: ProjectContext, p: Packet) {
  assertReadable(ctx.root);
  const pin = await recipeProfile(ctx, true);
  if (
    ctx.config.projectId !== p.project ||
    canonical(pin) !== canonical(p.toolchain) ||
    pin.profile !== p.profile
  )
    workerError('Worker profile or project changed.', 'SOURCE_DRIFT');
  const snap = await authorSnapshot(ctx),
    prefix = ctx.config.application.sourceDir + '/';
  if (
    snap.sourceRevision !== p.sourceRevision ||
    Object.entries(snap.source).some(([k, v]) => p.readSet[prefix + k] !== v)
  )
    workerError('Worker source snapshot is stale.', 'SOURCE_DRIFT');
  for (const [file, before] of Object.entries(p.readSet)) {
    if (file.startsWith(prefix)) {
      if ((snap.source[file.slice(prefix.length)] ?? null) !== before)
        workerError('Stale page input.', 'SOURCE_DRIFT');
    } else if ((await currentHash(ctx, file)) !== before)
      workerError('Worker dependency changed.', 'SOURCE_DRIFT');
  }
  for (const o of p.outputs) {
    if (
      !o.file.startsWith(prefix + 'pages/') ||
      o.file !== prefix + path.posix.normalize(o.file.slice(prefix.length)) ||
      o.before !== p.readSet[o.file] ||
      workerHash(o.declarations) !== o.allocationDigest ||
      workerHash(o.references) !== o.referenceDigest
    )
      workerError('Invalid allocated input.', 'WORKER_SCOPE_INVALID');
  }
  assertReadable(ctx.root);
}
async function render(ctx: ProjectContext, p: Packet) {
  const i = p.instructions;
  if (i.kind === 'changeSet') {
    const local = await planChangeSet(ctx, {
      ...i,
      version: 1,
      profile: p.profile,
      sourceRevision: p.sourceRevision,
    });
    const pages = new Map<string, string>();
    for (const entry of local.records) {
      if (entry.content !== null && p.outputs.some((o) => o.file === entry.path))
        pages.set(entry.path, entry.content);
      else if (!p.shared.some((s) => s.file === entry.path && s.after === entry.after))
        workerError('Undeclared generated file.');
    }
    return pages;
  }
  const pages = new Map<string, string>();
  for (const o of p.outputs) {
    const page = i.pages.find((s) => s.id === o.page),
      file = o.file.slice(ctx.config.application.sourceDir.length + 1);
    if (!page) workerError('Missing page instructions.');
    const mappings = o.before
      ? processMappings(await readFile(await safePath(ctx.root, o.file), 'utf8'))
      : new Map<string, string>();
    const body = renderPageBody(page, '26.2', { mappings }),
      shell = i.shells[file],
      pos = shell?.lastIndexOf(')') ?? -1;
    pages.set(
      o.file,
      shell ? shell.slice(0, pos) + body + '\n' + shell.slice(pos) : standalonePage(page, file, body),
    );
  }
  return pages;
}
/** Only the supplied private project copy is visible to deterministic generators. */
export async function renderPacket(ctx: ProjectContext, raw: unknown, digest: string, signal: AbortSignal) {
  const p = parse(packetSchema, raw);
  if (workerHash(p) !== digest) workerError('Assignment digest mismatch.', 'WORKER_OUTPUT_INVALID');
  checkWorkers(signal);
  await confirm(ctx, p);
  return staging(ctx, async (root) => {
    checkWorkers(signal);
    const local = { ...ctx, root },
      source = path.join(root, ctx.config.application.sourceDir);
    await copySource(ctx, source, p.sourceRevision);
    for (const file of ['apexrest.json', ctx.config.toolchain.lockFile]) {
      const content = await bytes(ctx, file);
      if (!content || hash(content) !== p.readSet[file]) workerError('Definition changed.', 'SOURCE_DRIFT');
      await atomicWrite(await safePath(root, file), content.toString('utf8'));
    }
    checkWorkers(signal);
    const emitted = await render(local, p);
    const files = p.outputs.map((o) => {
      const content = emitted.get(o.file);
      if (!content || hash(content) !== o.after)
        workerError('Unexpected emitted bytes for ' + o.file, 'WORKER_OUTPUT_INVALID');
      const actual = describePage(p.project, o.file, o.page, content);
      if (actual.allocationDigest !== o.allocationDigest || actual.referenceDigest !== o.referenceDigest)
        workerError('Emitted declaration or reference outside assigned scope.', 'WORKER_OUTPUT_INVALID');
      return {
        file: o.file,
        content,
        digest: o.after,
        allocationDigest: o.allocationDigest,
        referenceDigest: o.referenceDigest,
      };
    });
    await assertTree(source, p.sourceRevision);
    await confirm(ctx, p);
    checkWorkers(signal);
    return parse(outputSchema, {
      version: 1,
      task: p.task,
      profile: p.profile,
      sourceRevision: p.sourceRevision,
      contractDigest: p.contractDigest,
      planDigest: p.planDigest,
      files,
      diagnostics: [],
    });
  });
}
