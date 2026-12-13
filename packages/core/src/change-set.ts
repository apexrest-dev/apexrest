import { z } from 'zod';
import { type ProjectContext, parse } from './config.ts';
import { inventory, canonical, hash } from './fs.ts';
import { revisionOf } from './revision.ts';
import { recipeProfile } from './recipe-catalog.ts';
import { Fault } from './result.ts';
import { safePath } from './composer/formats.ts';
import { bytes, currentHash } from './composer/journal-writes.ts';
import { sharedEnumValuesSupported, enumLovSource } from './composer/shared-lovs.ts';
import { declarationIdentity } from './authoring-identities.ts';
import { parseApexLang } from './preview/apexlang.ts';
import { editGroups, type EditOperation } from './edit/page-edit.ts';
import { transformPage, type Related } from './edit/transaction.ts';
import { scaffoldSchema } from './scaffold-spec.ts';
import { schemas } from './operations.ts';
import { assertReadable } from './source-lease.ts';
import { freezeWrites, planWrites, sha } from './source-journal.ts';

import { behaviorSpec, planBehavior } from './edit/behavior-create.ts';
const id = z.string().regex(/^[a-z][a-z0-9-]{0,62}$/u);
const ref = (kind: 'item' | 'lov' | 'region') =>
  z.union([z.string().min(1).max(255), z.strictObject({ handle: id, kind: z.literal(kind) })]);
