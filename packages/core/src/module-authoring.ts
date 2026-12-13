import { z } from 'zod';
import { canonical, hash } from './fs.ts';
import { type ProjectContext } from './config.ts';
import { Fault } from './result.ts';
import { authorSnapshot } from './change-set.ts';
import { runRecipe } from './recipes.ts';
import { loadEntity } from './entities.ts';
import { prepareScaffold } from './scaffold.ts';
import { scaffoldSchema, type ScaffoldPage } from './scaffold-spec.ts';
import { planRecipeAllocations, resolveScaffoldLovs } from './recipe-catalog.ts';
import { taskPageDependencies } from './page-groups.ts';
import { planWrites, freezeWrites, sha } from './source-journal.ts';
import { bytes } from './composer/journal-writes.ts';

const id = z.string().regex(/^[a-z][a-z0-9-]{0,62}$/u);
const instance = z.strictObject({
  id,
  requires: z.array(id).max(16).default([]),
  request: z.record(z.string(), z.unknown()),
});
export const moduleRequest = z.strictObject({
  version: z.literal(1),
  kind: z.literal('module'),
  instance: id,
  profile: z.string(),
  sourceRevision: sha,
  entities: z
    .array(z.strictObject({ id, digest: sha }))
    .min(1)
    .max(32),
  recipes: z.array(instance).min(1).max(16),
  navigation: z.strictObject({ root: id, members: z.array(id).min(1).max(15) }).optional(),
  links: z
    .array(z.strictObject({ id, from: id, to: id, label: z.string().min(1).max(240), region: id }))
    .max(32)
    .default([]),
});
type Module = z.infer<typeof moduleRequest>;
function graph(input: Module) {
  const recipes = new Map(input.recipes.map((r) => [r.id, r]));
  if (recipes.size !== input.recipes.length)
    throw new Fault('MODULE_DUPLICATE', 'Duplicate recipe instance.', 2);
  const order: string[] = [],
    active = new Set<string>();
  const visit = (key: string) => {
    if (order.includes(key)) return;
    const node = recipes.get(key);
    if (!node || active.has(key))
      throw new Fault('MODULE_DEPENDENCY', 'Missing or cyclic instance dependency ' + key, 2);
    active.add(key);
    for (const parent of [...node.requires].sort()) visit(parent);
    active.delete(key);
    order.push(key);
  };
  for (const key of [...recipes.keys()].sort()) visit(key);
  return order.map((key) => recipes.get(key)!);
}
const fingerprint = (value: unknown) => hash(canonical(value));
export async function planModule(ctx: ProjectContext, input: Module, env?: string) {
  const snap = await authorSnapshot(ctx);
  if (
    snap.sourceRevision !== input.sourceRevision ||
    snap.profile !== input.profile ||
    snap.release !== '26.2'
  )
    throw new Fault('SOURCE_DRIFT', 'Use the matching pinned 26.2 snapshot for this module.', 5, 'conflict');
  const ordered = graph(input),
    readSet = { ...snap.readSet },
    expected = new Map(input.entities.map((e) => [e.id, e.digest]));
  if (expected.size !== input.entities.length)
    throw new Fault('MODULE_DUPLICATE', 'Duplicate entity binding.', 2);
  const issues: { instance: string; code: string; message: string }[] = [];
  const problem = (instance: string, error: unknown) => {
    if (!(error instanceof Fault)) throw error;
    issues.push({ instance, code: error.code, message: error.message });
  };
  const reject = () => {
    if (issues.length)
      throw new Fault('MODULE_BLOCKED', 'Resolve the module dependencies before writing.', 5, 'blocked', {
        issues,
      });
  };
  for (const [id, digest] of expected) {
    try {
      const loaded = await loadEntity(ctx, id);
      if (loaded.digest !== digest) throw new Fault('TRANSFORM_CONFLICT', id + ' changed after review.', 5);
      if (loaded.diagnostics.length)
        throw new Fault('ENTITY_INVALID', loaded.diagnostics.map((d) => d.message).join(', '), 2);
      readSet[loaded.file] = loaded.fileDigest;
      for (const dependency of loaded.dependencies) {
        if (expected.get(dependency.entity) !== dependency.digest)
          throw new Fault(
            'MODULE_DEPENDENCY',
            'Review and pin ' + dependency.entity + ' for ' + dependency.relationship,
            2,
          );
        readSet[dependency.file] = dependency.fileDigest;
      }
    } catch (error) {
      problem(id, error);
    }
  }
  const pages: ScaffoldPage[] = [],
    initial = new Map<string, ScaffoldPage>(),
    claimed = new Set<number>();
  const instances = [];
  for (const node of ordered) {
    try {
      const r = node.request;
      if (
        typeof r.entity !== 'string' ||
        !expected.has(r.entity) ||
        (r.entityDigest && r.entityDigest !== expected.get(r.entity)) ||
        (Array.isArray(r.layers) &&
          r.layers.some(
            (layer) =>
              !layer ||
              typeof layer.entity !== 'string' ||
              !expected.has(layer.entity) ||
              expected.get(layer.entity) !== layer.digest,
          )) ||
        (r.detail &&
          (!expected.has(String(r.detail)) ||
            (r.detailDigest && r.detailDigest !== expected.get(String(r.detail)))))
      )
        throw new Fault('MODULE_DEPENDENCY', 'Every referenced entity must match a reviewed digest.', 2);
      if (r.instance !== undefined && r.instance !== node.id)
        throw new Fault('MODULE_DEPENDENCY', 'Recipe and module instance IDs disagree.', 2);
      const request = {
        ...r,
        entityDigest: expected.get(r.entity),
        ...(r.detail ? { detailDigest: expected.get(String(r.detail)) } : {}),
        ...(['report-form', 'filtered-dashboard'].includes(String(r.recipe)) ? {} : { instance: node.id }),
      };
      const expanded = await runRecipe(ctx, { request, env, dryRun: true });
      const primary = expanded.spec.pages[0]!;
      if (
        expanded.profile.profile !== snap.profile ||
        expanded.allocations.sourceDigest !== snap.sourceRevision
      )
        throw new Fault('SOURCE_DRIFT', 'Application changed during module planning.', 5);
      for (const [file, digest] of Object.entries(expanded.readSet)) {
        if (Object.hasOwn(readSet, file) && readSet[file] !== digest)
          throw new Fault('SOURCE_DRIFT', 'Inconsistent module dependency ' + file, 5);
        if (typeof digest !== 'string')
          throw new Fault('SOURCE_DRIFT', 'Missing dependency digest ' + file, 5);
        readSet[file] = digest;
      }
      for (const page of expanded.spec.pages) {
        if (claimed.has(page.id))
          throw new Fault('ALLOCATION_CONFLICT', 'Two instances claim page ' + page.id, 5);
        claimed.add(page.id);
        pages.push(page);
      }
      initial.set(node.id, primary);
      instances.push({
        id: node.id,
        requires: node.requires,
        descriptor: expanded.descriptor,
        binding: expanded.binding,
        pages: expanded.spec.pages.map((p) => p.id),
        requestDigest: fingerprint(request),
      });
    } catch (error) {
      problem(node.id, error);
    }
  }
  if (input.navigation) {
    const { root, members } = input.navigation,
      parent = initial.get(root);
    if (!parent || new Set(members).size !== members.length || members.includes(root))
      problem(
        root,
        new Fault('MODULE_NAVIGATION', 'Navigation needs one primary page and unique children.', 2),
      );
    else
      for (const child of members) {
        const page = initial.get(child);
        if (!page) problem(child, new Fault('MODULE_NAVIGATION', 'Unknown navigation member.', 2));
        else page.navigationParent = 'scaffold-p' + parent.id;
      }
  }
  const links = new Set<string>();
  for (const link of input.links) {
    const from = initial.get(link.from),
      to = initial.get(link.to);
    if (
      !from ||
      !to ||
      from === to ||
      !from.regions.some((r) => r.id === link.region) ||
      links.has(link.id)
    ) {
      problem(
        link.id,
        new Fault(
          'MODULE_LINK',
          'Each explicit link needs a unique ID, existing source region and two distinct instances.',
          2,
        ),
      );
      continue;
    }
    links.add(link.id);
    (from.buttons ??= []).push({
      id: link.id,
      label: link.label,
      region: link.region,
      action: 'redirectToPage',
      target: { page: to.id, clearCache: [to.id] },
      ...(to.authorizationScheme ? { authorizationScheme: to.authorizationScheme } : {}),
    });
  }
  reject();
  const parsed = scaffoldSchema.safeParse({ pages });
  if (!parsed.success)
    throw new Fault('MODULE_BLOCKED', 'Combined scaffold has unsupported input.', 2, 'blocked', {
      issues: parsed.error.issues.slice(0, 20),
    });
  const { spec, dependencies } = await resolveScaffoldLovs(ctx, parsed.data);
  const allocations = await planRecipeAllocations(ctx, spec);
  const prepared = await prepareScaffold(ctx, spec, input.instance);
  if (
    fingerprint(prepared.before) !== snap.sourceRevision ||
    allocations.sourceDigest !== snap.sourceRevision
  )
    throw new Fault('SOURCE_DRIFT', 'Snapshot changed before emission.', 5);
  const moduleFile = '.apexrest/modules/' + input.instance + '.json',
    previous = await bytes(ctx, moduleFile);
  const files = Object.fromEntries(
    Object.entries(prepared.writes)
      .filter(([file]) => file.startsWith('pages/'))
      .map(([file, text]) => [file, hash(text)]),
  );
  const navigation = Object.fromEntries(
    pages
      .map((page) => 'scaffold-p' + page.id)
      .filter((key) => prepared.state.navigation?.[key])
      .map((key) => [key, prepared.state.navigation![key]]),
  );
  if (previous) {
    let stored;
    try {
      stored = JSON.parse(previous.toString('utf8'));
    } catch {
      throw new Fault('LOCAL_EDITS_CONFLICT', 'Module manifest is unreadable.', 5);
    }
    const { digest, ...body } = stored;
    if (
      digest !== fingerprint(body) ||
      body.instance !== input.instance ||
      body.project !== ctx.config.projectId ||
      body.profile !== snap.profile ||
      !body.files ||
      Object.entries(body.files).some(
        ([file, sha]) => !Object.hasOwn(files, file) || sha !== snap.source[file],
      )
    )
      throw new Fault(
        'LOCAL_EDITS_CONFLICT',
        'Owned files or manifest changed, or a requested removal needs explicit review.',
        5,
        'conflict',
      );
  } else if (Object.keys(files).some((file) => snap.source[file]))
    throw new Fault('LOCAL_EDITS_CONFLICT', 'Existing page cannot be adopted.', 5);
  const manifest = {
    version: 1,
    project: ctx.config.projectId,
    instance: input.instance,
    profile: snap.profile,
    entities: input.entities,
    instances,
    links: input.links,
    navigation,
    files,
    allocations: allocations.entries,
    dependencies,
    inputs: readSet,
    specDigest: fingerprint(spec),
  };
  prepared.planned[moduleFile] =
    JSON.stringify({ ...manifest, digest: fingerprint(manifest) }, null, 2) + '\n';
  const plan = await planWrites(ctx, {
    kind: 'module',
    profile: snap.profile,
    source: snap.source,
    writes: prepared.planned,
    emission: spec,
    readSet: { ...prepared.inputs, ...readSet, [moduleFile]: previous ? hash(previous) : null },
    details: {
      instance: input.instance,
      moduleFile,
      instances,
      links: input.links,
      allocations: allocations.entries,
      dependencies,
      pages: pages.map((p) => p.id),
      pageDependencies: [
        ...taskPageDependencies(instances),
        ...input.links.map((link) => [initial.get(link.from)!.id, initial.get(link.to)!.id]),
      ],
      contracts: input.entities,
      next: 'Review the diff, commit this plan and validate the resulting source revision.',
    },
  });
  return freezeWrites(ctx, plan);
}
