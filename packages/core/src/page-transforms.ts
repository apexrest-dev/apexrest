import { sharedEnumValuesSupported, enumLovSource } from './composer/shared-lovs.ts';
import { declarationIdentity } from './authoring-identities.ts';
import { parseApexLang } from './preview/apexlang.ts';
import { editGroups, type EditOperation } from './edit/page-edit.ts';
import { transformPage, type Related } from './edit/transaction.ts';
import { canonical, hash } from './fs.ts';
import { Fault } from './result.ts';
import type { Action, Ref } from './change-set.ts';
import { authorizationFile, type behaviorContext, planBehavior } from './edit/behavior-create.ts';

export function pageInputs(source: Record<string, string>, prefix: string) {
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

  const authorizationFiles = Object.keys(source)
    .filter(authorizationFile)
    .map((file) => prefix + file);
  return { findPage, lovFiles, authorizationFiles };
}
export function usesLov(op: Action) {
  return op.op === 'staticLov' || op.op === 'bind' || (op.op === 'edit' && op.operation.op === 'bindLov');
}
export type PageInputs = {
  project: string;
  prefix: string;
  source: Record<string, string>;
  order: Action[];
  behavior?: ReturnType<typeof behaviorContext>;
};
/** Both the coordinator and isolated threads use the same transformations and conflict checks. */
export async function renderChanges(
  { project, prefix, source, order, behavior }: PageInputs,
  load: (file: string) => Promise<string>,
) {
  const readSet: Record<string, string | null> = {};
  const virtual = new Map<string, string>(),
    writes: Record<string, string> = {},
    claims = new Set<string>(),
    handles = new Map<string, string>();
  const allocations: { operation: string; allocation: ReturnType<typeof declarationIdentity> }[] = [];
  const operationResults: { id: string; file: string; targets: string[]; warnings: string[] }[] = [];
  const read = async (file: string) => {
    if (virtual.has(file)) return virtual.get(file)!;
    const text = await load(file);
    if (hash(text) !== source[file.slice(prefix.length)])
      throw new Fault('SOURCE_DRIFT', 'Input changed for ' + file, 5);
    virtual.set(file, text);
    readSet[file] = hash(text);
    return text;
  };
  const { findPage, lovFiles } = pageInputs(source, prefix);
  const lovs: Related[] = [];
  if (order.some(usesLov)) {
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
    const identity = declarationIdentity(project, file, page, [], kind, key);
    claim(identity.identity);
    allocations.push({ operation, allocation: identity });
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
      if (!behavior) throw new Fault('WORKER_SCOPE_INVALID', 'Behavior needs a pinned authoring context.', 5);
      const { result, ...facts } = await planBehavior(behavior, file, op.page, op.spec, source, read);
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

  return { writes, readSet, allocations, operationResults, handles: Object.fromEntries(handles) };
}
export type RenderedChanges = Awaited<ReturnType<typeof renderChanges>>;
