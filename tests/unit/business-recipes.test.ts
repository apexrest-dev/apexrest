import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, appendFile } from 'node:fs/promises';
import { businessFixture, contracts, samples } from '../fixtures/business.ts';
import { runRecipe } from '../../packages/core/src/recipes.ts';
import { inventory } from '../../packages/core/src/fs.ts';
import { gridBinding } from '../../packages/core/src/grid-binding.ts';
import { entityContractSchema } from '../../packages/core/src/entities.ts';
import { renderPageBody } from '../../packages/core/src/scaffold-renderer.ts';

test('master detail and standalone mapper keep rights, exact operations, keys, editor contracts and mappings', async (t) => {
  const { ctx } = await businessFixture(t);
  const first = await runRecipe(ctx, { request: samples[0], dryRun: true });
  const source = renderPageBody(first.spec.pages[0]!, '26.2');
  for (const id of ['accounts', 'orders']) {
    assert.match(source, new RegExp('authorizationScheme: @read-' + id, 'u'));
    assert.match(source, new RegExp('authorizationScheme: @write-' + id, 'u'));
    for (const action of ['add', 'update', 'delete']) assert.ok(source.includes(action + ': @write-' + id));
  }
  assert.match(source, /masterColumn: @ID/u);
  assert.match(source, /masterRegion: @orders-master/u);
  assert.match(source, /rowVersionColumn: VERSION_NO/u);
  assert.match(source, /lostUpdateType: rowValues/u);
  assert.equal(
    new Set([...source.matchAll(/savedReportMappingIdentifier: (\d+)/gu)].map((m) => m[1])).size,
    2,
  );
  assert.equal(first.binding.unsavedMaster, 'unsupported');
  assert.deepEqual(
    (await runRecipe(ctx, { request: samples[0], dryRun: true })).allocations,
    first.allocations,
  );
  const standalone = await runRecipe(ctx, { request: samples[1], dryRun: true });
  const master = first.spec.pages[0]!.regions[0]!;
  const grid = standalone.spec.pages[0]!.regions[0]!;
  assert.ok(master.type === 'interactiveGrid' && grid.type === 'interactiveGrid');
  assert.deepEqual(master.columns, grid.columns);
  assert.deepEqual(master.edit, grid.edit);
  const read = await runRecipe(ctx, { request: samples[2], dryRun: true });
  assert.doesNotMatch(renderPageBody(read.spec.pages[0]!, '26.2'), /saveButton|AutoRowProcessing/u);
  await runRecipe(ctx, { request: samples[0] });
  const repeated = await runRecipe(ctx, { request: samples[0] });
  assert.ok('scaffold' in repeated && repeated.noOp);
  const file = path.join(ctx.root, ctx.config.application.sourceDir, repeated.scaffold.files[0]!);
  await appendFile(file, '// manual\n');
  await assert.rejects(runRecipe(ctx, { request: samples[0] }), { code: 'ALLOCATION_CONFLICT' });
  assert.match(await readFile(file, 'utf8'), /manual/u);
});
test('native grid rejects implicit rights, unsupported metadata, foreign sources, unknown keys and unsaved-parent creation', async (t) => {
  const { ctx, app } = await businessFixture(t),
    before = await inventory(app);
  const input = {
    id: 'a',
    page: 31,
    mode: 'write' as const,
    presentation: {},
    source: { kind: 'table' as const, table: 'ACCOUNTS', parsingSchema: 'LOCAL' },
  };
  const original = contracts[1]!;
  for (const [changes, code] of [
    [{ read: { sql: 'select * from accounts' } }, 'GRID_SOURCE_UNSUPPORTED'],
    [{ read: { table: 'ACCOUNTS', owner: 'OTHER' } }, 'GRID_SOURCE_UNSUPPORTED'],
    [{ write: undefined }, 'GRID_WRITE_UNSUPPORTED'],
    [{ keyGeneration: {} }, 'KEY_GENERATION_UNRESOLVED'],
    [
      { fields: { ...original.fields, NAME: { ...original.fields.NAME, formatMask: 'X' } } },
      'GRID_COLUMN_UNSUPPORTED',
    ],
    [
      { fields: { ...original.fields, NAME: { ...original.fields.NAME, lov: { shared: 'x' } } } },
      'GRID_COLUMN_UNSUPPORTED',
    ],
  ] as const)
    assert.throws(() => gridBinding(entityContractSchema.parse({ ...original, ...changes }), input), {
      code,
    });
  await assert.rejects(
    runRecipe(ctx, { request: { ...samples[0], child: { ...samples[0]!.child, creation: undefined } } }),
    { code: 'GRID_PARENT_UNSAVED' },
  );
  await assert.rejects(runRecipe(ctx, { request: { ...samples[0], relationship: 'invalid' } }), {
    code: 'RELATIONSHIP_UNSUPPORTED',
  });
  assert.deepEqual(await inventory(app), before);
});
test('explicit faceted results, date roles and composite links have exact projection and actions', async (t) => {
  const { ctx, files } = await businessFixture(t);
  const plan = async (request: unknown) => runRecipe(ctx, { request, dryRun: true });
  const facet = await plan(samples[3]);
  const search = renderPageBody(facet.spec.pages[0]!, '26.2');
  assert.match(search, /filteredRegion: @clients-results/u);
  assert.match(search, /dbColumns: NAME/u);
  assert.match(search, /type: radioGroup/u);
  assert.match(search, /type: checkboxGroup/u);
  const calendar = await plan(samples[4]);
  const source = calendar.spec.pages.map((p) => renderPageBody(p, '26.2')).join('\n');
  assert.match(source, /apexafterclosedialog/u);
  assert.match(source, /lov: @status-list/u);
  assert.match(source, /End must follow start/u);
  assert.equal(source.match(/default null on conversion error/gu)?.length, 2);
  assert.match(
    source,
    /dynamicAction cancel-events-form \(\s+name: Cancel dialog\s+security \{\s+authorizationScheme: @write-events/u,
  );
  assert.match(source, /showTime: true/u);
  assert.match(source, /authorizationScheme: @write-events/u);
  assert.match(source, /authorizationScheme: @read-events/u);
  const readonly = await plan({
    ...samples[4],
    mode: 'read-only',
    temporal: { ...samples[4]!.temporal, validation: 'source-enforced' },
  });
  assert.doesNotMatch(renderPageBody(readonly.spec.pages[1]!, '26.2'), /formAutoRowProcessing/u);
  const multi = await plan(samples[5]);
  const region = multi.spec.pages[0]!.regions[0]!;
  assert.ok(region.type === 'interactiveReport');
  assert.deepEqual(region.columns[0]!.link?.items, { P49_ACCOUNT_ID: '#ACCOUNT_ID#', P49_ID: '#ID#' });
  const form = renderPageBody(multi.spec.pages[1]!, '26.2');
  assert.equal(form.match(/primaryKey: true/gu)?.length, 2);
  assert.match(form, /:P49_ACCOUNT_ID is not null and :P49_ID is not null/u);
  const compositeGrid = await plan(samples[6]);
  assert.equal(renderPageBody(compositeGrid.spec.pages[0]!, '26.2').match(/primaryKey: true/gu)?.length, 2);
  await assert.rejects(plan({ ...samples[5], keyBinding: undefined }), { code: 'RECIPE_UNSUPPORTED' });
  await assert.rejects(plan({ ...samples[3], fields: ['NAME'] }), { code: 'FACET_UNSUPPORTED' });
  await assert.rejects(plan({ ...samples[3], facets: [samples[3]!.facets![0], samples[3]!.facets![0]] }), {
    code: 'FACET_ITEM_CONFLICT',
  });
  await assert.rejects(plan({ ...samples[4], temporal: { ...samples[4]!.temporal, allDay: true } }), {
    code: 'INVALID_INPUT',
  });
  const events = contracts[3]!;
  await files('events', {
    ...events,
    fields: { ...events.fields, START_AT: { type: 'timestamp', label: 'When', required: true } },
  });
  await assert.rejects(plan(samples[4]), { code: 'CALENDAR_DATATYPE_UNSUPPORTED' });
});
