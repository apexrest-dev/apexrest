import test from 'node:test';
import assert from 'node:assert/strict';
import { atomicWrite, writeJson, hash, readJson } from '../../packages/core/src/fs.ts';
import { enumLovSource } from '../../packages/core/src/composer/shared-lovs.ts';
import { declarationIdentity, executionMapping } from '../../packages/core/src/authoring-identities.ts';
import { mkdir, rm, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fixture } from '../fixtures/project.ts';
import {
  expandRecipe,
  recipeRequestSchema,
  runRecipe,
  type RecipeRequest,
} from '../../packages/core/src/recipes.ts';
import { entityContractSchema } from '../../packages/core/src/entities.ts';

const CONTRACT = {
  schemaVersion: 1,
  id: 'customer',
  label: 'Customer',
  pluralLabel: 'Customers',
  read: { table: 'APEXREST_CUSTOMERS' },
  key: ['ID'],
  fields: {
    ID: { type: 'number', label: 'ID', required: true, readOnly: true },
    NAME: { type: 'varchar2', label: 'Name', required: true, maxLength: 200 },
    EMAIL: { type: 'varchar2', label: 'Email' },
    STATUS: {
      type: 'varchar2',
      label: 'Status',
      lov: {
        values: [
          { label: 'Active', value: 'ACTIVE' },
          { label: 'Inactive', value: 'INACTIVE' },
        ],
      },
    },
  },
  authorization: { read: { scheme: 'crm-reader' }, write: { scheme: 'crm-editor' } },
  write: { table: 'APEXREST_CUSTOMERS', operations: ['insert', 'update', 'delete'], lostUpdate: 'rowValues' },
};
const contract = entityContractSchema.parse(CONTRACT);
const reportForm = recipeRequestSchema.parse({
  recipe: 'report-form',
  entity: 'customer',
  pages: { report: 30, form: 31 },
});

test('report-form expands deterministically into a report and an editable modal form with explicit security', () => {
  const first = expandRecipe(reportForm, contract);
  assert.deepEqual(expandRecipe(reportForm, contract), first);
  const [report, form] = first.spec.pages as unknown as Record<string, any>[];
  assert.equal(report!.authorizationScheme, 'crm-reader');
  assert.equal(form!.authorizationScheme, 'crm-editor');
  assert.equal(form!.mode, 'modalDialog');
  const ir = report!.regions[0];
  assert.equal(ir.id, 'customer-report');
  assert.equal(ir.sql, 'select ID, NAME, EMAIL, STATUS from APEXREST_CUSTOMERS');
  assert.deepEqual(ir.columns[0].link, { page: 31, items: { P31_ID: '#ID#' }, clearCache: [31] });
  assert.equal(ir.refreshOnDialogClose, true);
  assert.equal(report!.buttons[0].id, 'create-customer');
  assert.deepEqual(form!.regions[0].edit, { operations: ['add', 'update', 'delete'] });
  assert.deepEqual(
    form!.items.map((item: { name: string; type: string }) => [item.name, item.type]),
    [
      ['P31_ID', 'hidden'],
      ['P31_NAME', 'textField'],
      ['P31_EMAIL', 'textField'],
      ['P31_STATUS', 'selectList'],
    ],
  );
  // Overrides choose columns and titles; the key column stays for the row link.
  const narrow = expandRecipe(
    recipeRequestSchema.parse({ ...reportForm, overrides: { columns: ['NAME'], reportTitle: 'Clients' } }),
    contract,
  );
  const [page] = narrow.spec.pages as unknown as Record<string, any>[];
  assert.equal(page!.name, 'Clients');
  assert.deepEqual(
    page!.regions[0].columns.map((c: { name: string }) => c.name),
    ['ID', 'NAME'],
  );
});

