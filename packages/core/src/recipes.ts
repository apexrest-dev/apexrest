import { z } from 'zod';
import { businessRequest, expandBusiness, type Expansion } from './business-recipes.ts';
import { type ProjectContext, environment, targetDigest } from './config.ts';
import { Fault } from './result.ts';
import { scaffoldSchema, type ScaffoldSpec } from './scaffold-spec.ts';
import { scaffoldSpec } from './scaffold.ts';
import {
  checkReadSet,
  planRecipeAllocations,
  recipeDescriptor,
  recipeProfile,
  resolveScaffoldLovs,
} from './recipe-catalog.ts';
import { hash, canonical } from './fs.ts';
import {
  checkWritableFields,
  keyPolicy,
  orderedFields,
  resolvedField,
  loadEntity,
  type EntityContract,
} from './entities.ts';

/**
 * Compact page requests (`project action:recipe`): a recipe, an entity contract and bounded
 * overrides expand deterministically into an ordinary scaffold specification, which the existing
 * scaffold emitter, ownership checks and shipping workflow then handle. Recipes: `report-form` (an
 * interactive report with a modal create/edit form, or a read-only form) and `filtered-dashboard`
 * (a filter item driving cards and a count chart). The same recipe, contract, pages and overrides
 * always give the same specification and component ids. Contracts with diagnostics, a changed
 * contract digest and unknown overrides are refused before any source changes. The expanded
 * specification is returned; the full-specification scaffold path is unchanged.
 */

