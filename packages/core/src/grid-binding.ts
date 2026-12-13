import { z } from 'zod';
import { hash } from './fs.ts';
import { executionMapping } from './authoring-identities.ts';
import { identifier } from './config.ts';
import {
  checkWritableFields,
  keyPolicy,
  observedType,
  orderedFields,
  resolvedField,
  type EntityContract,
} from './entities.ts';
import { Fault } from './result.ts';

export const gridMode = z.enum(['read-only', 'write']);
export const gridPresentation = z.strictObject({
  title: z.string().min(1).max(240).optional(),
  visible: z.array(identifier).min(1).max(100).optional(),
});
export const tableReview = z.strictObject({
  kind: z.literal('table'),
  parsingSchema: identifier,
  table: identifier,
});
type TableReview = z.infer<typeof tableReview>;
type Mode = z.infer<typeof gridMode>;
export function requireTable(c: EntityContract, review: TableReview, mode: Mode) {
  const read = c.read;
  if (
    !('table' in read) ||
    read.table.toUpperCase() !== review.table.toUpperCase() ||
    (read.owner && read.owner.toUpperCase() !== review.parsingSchema.toUpperCase()) ||
    (c.schemaVersion === 2 &&
      c.observed &&
      (c.observed.owner.toUpperCase() !== review.parsingSchema.toUpperCase() ||
        c.observed.objectType === 'VIEW'))
  )
    throw new Fault(
      'GRID_SOURCE_UNSUPPORTED',
      c.id + '.read needs the explicitly reviewed table in the parsing schema.',
      2,
    );
  if (
    mode === 'write' &&
    (!c.write || !c.authorization.write || c.write.table.toUpperCase() !== read.table.toUpperCase())
  )
    throw new Fault(
      'GRID_WRITE_UNSUPPORTED',
      c.id + '.write requires the same table and a separate write scheme.',
      2,
    );
  return read.table.toUpperCase();
}
export const readGuard = (entity: EntityContract) =>
  'scheme' in entity.authorization.read ? { authorizationScheme: entity.authorization.read.scheme } : {};
