import path from 'node:path';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { ProjectContext } from './config.ts';
import { exists, hash } from './fs.ts';
import { syncPath } from './sync.ts';
import { Fault } from './result.ts';

/**
 * Project entity contracts (`entities/<id>.json` next to `apexrest.json`): the reviewed, reusable
 * data binding a page recipe needs — where rows are read from, the ordered key, typed and labelled
 * fields, who may read and write, which writes are allowed and how lost updates are detected. A
 * contract is data, not code: SQL is opaque reviewed text that is never executed here, and nothing
 * is inferred from table names. Every security-relevant choice is explicit: read authorization is a
 * named scheme or an explicit `public: true`, and a write contract needs its own scheme, table and
 * lost-update rule. Contracts are a binding layer for scaffold recipes; the scaffold and Composer
 * specification models are separate and unchanged.
 */

export const ENTITY_SCHEMA_VERSION = 1;
const identifier = z.string().regex(/^[A-Za-z][A-Za-z0-9_$#]{0,127}$/u, 'Oracle identifier');
const id = z.string().regex(/^[a-z][a-z0-9-]{0,62}$/u, 'Lowercase id: letters, digits and hyphens');
const text = z.string().min(1).max(255);
const sql = z
  .string()
  .min(1)
  .max(64000)
  .refine((value) => /^\s*(select|with)\b/iu.test(value), 'Supply a SELECT query')
  .refine(
    (value) => !value.includes('```') && !/[\x00\r]/u.test(value),
    'No fence delimiters or control characters',
  );
/** An authorization scheme's component id, as pages and regions reference it (`@id`). */
const scheme = z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,127}$/u, 'Authorization scheme component id');

export const entityFieldSchema = z.strictObject({
  type: z.enum(['varchar2', 'number', 'date', 'timestamp']),
  label: text,
  required: z.boolean().default(false),
  readOnly: z.boolean().default(false),
  maxLength: z.number().int().positive().max(32767).optional(),
  formatMask: z.string().min(1).max(255).optional(),
  /** A reviewed shared LOV (id or name) or explicit static values. */
  lov: z
    .union([
      z.strictObject({ shared: z.string().min(1).max(255) }),
      z.strictObject({
        values: z
          .array(z.strictObject({ label: text, value: z.string().min(1).max(255) }))
          .min(1)
          .max(100),
      }),
    ])
    .optional(),
});

