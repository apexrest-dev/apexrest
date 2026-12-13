import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, rm } from 'node:fs/promises';
import { fixture } from '../fixtures/project.ts';
import { writeJson, atomicWrite, inventory } from '../../packages/core/src/fs.ts';
import { changeSet, authorSnapshot } from '../../packages/core/src/change-set.ts';
import { commitWrites } from '../../packages/core/src/source-journal.ts';
import { fragmentSchema, scaffoldSchema } from '../../packages/core/src/scaffold-spec.ts';
const operations = [
  {
    op: 'staticLov',
    id: 'states',
    identity: 'review-states',
    name: 'REVIEW_STATES',
    values: ['New', 'Ready'],
  },
  {
    op: 'item',
    page: 30,
    id: 'filter-30',
    item: { name: 'P30_STATE', region: 'customer-report', type: 'selectList', label: 'State' },
  },
  {
    op: 'bind',
    page: 30,
    id: 'bind-30',
    item: { kind: 'item', handle: 'filter-30' },
    lov: { kind: 'lov', handle: 'states' },
    nullValue: { display: 'All' },
  },
  {
    op: 'refresh',
    page: 30,
    id: 'refresh-30',
    after: ['bind-30'],
    items: [{ kind: 'item', handle: 'filter-30' }],
    regions: ['customer-report'],
  },
  {
    op: 'item',
    page: 1,
    id: 'filter-1',
    item: { name: 'P1_STATE', region: 'app-name', type: 'selectList', label: 'State' },
  },
  {
    op: 'bind',
    page: 1,
    id: 'bind-1',
    item: { kind: 'item', handle: 'filter-1' },
    lov: { kind: 'lov', handle: 'states' },
    nullValue: { display: 'All' },
  },
  {
    op: 'refresh',
    page: 1,
    id: 'refresh-1',
    after: ['bind-1'],
    items: [{ kind: 'item', handle: 'filter-1' }],
    regions: ['app-name'],
  },
];
async function setup(t: test.TestContext) {
  const { ctx } = await fixture();
  t.after(() => rm(ctx.root, { recursive: true, force: true }));
  const root = path.join(ctx.root, ctx.config.application.sourceDir);
  await writeJson(path.join(root, '.apex/apexlang.json'), { mmdVersion: '26.2.0+3479' });
  for (const page of [30, 1]) {
    const region = page === 1 ? 'app-name' : 'customer-report';
    await atomicWrite(
      path.join(root, 'pages/p' + String(page).padStart(5, '0') + '-page.apx'),
      'page ' +
        page +
        ' (\n    name: Page\n    // untouched\n    region ' +
        region +
        ' (\n        name: Report\n        type: staticContent\n    )\n)\n',
    );
  }
  const { sourceRevision, source, profile } = await authorSnapshot(ctx);
  return {
    ctx,
    root,
    source,
    request: { version: 1, kind: 'changeSet', sourceRevision, profile, operations },
  };
}
test('typed handle DAG composes two pages and a new LOV in memory and commits once', async (t) => {
  const s = await setup(t);
  const first = await changeSet(s.ctx, s.request);
  const second = await changeSet(s.ctx, { ...s.request, operations: [...operations].reverse() });
  assert.equal(first.planDigest, second.planDigest);
  assert.deepEqual(first.diff, second.diff);
  assert.equal(first.writeSet.length, 3);
  assert.deepEqual(await inventory(s.root), s.source);
  assert.equal(first.manifest.readSet['src/apex/app/shared-components/lovs/review-states.apx'], null);
  const result = await commitWrites(s.ctx, first.planDigest);
  assert.equal(result.revision, first.plannedRevision);
  for (const file of result.changedFiles.filter((f) => f.includes('/pages/'))) {
    const page = await readFile(path.join(s.ctx.root, file), 'utf8');
    assert.match(page, /\/\/ untouched/u);
    assert.match(page, /type: sharedComponent\s+lov: @review-states/u);
    assert.match(page, /dynamicAction refresh-1/u);
  }
  assert.equal((await commitWrites(s.ctx, first.planDigest)).reused, true);
});
test('fragment schema accepts item and refresh only, preserves full page constraints', () => {
  const fragment = { items: [{ type: 'textField', name: 'P1_FILTER', region: 'old' }] };
  assert.equal(fragmentSchema.safeParse(fragment).success, true);
  assert.equal(
    fragmentSchema.safeParse({ refreshes: [{ items: ['P1_FILTER'], regions: ['old'] }] }).success,
    true,
  );
  assert.equal(
    scaffoldSchema.safeParse({ pages: [{ ...fragment, id: 1, name: 'Test', regions: [] }] }).success,
    false,
  );
});
test('unknown handles, cycles, duplicate ownership, literal substitutions and unsupported operations are rejected', async (t) => {
  const s = await setup(t);
  for (const [changes, code] of [
    [[operations[2]], 'CHANGESET_REFERENCE'],
    [[{ ...operations[0], after: ['states'] }], 'CHANGESET_CYCLE'],
    [[...operations, { ...operations[1], id: 'other' }], 'TRANSFORM_CONFLICT'],
    [[{ ...operations[0], values: ['&USER.'] }], 'ENUM_LOV_LITERAL_UNSUPPORTED'],
    [[{ ...operations[0], values: [{ display: 'X', return: 'Y' }] }], 'INVALID_INPUT'],
    [[{ op: 'arbitrary', page: 1, id: 'invalid' }], 'INVALID_INPUT'],
    [[{ ...operations[1], expectedDigest: '0'.repeat(64) }], 'SOURCE_DRIFT'],
    [[{ ...operations[1] }], 'CHANGESET_REFERENCE'],
  ] as const)
    await assert.rejects(changeSet(s.ctx, { ...s.request, operations: changes }), { code });
  assert.deepEqual(await inventory(s.root), s.source);
});
test('an occupied path or changed input after planning prevents all replacements', async (t) => {
  const s = await setup(t),
    plan = await changeSet(s.ctx, s.request);
  await atomicWrite(path.join(s.root, 'shared-components/lovs/review-states.apx'), 'another file');
  await assert.rejects(commitWrites(s.ctx, plan.planDigest), { code: 'SOURCE_DRIFT' });
  const after = await inventory(s.root);
  for (const [file, before] of Object.entries(s.source)) assert.equal(after[file], before);
});

