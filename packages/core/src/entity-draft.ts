import { withConnectedReads } from './sqlcl-read-scope.ts';
import { withSourceWriter } from './source-lease.ts';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { type Environment, type ProjectContext, identifier, targetDigest } from './config.ts';
import type { Connection } from './connections.ts';
import type { OracleAdapter } from './oracle.ts';
import { canonical, hash, readJson, writeJson, withLock, exists } from './fs.ts';
import { syncPath } from './sync.ts';
import { ArtifactService } from './artifacts.ts';
import { readMetadataBatch } from './composer/service.ts';
import {
  checkEntity,
  entityContractV2Schema,
  entityDigest,
  validateRelationships,
  entityFieldSchema,
} from './entities.ts';
import { Fault } from './result.ts';

const id = entityContractV2Schema.shape.id;
const digest = z.string().regex(/^[0-9a-f]{64}$/u);
const table = z.strictObject({
  name: identifier,
  owner: identifier.optional(),
  id,
  label: entityContractV2Schema.shape.label.optional(),
  pluralLabel: entityContractV2Schema.shape.pluralLabel.optional(),
  labels: z.record(identifier, entityFieldSchema.shape.label).optional(),
  read: entityContractV2Schema.shape.authorization.shape.read.optional(),
  write: z
    .strictObject({
      scheme: entityContractV2Schema.shape.authorization.shape.write.unwrap().shape.scheme,
      operations: entityContractV2Schema.shape.write.unwrap().shape.operations,
      lostUpdate: entityContractV2Schema.shape.write.unwrap().shape.lostUpdate,
    })
    .nullable()
    .optional(),
  keyGeneration: entityContractV2Schema.shape.keyGeneration,
  spatial: entityContractV2Schema.shape.spatial,
  // A candidate becomes an entity relationship only after an explicit selection.
  links: z
    .record(identifier, z.strictObject({ id, target: id, nullable: z.boolean() }).nullable())
    .optional(),
  privilegesReviewed: z.boolean().default(false),
});
const base = {
  version: z.literal(1),
  destination: id,
  mode: z.enum(['parsing', 'selected']).default('parsing'),
  tables: z.array(table).min(1).max(16),
};
export const draftRequest = z.discriminatedUnion('kind', [
  z.strictObject({ ...base, kind: z.literal('draft') }),
  z.strictObject({
    ...base,
    kind: z.literal('finalize'),
    entity: id,
    expectedDraftDigest: digest,
    expectedTargetDigest: digest,
    expectedDestinationDigest: digest.nullable(),
  }),
]);
type Input = z.infer<typeof draftRequest>;
type Selection = z.infer<typeof table> & { owner: string };
type Row = Record<string, unknown>;
type Observed = { selection: Selection; objects: Row[]; columns: Row[]; members: Row[] };
export interface DraftDependencies {
  oracle: OracleAdapter;
  connection: (env: Environment) => Promise<Connection>;
  signal?: AbortSignal | undefined;
}
const upper = (value: unknown) => String(value ?? '').toUpperCase();
const number = (n: unknown) =>
  n !== null && n !== undefined && n !== '' && Number.isSafeInteger(Number(n)) ? Number(n) : null;