export const entityContractV1Schema = z.strictObject({
  schemaVersion: z.literal(ENTITY_SCHEMA_VERSION),
  id,
  label: text,
  pluralLabel: text,
  /** Where rows are read from: complete reviewed SQL or a table/view. */
  read: z.union([
    z.strictObject({ sql }),
    z.strictObject({ table: identifier, owner: identifier.optional() }),
  ]),
  /** Ordered key columns; every one is a declared, required field. */
  key: z.array(identifier).min(1).max(8),
  fields: z.record(identifier, entityFieldSchema),
  authorization: z.strictObject({
    read: z.union([z.strictObject({ scheme }), z.strictObject({ public: z.literal(true) })]),
    write: z.strictObject({ scheme }).optional(),
  }),
  /** Omit for a read-only entity. */
  write: z
    .strictObject({
      table: identifier,
      operations: z
        .array(z.enum(['insert', 'update', 'delete']))
        .min(1)
        .max(3),
      lostUpdate: z.union([z.strictObject({ rowVersion: identifier }), z.literal('rowValues')]),
    })
    .optional(),
  /** Where the contract came from (a review, a ticket); recorded, not interpreted. */
  provenance: z.string().min(1).max(512).optional(),
});
const checksum = z.string().regex(/^[0-9a-f]{64}$/u);
export const relationshipSchema = z.strictObject({
  id,
  target: id,
  targetDigest: checksum.optional(),
  direction: z.enum(['many-to-one', 'one-to-many', 'one-to-one', 'many-to-many']),
  pairs: z
    .array(z.strictObject({ local: identifier, remote: identifier }))
    .min(1)
    .max(8),
  nullable: z.boolean(),
});
export const entityContractV2Schema = entityContractV1Schema.extend({
  schemaVersion: z.literal(2),
  relationships: z.array(relationshipSchema).max(32).default([]),
  keyGeneration: z.record(identifier, z.enum(['database', 'user', 'unknown'])).default({}),
  presentation: z
    .strictObject({
      order: z.array(identifier).max(256).optional(),
      labels: z.record(identifier, text).optional(),
      map: z
        .strictObject({
          title: identifier,
          popup: z.array(identifier).max(4).optional(),
          geometry: z.discriminatedUnion('kind', [
            z.strictObject({
              kind: z.literal('coordinates'),
              latitude: identifier,
              longitude: identifier,
              srid: z.literal(4326),
              invalid: z.literal('omit'),
            }),
            z.strictObject({
              kind: z.literal('spatial'),
              field: identifier,
              srid: z.literal(4326),
              shape: z.enum(['point', 'polygon']),
              invalid: z.literal('omit'),
            }),
          ]),
        })
        .optional(),
      calendar: z
        .strictObject({ title: identifier, start: identifier, end: identifier.optional() })
        .optional(),
    })
    .optional(),
  spatial: z
    .record(
      identifier,
      z.strictObject({
        oracleType: z.literal('MDSYS.SDO_GEOMETRY'),
        srid: z.literal(4326),
        shape: z.enum(['point', 'polygon']),
        nullable: z.boolean(),
      }),
    )
    .optional(),
  observed: z
    .strictObject({
      owner: identifier,
      table: identifier,
      objectType: z.enum(['TABLE', 'VIEW']).optional(),
      targetDigest: checksum,
      metadataDigest: checksum,
      columns: z.record(
        identifier,
        z.strictObject({
          oracleType: text,
          nullable: z.boolean().nullable(),
          length: z.number().int().positive().nullable().optional(),
          precision: z.number().int().nullable().optional(),
          scale: z.number().int().nullable().optional(),
        }),
      ),
    })
    .optional(),
});
export const entityContractSchema = z.discriminatedUnion('schemaVersion', [
  entityContractV1Schema,
  entityContractV2Schema,
]);
export type Relationship = z.infer<typeof relationshipSchema>;
export type EntityContract = z.infer<typeof entityContractSchema>;
export function resolvedField(contract: EntityContract, name: string) {
  const key = Object.keys(contract.fields).find((k) => k.toUpperCase() === name.toUpperCase());
  if (!key) return;
  const entry = contract.fields[key]!;
  const labels = contract.schemaVersion === 2 ? contract.presentation?.labels : undefined;
  const override = labels && Object.entries(labels).find(([k]) => k.toUpperCase() === key.toUpperCase())?.[1];
  return { name: key.toUpperCase(), definition: override ? { ...entry, label: override } : entry };
}
export function orderedFields(contract: EntityContract) {
  const explicit = contract.schemaVersion === 2 ? (contract.presentation?.order ?? []) : [];
  return [...new Set([...explicit, ...Object.keys(contract.fields)].map((k) => k.toUpperCase()))];
}
export function keyPolicy(contract: EntityContract, name: string) {
  return contract.schemaVersion === 2
    ? (Object.entries(contract.keyGeneration).find(([k]) => k.toUpperCase() === name.toUpperCase())?.[1] ??
        'unknown')
    : 'unknown';
}
export function observedType(contract: EntityContract, name: string) {
  return contract.schemaVersion === 2
    ? Object.entries(contract.observed?.columns ?? {}).find(
        ([k]) => k.toUpperCase() === name.toUpperCase(),
      )?.[1].oracleType
    : undefined;
}
export function checkWritableFields(
  contract: EntityContract,
  feature: string,
  fields = orderedFields(contract),
) {
  if (!contract.write) return;
  if (contract.write.operations.includes('insert'))
    for (const key of contract.key) {
      if (keyPolicy(contract, key) === 'unknown')
        throw new Fault(
          'KEY_GENERATION_UNRESOLVED',
          feature + ' needs an explicit insert policy for ' + contract.id + '.' + key + '.',
          2,
        );
    }
  for (const field of fields) {
    const type = observedType(contract, field);
    if (
      type &&
      /(?:TIME ZONE|CLOB|BLOB|LONG|XMLTYPE|INTERVAL)/iu.test(type) &&
      !resolvedField(contract, field)?.definition.readOnly
    )
      throw new Fault(
        'RECIPE_DATATYPE_UNSUPPORTED',
        feature + ' cannot edit ' + contract.id + '.' + field + ' (' + type + ').',
        2,
      );
  }
}

export interface EntityDiagnostic {
  code: string;
  message: string;
  path?: string;
}