const pageTitle = (page: number) => ({
  id: 'title-' + page,
  op: 'edit',
  page,
  operation: { op: 'set', target: 'page', property: 'title', value: 'Example ' + page },
});
test('one multi-page request renders in separate threads and yields the serial digest and one journal', async (t) => {
  const { ctx, request } = await setup(t);
  const changes = { ...request, operations: [pageTitle(30), pageTitle(1)] };
  const parallel = await changeSet(ctx, changes);
  const serial = await changeSet(ctx, {
    ...changes,
    pageConcurrency: 1,
    operations: [...changes.operations].reverse(),
  });
  assert.equal(parallel.execution.strategy, 'worker-threads');
  assert.equal(new Set(parallel.execution.timings.map((r) => r.threadId)).size, 2);
  assert.deepEqual(parallel.execution.groups, [[1], [30]]);
  assert.equal(serial.execution.strategy, 'coordinator');
  assert.equal(parallel.planDigest, serial.planDigest);
  assert.deepEqual(parallel.diff, serial.diff);
  assert.equal((await authorSnapshot(ctx)).sourceRevision, request.sourceRevision);
  const written = await commitWrites(ctx, parallel.planDigest);
  assert.equal(written.changedFiles.length, 2);
  assert.equal(written.revision, parallel.plannedRevision);
  assert.equal((await commitWrites(ctx, serial.planDigest)).reused, true);
});
test('page ordering edges and global allocations stay in one ordered change set', async (t) => {
  const { ctx, request } = await setup(t);
  const dependent = await changeSet(ctx, {
    ...request,
    operations: [pageTitle(30), { ...pageTitle(1), after: ['title-30'] }],
  });
  assert.equal(dependent.execution.reason, 'linked-pages');
  assert.deepEqual(dependent.details.pageDependencies, [[30, 1]]);
  const shared = await changeSet(ctx, request);
  assert.equal(shared.execution.reason, 'shared-allocation');
});
test('a stale, conflicting or cancelled thread cannot publish a subset', async (t) => {
  const { ctx, request } = await setup(t);
  const pair = [pageTitle(1), pageTitle(30)];
  for (const pageConcurrency of [0, 1.1, 9])
    await assert.rejects(changeSet(ctx, { ...request, operations: pair, pageConcurrency }), {
      code: 'INVALID_INPUT',
    });
  await assert.rejects(
    changeSet(ctx, { ...request, operations: [...pair, { ...pageTitle(1), id: 'twice' }] }),
    { code: 'TRANSFORM_CONFLICT' },
  );
  await assert.rejects(
    changeSet(ctx, {
      ...request,
      operations: [pageTitle(1), { ...pageTitle(30), expectedDigest: '0'.repeat(64) }],
    }),
    { code: 'SOURCE_DRIFT' },
  );
  await assert.rejects(changeSet(ctx, { ...request, operations: pair }, AbortSignal.abort()), {
    code: 'CANCELLED',
  });
  assert.equal((await authorSnapshot(ctx)).sourceRevision, request.sourceRevision);
});