const upper = (name: string) => name.toUpperCase();
export function gridBinding(
  c: EntityContract,
  input: {
    id: string;
    page: number;
    mode: Mode;
    source: TableReview;
    presentation: z.infer<typeof gridPresentation>;
    composite?: boolean;
    detail?: { master: string; local: string; remote: string };
  },
) {
  const table = requireTable(c, input.source, input.mode),
    keys = c.key.map(upper);
  const write = input.mode === 'write' ? c.write : undefined;
  if (
    input.composite
      ? keys.length < 2 || c.schemaVersion !== 2 || !!input.detail || write?.operations.includes('insert')
      : keys.length !== 1
  )
    throw new Fault(
      'GRID_KEY_UNSUPPORTED',
      c.id +
        '.key: use one scalar key or request explicit v2 composite binding on a standalone update/delete grid.',
      2,
    );
  if (write) {
    checkWritableFields(c, 'interactiveGrid');
    if (write.operations.includes('insert') && keys.some((k) => keyPolicy(c, k) !== 'database'))
      throw new Fault(
        'KEY_GENERATION_UNSUPPORTED',
        c.id + '.keyGeneration requires reviewed database-generated keys for add.',
        2,
      );
  }
  const version =
    write && typeof write.lostUpdate === 'object' ? upper(write.lostUpdate.rowVersion) : undefined;
  if (version && (resolvedField(c, version)?.definition.type !== 'number' || keys.includes(version)))
    throw new Fault(
      'GRID_VERSION_UNSUPPORTED',
      c.id + '.write.lostUpdate requires a distinct numeric version column.',
      2,
    );
  const fields = orderedFields(c);
  const hidden = (key: string) => keys.includes(key) || key === version || key === input.detail?.local;
  const visible = input.presentation.visible?.map(upper) ?? fields.filter((f) => !hidden(f));
  if (
    !visible.length ||
    new Set(visible).size !== visible.length ||
    visible.some((f) => !fields.includes(f) || hidden(f))
  )
    throw new Fault(
      'GRID_COLUMN_UNSUPPORTED',
      c.id + '.visible requires distinct declared non-key, non-version display columns.',
      2,
    );
  const columns = [...new Set([...keys, ...visible, ...fields])].map((name) => {
    const field = resolvedField(c, name)!.definition;
    const fail = (reason: string): never => {
      throw new Fault('GRID_COLUMN_UNSUPPORTED', c.id + '.fields.' + name + ': ' + reason, 2, 'blocked', {
        entity: c.id,
        field: name,
      });
    };
    const primaryKey = keys.includes(name),
      joined = input.detail?.local === name;
    const omit = !visible.includes(name),
      readOnly = !!field.readOnly || name === version || primaryKey;
    const type = observedType(c, name);
    if (type && /(?:TIME ZONE|CLOB|LONG|BLOB|INTERVAL|XMLTYPE)/iu.test(type))
      fail('Oracle ' + type + ' has no scalar grid editor');
    if (field.type === 'timestamp') fail('timestamp editor is unqualified');
    if (field.lov) fail('list editors require a separate mapping');
    if (field.formatMask) fail('formatMask is not mapped');
    if (write && joined && field.readOnly && !primaryKey)
      fail('detail foreign key must accept the master value');
    if (write && !readOnly && omit && !joined)
      fail('a writable field cannot disappear from the requested projection');
    if (write && !omit && !readOnly && field.maxLength && field.type !== 'varchar2')
      fail('maximum length requires a character editor');
    if (write && !omit && field.required && field.readOnly)
      fail('required display-only columns are not a supported editor');
    return {
      name,
      dataType: field.type,
      heading: field.label,
      hidden: omit,
      primaryKey,
      queryOnly: !write || readOnly,
      editor:
        !write || readOnly
          ? 'displayOnly'
          : field.type === 'number'
            ? 'numberField'
            : field.type === 'date'
              ? 'datePicker'
              : 'textField',
      required: !!write && !readOnly && !omit && field.required,
      ...(write && !omit && !readOnly && field.maxLength ? { maxLength: field.maxLength } : {}),
      ...(joined ? { masterColumn: input.detail!.remote } : {}),
    };
  });
  const operations = write?.operations.map((op) => (op === 'insert' ? 'add' : op)) ?? [];
  const region = {
    id: input.id,
    type: 'interactiveGrid',
    savedReportMappingIdentifier: executionMapping(
      (770000000000000000n + BigInt('0x' + hash(input.page + '#' + input.id).slice(0, 13))).toString(),
    ),
    table,
    name: input.presentation.title ?? c.pluralLabel,
    columns,
    ...readGuard(c),
    ...(input.detail ? { master: input.detail.master } : {}),
    ...(write
      ? {
          edit: {
            operations,
            authorizationScheme: c.authorization.write!.scheme,
            ...(version ? { rowVersionColumn: version } : {}),
            ...(input.composite ? { keyColumns: keys } : {}),
          },
        }
      : {}),
  };
  return {
    region,
    binding: {
      entity: c.id,
      region: input.id,
      mode: input.mode,
      source: input.source,
      keys,
      read: c.authorization.read,
      write: write ? c.authorization.write : null,
      lostUpdate: write?.lostUpdate ?? null,
      operations,
      fieldCapabilities: columns.map(({ name, editor, hidden, required, queryOnly }) => ({
        name,
        editor: hidden ? 'hidden' : editor,
        required,
        queryOnly,
      })),
      limitations: [
        'no LOV or format overrides',
        'native authorization and DML require connected verification',
      ],
    },
  };
}
export function scalarLink(master: EntityContract, detail: EntityContract, relationship: string) {
  const outgoing =
    detail.schemaVersion === 2
      ? detail.relationships.filter(
          (r) => r.id === relationship && r.target === master.id && r.direction === 'many-to-one',
        )
      : [];
  const incoming =
    master.schemaVersion === 2
      ? master.relationships.filter(
          (r) => r.id === relationship && r.target === detail.id && r.direction === 'one-to-many',
        )
      : [];
  const link = outgoing[0] ?? incoming[0];
  if (
    !link ||
    outgoing.length + incoming.length !== 1 ||
    link.pairs.length !== 1 ||
    master.key.length !== 1 ||
    detail.key.length !== 1 ||
    master.id === detail.id
  )
    throw new Fault(
      'RELATIONSHIP_UNSUPPORTED',
      detail.id +
        '.relationships.' +
        relationship +
        ' must identify exactly one scalar one-level relationship.',
      2,
    );
  const pair = link.pairs[0]!;
  const local = upper(outgoing.length ? pair.local : pair.remote),
    remote = upper(outgoing.length ? pair.remote : pair.local);
  const parent = resolvedField(master, remote),
    child = resolvedField(detail, local);
  if (
    remote !== upper(master.key[0]!) ||
    !parent ||
    !child ||
    parent.definition.type !== child.definition.type ||
    child.definition.required === link.nullable ||
    detail.key.map(upper).includes(local)
  )
    throw new Fault(
      'RELATIONSHIP_UNSUPPORTED',
      detail.id + '.relationships.' + relationship + '.pairs.0 needs a writable FK and the exact master key.',
      2,
    );
  return { id: relationship, local, remote, nullable: link.nullable };
}