/** Checks the schema does not express: field, key and write-contract consistency. */
export function checkEntity(contract: EntityContract): EntityDiagnostic[] {
  const diagnostics: EntityDiagnostic[] = [];
  const add = (code: string, message: string, at?: string) =>
    diagnostics.push({ code, message, ...(at ? { path: at } : {}) });
  const names = Object.keys(contract.fields);
  const upper = new Map<string, string[]>();
  for (const name of names) upper.set(name.toUpperCase(), [...(upper.get(name.toUpperCase()) ?? []), name]);
  for (const [, duplicates] of upper)
    if (duplicates.length > 1)
      add('ENTITY_DUPLICATE_FIELD', `Fields ${duplicates.join(', ')} differ only in case.`, 'fields');
  const field = (name: string) => names.find((candidate) => candidate.toUpperCase() === name.toUpperCase());
  const keys = contract.key.map((name) => name.toUpperCase());
  if (new Set(keys).size !== keys.length) add('ENTITY_KEY_INVALID', 'Key columns repeat.', 'key');
  for (const name of contract.key) {
    const declared = field(name);
    if (!declared) add('ENTITY_KEY_INVALID', `Key column ${name} is not a declared field.`, 'key');
    else {
      const definition = contract.fields[declared]!;
      if (!definition.required)
        add('ENTITY_KEY_INVALID', `Key column ${name} must be required.`, `fields.${declared}`);
      if (definition.type === 'date' || definition.type === 'timestamp')
        add(
          'ENTITY_KEY_INVALID',
          `Key column ${name} is a ${definition.type}; use a number or varchar2 key.`,
          `fields.${declared}`,
        );
    }
  }
  for (const [name, definition] of Object.entries(contract.fields)) {
    if (definition.maxLength !== undefined && definition.type !== 'varchar2')
      add('ENTITY_FIELD_INVALID', `${name}: maxLength applies to varchar2 fields.`, `fields.${name}`);
    if (definition.formatMask !== undefined && definition.type === 'varchar2')
      add('ENTITY_FIELD_INVALID', `${name}: formatMask applies to number and date fields.`, `fields.${name}`);
  }
  if (contract.write) {
    if (!contract.authorization.write)
      add(
        'ENTITY_WRITE_INCOMPLETE',
        'A write contract needs authorization.write (its own scheme).',
        'authorization.write',
      );
    const lost = contract.write.lostUpdate;
    if (typeof lost === 'object') {
      const declared = field(lost.rowVersion);
      if (!declared)
        add(
          'ENTITY_WRITE_INCOMPLETE',
          `Row version column ${lost.rowVersion} is not a declared field.`,
          'write.lostUpdate',
        );
      else if (contract.fields[declared]!.type !== 'number')
        add(
          'ENTITY_WRITE_INCOMPLETE',
          `Row version column ${lost.rowVersion} must be a number.`,
          `fields.${declared}`,
        );
    }
    if (new Set(contract.write.operations).size !== contract.write.operations.length)
      add('ENTITY_WRITE_INCOMPLETE', 'Write operations repeat.', 'write.operations');
    // Inserts set every required field, except read-only key columns the database assigns.
    const unset = Object.entries(contract.fields)
      .filter(
        ([name, definition]) =>
          definition.required && definition.readOnly && !keys.includes(name.toUpperCase()),
      )
      .map(([name]) => name);
    if (contract.write.operations.includes('insert') && unset.length)
      add(
        'ENTITY_WRITE_INCOMPLETE',
        `Inserts cannot set required read-only fields ${unset.join(', ')}.`,
        'fields',
      );
  } else if (contract.authorization.write)
    add(
      'ENTITY_WRITE_INCOMPLETE',
      'authorization.write is set but the entity has no write contract.',
      'authorization.write',
    );
  if (
    'table' in contract.read &&
    contract.write &&
    contract.write.table.toUpperCase() !== contract.read.table.toUpperCase()
  )
    diagnostics.push({
      code: 'ENTITY_WRITE_TABLE',
      message: `Rows are read from ${contract.read.table} but written to ${contract.write.table}; review that both describe the same rows.`,
      path: 'write.table',
    });
  if (contract.schemaVersion === 2) {
    const map = contract.presentation?.map,
      geometry = map?.geometry;
    if (geometry?.kind === 'spatial') {
      const spatial = contract.spatial?.[geometry.field];
      if (!spatial || spatial.srid !== geometry.srid || spatial.shape !== geometry.shape)
        add(
          'ENTITY_SPATIAL_INVALID',
          'Unknown or incompatible geometry ' + geometry.field + '.',
          'presentation.map.geometry.field',
        );
    }
    const geometries = Object.keys(contract.spatial ?? {}).map((f) => f.toUpperCase());
    if (new Set(geometries).size !== geometries.length || geometries.some((field) => upper.has(field)))
      add('ENTITY_SPATIAL_INVALID', 'Spatial columns must have distinct identities.', 'spatial');
    for (const [key, columns] of Object.entries({
      keyGeneration: Object.keys(contract.keyGeneration),
      'presentation.map': map
        ? [
            map.title,
            ...(map.popup ?? []),
            ...(geometry?.kind === 'coordinates' ? [geometry.latitude, geometry.longitude] : []),
          ]
        : [],
      'presentation.calendar': Object.values(contract.presentation?.calendar ?? {}).filter(
        (value): value is string => !!value,
      ),
      'presentation.order': contract.presentation?.order ?? [],
      'presentation.labels': Object.keys(contract.presentation?.labels ?? {}),
      'observed.columns': Object.keys(contract.observed?.columns ?? {}),
    })) {
      const seen = new Set<string>();
      for (const name of columns) {
        const normalized = name.toUpperCase();
        const spatial = key === 'observed.columns' ? contract.spatial?.[name] : undefined;
        const observed = contract.observed?.columns[name];
        const geometryMatches =
          spatial && observed?.oracleType === spatial.oracleType && observed.nullable === spatial.nullable;
        if (
          (!field(name) && !geometryMatches) ||
          seen.has(normalized) ||
          (key === 'keyGeneration' && !keys.includes(normalized))
        )
          add(
            'ENTITY_FIELD_INVALID',
            contract.id + '.' + key + ' contains an unknown, repeated or incompatible field ' + name + '.',
            key + '.' + name,
          );
        seen.add(normalized);
      }
    }
    if (
      contract.observed &&
      'table' in contract.read &&
      (contract.observed.table.toUpperCase() !== contract.read.table.toUpperCase() ||
        (contract.read.owner && contract.observed.owner.toUpperCase() !== contract.read.owner.toUpperCase()))
    )
      add(
        'ENTITY_OBSERVATION_INVALID',
        'The observed owner or table differs from the declared read source.',
        'observed',
      );
    const ids = new Set<string>();
    for (const rel of contract.relationships) {
      const prefix = 'relationships.' + rel.id;
      if (ids.has(rel.id))
        add(
          'ENTITY_RELATIONSHIP_INVALID',
          'Duplicate relationship ' + contract.id + '.' + rel.id + '.',
          prefix,
        );
      ids.add(rel.id);
      for (const side of ['local', 'remote'] as const) {
        const used = new Set<string>();
        rel.pairs.forEach((pair, i) => {
          const name = pair[side].toUpperCase();
          if (used.has(name) || (side === 'local' && !field(name)))
            add(
              'ENTITY_RELATIONSHIP_INVALID',
              contract.id + '.' + rel.id + ' has an unknown or duplicate ' + side + ' field ' + name + '.',
              prefix + '.pairs.' + i + '.' + side,
            );
          used.add(name);
        });
      }
    }
  }
  return diagnostics;
}