test('read-only forms retain keys and dashboards accept static filters or an explicitly selected shared LOV', () => {
  const readOnly = entityContractSchema.parse({
    ...CONTRACT,
    write: undefined,
    authorization: { read: { public: true } },
  });
  const { spec } = expandRecipe(reportForm, readOnly);
  const [report, form] = spec.pages as unknown as Record<string, any>[];
  assert.equal(report!.authorizationScheme, undefined);
  assert.equal(report!.buttons, undefined);
  assert.match(form!.regions[0].sql, /where ID = :P31_ID$/u);
  assert.ok(form!.items.every((item: { type: string }) => ['hidden', 'displayOnly'].includes(item.type)));
  const shared = entityContractSchema.parse({
    ...CONTRACT,
    fields: { ...CONTRACT.fields, STATUS: { type: 'varchar2', label: 'Status', lov: { shared: 'STATUS' } } },
  });
  const bound = expandRecipe(reportForm, shared);
  assert.deepEqual(bound.warnings, []);
  assert.deepEqual(bound.spec.pages[1]?.items?.find((i) => i.name === 'P31_STATUS')?.lov, {
    shared: 'STATUS',
    nullable: true,
  });
  const dashboard = expandRecipe(
    recipeRequestSchema.parse({ recipe: 'filtered-dashboard', entity: 'customer', pages: { dashboard: 40 } }),
    contract,
  ).spec.pages[0] as unknown as Record<string, any>;
  const explicit = expandRecipe(
    recipeRequestSchema.parse({
      recipe: 'filtered-dashboard',
      entity: 'customer',
      pages: { dashboard: 40 },
      overrides: { filter: 'STATUS', cardBody: 'EMAIL' },
    }),
    shared,
  );
  assert.deepEqual(explicit.spec.pages[0]?.items?.[0]?.lov, { shared: 'STATUS', nullable: true });
  assert.match(
    JSON.stringify(explicit.spec.pages[0]?.regions[1]),
    /select ID, NAME, EMAIL, STATUS from APEXREST_CUSTOMERS/u,
  );
  const [, cards, chart] = dashboard.regions;
  assert.deepEqual(cards.itemsToSubmit, ['P40_STATUS']);
  assert.match(cards.sql, /\(:P40_STATUS is null or STATUS = :P40_STATUS\)/u);
  assert.deepEqual(chart.series[0].itemsToSubmit, ['P40_STATUS']);
  assert.deepEqual(dashboard.refreshes, [
    { items: ['P40_STATUS'], regions: ['customer-cards', 'customer-chart'] },
  ]);
  assert.throws(
    () =>
      expandRecipe(
        recipeRequestSchema.parse({
          recipe: 'filtered-dashboard',
          entity: 'customer',
          pages: { dashboard: 40 },
        }),
        shared,
      ),
    { code: 'RECIPE_UNSUPPORTED' },
  );
});

test('unknown overrides, contract diagnostics and a changed contract are refused before any change', async (t) => {
  assert.equal(recipeRequestSchema.safeParse({ ...reportForm, overrides: { theme: 'dark' } }).success, false);
  assert.throws(
    () => expandRecipe({ ...reportForm, overrides: { columns: ['NOPE'] } } as RecipeRequest, contract),
    {
      code: 'RECIPE_FIELD_UNKNOWN',
    },
  );
  assert.throws(
    () => expandRecipe({ ...reportForm, pages: { report: 30, form: 30 } } as RecipeRequest, contract),
    {
      code: 'INVALID_INPUT',
    },
  );
  const { ctx } = await fixture();
  t.after(() => rm(ctx.root, { recursive: true, force: true }));
  await mkdir(path.join(ctx.root, 'entities'), { recursive: true });
  await writeFile(
    path.join(ctx.root, 'entities/customer.json'),
    JSON.stringify({ ...CONTRACT, key: ['EMAIL'] }),
  );
  await assert.rejects(runRecipe(ctx, { request: reportForm, dryRun: true }), { code: 'ENTITY_INVALID' });
  await writeFile(path.join(ctx.root, 'entities/customer.json'), JSON.stringify(CONTRACT));
  const dry = await runRecipe(ctx, { request: reportForm, dryRun: true });
  assert.equal(dry.written, false);
  assert.deepEqual(dry.spec, expandRecipe(reportForm, contract).spec);
  await assert.rejects(
    runRecipe(ctx, { request: { ...reportForm, entityDigest: 'a'.repeat(64) }, dryRun: true }),
    {
      code: 'TRANSFORM_CONFLICT',
    },
  );
});