const objectKey = (selection: Selection) => selection.owner + '.' + selection.name;
function selections(request: Input, env: Environment) {
  const seen = new Map<string, Selection>(),
    ids = new Set<string>();
  for (const selection of request.tables) {
    if (request.mode === 'selected' && !selection.owner)
      throw new Fault('SCHEMA_DENIED', 'Every selected object needs its exact owner.', 4);
    const item = {
      ...selection,
      name: upper(selection.name),
      owner: upper(selection.owner ?? env.parsingSchema),
    };
    if (request.mode === 'parsing' && item.owner !== env.parsingSchema)
      throw new Fault('SCHEMA_DENIED', 'Choose selected mode to read a specific external owner.', 4);
    const key = objectKey(item);
    if (seen.has(key) && canonical(item) === canonical(seen.get(key))) continue;
    if (seen.has(key) || ids.has(item.id))
      throw new Fault('ENTITY_AMBIGUOUS', 'Each selected object needs one distinct entity ID: ' + key, 2);
    seen.set(key, item);
    ids.add(item.id);
  }
  return [...seen.values()].sort((a, b) => objectKey(a).localeCompare(objectKey(b)));
}
async function observe(env: Environment, tables: Selection[], mode: Input['mode'], deps: DraftDependencies) {
  const connection = await deps.connection(env),
    result: Observed[] = [];
  for (const owner of new Set(tables.map((t) => t.owner))) {
    const items = tables.filter((t) => t.owner === owner);
    const wanted = items.flatMap((t) =>
      (['objects', 'columns', 'constraint-columns'] as const).map((kind) => ({ kind, name: t.name })),
    );
    const scope = mode === 'selected' ? { owner, names: new Set(items.map((t) => t.name)) } : undefined;
    const rows = await readMetadataBatch(deps.oracle, env, connection, wanted, deps.signal, scope);
    for (const selection of items) {
      const get = (kind: string) => rows.get(kind + ':' + selection.name) ?? [];
      result.push({
        selection,
        objects: get('objects').filter((o) => ['TABLE', 'VIEW'].includes(String(o.OBJECT_TYPE))),
        columns: get('columns'),
        members: get('constraint-columns'),
      });
    }
  }
  return result;
}
function scalar(oracleType: string) {
  if (['CHAR', 'NCHAR', 'VARCHAR2', 'NVARCHAR2'].includes(oracleType)) return 'varchar2';
  if (['NUMBER', 'INTEGER', 'FLOAT'].includes(oracleType)) return 'number';
  if (oracleType === 'DATE') return 'date';
  if (/^TIMESTAMP(?:\(\d+\))?$/u.test(oracleType)) return 'timestamp';
  return undefined;
}
function position(a: Row, b: Row) {
  return Number(a.POSITION) - Number(b.POSITION);
}
function columnName(r: Row) {
  return String(r.COLUMN_NAME ?? '');
}
function qualified(rows: Row[]) {
  return rows.every(
    (r, i) => number(r.POSITION) === i + 1 && r.STATUS === 'ENABLED' && r.VALIDATED === 'VALIDATED',
  );
}
/** Never execute a database-supplied expression or infer authorization or key generation from DDL. */
function propose(observation: Observed, all: Observed[], env: Environment) {
  const { selection: s, columns, members, objects } = observation;
  const key = objectKey(s),
    unresolved: string[] = [];
  if (objects.length !== 1 || !columns.length || objects[0]?.OBJECT_NAME !== s.name)
    unresolved.push(key + ': object unavailable or ambiguous');
  if (s.owner !== env.parsingSchema && !s.privilegesReviewed)
    unresolved.push(key + ': separate application privileges review required');
  if (s.owner !== env.parsingSchema && s.write) unresolved.push(key + ': cross-owner DML unsupported');
  if (objects[0]?.OBJECT_TYPE === 'VIEW' && s.write) unresolved.push(key + ': view DML unsupported');
  if (s.read === undefined) unresolved.push('authorization.read');
  if (s.write === undefined) unresolved.push('write decision (null means reviewed read-only)');
  const primary = members.filter((r) => r.CONSTRAINT_TYPE === 'P').sort(position);
  if (!primary.length || !qualified(primary) || new Set(primary.map((r) => r.CONSTRAINT_NAME)).size !== 1)
    unresolved.push('ordered validated primary key');
  const keys = primary.map(columnName);
  const facts: Record<string, unknown> = Object.create(null),
    fields: Record<string, unknown> = Object.create(null);
  for (const row of columns) {
    const name = columnName(row),
      oracleType = String(row.DATA_TYPE ?? ''),
      type = scalar(oracleType.toUpperCase());
    const nullable = row.NULLABLE === 'Y' ? true : row.NULLABLE === 'N' ? false : null;
    const length = number(row.CHAR_LENGTH) || number(row.DATA_LENGTH);
    if (
      row.TABLE_NAME !== s.name ||
      !identifier.safeParse(name).success ||
      upper(name) !== name ||
      Object.hasOwn(facts, name)
    ) {
      unresolved.push('unaddressable or ambiguous column ' + name);
      continue;
    }
    if (row.DATA_TYPE_OWNER === 'MDSYS' && oracleType === 'SDO_GEOMETRY') {
      const reviewed = s.spatial?.[name];
      facts[name] = { oracleType: 'MDSYS.SDO_GEOMETRY', nullable };
      if (!reviewed || nullable !== reviewed.nullable)
        unresolved.push('spatial.' + name + ': review shape, SRID 4326 and nullability');
      if (s.write) unresolved.push('spatial.' + name + ': spatial DML unsupported');
      continue;
    }
    if (s.spatial?.[name] || row.DATA_TYPE_OWNER)
      unresolved.push(name + ': unexpected Oracle type owner or spatial declaration');
    facts[name] = {
      oracleType,
      nullable,
      length,
      precision: number(row.DATA_PRECISION),
      scale: number(row.DATA_SCALE),
    };
    if (!type) {
      unresolved.push(name + ': unsupported Oracle type ' + oracleType);
      continue;
    }
    if (nullable === null) unresolved.push(name + ': nullability unknown');
    fields[name] = {
      type,
      label: s.labels?.[name] ?? name,
      required: nullable === false,
      readOnly:
        (keys.includes(name) && s.keyGeneration[name] === 'database') ||
        (s.write?.lostUpdate !== undefined &&
          typeof s.write.lostUpdate === 'object' &&
          upper(s.write.lostUpdate.rowVersion) === name),
      ...(type === 'varchar2' && length ? { maxLength: length } : {}),
    };
  }
  for (const field of Object.keys(s.spatial ?? {}))
    if (!Object.hasOwn(facts, field)) unresolved.push('spatial.' + field + ': not observed');
  for (const field of Object.keys(s.labels ?? {}))
    if (!Object.hasOwn(fields, field)) unresolved.push('labels.' + field);
  const keyGeneration = { ...s.keyGeneration };
  for (const column of keys) {
    keyGeneration[column] ??= 'unknown';
    if (s.write?.operations.includes('insert') && keyGeneration[column] === 'unknown')
      unresolved.push('keyGeneration.' + column);
  }
  const relationships = [],
    candidates = [];
  const foreign = members.filter((m) => m.CONSTRAINT_TYPE === 'R');
  const ids = new Set(foreign.map((r) => String(r.CONSTRAINT_NAME)));
  for (const name of ids) {
    const local = foreign.filter((m) => m.CONSTRAINT_NAME === name).sort(position),
      fk = local[0]!;
    const parent = all.filter(
      (t) =>
        t.selection.owner === fk.R_OWNER &&
        t.members.some((row) => row.CONSTRAINT_NAME === fk.R_CONSTRAINT_NAME && row.CONSTRAINT_TYPE === 'P'),
    );
    const target = parent.length === 1 ? parent[0] : undefined;
    const remote =
      target?.members.filter((m) => m.CONSTRAINT_NAME === fk.R_CONSTRAINT_NAME).sort(position) ?? [];
    const pairs = local.map((m, i) => ({
      local: columnName(m),
      remote: remote[i] ? columnName(remote[i]!) : (m.REFERENCED_COLUMN ?? null),
    }));
    const review = s.links?.[name];
    const complete =
      target &&
      local.length === remote.length &&
      qualified(local) &&
      qualified(remote) &&
      local.every((r) => r.R_OWNER === fk.R_OWNER && r.R_CONSTRAINT_NAME === fk.R_CONSTRAINT_NAME);
    const status =
      review === null
        ? 'explicitly-omitted'
        : review && complete && review.target === target?.selection.id
          ? 'reviewed'
          : 'unresolved';
    candidates.push({
      constraint: name,
      owner: fk.R_OWNER,
      referencedConstraint: fk.R_CONSTRAINT_NAME,
      table: target?.selection.name ?? fk.REFERENCED_TABLE ?? null,
      pairs,
      status,
    });
    if (status === 'reviewed' && review) relationships.push({ ...review, direction: 'many-to-one', pairs });
    else if (status === 'unresolved')
      unresolved.push('links.' + name + ' (' + String(fk.R_OWNER) + '.' + String(fk.R_CONSTRAINT_NAME) + ')');
  }
  for (const name of Object.keys(s.links ?? {}))
    if (!ids.has(name)) unresolved.push('unknown foreign key ' + name);
  const metadataDigest = hash(canonical({ key, objects, columns, members }));
  const proposal = {
    schemaVersion: 2,
    id: s.id,
    label: s.label ?? s.name,
    pluralLabel: s.pluralLabel ?? s.name,
    read: { owner: s.owner, table: s.name },
    key: keys,
    fields,
    keyGeneration,
    relationships,
    ...(s.spatial ? { spatial: s.spatial } : {}),
    authorization: {
      ...(s.read ? { read: s.read } : {}),
      ...(s.write ? { write: { scheme: s.write.scheme } } : {}),
    },
    ...(s.write
      ? { write: { table: s.name, operations: s.write.operations, lostUpdate: s.write.lostUpdate } }
      : {}),
    observed: {
      owner: s.owner,
      table: s.name,
      objectType: objects[0]?.OBJECT_TYPE,
      targetDigest: targetDigest(env),
      metadataDigest,
      columns: facts,
    },
    provenance: 'Reviewed dictionary selection ' + key,
  };
  const parsed = entityContractV2Schema.safeParse(proposal);
  if (!parsed.success)
    unresolved.push(...parsed.error.issues.map((i) => i.path.join('.') + ': ' + i.message));
  else unresolved.push(...checkEntity(parsed.data).map((d) => d.message));
  return {
    object: key,
    id: s.id,
    proposal: parsed.success ? parsed.data : proposal,
    candidates,
    metadataDigest,
    unresolved: [...new Set(unresolved)],
    ready: !unresolved.length,
  };
}