/** Canonical JSON (sorted keys) of a parsed contract; its digest identifies the reviewed content. */
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object')
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key])}`)
      .join(',')}}`;
  return JSON.stringify(value);
}
export const entityDigest = (contract: EntityContract) =>
  createHash('sha256').update(canonical(contract), 'utf8').digest('hex');

const directory = (ctx: ProjectContext) => path.join(ctx.root, 'entities');

export interface LoadedEntity {
  id: string;
  file: string;
  schemaVersion: number;
  digest: string;
  contract: EntityContract;
  diagnostics: EntityDiagnostic[];
  fileDigest: string;
  dependencies: { relationship: string; entity: string; file: string; digest: string; fileDigest: string }[];
}

/** Reads and checks one contract; invalid JSON or schema errors are faults, consistency issues diagnostics. */
async function readContract(ctx: ProjectContext, entity: string): Promise<LoadedEntity> {
  if (!/^[a-z][a-z0-9-]{0,62}$/u.test(entity))
    throw new Fault('INVALID_INPUT', `${entity} is not an entity id.`, 2);
  const file = await syncPath(ctx, path.join(directory(ctx), entity + '.json'));
  if (!(await exists(file)))
    throw new Fault('TARGET_NOT_FOUND', `No entity contract entities/${entity}.json.`, 2);
  const raw = await readFile(file, 'utf8');
  if (Buffer.byteLength(raw) > 256 * 1024)
    throw new Fault('INVALID_INPUT', 'Entity contracts are limited to 256 KiB.', 2);
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    throw new Fault('INVALID_INPUT', `entities/${entity}.json is not valid JSON.`, 2);
  }
  const parsed = entityContractSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Fault(
      'ENTITY_INVALID',
      `entities/${entity}.json: ${issue?.path.join('.')} ${issue?.message}`,
      2,
    );
  }
  if (parsed.data.id !== entity)
    throw new Fault(
      'ENTITY_INVALID',
      `entities/${entity}.json declares id ${parsed.data.id}; the file name is the id.`,
      2,
    );
  return {
    id: entity,
    file: path.relative(ctx.root, file).split(path.sep).join('/'),
    schemaVersion: parsed.data.schemaVersion,
    digest: entityDigest(parsed.data),
    contract: parsed.data,
    fileDigest: hash(raw),
    dependencies: [],
    diagnostics: checkEntity(parsed.data),
  };
}

