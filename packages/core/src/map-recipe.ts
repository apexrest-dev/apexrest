import type { ProjectContext } from './config.ts';
import { Fault } from './result.ts';
import { loadEntity, type LoadedEntity } from './entities.ts';
import { readGuard } from './grid-binding.ts';
import { source } from './recipes.ts';
import {
  lookup,
  reportColumns,
  checkedExpansion,
  type BusinessRequest,
  type Expansion,
} from './business-recipes.ts';
type Input = Extract<BusinessRequest, { recipe: 'map-report' }>;
/** A single reviewed object-click contract. A namespaced scalar key is shared by the layer and its report. */
export async function expandMap(
  ctx: ProjectContext,
  input: Input,
  initial: LoadedEntity,
  selectedTarget?: string,
): Promise<Expansion> {
  const item = 'P' + input.page + '_MAP_KEY',
    map = input.instance + '-map',
    filter = input.instance + '-filter';
  const layers: ({ authorizationScheme?: string | undefined } & Record<string, unknown>)[] = [],
    reports = [],
    bindings = [],
    readSet: Record<string, string> = {};
  const requests = [
    { id: input.instance, entity: initial.id, digest: initial.digest, fields: input.fields },
    ...input.layers,
  ];
  if (new Set(requests.map((l) => l.id)).size !== requests.length)
    throw new Fault('MAP_LAYER_CONFLICT', 'Map layer IDs must be unique.', 2);
  for (const request of requests) {
    const loaded = request.entity === initial.id ? initial : await loadEntity(ctx, request.entity),
      c = loaded.contract;
    if (selectedTarget && c.schemaVersion === 2 && c.observed && c.observed.targetDigest !== selectedTarget)
      throw new Fault(
        'TARGET_CHANGED',
        'Recheck map layer ' + request.id + ' against the selected environment.',
        5,
      );
    if (loaded.digest !== request.digest || loaded.diagnostics.length)
      throw new Fault(
        'MAP_BINDING_CHANGED',
        'Resolve the reviewed source of ' + request.entity + ' first.',
        5,
      );
    readSet[loaded.file] = loaded.fileDigest;
    for (const dependency of loaded.dependencies) readSet[dependency.file] = dependency.fileDigest;
    const roles = c.schemaVersion === 2 ? c.presentation?.map : undefined;
    if (!roles || c.key.length !== 1)
      throw new Fault(
        'MAP_BINDING_UNSUPPORTED',
        c.id + ' requires explicit v2 map roles and a scalar key.',
        2,
      );
    const geo = roles.geometry,
      title = lookup(c, roles.title),
      key = lookup(c, c.key[0]!),
      popup = (roles.popup ?? []).map((name) => lookup(c, name).name);
    if (
      title.definition.type !== 'varchar2' ||
      !['number', 'varchar2'].includes(key.definition.type) ||
      (key.definition.type === 'varchar2' && (!key.definition.maxLength || key.definition.maxLength > 200))
    )
      throw new Fault('MAP_BINDING_UNSUPPORTED', c.id + ' needs a text title and a bounded key.', 2);
    const names =
      geo.kind === 'coordinates'
        ? [lookup(c, geo.latitude).name, lookup(c, geo.longitude).name]
        : [geo.field.toUpperCase()];
    if (geo.kind === 'coordinates' && names.some((f) => lookup(c, f).definition.type !== 'number'))
      throw new Fault('MAP_COORDINATE_TYPE', c.id + ' requires numeric latitude and longitude.', 2);
    const geometry =
      geo.kind === 'coordinates'
        ? { kind: geo.kind, srid: geo.srid, latitude: names[0], longitude: names[1] }
        : { kind: geo.kind, srid: geo.srid, shape: geo.shape, field: names[0] };
    const coordinates =
      geo.kind === 'coordinates'
        ? 'd.' + names[0] + ' between -90 and 90 and d.' + names[1] + ' between -180 and 180'
        : 'd.' +
          names[0] +
          ' is not null and d.' +
          names[0] +
          '.sdo_srid = 4326 and d.' +
          names[0] +
          '.sdo_gtype = ' +
          (geo.shape === 'point' ? '2001' : '2003') +
          ' and sdo_geom.validate_geometry_with_context(d.' +
          names[0] +
          ",0.005) = 'TRUE'";
    const columns = [...new Set([key.name, title.name, ...popup, ...names])];
    if (columns.includes('APX_FEATURE_ID'))
      throw new Fault(
        'MAP_BINDING_UNSUPPORTED',
        'APX_FEATURE_ID is reserved for scoped feature identity.',
        2,
      );
    const expression =
      "'" +
      request.id +
      ":' || " +
      (key.definition.type === 'number'
        ? 'to_char(d.' + key.name + ",'TM9','NLS_NUMERIC_CHARACTERS=''.,''')"
        : 'd.' + key.name);
    const reportColumnsResolved = reportColumns(c, request.fields);
    if (!reportColumnsResolved.some((field) => field.name === key.name))
      throw new Fault(
        'MAP_BINDING_UNSUPPORTED',
        'Show the complete record key in ' + request.id + '.fields.',
        2,
      );
    const sql =
      'select ' +
      columns.map((name) => 'd.' + name).join(', ') +
      ', ' +
      expression +
      ' APX_FEATURE_ID from (\n' +
      source(c, columns) +
      '\n) d where d.' +
      key.name +
      ' is not null and ' +
      coordinates;
    layers.push({
      id: request.id,
      name: c.pluralLabel,
      ...readGuard(c),
      sql,
      keyColumn: 'APX_FEATURE_ID',
      titleColumn: title.name,
      popup,
      geometry,
    });
    const reportId = request.id + '-records',
      fields = reportColumnsResolved.map((col) => col.name);
    const reportSql =
      'select ' +
      fields.map((f) => 'd.' + f).join(', ') +
      ' from (\n' +
      source(c, fields) +
      '\n) d where (:' +
      item +
      ' is null or :' +
      item +
      ' = ' +
      expression +
      ')';
    reports.push({
      id: reportId,
      type: 'classicReport',
      name: c.pluralLabel,
      sql: reportSql,
      columns: reportColumnsResolved,
      itemsToSubmit: [item],
      ...readGuard(c),
      emptyMessage: 'No matching records.',
    });
    bindings.push({
      layer: request.id,
      entity: c.id,
      digest: loaded.digest,
      key: key.name,
      identity: expression,
      read: c.authorization.read,
      geometry,
      report: reportId,
      omitted: 'invalid or missing geometry is excluded from the layer only',
    });
  }
  const common = layers.every((l) => l.authorizationScheme === layers[0]?.authorizationScheme)
    ? readGuard(initial.contract)
    : {};
  const spec = checkedExpansion(
    [
      {
        id: input.page,
        name: input.title,
        ...common,
        regions: [
          { id: filter, type: 'staticContent', name: 'Selection' },
          { id: map, type: 'map', name: input.title, selectionItem: item, layers, ...common },
          ...reports,
        ],
        items: [{ name: item, type: 'textField', label: 'Selected feature', region: filter }],
        buttons: [
          {
            id: 'reset-selection',
            label: 'Show all',
            region: filter,
            action: 'redirectToPage',
            target: { page: input.page, clearCache: [input.page] },
          },
        ],
        refreshes: [{ items: [item], regions: reports.map((r) => r.id) }],
      },
    ],
    {
      layers: bindings,
      filter: item,
      event: 'region/map/spatialmapobjectclick',
      template: 'select-map-record@1',
      selection: 'map-to-reports',
      reverseSelection: false,
      reset: 'clear page cache',
      provider: 'APEX configured map background and browser network access',
      preview: 'partial local drawing only, native object clicks and Spatial support unverified',
    },
    ['Check the configured map service and authenticated native interaction separately.'],
  );
  return { ...spec, readSet };
}
