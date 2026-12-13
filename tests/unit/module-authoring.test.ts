import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, appendFile } from 'node:fs/promises';
import { businessFixture, contracts, samples } from '../fixtures/business.ts';
import { loadEntity } from '../../packages/core/src/entities.ts';
import { planModule, moduleRequest } from '../../packages/core/src/module-authoring.ts';
import { authorSnapshot } from '../../packages/core/src/change-set.ts';
import { commitWrites } from '../../packages/core/src/source-journal.ts';
import { runRecipe } from '../../packages/core/src/recipes.ts';
import { inventory } from '../../packages/core/src/fs.ts';
async function setup(t: test.TestContext) {
  const { ctx, app, files } = await businessFixture(t);
  const customer = contracts[0]!;
  await files('customer', {
    ...customer,
    fields: {
      ...customer.fields,
      TYPE: {
        type: 'varchar2',
        label: 'Type',
        lov: {
          values: [
            { label: 'Standard', value: 'S' },
            { label: 'Gold', value: 'G' },
          ],
        },
      },
    },
  });
  const entities = await Promise.all(
    ['customer', 'accounts', 'orders'].map(async (id) => ({
      id,
      digest: (await loadEntity(ctx, id)).digest,
    })),
  );
  const snapshot = await authorSnapshot(ctx);
  const request = moduleRequest.parse({
    version: 1,
    kind: 'module',
    profile: snapshot.profile,
    sourceRevision: snapshot.sourceRevision,
    instance: 'crm',
    entities,
    recipes: [
      {
        id: 'customers',
        request: { recipe: 'report-form', entity: 'customer', pages: { report: 30, form: 31 } },
      },
      {
        id: 'analysis',
        requires: ['customers'],
        request: {
          recipe: 'filtered-dashboard',
          entity: 'customer',
          pages: { dashboard: 32 },
          overrides: { filter: 'TYPE' },
        },
      },
      { id: 'orders', requires: ['customers'], request: samples[0] },
    ],
    navigation: { root: 'customers', members: ['orders', 'analysis'] },
    links: [
      { id: 'open-orders', from: 'customers', to: 'orders', label: 'View orders', region: 'customer-report' },
    ],
  });
  return { ctx, app, files, snapshot, request };
}
test('one reviewed module includes navigation, links, ownership, consumers and a stable no-op', async (t) => {
  const { ctx, app, snapshot, request } = await setup(t);
  const a = await planModule(ctx, request);
  assert.equal(
    a.planDigest,
    (await planModule(ctx, { ...request, recipes: [...request.recipes].reverse() })).planDigest,
  );
  assert.deepEqual(await inventory(app), snapshot.source);
  const files = a.writeSet.map((e) => e.path);
  assert.ok(files.includes('.apexrest/modules/crm.json'));
  assert.ok(files.includes('.apexrest/scaffold.json'));
  assert.equal(files.filter((f) => f.includes('/pages/')).length, 4);
  assert.match(
    a.diff.find((d) => d.file.endsWith('navigation-menu.apx'))!.added!,
    /parentEntry: @scaffold-p30/u,
  );
  const result = await commitWrites(ctx, a.planDigest);
  const report = path.join(app, 'pages/p00030-customers.apx');
  assert.match(await readFile(report, 'utf8'), /button open-orders/u);
  const repeat = await planModule(ctx, { ...request, sourceRevision: result.revision! });
  assert.equal(repeat.noOp, true, JSON.stringify(repeat.writeSet));
  await assert.rejects(runRecipe(ctx, { request: samples[0] }), { code: 'LOCAL_EDITS_CONFLICT' });
  await appendFile(report, '// owned by human\n');
  await assert.rejects(
    planModule(ctx, { ...request, sourceRevision: (await authorSnapshot(ctx)).sourceRevision }),
    { code: 'MODULE_BLOCKED' },
  );
});
test('module aggregates unsupported intent before emission and rejects stale dependencies before commit', async (t) => {
  const { ctx, app, snapshot, request, files } = await setup(t);
  await assert.rejects(
    planModule(ctx, {
      ...request,
      recipes: request.recipes.map((node) => ({
        ...node,
        request: { recipe: 'unknown', entity: 'customer' },
      })),
    }),
    (e: any) => e.code === 'MODULE_BLOCKED' && e.details.issues.length >= 3,
  );
  const planned = await planModule(ctx, request);
  await files('orders', { ...contracts[2], label: 'Changed' });
  await assert.rejects(commitWrites(ctx, planned.planDigest), { code: 'SOURCE_DRIFT' });
  assert.deepEqual(await inventory(app), snapshot.source);
});
