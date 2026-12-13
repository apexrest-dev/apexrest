import { z } from 'zod';
import { type ProjectContext, relativePath } from './config.ts';
import { Fault } from './result.ts';
import { canonical, hash } from './fs.ts';
import { assertReadable } from './source-lease.ts';
import { type AuthorPlan, sha, readAuthorPlan, inspect, projected } from './source-journal.ts';
import { ApexLangDocument, type ComponentNode } from './edit/apexlang-edit.ts';
import { address, descendants } from './edit/address.ts';
import { processMappings, executionMapping } from './authoring-identities.ts';
import { type ApxValue, isRef, isObject, parseApexLang } from './preview/apexlang.ts';
import { recipeProfile } from './recipe-catalog.ts';
import { COMPOSER_262_PROFILE } from './composer/profiles.ts';
import { changeSetRequest } from './change-set.ts';
import { repairRequest } from './compiler-repair.ts';
import { bytes } from './composer/journal-writes.ts';

export const workerHash = (a: unknown) => hash(canonical(a));
export const workerId = z.string().regex(/^[a-z][a-z0-9-]{0,62}$/u);
const pageId = z.number().int().min(1).max(99999);
const taskShape = z.strictObject({
  id: workerId,
  pages: z.array(pageId).min(1).max(32),
  requires: z.array(workerId).max(64).default([]),
});
export const graphInput = z.strictObject({
  version: z.literal(1),
  kind: z.literal('workers'),
  planDigest: sha,
  tasks: z.array(taskShape).min(1).max(64).optional(),
});
export const runOptions = z.strictObject({
  timeoutMs: z.number().int().min(1).max(600000).default(120000),
  commit: z.boolean().default(false),
  repair: repairRequest.pick({ allow: true, passes: true, values: true }).optional(),
});
export const workerRequest = z.discriminatedUnion('action', [
  graphInput.extend({ action: z.literal('plan') }),
  graphInput.extend({
    action: z.literal('run'),
    contractDigest: sha,
    concurrency: z.number().int().min(1).max(8).default(1),
    attempts: z.number().int().min(1).max(3).default(1),
    ...runOptions.shape,
  }),
]);
export type GraphRequest = z.infer<typeof graphInput>;
export type WorkerRequest = z.infer<typeof workerRequest>;
export type RunOptions = z.infer<typeof runOptions>;
export function workerError(message: string, code = 'WORKER_SCOPE_INVALID'): never {
  throw new Fault(code, message, 5, 'conflict');
}
const pageOf = (file: string) => Number(/^pages\/p(\d{1,5})(?:-[^/]+)?\.apx$/u.exec(file)?.[1]);
const sort = (s: string[]) => [...new Set(s)].sort();
const signature = (s: unknown) => workerHash(s);
export function describePage(project: string, file: string, page: number, content: string) {
  const doc = new ApexLangDocument(content);
  if (doc.roots.length !== 1 || doc.roots[0]!.kind !== 'page' || doc.roots[0]!.key !== String(page))
    workerError('Page declaration differs from ' + file);
  const seen = new Set<string>(),
    mappings = processMappings(content, doc);
  const declarations = descendants(doc.roots).map((node) => {
    const siblings = node.parent?.children ?? doc.roots;
    if (node.key) ApexLangDocument.one(siblings, node.kind, node.key, file);
    // APEX has repeatable, nameless children (e.g. displayColumn). Their ordinal within the
    // same kind and parent is part of the frozen allocation, including anonymous ancestors.
    const positions: { level: number; ordinal: number }[] = [];
    for (let p: ComponentNode | undefined = node, level = 0; p; p = p.parent, level++) {
      const current = p;
      if (!current.key) {
        const peers = (current.parent?.children ?? doc.roots).filter(
          (n) => n.kind === current.kind && !n.key,
        );
        positions.push({ level, ordinal: peers.indexOf(current) });
      }
    }
    const identity = {
      namespace: 'apexlang' as const,
      ...address(project, file, node),
      ...(positions.length ? { positions } : {}),
    };
    const key = signature(identity);
    if (seen.has(key)) workerError('Ambiguous allocation in ' + file);
    seen.add(key);
    const report =
      node.properties.get('advanced.savedReportMappingIdentifier') ??
      node.properties.get('savedReportMappingIdentifier');
    return {
      ...identity,
      key,
      ...(report && report.value !== 'null'
        ? { savedReportMappingIdentifier: executionMapping(report.value) }
        : {}),
      ...(node.kind === 'process' && mappings.has(node.key)
        ? { executionMappingIdentifier: mappings.get(node.key)! }
        : {}),
    };
  });
  // Preserve the parsed identifier and its case. Do not compare lossy preview numbers.
  const references = new Set<string>();
  const visit = (v: ApxValue): void => {
    if (isRef(v)) references.add(v.ref);
    else if (Array.isArray(v)) v.forEach(visit);
    else if (isObject(v)) Object.values(v).forEach(visit);
  };
  const tree = parseApexLang(content, file);
  const scan = (nodes: typeof tree): void => {
    for (const node of nodes) {
      visit(node.props);
      scan(node.children);
    }
  };
  scan(tree);
  const refs = [...references].sort();
  return {
    file,
    page,
    declarations,
    references: refs,
    allocationDigest: signature(declarations),
    referenceDigest: signature(refs),
  };
}
export type PageOwnership = ReturnType<typeof describePage> & { before: string | null; after: string };
function edges(plan: AuthorPlan) {
  const pairs: [number, number][] = [];
  if (plan.kind === 'module') {
    const instances = z
      .array(z.object({ id: workerId, pages: z.array(pageId), requires: z.array(workerId) }))
      .parse(plan.details.instances);
    for (const instance of instances)
      for (const id of instance.requires) {
        const parent = instances.find((n) => n.id === id);
        if (!parent) workerError('Missing recipe dependency.');
        for (const to of instance.pages) for (const from of parent.pages) pairs.push([from, to]);
      }
  } else {
    const operations = changeSetRequest.shape.operations.parse(plan.details.operations);
    for (const op of operations)
      if ('page' in op)
        for (const id of op.after) {
          const source = operations.find((t) => t.id === id);
          if (!source) workerError('Missing change dependency.');
          if ('page' in source) pairs.push([source.page, op.page]);
        }
  }
  return pairs;
}
export async function freshBaseline(ctx: ProjectContext, plan: AuthorPlan) {
  assertReadable(ctx.root);
  await inspect(ctx, plan, 'before');
  const pinned = await recipeProfile(ctx, true);
  if (
    plan.profile !== COMPOSER_262_PROFILE ||
    pinned.profile !== plan.profile ||
    plan.configuration !== pinned.configurationDigest ||
    pinned.lockDigest !== plan.readSet[ctx.config.toolchain.lockFile]
  )
    workerError('The source profile, project or compiler lock differs. Re-plan.', 'SOURCE_DRIFT');
  assertReadable(ctx.root);
  return pinned;
}
/** Build the ownership table and its graph before writing a worker directory or invoking a host. */
export async function workerGraph(ctx: ProjectContext, input: GraphRequest) {
  const plan = await readAuthorPlan(ctx, input.planDigest);
  if (!['module', 'changeSet'].includes(plan.kind) || (plan.kind === 'module' && !plan.emission))
    workerError('Freeze a new module or change set plan with exact emission inputs.');
  const pin = await freshBaseline(ctx, plan);
  const prefix = ctx.config.application.sourceDir + '/';
  const pages = new Map<number, PageOwnership>(),
    assigned = new Map<number, string>();
  const shared: { file: string; before: string | null; after: string | null; owner: 'coordinator' }[] = [];
  for (const record of plan.records) {
    const relative = record.path.startsWith(prefix) ? record.path.slice(prefix.length) : '';
    const page = pageOf(relative);
    if (!page) {
      shared.push({ file: record.path, before: record.before, after: record.after, owner: 'coordinator' });
      continue;
    }
    if (!record.content || !record.after || pages.has(page))
      workerError('Invalid or overlapping page ' + page);
    pages.set(page, {
      ...describePage(plan.project, record.path, page, record.content),
      before: record.before,
      after: record.after,
    });
  }
  const all = projected(ctx, plan),
    mapped = new Map<string, string>(),
    activePages = new Set<number>();
  for (const [file, sha] of Object.entries(all).filter(([f]) => /^pages\/[^/]+\.apx$/u.test(f))) {
    const n = pageOf(file);
    if (!Number.isSafeInteger(n) || activePages.has(n))
      workerError('Unrecognized or duplicate page file ' + file);
    activePages.add(n);
    const entry = plan.records.find((e) => e.path === prefix + file);
    const content = entry?.content ?? (await bytes(ctx, prefix + file))?.toString('utf8');
    if (!content || hash(content) !== sha) workerError('Stale page ' + file, 'SOURCE_DRIFT');
    if (
      !content.includes('executionMappingIdentifier') &&
      !entry?.preimage?.includes('executionMappingIdentifier')
    )
      continue;
    const previous = entry?.preimage ? processMappings(entry.preimage) : new Map<string, string>();
    const declared = processMappings(content);
    for (const [name, value] of previous)
      if (declared.get(name) !== value)
        workerError('Existing execution mapping changed: ' + file + '/' + name);
    for (const [name, value] of declared) {
      if (mapped.has(value))
        workerError(
          'Duplicate execution mapping ' + value + ' in ' + file + ' and ' + mapped.get(value),
          'ALLOCATION_CONFLICT',
        );
      mapped.set(value, file + '/' + name);
    }
  }
  const tasks = (
    input.tasks ?? [...pages.keys()].map((page) => ({ id: 'page-' + page, pages: [page], requires: [] }))
  )
    .map((t) => ({ ...t, pages: [...t.pages].sort((a, b) => a - b), requires: [...t.requires] }))
    .sort((a, b) => a.id.localeCompare(b.id));
  if (!tasks.length || tasks.length > 64) workerError('Use 1 to 64 independent page tasks.');
  const byId = new Map(tasks.map((t) => [t.id, t]));
  if (byId.size !== tasks.length || byId.has('coordinator'))
    workerError('Duplicate task or reserved coordinator ID.');
  for (const task of tasks)
    for (const page of task.pages) {
      if (!pages.has(page) || assigned.has(page))
        workerError('Unknown page or shared output ownership for page ' + page);
      assigned.set(page, task.id);
    }
  if (assigned.size !== pages.size) workerError('Every changed page needs exactly one owner.');
  for (const [a, b] of edges(plan)) {
    const source = assigned.get(a),
      target = assigned.get(b);
    if (source && target && source !== target) byId.get(target)!.requires.push(source);
  }
  const done = new Set<string>(),
    visiting = new Set<string>();
  const visit = (id: string): void => {
    if (done.has(id)) return;
    const current = byId.get(id);
    if (!current || visiting.has(id))
      workerError('Missing or cyclic task dependency: ' + id, 'WORKER_DAG_INVALID');
    visiting.add(id);
    current.requires = sort(current.requires);
    current.requires.forEach(visit);
    visiting.delete(id);
    done.add(id);
  };
  for (const task of tasks) visit(task.id);
  const scope = {
    version: 1 as const,
    project: plan.project,
    kind: plan.kind,
    planDigest: input.planDigest,
    sourceRevision: signature(plan.source),
    effectiveRevision: signature(all),
    profile: plan.profile,
    toolchain: pin,
    readSet: {
      ...Object.fromEntries(Object.entries(plan.source).map(([k, v]) => [prefix + k, v])),
      ...plan.readSet,
    },
    shared,
    completion: 'exact-allocated-files-and-no-errors' as const,
    tasks: tasks.map((t) => ({ id: t.id, requires: t.requires, outputs: t.pages.map((n) => pages.get(n)!) })),
  };
  await freshBaseline(ctx, plan);
  return { scope, plan, contractDigest: signature(scope) };
}
export type WorkerGraph = Awaited<ReturnType<typeof workerGraph>>;
export type WorkTask = WorkerGraph['scope']['tasks'][number];
export const outputSchema = z.strictObject({
  version: z.literal(1),
  task: workerId,
  contractDigest: sha,
  sourceRevision: sha,
  profile: z.string(),
  planDigest: sha,
  files: z
    .array(
      z.strictObject({
        file: relativePath,
        content: z.string().max(8 * 1024 * 1024),
        digest: sha,
        allocationDigest: sha,
        referenceDigest: sha,
      }),
    )
    .min(1)
    .max(32),
  diagnostics: z
    .array(
      z.strictObject({
        code: z.string().regex(/^[A-Z0-9_]{1,100}$/u),
        severity: z.enum(['warning', 'error']),
      }),
    )
    .max(32),
});
export type WorkerOutput = z.infer<typeof outputSchema>;
export function verifyWorkerOutput(graph: WorkerGraph, task: WorkTask, raw: unknown) {
  const out = outputSchema.safeParse(raw);
  if (!out.success) workerError('Invalid worker output.', 'WORKER_OUTPUT_INVALID');
  const result = out.data;
  if (
    result.task !== task.id ||
    result.contractDigest !== graph.contractDigest ||
    result.planDigest !== graph.scope.planDigest ||
    result.profile !== graph.scope.profile ||
    result.sourceRevision !== graph.scope.sourceRevision ||
    result.diagnostics.some((d) => d.severity === 'error') ||
    result.files.length !== task.outputs.length
  )
    workerError('Worker scope or completion mismatch.', 'WORKER_OUTPUT_INVALID');
  const seen = new Set<string>();
  for (const supplied of result.files) {
    const expected = task.outputs.find((o) => o.file === supplied.file);
    if (
      !expected ||
      seen.has(supplied.file) ||
      supplied.digest !== expected.after ||
      hash(supplied.content) !== expected.after ||
      supplied.allocationDigest !== expected.allocationDigest ||
      supplied.referenceDigest !== expected.referenceDigest
    )
      workerError('Foreign, incomplete or changed output for ' + task.id, 'WORKER_OUTPUT_INVALID');
    const actual = describePage(graph.scope.project, supplied.file, expected.page, supplied.content);
    if (
      actual.allocationDigest !== expected.allocationDigest ||
      actual.referenceDigest !== expected.referenceDigest
    )
      workerError('Worker changed allocated identities or references.', 'WORKER_OUTPUT_INVALID');
    seen.add(supplied.file);
  }
  return { ...result, files: result.files.sort((a, b) => a.file.localeCompare(b.file)) };
}
