import path from 'node:path';
import { z } from 'zod';
import { type ProjectContext } from '../config.ts';
import { Fault } from '../result.ts';
import { condition, scaffoldSchema } from '../scaffold-spec.ts';
import { guards, renderProcess, renderValidation } from '../scaffold-renderer.ts';
import { fence, group, indent, node, refreshAction } from '../apexlang-writer.ts';
import { processMappings } from '../authoring-identities.ts';
import { authoringKey, sourceUnit } from '../preview/authoring-view.ts';
import { COMPOSER_262_PROFILE } from '../composer/profiles.ts';
import { type ApxComponent, str, get } from '../preview/apexlang.ts';
import { appendChild, applyEdits, ApexLangDocument, parseApexLang } from './apexlang-edit.ts';
import { fragment } from './address.ts';

const page = scaffoldSchema.shape.pages.element;
const process = page.shape.processes.unwrap().element,
  validation = page.shape.validations.unwrap().element;
const id = process.shape.id,
  seq = process.shape.sequence.unwrap();
const guard = { id, sequence: seq, authorizationScheme: id, condition };
const trigger = z.discriminatedUnion('event', [
  z.strictObject({ event: z.literal('click'), button: id }),
  z.strictObject({
    event: z.literal('change'),
    items: z.array(validation.shape.item.unwrap()).min(1).max(16),
  }),
  z.strictObject({ event: z.literal('apexafterclosedialog'), region: id }),
]);
const step = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('refresh'), id, sequence: seq, region: id }),
  z.strictObject({ action: z.literal('executeJsCode'), id, sequence: seq, javascript: process.shape.plsql }),
]);
export const behaviorSpec = z.discriminatedUnion('kind', [
  process.omit({ buildOption: true }).extend({
    ...guard,
    kind: z.literal('process'),
    point: process.shape.point.unwrap(),
    executionMappingIdentifier: z.string().regex(/^[1-9]\d{0,37}$/u),
  }),
  validation
    .omit({ buildOption: true })
    .extend({ ...guard, kind: z.literal('validation'), item: validation.shape.item.unwrap() }),
  z.strictObject({
    ...guard,
    kind: z.literal('dynamicAction'),
    when: trigger,
    actions: z.array(step).min(1).max(16),
  }),
]);
type Spec = z.infer<typeof behaviorSpec>;
const fail = (why: string): never => {
  throw new Fault('BEHAVIOR_CONFLICT', why, 5, 'conflict');
};
const match = (a: string, b: string) => a.toUpperCase() === b.toUpperCase();
function render(input: Spec) {
  if (input.kind === 'process') return renderProcess(input, input.executionMappingIdentifier);
  if (input.kind === 'validation') return renderValidation(input, input.sequence);
  const trigger = input.when;
  const selector =
    trigger.event === 'click'
      ? 'button\nbutton: @' + trigger.button
      : trigger.event === 'change'
        ? 'items\nitems: ' + trigger.items.join(',')
        : 'region\nregion: @' + trigger.region;
  return node('dynamicAction', input.id, [
    'name: ' + JSON.stringify(input.id),
    group('execution', 'sequence: ' + input.sequence),
    group('when', 'event: ' + trigger.event + '\nselectionType: ' + selector),
    ...guards(input),
    ...[...input.actions]
      .sort((a, b) => a.sequence - b.sequence)
      .map((action) =>
        action.action === 'refresh'
          ? refreshAction(action.id, action.region, action.sequence)
          : node('action', action.id, [
              'action: executeJsCode',
              group('settings', 'jsCode:' + fence('javascript-browser', action.javascript)),
              group('execution', 'sequence: ' + action.sequence + '\nfireOnInit: false'),
            ]),
      ),
  ]);
}
function localReferences(page: ApxComponent, input: Spec, profile: string) {
  const used: string[] = [];
  const requireOne = (kind: string, id: string) => {
    const matches = page.children.filter((c) => c.type === kind && match(c.id, id));
    if (matches.length !== 1) fail('Expected one ' + kind + ' ' + id + ' on page ' + page.id + '.');
    used.push(kind + ':' + id);
    return matches[0]!;
  };
  if ('item' in input.condition) requireOne('pageItem', input.condition.item);
  if (input.kind === 'dynamicAction') {
    if (input.when.event === 'click') requireOne('button', input.when.button);
    if (input.when.event === 'apexafterclosedialog') requireOne('region', input.when.region);
    if (input.when.event === 'change') {
      if (new Set(input.when.items).size !== input.when.items.length) fail('Duplicate trigger item.');
      for (const name of input.when.items) requireOne('pageItem', name);
    }
    if (
      new Set(input.actions.map((a) => a.id.toUpperCase())).size !== input.actions.length ||
      new Set(input.actions.map((a) => a.sequence)).size !== input.actions.length
    )
      fail('Nested action IDs and sequences must be distinct.');
    for (const action of input.actions)
      if (action.action === 'refresh') {
        const region = requireOne('region', action.region);
        if (
          ![
            'classicReport',
            'interactiveReport',
            'interactiveGrid',
            'cards',
            'chart',
            'map',
            'calendar',
          ].includes(str(region.props, 'type'))
        )
          fail('Expected a supported refresh target: ' + action.region);
        if (input.when.event === 'change') {
          const submits = str(region.props, 'source.pageItemsToSubmit').split(/[,:\s]+/u);
          for (const item of input.when.items)
            if (
              str(region.props, 'source.sqlQuery')
                .toUpperCase()
                .includes(':' + item) &&
              !submits.includes(item)
            )
              fail('The refresh source must submit ' + item);
        }
      }
  } else {
    if (input.button) {
      if (input.kind === 'process' && !['processing', 'afterSubmit'].includes(input.point))
        fail('Submit buttons require a submit processing point.');
      const button = requireOne('button', input.button);
      // SQLcl 26.3 omits the default action on native 26.2 form submit buttons.
      const nativeDefault =
        profile === COMPOSER_262_PROFILE &&
        get(button.props, 'behavior.action') === undefined &&
        get(button.props, 'behavior.target') === undefined &&
        ['insert', 'update', 'delete'].includes(str(button.props, 'behavior.databaseAction'));
      if (!nativeDefault && str(button.props, 'behavior.action') !== 'submitPage')
        fail('The requested button must submit the page.');
    }
    if (input.kind === 'validation') requireOne('pageItem', input.item);
  }
  for (const code of [
    input.kind === 'dynamicAction' ? '' : input.plsql,
    input.condition.type === 'expression' ? input.condition.plsqlExpression : '',
  ])
    for (const m of code.matchAll(/:(P\d+_[A-Z0-9_$#]+)\b/giu)) requireOne('pageItem', m[1]!);
  return [...new Set(used)];
}
export const authorizationFile = (name: string) =>
  /^shared-components\/authorizations(?:\.apx|\/[^/]+\.apx)$/u.test(name);

/** A cache namespace, never the project configuration or its connection references. */
export function behaviorContext(ctx: ProjectContext, profile: string) {
  const prefix = ctx.config.application.sourceDir + '/';
  return { prefix, root: path.join(ctx.root, prefix), key: authoringKey(ctx, profile), profile };
}

/** Reads use the virtual sources of earlier operations. The enclosing change set freezes the full read set. */
export async function planBehavior(
  { prefix, root, key, profile }: ReturnType<typeof behaviorContext>,
  file: string,
  pageId: number,
  input: Spec,
  source: Record<string, string>,
  read: (file: string) => Promise<string>,
) {
  const text = await read(file),
    unit = sourceUnit(root, file.slice(prefix.length), text, key, true, source[file.slice(prefix.length)]),
    doc = unit.document;
  if (!doc) throw new Fault('TRANSFORM_UNSUPPORTED', 'The page has no unambiguous lossless address.', 5);
  const parent = ApexLangDocument.one(doc.roots, 'page', String(pageId), file);
  const page =
    unit.parsed.find((c) => c.type === 'page' && c.id === String(pageId)) ??
    fail('Page declaration differs from ' + pageId);
  const authFiles = Object.keys(source).filter(authorizationFile);
  const authorizations = [];
  for (const relative of authFiles) {
    const auth = sourceUnit(root, relative, await read(prefix + relative), key, false);
    for (const c of auth.parsed)
      if (c.type === 'authorization' && match(c.id, input.authorizationScheme)) authorizations.push(relative);
  }
  if (authorizations.length !== 1)
    fail('Expected exactly one declared authorization scheme ' + input.authorizationScheme + '.');
  const references = ['scheme:' + input.authorizationScheme, ...localReferences(page, input, profile)];
  const existing = parent.children.filter((n) => n.kind === input.kind && match(n.key, input.id));
  if (existing.length > 1) fail('Duplicate component ' + input.id);
  for (const other of page.children.filter((c) => c.type === input.kind && !match(c.id, input.id))) {
    if (input.kind === 'process' && (str(other.props, 'execution.point') || 'afterSubmit') !== input.point)
      continue;
    if (Number(str(other.props, 'execution.sequence')) === input.sequence)
      fail('Execution sequence collides with ' + other.id + '.');
  }
  if (input.kind === 'process') {
    const seen = new Set<string>();
    for (const relative of Object.keys(source).filter((f) => /^pages\/[^/]+\.apx$/u.test(f))) {
      const bytes = await read(prefix + relative);
      if (!bytes.includes('executionMappingIdentifier')) continue;
      const pageView = sourceUnit(root, relative, bytes, key, true, source[relative]);
      if (!pageView.document)
        throw new Fault('ALLOCATION_CONFLICT', 'Review mapping scope in ' + relative, 5);
      for (const [name, value] of processMappings(bytes, pageView.document)) {
        if (
          seen.has(value) ||
          (value === input.executionMappingIdentifier &&
            (prefix + relative !== file || !match(name, input.id)))
        )
          fail('Execution mapping is already occupied: ' + value);
        seen.add(value);
      }
    }
  }
  const block = indent(render(input), parent.indent + 4).replaceAll('\n', doc.eol);
  if (existing.length && fragment(doc, existing[0]!).text !== block.trimEnd())
    fail('A different component already uses ' + input.id + '. Retain manual changes.');
  const result = existing.length ? text : applyEdits(text, [appendChild(doc, parent, block)]);
  const next = parseApexLang(result, file).find((c) => c.type === 'page' && c.id === page.id);
  if (next?.children.filter((c) => c.type === input.kind && c.id === input.id).length !== 1)
    fail('Generated component did not round-trip.');
  return {
    result,
    targets: [
      input.kind + ':' + input.id,
      ...(input.kind === 'dynamicAction' ? input.actions.map((a) => 'action:' + input.id + '.' + a.id) : []),
    ],
    references,
    unchanged: !!existing.length,
    warnings: [
      'Code and dynamic dependencies require review. Verify actual execution and authorization separately.',
    ],
  };
}