test('reviewed key policy, exact types and presentation govern v2 only', () => {
  const v2 = {
    ...CONTRACT,
    schemaVersion: 2,
    presentation: { order: ['STATUS'], labels: { STATUS: 'State' } },
  };
  assert.throws(() => expandRecipe(reportForm, entityContractSchema.parse(v2)), {
    code: 'KEY_GENERATION_UNRESOLVED',
  });
  const approved = { ...v2, keyGeneration: { ID: 'database' } };
  const bound = expandRecipe(reportForm, entityContractSchema.parse(approved));
  assert.equal(bound.spec.pages[1]?.items?.[0]?.label, 'State');
  for (const oracleType of ['NCLOB', 'TIMESTAMP(6) WITH LOCAL TIME ZONE']) {
    const observed = {
      owner: 'APP',
      table: 'APEXREST_CUSTOMERS',
      targetDigest: '1'.repeat(64),
      metadataDigest: '2'.repeat(64),
      columns: { EMAIL: { oracleType, nullable: true } },
    };
    assert.throws(() => expandRecipe(reportForm, entityContractSchema.parse({ ...approved, observed })), {
      code: 'RECIPE_DATATYPE_UNSUPPORTED',
    });
  }
  assert.equal(executionMapping('9198899001211455784'), '9198899001211455784');
  assert.throws(() => executionMapping('1e10'));
  assert.notEqual(
    declarationIdentity('a', 'x', 1, ['region:first'], 'column', 'ID').identity,
    declarationIdentity('a', 'x', 1, ['region:second'], 'column', 'ID').identity,
  );
});
test('shared reference is planned, guarded and written in one call without adopting the LOV', async (t) => {
  const { ctx } = await fixture();
  t.after(() => rm(ctx.root, { recursive: true, force: true }));
  const app = path.join(ctx.root, ctx.config.application.sourceDir);
  const lov = path.join(app, 'shared-components/lovs/status.apx');
  const source = enumLovSource({ identity: 'order-status', name: 'STATUS', values: ['Active', 'Inactive'] });
  const contract = {
    ...CONTRACT,
    fields: { ...CONTRACT.fields, STATUS: { type: 'varchar2', label: 'Status', lov: { shared: 'STATUS' } } },
  };
  await writeJson(path.join(ctx.root, 'entities/customer.json'), contract);
  await writeJson(path.join(app, '.apex/apexlang.json'), { mmdVersion: '26.2.0+3479' });
  await atomicWrite(
    path.join(app, 'shared-components/lists/navigation-menu.apx'),
    'list navigation-menu (\n    name: Navigation Menu\n)\n',
  );
  const input = { request: reportForm, dryRun: true };
  await assert.rejects(runRecipe(ctx, input), { code: 'TARGET_NOT_FOUND' });
  await atomicWrite(lov, source);
  const plan = await runRecipe(ctx, input);
  assert.equal(plan.descriptor.version, '1.0.0');
  assert.equal(plan.dependencies[0]?.id, 'order-status');
  assert.equal(plan.dependencies[0]?.profile, plan.descriptor.profile);
  assert.deepEqual(plan, await runRecipe(ctx, input));
  const request = { ...reportForm, expectedPlanDigest: plan.planDigest };
  await atomicWrite(lov, source + '\n');
  await assert.rejects(runRecipe(ctx, { request }), { code: 'SOURCE_DRIFT' });
  await atomicWrite(lov, source);
  const other = path.join(app, 'shared-components/lovs/other.apx');
  await atomicWrite(other, source.replace('order-status', 'other'));
  await assert.rejects(runRecipe(ctx, input), { code: 'TARGET_AMBIGUOUS' });
  await rm(other);
  const result = await runRecipe(ctx, { request });
  assert.ok(result.written);
  const pageFile = path.join(app, 'pages/p00031-customer.apx');
  const page = await readFile(pageFile, 'utf8');
  assert.match(page, /type: sharedComponent\s+lov: @order-status/u);
  assert.equal((await runRecipe(ctx, { request: reportForm })).written, true);
  assert.equal(await readFile(lov, 'utf8'), source);
  assert.equal(await readFile(pageFile, 'utf8'), page);
  const dashboard = await runRecipe(ctx, {
    request: {
      recipe: 'filtered-dashboard',
      entity: 'customer',
      pages: { dashboard: 40 },
      overrides: { filter: 'STATUS', cardBody: 'EMAIL' },
    },
  });
  assert.equal(dashboard.dependencies[0]?.id, 'order-status');
  const generated = await readFile(path.join(app, 'pages/p00040-customers-40.apx'), 'utf8');
  assert.match(generated, /lov: @order-status/u);
  assert.match(
    generated,
    /dynamicAction refresh-1 \(\s+name: Refresh dependent regions 1\s+security \{\s+authorizationScheme: @crm-reader/u,
  );
  const menu = await readFile(path.join(app, 'shared-components/lists/navigation-menu.apx'), 'utf8');
  assert.match(menu, /entry scaffold-p40 \([^)]*authorizationScheme: @crm-reader/u);
  const high = page.replace('760000000031101', '9198899001211455784');
  const stateFile = path.join(ctx.root, '.apexrest/scaffold.json');
  const state = (await readJson(stateFile)) as { files: Record<string, string> };
  state.files['pages/p00031-customer.apx'] = hash(high);
  await writeJson(stateFile, state);
  await atomicWrite(pageFile, high);
  const updated = await runRecipe(ctx, { request: reportForm });
  assert.equal(
    updated.allocations.entries.find((e) => e.id === 'initialize-customer-form')?.executionMappingIdentifier,
    '9198899001211455784',
  );
  assert.equal(await readFile(pageFile, 'utf8'), high);
  await atomicWrite(pageFile, page + '\n');
  await assert.rejects(runRecipe(ctx, input), { code: 'ALLOCATION_CONFLICT' });
  await writeJson(path.join(app, '.apex/apexlang.json'), { mmdVersion: '26.1.0+3102' });
  await assert.rejects(runRecipe(ctx, input), { code: 'SHARED_LOV_UNSUPPORTED' });
});
