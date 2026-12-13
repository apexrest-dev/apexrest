import { z } from 'zod';
import { type ProjectContext, parse } from './config.ts';
import { hash } from './fs.ts';
import { bytes } from './composer/journal-writes.ts';
import { expression, oracleName, oracleType } from './composer/binding.ts';
import { Fault } from './result.ts';
import { orderedFields, observedType, type EntityContract } from './entities.ts';
import {
  lookup,
  readOnly,
  checkedExpansion,
  type BusinessRequest,
  type Expansion,
} from './business-recipes.ts';
import { expandRecipe, recipeRequestSchema, source } from './recipes.ts';
import { readGuard } from './grid-binding.ts';

const id = z.string().regex(/^[a-z][a-z0-9-]{0,62}$/u);
const sqlName = z.string().regex(/^[A-Za-z][A-Za-z_0-9]{0,63}$/u);
const text = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(/^[^\x00-\x1f&`#]+$/u);
const code = z.number().int().min(-20999).max(-20000);
const scalar = z.enum(['NUMBER', 'VARCHAR2']);
const parameter = z.strictObject({ name: sqlName, type: scalar, mode: z.enum(['in', 'out']) });
const mapping = z.discriminatedUnion('from', [
  z.strictObject({ from: z.literal('record'), field: sqlName }),
  z.strictObject({ from: z.literal('literal'), value: z.union([text, z.number().int().safe()]) }),
  z.strictObject({ from: z.literal('key') }),
  z.strictObject({ from: z.literal('expected-version') }),
  z.strictObject({ from: z.literal('outcome') }),
]);
const messages = z.strictObject({ success: text, stale: text, denied: text, unknown: text });
const transition = z.strictObject({
  id,
  label: text,
  authorization: z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,127}$/u),
  signature: z.strictObject({
    package: sqlName,
    procedure: sqlName,
    overload: z
      .string()
      .regex(/^[1-9]\d*$/u)
      .nullable(),
    uniqueNamedCall: z.literal(true),
    parameters: z.array(parameter).min(2).max(16),
  }),
  bindings: z.record(sqlName, mapping),
  transaction: z.literal('caller'),
  serverChecks: z.strictObject({
    permission: z.literal(true),
    state: z.literal(true),
    expectedVersion: z.literal(true),
  }),
  result: z.discriminatedUnion('adapter', [
    z.strictObject({ adapter: z.literal('return-or-raise'), stale: code, denied: code }),
    z.strictObject({ adapter: z.literal('out-status'), success: text, stale: text, denied: text }),
  ]),
  messages,
  readback: z.literal('reload-queue'),
});
export const transitionCatalog = z.strictObject({
  version: z.literal(1),
  entity: id,
  status: sqlName,
  expectedVersion: sqlName,
  actions: z.array(transition).min(1).max(10),
});
type Action = z.infer<typeof transition>;
const quote = (v: string) => "'" + v.replaceAll("'", "''") + "'";
function call(c: EntityContract, version: string, page: number, action: Action) {
  const bad = (reason: string): never => {
    throw new Fault('TRANSITION_BINDING_INVALID', action.id + ': ' + reason, 2);
  };
  const { signature, bindings, result, messages } = action;
  if (
    new Set(Object.values(messages)).size !== 4 ||
    result.stale === result.denied ||
    (result.adapter === 'out-status' && [result.stale, result.denied].includes(result.success))
  )
    bad('Results must distinguish success, conflict and denial.');
  const names = signature.parameters.map((p) => oracleName(p.name)),
    used = new Set<string>();
  if (new Set(names).size !== names.length || Object.keys(bindings).length !== names.length)
    bad('One unambiguous binding per scalar argument is required.');
  const actuals = signature.parameters.map((param) => {
    const name = param.name,
      binding = Object.hasOwn(bindings, name) ? bindings[name]! : bad('Missing exact binding ' + name);
    const from = binding.from;
    if (['key', 'expected-version', 'outcome'].includes(from) && used.has(from)) bad('Duplicate ' + from);
    used.add(from);
    let value: string;
    if (binding.from === 'outcome') {
      if (result.adapter !== 'out-status' || param.type !== 'VARCHAR2' || param.mode !== 'out')
        bad('Expected one VARCHAR2 OUT for out-status.');
      value = 'l_outcome';
    } else {
      if (param.mode !== 'in') bad('Only declared scalar inputs are supported.');
      if (binding.from === 'literal') {
        if ((typeof binding.value === 'number' ? 'NUMBER' : 'VARCHAR2') !== param.type)
          bad('Literal type differs from ' + name);
        value = typeof binding.value === 'string' ? quote(binding.value) : String(binding.value);
      } else {
        const field = lookup(
          c,
          binding.from === 'key' ? c.key[0]! : binding.from === 'expected-version' ? version : binding.field,
        );
        const exact = observedType(c, field.name) ?? field.definition.type;
        if (oracleType(exact) !== param.type || field.definition.type.toUpperCase() !== param.type)
          bad('Incompatible scalar type for ' + name + ' from ' + field.name);
        if (binding.from === 'record' && [c.key[0]!.toUpperCase(), version].includes(field.name))
          bad('Use the explicit key and expected-version bindings.');
        const item = 'P' + page + '_' + field.name;
        // APEX owns session-state conversion, including the item's numeric display mask.
        value = 'apex_session_state.get_' + param.type.toLowerCase() + '(p_item => ' + quote(item) + ')';
      }
    }
    return oracleName(name) + ' => ' + value;
  });
  if (
    !used.has('key') ||
    !used.has('expected-version') ||
    (result.adapter === 'out-status') !== used.has('outcome')
  )
    bad('The procedure must consume the record key and expected version and declare its outcome.');
  const invoke =
    oracleName(signature.package) + '.' + oracleName(signature.procedure) + '(' + actuals.join(', ') + ');';
  const failures = ['stale', 'denied', 'unknown'] as const;
  const declarations = failures.flatMap((id, n) => [
    '    co_' + id + '_code constant pls_integer := ' + (-20011 - n) + ';',
    '    co_' + id + '_message constant varchar2(32767) := ' + quote(messages[id]) + ';',
  ]);
  const statuses =
    result.adapter === 'out-status'
      ? [
          '    l_outcome varchar2(32767);',
          '    co_accepted constant varchar2(32767) := ' + quote(result.success) + ';',
          '    co_conflict constant varchar2(32767) := ' + quote(result.stale) + ';',
          '    co_forbidden constant varchar2(32767) := ' + quote(result.denied) + ';',
          '    e_unknown exception;',
        ]
      : [
          '    pragma exception_init(e_stale, ' + result.stale + ');',
          '    pragma exception_init(e_denied, ' + result.denied + ');',
        ];
  const checked =
    result.adapter === 'out-status'
      ? [
          '    if l_outcome = co_conflict then',
          '        raise e_stale;',
          '    elsif l_outcome = co_forbidden then',
          '        raise e_denied;',
          '    elsif l_outcome is null or l_outcome <> co_accepted then',
          '        raise e_unknown;',
          '    end if;',
        ]
      : [];
  return [
    '<<apply_transition>>',
    'declare',
    ...declarations,
    '    e_stale exception;',
    '    e_denied exception;',
    ...statuses,
    'begin',
    '    ' + invoke,
    ...checked,
    'exception',
    ...failures.flatMap((id) => [
      '    when ' + (id === 'unknown' ? 'others' : 'e_' + id) + ' then',
      '        raise_application_error(co_' + id + '_code, co_' + id + '_message);',
    ]),
    'end apply_transition;',
  ].join('\n');
}
export async function expandQueue(
  ctx: ProjectContext,
  r: Extract<BusinessRequest, { recipe: 'work-queue' }>,
  c: EntityContract,
): Promise<Expansion> {
  if (c.key.length !== 1 || r.pages.queue === r.pages.detail)
    throw new Fault('QUEUE_BINDING_UNSUPPORTED', 'Queue needs a scalar key and two distinct pages.', 2);
  const status = lookup(c, r.status).name,
    columns = orderedFields(c),
    predicate = expression(r.filter, { columns });
  const { queue, detail } = r.pages;
  const form = expandRecipe(
    recipeRequestSchema.parse({
      recipe: 'report-form',
      entity: c.id,
      pages: { report: queue, form: detail },
    }),
    readOnly(c),
  ).spec;
  const first = form.pages[0]!,
    second = form.pages[1]!,
    report = first.regions[0]!,
    record = second.regions[0]!;
  if (report.type !== 'interactiveReport' || record.type !== 'form' || !record.sql)
    throw new Fault('QUEUE_BINDING_UNSUPPORTED', 'Expected a read-only report and detail.', 2);
  const rows = source(c, columns);
  report.sql = rows + ' where (' + predicate + ')';
  record.sql += ' and (' + predicate + ')';
  delete report.refreshOnDialogClose;
  first.name = r.title;
  second.mode = 'normal';
  second.navigation = false;
  const region = c.id + '-form',
    back = { page: queue, clearCache: [queue, detail] };
  second.buttons = [
    {
      id: 'return-to-queue',
      label: 'Back to queue',
      region,
      action: 'redirectToPage',
      target: back,
      ...readGuard(c),
    },
  ];
  const readSet: Record<string, string> = {},
    bindings = [],
    blocked: string[] = [];
  if (r.actions) {
    const file = 'actions/' + r.actions.id + '.json',
      content = await bytes(ctx, file);
    if (!content || content.length > 128 * 1024 || hash(content) !== r.actions.digest)
      throw new Fault(
        'TRANSITION_DIGEST_CHANGED',
        'The reviewed action catalog is unavailable or changed: ' + file,
        5,
        'conflict',
      );
    let parsed: unknown;
    try {
      parsed = JSON.parse(content.toString('utf8'));
    } catch {
      throw new Fault('TRANSITION_BINDING_INVALID', 'Invalid action catalog JSON.', 2);
    }
    const catalog = parse(transitionCatalog, parsed);
    const version = lookup(c, catalog.expectedVersion);
    if (
      catalog.entity !== c.id ||
      catalog.status.toUpperCase() !== status ||
      version.name === status ||
      version.name === c.key[0]!.toUpperCase() ||
      !['number', 'varchar2'].includes(version.definition.type) ||
      !version.definition.required ||
      new Set(catalog.actions.map((a) => a.id)).size !== catalog.actions.length ||
      new Set(r.actions.enabled).size !== r.actions.enabled.length
    )
      throw new Fault(
        'TRANSITION_BINDING_INVALID',
        'Check the entity, required scalar version, status and unique action IDs.',
        2,
      );
    const token = second.items!.find((item) => item.sourceColumn === version.name)!;
    token.type = 'hidden';
    delete token.label;
    second.processes = [];
    second.branches = [];
    readSet[file] = r.actions.digest;
    for (const action of catalog.actions) if (!r.actions.enabled.includes(action.id)) blocked.push(action.id);
    for (const id of r.actions.enabled) {
      const action = catalog.actions.find((a) => a.id === id);
      if (!action) throw new Fault('TRANSITION_BINDING_INVALID', 'No reviewed action ' + id, 2);
      const guard = { authorizationScheme: action.authorization };
      second.buttons.push({ id, label: action.label, region, action: 'submitPage', ...guard });
      second.processes.push({
        id: 'perform-' + id,
        button: id,
        point: 'processing',
        plsql: call(c, version.name, detail, action),
        successMessage: action.messages.success,
        ...guard,
      });
      second.branches.push({ id: 'readback-' + id, button: id, target: back, ...guard });
      bindings.push({
        id,
        signature: action.signature,
        version: version.name,
        authorization: action.authorization,
        adapter: action.result.adapter,
        readback: action.readback,
        errors: action.messages,
      });
    }
  }
  const expanded = checkedExpansion(form.pages, {
    status,
    filter: predicate,
    read: c.authorization.read,
    enabled: bindings,
    blocked,
    mode: bindings.length ? 'api-only' : 'read-only',
    directDml: false,
    qualification:
      'offline reviewed signature only. Verify procedure behavior, exceptions and permissions on the target.',
  });
  return { ...expanded, readSet };
}