/** Validate one hop without recursively expanding the graph. Domain cycles are legal. */
export async function loadEntity(ctx: ProjectContext, entity: string): Promise<LoadedEntity> {
  return validateRelationships(ctx, await readContract(ctx, entity));
}
export async function validateRelationships(
  ctx: ProjectContext,
  loaded: LoadedEntity,
): Promise<LoadedEntity> {
  const { contract, id: entity } = loaded;
  if (contract.schemaVersion === 1) return loaded;
  const targets = new Map([[entity, loaded]]);
  for (const link of contract.relationships) {
    const report = (message: string, field = 'target') =>
      loaded.diagnostics.push({
        code: 'ENTITY_RELATIONSHIP_INVALID',
        path: 'relationships.' + link.id + '.' + field,
        message: entity + '.' + link.id + ' → ' + link.target + ': ' + message,
      });
    let other = targets.get(link.target);
    if (!other) {
      try {
        other = await readContract(ctx, link.target);
        targets.set(link.target, other);
      } catch (error) {
        if (!(error instanceof Fault)) throw error;
        report(error.message);
        continue;
      }
    }
    loaded.dependencies.push({
      relationship: link.id,
      entity: other.id,
      file: other.file,
      digest: other.digest,
      fileDigest: other.fileDigest,
    });
    if (link.targetDigest && link.targetDigest !== other.digest)
      report('Target contract changed since review.', 'targetDigest');
    const parent = link.direction === 'many-to-one' ? other.contract : contract;
    if (
      ['many-to-one', 'one-to-many'].includes(link.direction) &&
      canonical(parent.key.map((k) => k.toUpperCase())) !==
        canonical(
          link.pairs.map((pair) =>
            (link.direction === 'many-to-one' ? pair.remote : pair.local).toUpperCase(),
          ),
        )
    )
      report('Parent fields must match the ordered key.', 'pairs');
    link.pairs.forEach((pair, index) => {
      const local = resolvedField(contract, pair.local),
        remote = resolvedField(other.contract, pair.remote);
      const prefix = 'pairs.' + index + '.';
      if (
        !remote ||
        Object.keys(other.contract.fields).filter((k) => k.toUpperCase() === pair.remote.toUpperCase())
          .length !== 1
      )
        report('Unknown or ambiguous field ' + pair.remote + '.', prefix + 'remote');
      if (!local || !remote) return;
      const a = observedType(contract, pair.local),
        b = observedType(other.contract, pair.remote);
      if (local.definition.type !== remote.definition.type || (a && b && a.toUpperCase() !== b.toUpperCase()))
        report('Incompatible fields ' + local.name + ' and ' + remote.name + '.', prefix + 'local');
      const dependent = link.direction === 'many-to-one' ? local : remote;
      if (
        ['many-to-one', 'one-to-many'].includes(link.direction) &&
        dependent.definition.required === link.nullable
      )
        report('Nullability differs from ' + dependent.name + '.', 'nullable');
    });
  }
  return loaded;
}
/** Lists every contract with its digest and diagnostics; a broken file is listed with its fault. */
export async function listEntities(ctx: ProjectContext) {
  const dir = directory(ctx);
  const files = (await exists(dir))
    ? (await readdir(dir)).filter((name) => name.endsWith('.json')).sort()
    : [];
  const entities = [];
  for (const name of files) {
    const entity = name.slice(0, -'.json'.length);
    try {
      const loaded = await loadEntity(ctx, entity);
      entities.push({
        id: loaded.id,
        file: loaded.file,
        schemaVersion: loaded.schemaVersion,
        digest: loaded.digest,
        label: loaded.contract.label,
        writable: loaded.contract.write?.operations ?? [],
        ...(loaded.schemaVersion === 2 ? { dependencies: loaded.dependencies } : {}),
        diagnostics: loaded.diagnostics,
      });
    } catch (error) {
      entities.push({
        id: entity,
        file: `entities/${name}`,
        diagnostics: [{ code: (error as Fault).code ?? 'ENTITY_INVALID', message: (error as Error).message }],
      });
    }
  }
  return {
    directory: 'entities',
    entities,
    next: entities.length
      ? 'Use an entity id and digest in a recipe request; fix diagnostics first.'
      : 'Add reviewed contracts as entities/<id>.json.',
  };
}
