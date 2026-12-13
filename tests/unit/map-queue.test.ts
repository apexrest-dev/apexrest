import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { businessFixture } from '../fixtures/business.ts';
import { runRecipe } from '../../packages/core/src/recipes.ts';
import { inventory, hashFile, writeJson } from '../../packages/core/src/fs.ts';
import { loadEntity, entityContractSchema } from '../../packages/core/src/entities.ts';
import { renderPageBody } from '../../packages/core/src/scaffold-renderer.ts';
import { fragmentSchema } from '../../packages/core/src/scaffold-spec.ts';
import { transitionCatalog } from '../../packages/core/src/queue-recipe.ts';
const [places, zones] = [
  {
    schemaVersion: 2,
    id: 'places',
    label: 'Place',
    pluralLabel: 'Places',
    read: { table: 'PLACES' },
    key: ['ID'],
    keyGeneration: { ID: 'database' },
    fields: {
      ID: { type: 'number', label: 'ID', required: true, readOnly: true },
      NAME: { type: 'varchar2', label: 'Name', required: true, maxLength: 80 },
      LATITUDE: { type: 'number', label: 'Latitude' },
      LONGITUDE: { type: 'number', label: 'Longitude' },
      ADDRESS: { type: 'varchar2', label: 'Address' },
    },
    authorization: { read: { scheme: 'read-places' } },
    presentation: {
      map: {
        title: 'NAME',
        popup: ['ADDRESS'],
        geometry: {
          kind: 'coordinates',
          latitude: 'LATITUDE',
          longitude: 'LONGITUDE',
          srid: 4326,
          invalid: 'omit',
        },
      },
    },
  },
  {
    schemaVersion: 2,
    id: 'zones',
    label: 'Zone',
    pluralLabel: 'Zones',
    read: { table: 'ZONES' },
    key: ['ID'],
    keyGeneration: { ID: 'database' },
    fields: {
      ID: { type: 'number', label: 'ID', required: true, readOnly: true },
      NAME: { type: 'varchar2', label: 'Name', required: true, maxLength: 80 },
    },
    authorization: { read: { scheme: 'read-zones' } },
    spatial: { SHAPE: { oracleType: 'MDSYS.SDO_GEOMETRY', srid: 4326, shape: 'polygon', nullable: true } },
    presentation: {
      map: {
        title: 'NAME',
        geometry: { kind: 'spatial', field: 'SHAPE', shape: 'polygon', srid: 4326, invalid: 'omit' },
      },
    },
  },
] as const;
const map = {
  recipe: 'map-report',
  instance: 'places',
  entity: 'places',
  page: 61,
  title: 'Sales coverage',
  fields: ['ID', 'NAME', 'ADDRESS'],
  layers: [
    {
      id: 'zones',
      entity: 'zones',
      digest: 'ec67f1e331c38559e2547f3b91c06d00d631c93dae73f4b9199cb7d2f12b6532',
      fields: ['ID', 'NAME'],
    },
  ],
};
test('two sources share layer-qualified identity with their respective report and retain separate read rights', async (t) => {
  const { ctx, files } = await businessFixture(t);
  for (const c of [places, zones]) await files(c.id, c);
  const digest = (await loadEntity(ctx, 'zones')).digest;
  const request = { ...map, layers: [{ ...map.layers[0], digest }] };
  const result = await runRecipe(ctx, { request, dryRun: true });
  const source = renderPageBody(result.spec.pages[0]!, '26.2');
  for (const id of ['places', 'zones']) {
    assert.equal(source.split("'" + id + ":' || to_char(d.ID").length - 1, 2);
    assert.equal(source.split('authorizationScheme: @read-' + id).length - 1, 2);
    assert.ok(result.readSet['entities/' + id + '.json']);
  }
  for (const s of [
    'between -90 and 90',
    'between -180 and 180',
    'sdo_gtype = 2003',
    'sdo_srid = 4326',
    'validate_geometry_with_context',
    '&ADDRESS!HTML.',
    'region/map/spatialmapobjectclick',
    'this.data.id',
    'P61_MAP_KEY',
    'reset-selection',
    'No matching records.',
  ])
    assert.ok(source.includes(s), s);
  assert.equal(result.binding.reverseSelection, false);
  assert.equal(fragmentSchema.safeParse({ regions: result.spec.pages[0]!.regions }).success, false);
  assert.throws(() => renderPageBody(result.spec.pages[0]!, '26.1'));
  const initial = await runRecipe(ctx, { request });
  assert.ok(initial.written);
  const next = await runRecipe(ctx, { request });
  assert.ok('noOp' in next && next.noOp);
  await files('zones', { ...zones, label: 'Boundary' });
  await assert.rejects(runRecipe(ctx, { request }), { code: 'MAP_BINDING_CHANGED' });
});
test('unknown Spatial roles, invalid key or coordinate and ambiguous IDs fail before writing', async (t) => {
  const { ctx, app, files } = await businessFixture(t),
    before = await inventory(app);
  await files('places', places);
  await files('zones', zones);
  for (const change of [{ srid: 3857 }, { shape: 'line' }])
    assert.equal(
      entityContractSchema.safeParse({
        ...zones,
        presentation: { map: { title: 'NAME', geometry: { ...zones.presentation.map.geometry, ...change } } },
      }).success,
      false,
    );
  await assert.rejects(runRecipe(ctx, { request: { ...map, layers: [], fields: ['NAME'] } }), {
    code: 'MAP_BINDING_UNSUPPORTED',
  });
  await assert.rejects(
    runRecipe(ctx, { request: { ...map, layers: [{ ...map.layers[0], id: map.instance }] } }),
    { code: 'MAP_LAYER_CONFLICT' },
  );
  await files('places', {
    ...places,
    fields: { ...places.fields, LATITUDE: { type: 'date', label: 'Lat' } },
  });
  await assert.rejects(runRecipe(ctx, { request: { ...map, layers: [] } }), { code: 'MAP_COORDINATE_TYPE' });
  assert.deepEqual(await inventory(app), before);
});
const queue = {
  schemaVersion: 2,
  id: 'queue',
  label: 'Customer',
  pluralLabel: 'Customers',
  read: { table: 'CUSTOMERS' },
  key: ['ID'],
  keyGeneration: { ID: 'database' },
  fields: {
    ID: { type: 'number', label: 'ID', required: true, readOnly: true },
    NAME: { type: 'varchar2', label: 'Name', required: true, maxLength: 80 },
    STATUS: { type: 'varchar2', label: 'Status', lov: { shared: 'status-list' } },
    VERSION_NO: { type: 'number', label: 'Version', required: true, readOnly: true },
  },
  authorization: { read: { scheme: 'read-queue' } },
};
const catalog = {
  version: 1,
  entity: 'queue',
  status: 'STATUS',
  expectedVersion: 'VERSION_NO',
  actions: [
    {
      id: 'approve',
      label: 'Approve',
      authorization: 'can-approve',
      signature: {
        package: 'TASK_API',
        procedure: 'APPROVE',
        overload: null,
        uniqueNamedCall: true,
        parameters: [
          { name: 'P_ID', type: 'NUMBER', mode: 'in' },
          { name: 'P_VERSION', type: 'NUMBER', mode: 'in' },
        ],
      },
      bindings: { P_ID: { from: 'key' }, P_VERSION: { from: 'expected-version' } },
      transaction: 'caller',
      serverChecks: { permission: true, state: true, expectedVersion: true },
      result: { adapter: 'return-or-raise', stale: -20021, denied: -20022 },
      messages: {
        success: 'Approved',
        denied: 'Access denied',
        stale: 'Reload record',
        unknown: 'State unknown',
      },
      readback: 'reload-queue',
    },
    {
      id: 'reject',
      label: 'Reject',
      authorization: 'can-reject',
      signature: {
        package: 'TASK_API',
        procedure: 'REJECT_TASK',
        overload: '2',
        uniqueNamedCall: true,
        parameters: [
          { name: 'P_ID', type: 'NUMBER', mode: 'in' },
          { name: 'P_VERSION', type: 'NUMBER', mode: 'in' },
          { name: 'P_REASON', type: 'VARCHAR2', mode: 'in' },
          { name: 'P_RESULT', type: 'VARCHAR2', mode: 'out' },
        ],
      },
      bindings: {
        P_ID: { from: 'key' },
        P_VERSION: { from: 'expected-version' },
        P_REASON: { from: 'literal', value: "Doesn't qualify" },
        P_RESULT: { from: 'outcome' },
      },
      transaction: 'caller',
      serverChecks: { permission: true, state: true, expectedVersion: true },
      result: { adapter: 'out-status', success: 'OK', denied: 'DENIED', stale: 'STALE' },
      messages: {
        success: 'Rejected',
        denied: 'Access denied',
        stale: 'Reload record',
        unknown: 'State unknown',
      },
      readback: 'reload-queue',
    },
  ],
};
const transitions = {
  recipe: 'work-queue',
  instance: 'tasks',
  entity: 'queue',
  title: 'Review queue',
  status: 'STATUS',
  filter: "STATUS = 'ACTIVE'",
  pages: { queue: 63, detail: 64 },
  actions: {
    id: 'queue',
    digest: '8aaea526ecba64489b95646b1e74bed91c1d8cd6ca9cff4241a8cb9dd1989e1d',
    enabled: ['approve', 'reject'],
  },
};
async function setup(t: TestContext) {
  const { ctx, app, files } = await businessFixture(t);
  await files('queue', queue);
  const file = path.join(ctx.root, 'actions/queue.json');
  const withActions = async (value: unknown) => {
    await writeJson(file, value);
    return { ...transitions, actions: { ...transitions.actions, digest: await hashFile(file) } };
  };
  return { ctx, app, withActions };
}
test('queue is read-only by default and API transitions require no DML grant', async (t) => {
  const { ctx, withActions } = await setup(t);
  const none = await runRecipe(ctx, { request: { ...transitions, actions: undefined }, dryRun: true });
  assert.equal(none.binding.mode, 'read-only');
  assert.doesNotMatch(
    renderPageBody(none.spec.pages[1]!, '26.2'),
    /submitPage|TASK_API|formAutoRowProcessing/u,
  );
  const request = await withActions(catalog);
  const r = await runRecipe(ctx, { request, dryRun: true });
  const source = r.spec.pages.map((p) => renderPageBody(p, '26.2')).join('\n');
  assert.equal(source.split("STATUS = 'ACTIVE'").length - 1, 2);
  assert.equal(r.binding.mode, 'api-only');
  assert.equal(r.readSet['actions/queue.json'], request.actions.digest);
  for (const id of ['approve', 'reject'])
    assert.equal(source.split('authorizationScheme: @can-' + id).length - 1, 3);
  for (const s of [
    "TASK_API.APPROVE(P_ID => apex_session_state.get_number(p_item => 'P64_ID'), P_VERSION => apex_session_state.get_number(p_item => 'P64_VERSION_NO')",
    'TASK_API.REJECT_TASK',
    "P_REASON => 'Doesn''t qualify'",
    'P_RESULT => l_outcome',
    'l_outcome is null',
    'pragma exception_init(e_stale, -20021);',
    'pragma exception_init(e_denied, -20022);',
    'when e_stale then',
    'when e_denied then',
    'when others then',
    'raise_application_error(co_unknown_code, co_unknown_message)',
    'raise e_unknown;',
    '<<apply_transition>>',
    'end apply_transition;',
    'Access denied',
    'State unknown',
    'readback-reject',
    'read-queue',
  ])
    assert.ok(source.includes(s), s);
  assert.doesNotMatch(
    source,
    /\bcommit\b|\bupdate\s+customers|autonomous_transaction|formAutoRowProcessing|to_number\(|sqlcode\s*=|raise_application_error\(-/iu,
  );
  assert.equal((await runRecipe(ctx, { request, dryRun: true })).planDigest, r.planDigest);
  const changed = await withActions({
    ...catalog,
    actions: catalog.actions.map((a) => ({ ...a, label: 'Review now' })),
  });
  await assert.rejects(runRecipe(ctx, { request }), { code: 'TRANSITION_DIGEST_CHANGED' });
  await assert.rejects(runRecipe(ctx, { request: { ...changed, expectedPlanDigest: r.planDigest } }), {
    code: 'SOURCE_DRIFT',
  });
});
test('unknown outcomes, ambiguous signatures and missing security or version fail closed', async (t) => {
  const { ctx, app, withActions } = await setup(t),
    before = await inventory(app);
  const [first, second] = catalog.actions;
  for (const key of [
    'authorization',
    'signature',
    'transaction',
    'serverChecks',
    'messages',
    'result',
    'readback',
  ]) {
    const value = { ...catalog, actions: [{ ...first, [key]: undefined }, second] };
    assert.equal(transitionCatalog.safeParse(value).success, false);
    await assert.rejects(runRecipe(ctx, { request: await withActions(value) }));
  }
  for (const change of [
    { bindings: { ...first!.bindings, P_VERSION: { from: 'literal', value: 1 } } },
    { result: { ...first!.result, denied: -20021 } },
    {
      signature: {
        ...first!.signature,
        parameters: [first!.signature.parameters[0], first!.signature.parameters[0]],
      },
    },
    {
      signature: {
        ...first!.signature,
        parameters: first!.signature.parameters.map((p) => ({ ...p, type: 'VARCHAR2' })),
      },
    },
    { messages: { ...first!.messages, unknown: first!.messages.success } },
  ]) {
    await assert.rejects(
      runRecipe(ctx, {
        request: await withActions({ ...catalog, actions: [{ ...first, ...change }, second] }),
      }),
      { code: 'TRANSITION_BINDING_INVALID' },
    );
  }
  await assert.rejects(
    runRecipe(ctx, { request: { ...transitions, filter: '1=1; commit', actions: undefined } }),
  );
  assert.deepEqual(await inventory(app), before);
});
