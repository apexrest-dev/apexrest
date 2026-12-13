import { z } from 'zod';
import { Fault } from './result.ts';
import { identifier, type ProjectContext } from './config.ts';
import { type LoadedEntity, type EntityContract, observedType, resolvedField } from './entities.ts';
import { scaffoldSchema, type ScaffoldSpec } from './scaffold-spec.ts';
import {
  gridBinding,
  gridPresentation,
  tableReview,
  gridMode,
  scalarLink,
  readGuard,
  requireTable,
} from './grid-binding.ts';
import { expandRecipe, source, recipeRequestSchema } from './recipes.ts';
import { sha } from './source-journal.ts';
import { expandQueue } from './queue-recipe.ts';
import { expandMap } from './map-recipe.ts';
import { validateSpec } from './scaffold-renderer.ts';

const id = z.string().regex(/^[a-z][a-z0-9-]{0,62}$/u);
const page = z.number().int().min(1).max(9998);
const title = z.string().trim().min(1).max(240);
const common = {
  version: z.string().optional(),
  instance: id,
  entity: id,
  entityDigest: sha.optional(),
  expectedPlanDigest: sha.optional(),
};
const facets = z.strictObject({
  item: z.string().regex(/^P\d+_[A-Z][A-Z0-9_]*$/u),
  type: z.enum(['search', 'checkboxGroup', 'radioGroup']),
  label: title,
  columns: z.array(identifier).min(1).max(20),
});
export const businessRequest = z.discriminatedUnion('recipe', [
  z.strictObject({
    ...common,
    recipe: z.literal('work-queue'),
    title,
    status: identifier,
    filter: z.string().min(1).max(4000),
    pages: z.strictObject({ queue: page, detail: page }),
    actions: z.strictObject({ id, digest: sha, enabled: z.array(id).min(1).max(10) }).optional(),
  }),
  z.strictObject({
    ...common,
    recipe: z.literal('map-report'),
    page,
    title,
    fields: z.array(identifier).min(1).max(30),
    layers: z
      .array(z.strictObject({ id, entity: id, digest: sha, fields: z.array(identifier).min(1).max(30) }))
      .max(5)
      .default([]),
  }),
  z.strictObject({
    ...common,
    recipe: z.literal('editable-grid'),
    page,
    mode: gridMode,
    source: tableReview,
    keyBinding: z.literal('composite').optional(),
    overrides: gridPresentation.default({}),
  }),
  z.strictObject({
    ...common,
    recipe: z.literal('master-detail'),
    page,
    detail: id,
    detailDigest: sha.optional(),
    relationship: id,
    master: z.strictObject({ source: tableReview, mode: gridMode, overrides: gridPresentation.default({}) }),
    child: z.strictObject({
      source: tableReview,
      mode: gridMode,
      overrides: gridPresentation.default({}),
      creation: z.literal('saved-master-only').optional(),
    }),
    title: title.optional(),
  }),
  z.strictObject({
    ...common,
    recipe: z.literal('faceted-search'),
    page,
    fields: z.array(identifier).min(1).max(100),
    facets: z.array(facets).min(1).max(20),
    title: title.optional(),
    emptyMessage: title.optional(),
  }),
  z.strictObject({
    ...common,
    recipe: z.literal('event-calendar'),
    pages: z.strictObject({ calendar: page, details: page }),
    mode: gridMode,
    roles: z.strictObject({ title: identifier, start: identifier, end: identifier.optional() }).optional(),
    temporal: z.strictObject({
      clock: z.literal('wall-clock'),
      datatype: z.literal('DATE'),
      allDay: z.literal(false),
      showTime: z.literal(true),
      end: z.enum(['exclusive', 'absent']),
      nullableEnd: z.boolean(),
      validation: z.enum(['end-after-start', 'source-enforced']),
    }),
    source: tableReview.optional(),
    title: title.optional(),
    initialDate: z.iso.date().optional(),
  }),
]);
export type BusinessRequest = z.infer<typeof businessRequest>;
export interface Expansion {
  spec: ScaffoldSpec;
  binding: Record<string, unknown>;
  warnings: string[];
  readSet?: Record<string, string>;
}
export function checkedExpansion(
  pages: unknown[],
  binding: Record<string, unknown>,
  warnings: string[] = [],
): Expansion {
  const result = scaffoldSchema.safeParse({ pages });
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new Fault('RECIPE_INVALID', issue?.path.join('.') + ': ' + issue?.message, 2);
  }
  validateSpec(result.data);
  return { spec: result.data, binding, warnings };
}
export function lookup(c: EntityContract, name: string) {
  const field = resolvedField(c, name);
  if (!field) throw new Fault('RECIPE_FIELD_UNKNOWN', c.id + '.fields.' + name + ' does not exist.', 2);
  return field;
}
export function readOnly(c: EntityContract): EntityContract {
  const { write: _write, ...rest } = c;
  return { ...rest, authorization: { read: c.authorization.read } };
}
export function reportColumns(c: EntityContract, fields: string[]) {
  const seen = new Set<string>();
  return fields.map((field) => {
    const { name, definition } = lookup(c, field);
    if (seen.has(name)) throw new Fault('RECIPE_FIELD_DUPLICATE', c.id + '.fields.' + name + ' repeats.', 2);
    seen.add(name);
    return {
      name,
      heading: definition.label,
      dataType: definition.type,
      ...(definition.formatMask ? { formatMask: definition.formatMask } : {}),
    };
  });
}
export async function expandBusiness(
  _ctx: ProjectContext,
  r: BusinessRequest,
  loaded: LoadedEntity,
  detail: LoadedEntity | undefined,
  selectedTarget?: string,
): Promise<Expansion> {
  const c = loaded.contract;
  if (r.recipe === 'work-queue') return expandQueue(_ctx, r, c);
  if (r.recipe === 'map-report') return expandMap(_ctx, r, loaded, selectedTarget);
  if (r.recipe === 'editable-grid') {
    const grid = gridBinding(c, {
      id: r.instance + '-grid',
      page: r.page,
      source: r.source,
      mode: r.mode,
      presentation: r.overrides,
      composite: !!r.keyBinding,
    });
    return checkedExpansion(
      [{ id: r.page, name: r.overrides.title ?? c.pluralLabel, ...readGuard(c), regions: [grid.region] }],
      grid.binding,
    );
  }
  if (r.recipe === 'master-detail') {
    if (!detail) throw new Fault('RELATIONSHIP_UNSUPPORTED', 'Supply the reviewed detail entity.', 2);
    const child = detail.contract;
    if (r.child.source.parsingSchema.toUpperCase() !== r.master.source.parsingSchema.toUpperCase())
      throw new Fault('GRID_SOURCE_UNSUPPORTED', 'Both grids need the same parsing schema.', 2);
    const link = scalarLink(c, child, r.relationship);
    const master = gridBinding(c, {
      id: r.instance + '-master',
      page: r.page,
      mode: r.master.mode,
      presentation: r.master.overrides,
      source: r.master.source,
    });
    if (
      r.child.mode === 'write' &&
      child.write?.operations.includes('insert') &&
      r.child.creation !== 'saved-master-only'
    )
      throw new Fault(
        'GRID_PARENT_UNSAVED',
        'Detail inserts require creation: saved-master-only. Save and select the master first.',
        2,
      );
    const grid = gridBinding(child, {
      id: r.instance + '-detail',
      page: r.page,
      mode: r.child.mode,
      presentation: r.child.overrides,
      source: r.child.source,
      detail: { ...link, master: master.region.id },
    });
    return checkedExpansion(
      [
        {
          id: r.page,
          name: r.title ?? c.pluralLabel,
          ...readGuard(c),
          regions: [master.region, grid.region],
        },
      ],
      {
        master: master.binding,
        detail: grid.binding,
        relationship: link,
        creation: 'saved-master-only',
        cascadeDelete: false,
        unsavedMaster: 'unsupported',
      },
    );
  }
  if (r.recipe === 'faceted-search') {
    const columns = reportColumns(c, r.fields),
      selected = columns.map((x) => x.name);
    const names = new Set<string>();
    const definitions = r.facets.map((f) => {
      if (!f.item.startsWith('P' + r.page + '_') || names.has(f.item))
        throw new Fault('FACET_ITEM_CONFLICT', 'Missing page prefix or duplicate facet ' + f.item, 2);
      names.add(f.item);
      const fields = f.columns.map((field) => lookup(c, field));
      if (
        new Set(fields.map((field) => field.name)).size !== fields.length ||
        (f.type !== 'search' && fields.length !== 1)
      )
        throw new Fault(
          'FACET_UNSUPPORTED',
          'Facet ' + f.item + ' needs distinct columns and one source per list.',
          2,
        );
      for (const field of fields) {
        if (
          !selected.includes(field.name) ||
          !(f.type === 'search' ? ['varchar2'] : ['varchar2', 'number']).includes(field.definition.type) ||
          /LOB/iu.test(observedType(c, field.name) ?? '')
        )
          throw new Fault(
            'FACET_UNSUPPORTED',
            f.item + ': ' + c.id + '.fields.' + field.name + ' needs a compatible visible projection.',
            2,
          );
      }
      return { ...f, columns: fields.map((f) => f.name) };
    });
    const filteredRegion = r.instance + '-results';
    const emptyMessage = r.emptyMessage ?? 'No matching records.';
    return checkedExpansion(
      [
        {
          id: r.page,
          name: r.title ?? c.pluralLabel,
          ...readGuard(c),
          regions: [
            {
              id: r.instance + '-filters',
              type: 'facetedSearch',
              name: 'Filters',
              ...readGuard(c),
              filteredRegion,
              facets: definitions,
            },
            {
              id: filteredRegion,
              type: 'classicReport',
              name: c.pluralLabel,
              ...readGuard(c),
              sql: source(c, selected),
              columns,
              emptyMessage,
            },
          ],
        },
      ],
      {
        filteredRegion,
        facets: definitions,
        emptyMessage,
        defaults: 'none',
        nullSelection: 'native distinct values only',
        reset: 'native clear filters',
        refresh: 'native filtered region',
      },
    );
  }
  return calendar(r, c);
}
function calendar(r: Extract<BusinessRequest, { recipe: 'event-calendar' }>, c: EntityContract) {
  const roles = r.roles ?? (c.schemaVersion === 2 ? c.presentation?.calendar : undefined);
  if (!roles || c.key.length !== 1 || r.pages.calendar === r.pages.details)
    throw new Fault(
      'CALENDAR_UNSUPPORTED',
      'Declare title and date roles, two distinct pages and one scalar key.',
      2,
    );
  const display = lookup(c, roles.title),
    start = lookup(c, roles.start),
    end = roles.end ? lookup(c, roles.end) : undefined;
  if (
    new Set([display.name, start.name, ...(end ? [end.name] : [])]).size !== (end ? 3 : 2) ||
    display.definition.type !== 'varchar2' ||
    !start.definition.required
  )
    throw new Fault(
      'CALENDAR_UNSUPPORTED',
      'Use distinct fields, a character title and a required start date.',
      2,
    );
  for (const field of end ? [start, end] : [start]) {
    const exact = observedType(c, field.name);
    if (field.definition.type !== 'date' || (exact && exact.toUpperCase() !== 'DATE'))
      throw new Fault(
        'CALENDAR_DATATYPE_UNSUPPORTED',
        c.id + '.fields.' + field.name + ' requires Oracle DATE without conversion.',
        2,
      );
  }
  if (
    (end ? 'exclusive' : 'absent') !== r.temporal.end ||
    r.temporal.nullableEnd !== (end ? !end.definition.required : false) ||
    (r.temporal.validation === 'end-after-start' && (!end || r.mode !== 'write'))
  )
    throw new Fault(
      'CALENDAR_END_UNSUPPORTED',
      'End role, nullability and requested validation must match the source and mode.',
      2,
    );
  const write = r.mode === 'write';
  if (write) {
    if (!r.source || c.schemaVersion !== 2)
      throw new Fault(
        'CALENDAR_WRITE_UNSUPPORTED',
        'Writable events require a reviewed v2 table mapping.',
        2,
      );
    requireTable(c, r.source, 'write');
    for (const f of end ? [start, end] : [start])
      if (f.definition.readOnly || f.definition.lov)
        throw new Fault('CALENDAR_WRITE_UNSUPPORTED', f.name + ' needs a writable date editor.', 2);
  }
  const { calendar, details } = r.pages,
    key = c.key[0]!.toUpperCase();
  const roleFields = [...new Set([key, display.name, start.name, ...(end ? [end.name] : [])])];
  const form = expandRecipe(
    recipeRequestSchema.parse({
      recipe: 'report-form',
      entity: c.id,
      pages: { report: calendar, form: details },
    }),
    write ? c : readOnly(c),
  ).spec;
  const detail = form.pages[1]!,
    calendarId = r.instance + '-calendar';
  if (write) {
    detail.regions[0]!.authorizationScheme = readGuard(c).authorizationScheme;
    const region = detail.regions[0]!;
    if (region.type === 'form' && region.edit)
      region.edit.authorizationScheme = c.authorization.write!.scheme;
    for (const item of detail.items ?? [])
      if (item.type === 'datePicker' && [start.name, end?.name].includes(item.sourceColumn)) {
        item.showTime = true;
        item.formatMask = 'YYYY-MM-DD HH24:MI:SS';
      }
    if (end && r.temporal.validation === 'end-after-start') {
      const a = 'P' + details + '_' + start.name,
        b = 'P' + details + '_' + end.name;
      detail.validations = [
        {
          id: 'date-order',
          plsql:
            'return case when :' +
            b +
            ' is null then true\n' +
            'when to_date(:' +
            b +
            " default null on conversion error, 'FXYYYY-MM-DD HH24:MI:SS') > " +
            'to_date(:' +
            a +
            " default null on conversion error, 'FXYYYY-MM-DD HH24:MI:SS') then true\n" +
            'else false end;',
          item: b,
          errorMessage: 'End must follow start.',
          authorizationScheme: c.authorization.write!.scheme,
        },
      ];
    }
  }
  const link = {
    page: details,
    items: { ['P' + details + '_' + key]: '#' + key + '#' },
    clearCache: [details],
  };
  const calendarPage = {
    id: calendar,
    name: r.title ?? c.pluralLabel,
    ...readGuard(c),
    regions: [
      {
        id: calendarId,
        type: 'calendar',
        name: r.title ?? c.pluralLabel,
        ...readGuard(c),
        sql: source(c, roleFields),
        displayColumn: display.name,
        startDateColumn: start.name,
        endDateColumn: end?.name,
        keyColumn: key,
        showTime: true,
        initialDate: r.initialDate,
        link,
        refreshOnDialogClose: true,
      },
    ],
    ...(write && form.pages[0]!.buttons
      ? {
          buttons: form.pages[0]!.buttons.map((button) => ({
            ...button,
            region: calendarId,
            authorizationScheme: c.authorization.write!.scheme,
          })),
        }
      : {}),
  };
  return checkedExpansion([calendarPage, detail], {
    mode: r.mode,
    roles,
    temporal: r.temporal,
    link,
    operations: write ? c.write!.operations : [],
    read: c.authorization.read,
    write: write ? c.authorization.write : null,
    refresh: 'apexafterclosedialog',
    conversions: 'none',
  });
}