const page = z.number().int().min(1).max(99999);
const field = z.string().regex(/^[A-Za-z][A-Za-z0-9_$#]{0,127}$/u);
const label = z.string().trim().min(1).max(240);

export const recipeRequestSchema = z.discriminatedUnion('recipe', [
  z.strictObject({
    recipe: z.literal('report-form'),
    keyBinding: z.literal('composite').optional(),
    version: z.string().optional(),
    expectedPlanDigest: z
      .string()
      .regex(/^[0-9a-f]{64}$/u)
      .optional(),
    entity: z.string().regex(/^[a-z][a-z0-9-]{0,62}$/u),
    entityDigest: z
      .string()
      .regex(/^[a-f0-9]{64}$/u)
      .optional(),
    pages: z.strictObject({ report: page, form: page }),
    overrides: z
      .strictObject({
        reportTitle: label.optional(),
        formTitle: label.optional(),
        /** Report columns in display order (default: every field). */
        columns: z.array(field).min(1).max(100).optional(),
        emptyMessage: label.optional(),
        createLabel: label.optional(),
        sharedLovs: z
          .record(
            field,
            z.strictObject({
              digest: z
                .string()
                .regex(/^[0-9a-f]{64}$/u)
                .optional(),
              nullable: z.boolean().optional(),
              nullDisplay: label.optional(),
              displayExtraValues: z.boolean().optional(),
            }),
          )
          .optional(),
      })
      .default({}),
  }),
  z.strictObject({
    recipe: z.literal('filtered-dashboard'),
    version: z.string().optional(),
    expectedPlanDigest: z
      .string()
      .regex(/^[0-9a-f]{64}$/u)
      .optional(),
    entity: z.string().regex(/^[a-z][a-z0-9-]{0,62}$/u),
    entityDigest: z
      .string()
      .regex(/^[a-f0-9]{64}$/u)
      .optional(),
    pages: z.strictObject({ dashboard: page }),
    overrides: z
      .strictObject({
        title: label.optional(),
        /** The field to filter by; it needs static LOV values (default: the first such field). */
        filter: field.optional(),
        cardTitle: field.optional(),
        cardBody: field.optional(),
      })
      .default({}),
  }),
]);
export type RecipeRequest = z.infer<typeof recipeRequestSchema>;

const upper = (name: string) => name.toUpperCase();
function fieldOf(contract: EntityContract, name: string) {
  const entry = resolvedField(contract, name);
  if (!entry) throw new Fault('RECIPE_FIELD_UNKNOWN', contract.id + ' has no field ' + name + '.', 2);
  return entry;
}
/** Rows of the entity: its table, or its reviewed SQL as an inline view. */
export function source(contract: EntityContract, columns: string[]) {
  const list = columns.join(', ');
  if ('table' in contract.read)
    return `select ${list} from ${contract.read.owner ? `${contract.read.owner}.` : ''}${contract.read.table}`;
  return `select ${list} from (\n${contract.read.sql}\n)`;
}
const itemType = (definition: EntityContract['fields'][string], key: boolean) =>
  key
    ? 'hidden'
    : definition.readOnly
      ? 'displayOnly'
      : definition.lov
        ? 'selectList'
        : definition.type === 'number'
          ? 'numberField'
          : definition.type === 'date' || definition.type === 'timestamp'
            ? 'datePicker'
            : 'textField';

/** Expands a request against a loaded contract; pure and deterministic. */
export function expandRecipe(
  request: RecipeRequest,
  contract: EntityContract,
): { spec: ScaffoldSpec; warnings: string[] } {
  const warnings: string[] = [];
  const readScheme = 'scheme' in contract.authorization.read ? contract.authorization.read.scheme : undefined;
  const keys = contract.key.map(upper);
  const all = orderedFields(contract);
  let pages: unknown[];
  if (request.recipe === 'report-form') {
    const { report, form } = request.pages;
    if (report === form) throw new Fault('INVALID_INPUT', 'The report and form need two different pages.', 2);
    const composite = request.keyBinding === 'composite';
    if (
      composite
        ? contract.schemaVersion !== 2 || keys.length < 2 || contract.write?.operations.includes('insert')
        : keys.length !== 1
    )
      throw new Fault(
        'RECIPE_UNSUPPORTED',
        'Use reviewed v2 composite binding for full keys and update/delete or read-only forms. Composite inserts are unsupported.',
        2,
      );
    const key = keys[0]!;
    const shown = (request.overrides.columns ?? all).map((name) => fieldOf(contract, name).name);
    if (new Set(shown).size !== shown.length) throw new Fault('INVALID_INPUT', 'Report columns repeat.', 2);
    const columns = composite
      ? [...keys, ...shown.filter((n) => !keys.includes(n))]
      : shown.includes(key)
        ? shown
        : [key, ...shown];
    const writable = contract.write;
    if (contract.schemaVersion === 2 && writable) {
      checkWritableFields(contract, request.recipe);
      if (writable.operations.includes('insert') && keys.some((k) => keyPolicy(contract, k) !== 'database'))
        throw new Fault(
          'KEY_GENERATION_UNSUPPORTED',
          'Report-form creation requires database-generated keys.',
          2,
        );
    }
    const explicit = new Map(
      Object.entries(request.overrides.sharedLovs ?? {}).map(([field, settings]) => [upper(field), settings]),
    );
    for (const field of explicit.keys()) {
      const def = fieldOf(contract, field).definition;
      if (!writable || def.readOnly || keys.includes(field) || !def.lov || !('shared' in def.lov))
        throw new Fault(
          'SHARED_LOV_UNSUPPORTED',
          contract.id + '.' + field + ' has no writable shared binding.',
          2,
        );
    }
    const reportId = `${contract.id}-report`;
    const formId = `${contract.id}-form`;
    const items = (composite ? [...keys, ...all.filter((n) => !keys.includes(n))] : all).map((name) => {
      const { definition } = fieldOf(contract, name);
      const isKey = keys.includes(name);
      const type = writable ? itemType(definition, isKey) : isKey ? 'hidden' : 'displayOnly';
      return {
        name: `P${form}_${name}`,
        region: formId,
        type,
        ...(isKey ? {} : { label: definition.label }),
        ...(definition.required && !isKey && type !== 'displayOnly' ? { required: true } : {}),
        ...(definition.formatMask && (type === 'numberField' || type === 'datePicker')
          ? { formatMask: definition.formatMask }
          : {}),
        ...(type === 'selectList' && definition.lov
          ? {
              lov:
                'values' in definition.lov
                  ? definition.lov.values
                  : { shared: definition.lov.shared, nullable: !definition.required, ...explicit.get(name) },
            }
          : {}),
        ...(definition.maxLength && type === 'textField' && contract.schemaVersion === 2
          ? { maxLength: definition.maxLength }
          : {}),
        sourceColumn: name,
        dataType: definition.type,
        ...(isKey ? { primaryKey: true } : {}),
      };
    });
    const operations =
      writable?.operations.map((operation) => (operation === 'insert' ? 'add' : operation)) ?? [];
    pages = [
      {
        id: report,
        name: request.overrides.reportTitle ?? contract.pluralLabel,
        ...(readScheme ? { authorizationScheme: readScheme } : {}),
        regions: [
          {
            id: reportId,
            type: 'interactiveReport',
            name: request.overrides.reportTitle ?? contract.pluralLabel,
            sql: source(contract, columns),
            refreshOnDialogClose: true,
            ...(request.overrides.emptyMessage ? { emptyMessage: request.overrides.emptyMessage } : {}),
            columns: columns.map((name) => {
              const { definition } = fieldOf(contract, name);
              return {
                name,
                heading: definition.label,
                dataType: definition.type,
                ...(definition.formatMask ? { formatMask: definition.formatMask } : {}),
                ...(name === key
                  ? {
                      link: {
                        page: form,
                        items: Object.fromEntries(
                          keys.map((part) => ['P' + form + '_' + part, '#' + part + '#']),
                        ),
                        clearCache: [form],
                      },
                    }
                  : {}),
              };
            }),
          },
        ],
        ...(writable?.operations.includes('insert')
          ? {
              buttons: [
                {
                  id: `create-${contract.id}`,
                  label: request.overrides.createLabel ?? `Create ${contract.label}`,
                  region: reportId,
                  ...(contract.schemaVersion === 2
                    ? { authorizationScheme: contract.authorization.write!.scheme }
                    : {}),
                  target: { page: form, clearCache: [form] },
                },
              ],
            }
          : {}),
      },
      {
        id: form,
        name: request.overrides.formTitle ?? contract.label,
        mode: 'modalDialog',
        // Editable forms need the write scheme; read-only forms the read scheme.
        ...((writable ? contract.authorization.write?.scheme : readScheme)
          ? { authorizationScheme: writable ? contract.authorization.write!.scheme : readScheme }
          : {}),
        regions: [
          writable
            ? {
                id: formId,
                type: 'form',
                name: request.overrides.formTitle ?? contract.label,
                table: writable.table,
                edit: {
                  operations,
                  ...(composite ? { keyColumns: keys } : {}),
                  ...(contract.schemaVersion === 2
                    ? { authorizationScheme: contract.authorization.write!.scheme }
                    : {}),
                  ...(typeof writable.lostUpdate === 'object'
                    ? { rowVersionColumn: upper(writable.lostUpdate.rowVersion) }
                    : {}),
                },
              }
            : {
                id: formId,
                type: 'form',
                name: request.overrides.formTitle ?? contract.label,
                sql:
                  source(contract, all) +
                  ' where ' +
                  keys.map((part) => part + ' = :P' + form + '_' + part).join(' and '),
              },
        ],
        items,
      },
    ];
  } else {
    const { dashboard } = request.pages;
    const filter = request.overrides.filter
      ? fieldOf(contract, request.overrides.filter)
      : Object.keys(contract.fields)
          .map((name) => fieldOf(contract, name))
          .find(({ definition }) => definition.lov && 'values' in definition.lov);
    if (!filter?.definition.lov)
      throw new Fault(
        'RECIPE_UNSUPPORTED',
        'Use a static LOV or select an existing shared LOV field explicitly with overrides.filter.',
        2,
      );
    const filterLov = filter.definition.lov;
    if ('shared' in filterLov && !['number', 'varchar2'].includes(filter.definition.type))
      throw new Fault('RECIPE_UNSUPPORTED', filter.name + ': use a text or number LOV filter.', 2);
    const others = all.filter((name) => !keys.includes(name) && name !== filter.name);
    const title = request.overrides.cardTitle
      ? fieldOf(contract, request.overrides.cardTitle).name
      : others[0];
    const body = request.overrides.cardBody
      ? fieldOf(contract, request.overrides.cardBody).name
      : filter.name;
    if (!title)
      throw new Fault('RECIPE_UNSUPPORTED', 'filtered-dashboard needs a field for the card title.', 2);
    const item = `P${dashboard}_${filter.name}`;
    const predicate = `(:${item} is null or ${filter.name} = :${item})`;
    const cards = `${contract.id}-cards`;
    const chart = `${contract.id}-chart`;
    const columns = [...new Set([...keys, title, body])];
    pages = [
      {
        id: dashboard,
        name: request.overrides.title ?? contract.pluralLabel,
        ...(readScheme ? { authorizationScheme: readScheme } : {}),
        regions: [
          { id: `${contract.id}-filters`, type: 'staticContent', name: 'Filters' },
          {
            id: cards,
            type: 'cards',
            name: contract.pluralLabel,
            sql: `select ${columns.join(', ')} from (\n${source(contract, [...new Set([...columns, filter.name])])}\n) where ${predicate}`,
            itemsToSubmit: [item],
            titleColumn: title,
            bodyColumn: body,
          },
          {
            id: chart,
            type: 'chart',
            name: `${contract.pluralLabel} by ${filter.definition.label}`,
            chartType: 'bar',
            series: [
              {
                id: 'count',
                name: contract.pluralLabel,
                sql: `select ${filter.name} label, count(*) value from (\n${source(contract, [filter.name])}\n) where ${predicate} group by ${filter.name} order by 1`,
                itemsToSubmit: [item],
                labelColumn: 'LABEL',
                valueColumn: 'VALUE',
              },
            ],
          },
        ],
        items: [
          {
            name: item,
            region: `${contract.id}-filters`,
            type: 'selectList',
            label: filter.definition.label,
            lov:
              'values' in filterLov
                ? filterLov.values
                : {
                    shared: filterLov.shared,
                    nullable: true,
                    ...(filter.definition.type === 'number' ? { returnType: 'number' } : {}),
                  },
          },
        ],
        refreshes: [{ items: [item], regions: [cards, chart] }],
      },
    ];
  }
  const spec = scaffoldSchema.safeParse({ pages });
  if (!spec.success) {
    const issue = spec.error.issues[0];
    throw new Fault(
      'RECIPE_INVALID',
      `The expanded specification is invalid at ${issue?.path.join('.')}: ${issue?.message}`,
      5,
    );
  }
  return { spec: spec.data, warnings };
}

export async function runRecipe(
  ctx: ProjectContext,
  input: { request: unknown; env?: string | undefined; dryRun?: boolean | undefined },
) {
  const parsed =
    input.request &&
    typeof input.request === 'object' &&
    'recipe' in input.request &&
    !['report-form', 'filtered-dashboard'].includes(String(input.request.recipe))
      ? businessRequest.safeParse(input.request)
      : recipeRequestSchema.safeParse(input.request);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Fault('INVALID_INPUT', `Recipe request ${issue?.path.join('.')}: ${issue?.message}`, 2);
  }
  const request = parsed.data;
  const entity = await loadEntity(ctx, request.entity);
  if (request.entityDigest && request.entityDigest !== entity.digest)
    throw new Fault(
      'TRANSFORM_CONFLICT',
      `${entity.file} changed since it was reviewed; read it again.`,
      5,
      'conflict',
      {
        file: entity.file,
        currentDigest: entity.digest,
      },
    );
  if (entity.diagnostics.length)
    throw new Fault(
      'ENTITY_INVALID',
      `${entity.file} has diagnostics: ${entity.diagnostics.map((d) => d.code).join(', ')}. Fix the contract first.`,
      2,
    );
  if (
    input.env &&
    entity.contract.schemaVersion === 2 &&
    entity.contract.observed &&
    entity.contract.observed.targetDigest !== targetDigest(environment(ctx, input.env))
  )
    throw new Fault('TARGET_CHANGED', 'Check this entity against the selected environment first.', 5);
  const profile = await recipeProfile(ctx, !input.dryRun || 'instance' in request);
  const detail = request.recipe === 'master-detail' ? await loadEntity(ctx, request.detail) : undefined;
  if (detail && request.recipe === 'master-detail') {
    if (request.detailDigest && request.detailDigest !== detail.digest)
      throw new Fault('TRANSFORM_CONFLICT', detail.file + ' changed since review.', 5, 'conflict');
    if (detail.diagnostics.length)
      throw new Fault(
        'ENTITY_INVALID',
        detail.file + ': ' + detail.diagnostics.map((d) => d.message).join(', '),
        2,
      );
    if (
      input.env &&
      detail.contract.schemaVersion === 2 &&
      detail.contract.observed &&
      detail.contract.observed.targetDigest !== targetDigest(environment(ctx, input.env))
    )
      throw new Fault('TARGET_CHANGED', 'Recheck the detail against the current target.', 5);
  }
  if ('instance' in request) {
    if (profile.release !== '26.2')
      throw new Fault('RECIPE_PROFILE_MISMATCH', 'Business recipes require the pinned 26.2 profile.', 5);
    const sources =
      request.recipe === 'master-detail'
        ? [request.master.source, request.child.source]
        : 'source' in request && request.source
          ? [request.source]
          : [];
    if (
      input.env &&
      sources.some(
        (source) =>
          source.parsingSchema.toUpperCase() !== environment(ctx, input.env).parsingSchema.toUpperCase(),
      )
    )
      throw new Fault(
        'GRID_SOURCE_UNSUPPORTED',
        'The selected parsing schema differs from the table review.',
        5,
      );
  }
  if (request.recipe === 'report-form' && request.keyBinding && profile.release !== '26.2')
    throw new Fault('RECIPE_PROFILE_MISMATCH', 'Composite form keys require 26.2.', 5);
  const descriptor = recipeDescriptor(request.recipe, profile.profile, request.version);
  const expansion: Expansion =
    'instance' in request
      ? await expandBusiness(
          ctx,
          request,
          entity,
          detail,
          input.env ? targetDigest(environment(ctx, input.env)) : undefined,
        )
      : {
          ...expandRecipe(request, entity.contract),
          binding: {
            keys: entity.contract.key,
            operations: request.recipe === 'report-form' ? (entity.contract.write?.operations ?? []) : [],
            relationship: 'not-used',
            read: entity.contract.authorization.read,
          },
        };
  const { spec: expanded, warnings, binding } = expansion;
  const { spec, dependencies } = await resolveScaffoldLovs(ctx, expanded);
  const allocations = await planRecipeAllocations(ctx, spec);
  const readSet = Object.fromEntries([
    [entity.file, entity.fileDigest],
    ...(detail
      ? [[detail.file, detail.fileDigest], ...detail.dependencies.map((d) => [d.file, d.fileDigest])]
      : []),
    ...Object.entries(expansion.readSet ?? {}),
    [ctx.config.toolchain.lockFile, profile.lockDigest],
    ...entity.dependencies.map((d) => [d.file, d.fileDigest]),
    ...dependencies.map((d) => [d.file, d.digest]),
  ]);
  const plan = {
    descriptor,
    profile,
    readSet,
    dependencies,
    allocations,
    binding,
    specDigest: hash(canonical(spec)),
  };
  const raw = JSON.stringify(spec, null, 2) + '\n';
  const base = {
    recipe: request.recipe,
    entity: entity.id,
    entityDigest: entity.digest,
    binding,
    ...(detail ? { detailDigest: detail.digest } : {}),
    descriptor,
    profile,
    dependencies,
    readSet,
    allocations,
    planDigest: hash(canonical(plan)),
    spec,
    ...(warnings.length ? { warnings } : {}),
  };
  if (request.expectedPlanDigest && request.expectedPlanDigest !== base.planDigest)
    throw new Fault(
      'SOURCE_DRIFT',
      'Recipe allocation, source or dependency changed since review.',
      5,
      'conflict',
    );
  if (input.dryRun)
    return { ...base, written: false, next: 'Review the expanded specification, then run without dryRun.' };
  const result = await scaffoldSpec(
    ctx,
    spec,
    raw,
    input.env,
    async () => {
      await checkReadSet(ctx, readSet);
      if (
        canonical(await planRecipeAllocations(ctx, spec)) !== canonical(allocations) ||
        canonical(await recipeProfile(ctx)) !== canonical(profile) ||
        (await loadEntity(ctx, request.entity)).digest !== entity.digest
      )
        throw new Fault(
          'SOURCE_DRIFT',
          `${entity.file} changed before writing; the staged exact input is retained.`,
          5,
        );
    },
    readSet,
  );
  return { ...base, written: true, noOp: result.manifest.count === 0, scaffold: result };
}