type Ref = z.infer<ReturnType<typeof ref>>;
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
type Action = z.infer<typeof action>;
export const changeSetRequest = z.strictObject({
  version: z.literal(1),
  kind: z.literal('changeSet'),
  profile: z.string(),
  sourceRevision: sha,
  operations: z.array(action).min(1).max(50),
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
export async function planChangeSet(ctx: ProjectContext, request: ChangeSet) {
  const snapshot = await authorSnapshot(ctx),
    { source, profile, readSet } = snapshot;
  if (snapshot.release !== '26.2' || request.profile !== profile)
    throw new Fault('RECIPE_PROFILE_MISMATCH', 'This change set requires the pinned 26.2 source profile.', 5);
  if (request.sourceRevision !== snapshot.sourceRevision)
    throw new Fault('SOURCE_DRIFT', 'The source revision has changed.', 5, 'conflict');
  const order = ordered(request.operations),
    prefix = ctx.config.application.sourceDir + '/';
  const virtual = new Map<string, string>(),
    writes: Record<string, string> = {},
    claims = new Set<string>(),
    handles = new Map<string, string>();
  const allocations: ReturnType<typeof declarationIdentity>[] = [];
  const operationResults: { id: string; file: string; targets: string[]; warnings: string[] }[] = [];
  const read = async (file: string) => {
    if (virtual.has(file)) return virtual.get(file)!;
    const original = await bytes(ctx, file);
    if (
      !original ||
      hash(original) !== source[file.slice(prefix.length)] ||
      !Buffer.from(original.toString('utf8')).equals(original)
    )
      throw new Fault('SOURCE_DRIFT', 'Expected the exact UTF-8 snapshot of ' + file, 5);
    virtual.set(file, original.toString('utf8'));
    readSet[file] = hash(original);
    return virtual.get(file)!;
  };
  const findPage = (n: number) => {
    const matches = Object.keys(source).filter(
      (f) => /^pages\/p\d+[^/]*\.apx$/u.test(f) && Number(/^pages\/p(\d+)/u.exec(f)?.[1]) === n,
    );
    if (matches.length !== 1)
      throw new Fault(
        matches.length ? 'TARGET_AMBIGUOUS' : 'TARGET_NOT_FOUND',
        'Expected one page file for ' + n,
        5,
      );
    return prefix + matches[0];
  };
  const lovFiles = Object.keys(source)
    .filter((f) => /^shared-components\/lovs\/[^/]+\.apx$/u.test(f))
    .map((f) => prefix + f);
  const lovs: Related[] = [];
  if (
    order.some(
      (op) =>
        op.op === 'staticLov' || op.op === 'bind' || (op.op === 'edit' && op.operation.op === 'bindLov'),
    )
  ) {
    for (const file of lovFiles) {
      const text = await read(file);
      const parsed = parseApexLang(text, file).filter((c) => c.type === 'lov');
      if (parsed.length > 1)
        throw new Fault('LAYOUT_UNSUPPORTED', 'Shared LOV needs a single declaration: ' + file, 5);
      if (parsed[0]) lovs.push({ parsed: parsed[0], file, digest: hash(text) });
    }
  }
  const matchesLov = (key: string) =>
    lovs.filter(({ parsed: c }) =>
      [c.id, c.props.name].some((v) => String(v ?? '').toUpperCase() === key.toUpperCase()),
    );
  const claim = (key: string) => {
    const identity = key.toUpperCase();
    if (claims.has(identity))
      throw new Fault('TRANSFORM_CONFLICT', 'Conflicting writes to ' + key, 5, 'conflict');
    claims.add(identity);
  };
  const allocate = (operation: string, file: string, page: number | null, kind: string, key: string) => {
    const identity = declarationIdentity(ctx.config.projectId, file, page, [], kind, key);
    claim(identity.identity);
    allocations.push(identity);
    handles.set(operation, key);
  };
  // Allocate the declarations before rendering any virtual writes.
  for (const op of order) {
    if (op.op === 'staticLov') {
      const file = prefix + 'shared-components/lovs/' + op.identity + '.apx';
      if (!sharedEnumValuesSupported(op.values) || op.values.some((v) => !v.trim()))
        throw new Fault('ENUM_LOV_LITERAL_UNSUPPORTED', 'Use distinct ordered literal text values.', 2);
      if (
        matchesLov(op.identity).length ||
        matchesLov(op.name).length ||
        Object.hasOwn(source, file.slice(prefix.length))
      )
        throw new Fault('TARGET_EXISTS', 'Existing LOV identity cannot be adopted.', 5);
      for (const name of new Set([op.identity.toUpperCase(), op.name])) claim('lov:' + name);
      allocate(op.id, file, null, 'lov', op.identity);
      readSet[file] = null;
    } else {
      const file = findPage(op.page);
      if (op.expectedDigest && source[file.slice(prefix.length)] !== op.expectedDigest)
        throw new Fault('SOURCE_DRIFT', 'Page ' + op.page + ' differs from its reviewed digest.', 5);
      if (op.op === 'behavior') allocate(op.id, file, op.page, op.spec.kind, op.spec.id);
      if (op.op === 'item') allocate(op.id, file, op.page, 'pageItem', op.item.name);
      if (op.op === 'region') {
        if (
          !op.region.id ||
          op.region.type === 'form' ||
          (op.region.type === 'interactiveGrid' && op.region.edit) ||
          ('refreshOnDialogClose' in op.region && op.region.refreshOnDialogClose)
        )
          throw new Fault(
            'OPERATION_UNSUPPORTED',
            'New regions need an explicit ID and no implicit processes or dialog actions.',
            2,
          );
        allocate(op.id, file, op.page, 'region', op.region.id);
      }
    }
  }
  const resolve = (ref: Ref) => (typeof ref === 'string' ? ref : handles.get(ref.handle)!);
  const pendingBindings = new Set<string>();
  for (const op of order) {
    if (op.op === 'staticLov') {
      const file = prefix + 'shared-components/lovs/' + op.identity + '.apx';
      const text = enumLovSource({ identity: op.identity, name: op.name, values: op.values });
      const parsed = parseApexLang(text, file)[0]!;
      if (parsed.id !== op.identity || parsed.children.length !== op.values.length)
        throw new Fault('TRANSFORM_INVALID', 'LOV did not read back.', 5);
      virtual.set(file, text);
      writes[file] = text;
      lovs.push({ file, parsed, digest: hash(text) });
      operationResults.push({ id: op.id, file, targets: ['lov:' + op.identity], warnings: [] });
      continue;
    }
    const file = findPage(op.page),
      sourceText = await read(file),
      related = new Map<string, Related>();
    if (op.op === 'behavior') {
      const { result, ...facts } = await planBehavior(ctx, file, op.page, op.spec, source, read, profile);
      virtual.set(file, result);
      writes[file] = result;
      operationResults.push({ id: op.id, file, ...facts });
      continue;
    }
    let operation: EditOperation;
    if (op.op === 'region') operation = { op: 'insert', components: { regions: [op.region] } };
    else if (op.op === 'item') {
      if (op.item.type === 'selectList' && !op.item.lov) pendingBindings.add(file + '#' + op.item.name);
      if ((op.item.lov && op.item.type !== 'selectList') || op.item.primaryKey || op.item.sourceColumn)
        throw new Fault(
          'OPERATION_UNSUPPORTED',
          'Use a supported filter item. Form mappings require a reviewed form.',
          2,
        );
      operation = { op: 'insert', components: { items: [{ ...op.item, region: resolve(op.item.region) }] } };
    } else if (op.op === 'refresh') {
      const spec = { items: op.items.map(resolve), regions: op.regions.map(resolve) };
      claim(file + '#refresh:' + canonical(spec));
      operation = { op: 'insert', components: { refreshes: [spec] } };
    } else if (op.op === 'bind')
      operation = {
        op: 'bindLov',
        item: resolve(op.item),
        lov: resolve(op.lov),
        expectedLovDigest: op.expectedLovDigest,
        nullValue: op.nullValue,
        displayExtraValues: op.displayExtraValues,
      };
    else {
      if (op.operation.op === 'insert')
        throw new Fault('OPERATION_UNSUPPORTED', 'Use the typed item, region and refresh operations.', 2);
      operation = op.operation;
    }
    if (operation.op === 'bindLov') {
      claim(file + '#item:' + operation.item + ':lov');
      const matches = matchesLov(operation.lov);
      if (matches.length !== 1)
        throw new Fault(
          matches.length ? 'TARGET_AMBIGUOUS' : 'TARGET_NOT_FOUND',
          'Expected exactly one LOV ' + operation.lov,
          5,
        );
      related.set('lov:' + operation.lov, matches[0]!);
      pendingBindings.delete(file + '#' + operation.item.toUpperCase());
    } else if (operation.op === 'addDialogAction') {
      const n = operation.target.page,
        modal = findPage(n),
        text = await read(modal);
      const parsed = parseApexLang(text, modal).filter((c) => c.type === 'page' && Number(c.id) === n);
      if (parsed.length !== 1) throw new Fault('TARGET_AMBIGUOUS', 'Expected exactly one dialog page.', 5);
      related.set('page:' + n, { file: modal, digest: hash(text), parsed: parsed[0]! });
    } else if (operation.op === 'set') claim(file + '#' + operation.target + ':' + operation.property);
    const transformed = transformPage(sourceText, String(op.page), editGroups([operation]), '26.2', related);
    if (op.op === 'edit' && operation.op !== 'set' && operation.op !== 'bindLov')
      for (const target of transformed.targets) claim(file + '#' + target + ':' + operation.op);
    if (op.op === 'refresh') {
      const actionId = transformed.targets
        .find((t) => t.startsWith('dynamicAction:'))!
        .slice('dynamicAction:'.length);
      allocate(op.id, file, op.page, 'dynamicAction', actionId);
    }
    virtual.set(file, transformed.result);
    writes[file] = transformed.result;
    operationResults.push({ id: op.id, file, targets: transformed.targets, warnings: transformed.warnings });
  }
  if (pendingBindings.size)
    throw new Fault('CHANGESET_REFERENCE', 'Unbound list item: ' + [...pendingBindings].join(', '), 2);
  return planWrites(ctx, {
    kind: 'changeSet',
    profile,
    source,
    readSet,
    writes,
    details: {
      operations: order,
      results: operationResults,
      allocations,
      handles: Object.fromEntries(handles),
      affectedPages: [...new Set(order.flatMap((o) => ('page' in o ? [o.page] : [])))].sort((a, b) => a - b),
    },
  });
}
export async function changeSet(ctx: ProjectContext, raw: unknown) {
  return freezeWrites(ctx, await planChangeSet(ctx, parse(changeSetRequest, raw)));
}