export async function entityDraft(
  ctx: ProjectContext,
  request: Input,
  env: Environment,
  deps: DraftDependencies,
) {
  const tables = selections(request, env),
    target = targetDigest(env);
  if (request.kind === 'finalize' && target !== request.expectedTargetDigest)
    throw new Fault('TARGET_CHANGED', 'Draft belongs to another database, workspace or application.', 5);
  const observed = await withConnectedReads(() => observe(env, tables, request.mode, deps));
  const entities = observed.map((item) => propose(item, observed, env));
  const draft = {
    version: 1,
    project: ctx.config.projectId,
    mode: request.mode,
    target,
    selection: tables,
    entities,
  };
  const draftDigest = hash(canonical(draft));
  const file = '.apexrest/entity-drafts/' + request.destination + '/' + draftDigest + '.json';
  const storage = await syncPath(ctx, file);
  if (request.kind === 'finalize' && draftDigest !== request.expectedDraftDigest)
    throw new Fault(
      'METADATA_CHANGED',
      'Selection, decisions, or a fresh metadata observation differs from the reviewed draft.',
      5,
      'conflict',
    );
  const proof = await withLock(storage + '.lock', async () => {
    if (await exists(storage)) {
      const saved = (await readJson(storage)) as { draft: unknown; observedAt: string; artifact: string };
      if (!saved.draft || hash(canonical(saved.draft)) !== draftDigest)
        throw new Fault('DRAFT_CHANGED', 'Stored draft no longer matches its content digest.', 5);
      return { observedAt: saved.observedAt, artifact: saved.artifact };
    }
    if (request.kind === 'finalize')
      throw new Fault('DRAFT_MISSING', 'Review the private draft before finalizing.', 5);
    const observedAt = new Date().toISOString();
    const artifact = await new ArtifactService(ctx).saveJson(
      { observedAt, target, observed },
      'entity-dictionary-snapshot',
    );
    await writeJson(storage, { draft, observedAt, artifact });
    return { observedAt, artifact };
  });
  const summary = {
    draftDigest,
    file,
    targetDigest: target,
    ...proof,
    source: 'dictionary-snapshot',
    dataClassification: 'untrusted_database_content',
    entities: entities.map(({ id, object, ready, metadataDigest, unresolved, candidates, proposal }) => ({
      id,
      object,
      ready,
      metadataDigest,
      decisions: {
        read: !!proposal.authorization.read,
        write: !!proposal.write,
        keyGeneration: proposal.keyGeneration,
      },
      relationships: candidates.slice(0, 12),
      relationshipCount: candidates.length,
      unresolved: unresolved.slice(0, 24),
      unresolvedCount: unresolved.length,
    })),
  };
  if (request.kind === 'draft') return { ...summary, finalized: false };
  const entity = entities.find((e) => e.id === request.entity);
  if (!entity?.ready)
    throw new Fault(
      'DRAFT_UNRESOLVED',
      'Resolve all decisions for ' + request.entity + ' before finalization.',
      5,
      'blocked',
      { unresolved: entity?.unresolved.slice(0, 24) },
    );
  const contract = entityContractV2Schema.parse(entity.proposal);
  const destination = 'entities/' + contract.id + '.json';
  const out = await syncPath(ctx, destination);
  return withSourceWriter(ctx, async () => {
    deps.signal?.throwIfAborted();
    const inspected = await validateRelationships(ctx, {
      id: contract.id,
      file: destination,
      schemaVersion: 2,
      digest: entityDigest(contract),
      contract,
      fileDigest: hash(canonical(contract)),
      dependencies: [],
      diagnostics: checkEntity(contract),
    });
    if (inspected.diagnostics.length)
      throw new Fault('ENTITY_INVALID', 'Review target contracts and field pairs first.', 5, 'blocked', {
        diagnostics: inspected.diagnostics,
      });
    for (const dependency of inspected.dependencies) {
      const related = entities.find((e) => e.id === dependency.entity);
      if (
        !related?.ready ||
        entityDigest(entityContractV2Schema.parse(related.proposal)) !== dependency.digest
      )
        throw new Fault(
          'ENTITY_INVALID',
          'The selected relationship target must match its finalized contract.',
          5,
        );
    }
    const current = (await exists(out)) ? hash(await readFile(out)) : null;
    if (current !== request.expectedDestinationDigest)
      throw new Fault(
        'DESTINATION_CHANGED',
        'Entity destination changed since review: ' + destination,
        5,
        'conflict',
      );
    if (current !== null) {
      const parsed = entityContractV2Schema.safeParse(await readJson(out));
      if (!parsed.success || entityDigest(parsed.data) !== inspected.digest)
        throw new Fault(
          'ENTITY_REVIEW_REQUIRED',
          'Preserve existing labels, security and SQL. Merge the reviewed draft explicitly.',
          5,
          'conflict',
        );
    } else {
      deps.signal?.throwIfAborted();
      await writeJson(out, contract);
    }
    return {
      ...summary,
      finalized: true,
      destination,
      entityDigest: inspected.digest,
      fileDigest: hash(await readFile(out)),
      written: current === null,
    };
  });
}
