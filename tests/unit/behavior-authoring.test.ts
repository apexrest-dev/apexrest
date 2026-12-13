import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { writeFile, readFile, appendFile, utimes } from 'node:fs/promises';
import { businessFixture } from '../fixtures/business.ts';
import { hash, atomicWrite, inventory } from '../../packages/core/src/fs.ts';
import { authorSnapshot, changeSet } from '../../packages/core/src/change-set.ts';
import { commitWrites } from '../../packages/core/src/source-journal.ts';
import {
  targetedContext,
  taskContextRequest,
  readPageUnit,
} from '../../packages/core/src/edit/behavior-context.ts';
import { contextDelta } from '../../packages/core/src/edit/context.ts';
import { pageContext } from '../../packages/core/src/edit/patch.ts';
import { sourceUnit, dirtyView } from '../../packages/core/src/preview/authoring-view.ts';
import { packRequest, authorPack } from '../../packages/core/src/author-pack.ts';
import { exactReferenceRead } from '../../packages/core/src/references.ts';

const page = `page 64 (
    name: Tasks
    region results (
        type: classicReport
        source {
            sqlQuery: select 'DO-NOT-INCLUDE' TITLE from dual
        }
    )
    pageItem P64_ID (
        type: hidden
    )
    pageItem P64_VERSION_NO (
        type: hidden
    )
    pageItem P64_STATUS (
        type: selectList
        listOfValues {
            lov: @status-list
        }
    )
    button approve (
        behavior {
            action: submitPage
        }
    )
    button go (
        behavior {
            target: {
                page: 65
            }
        }
    )
    dynamicAction alpha (
        execution {
            sequence: 10
        }
        when {
            event: change
            items: P64_STATUS
        }
        action refresh (
            action: refresh
            affectedElements {
                region: @results
            }
            execution {
                sequence: 10
            }
        )
    )
    dynamicAction beta (
        execution {
            sequence: 20
        }
        when {
            event: click
            button: @go
        }
        action refresh (
            action: refresh
            affectedElements {
                region: @results
            }
            execution {
                sequence: 10
            }
        )
    )
)
`;
const operations = [
  {
    id: 'p',
    op: 'behavior',
    page: 64,
    spec: {
      id: 'remember-selection',
      authorizationScheme: 'administration-rights',
      condition: { type: 'itemIsNotNull', item: 'P64_ID' },
      button: 'approve',
      kind: 'process',
      point: 'processing',
      sequence: 40,
      executionMappingIdentifier: '9473649890657320669',
      plsql: "apex_debug.message('Selected: ' || :P64_ID);",
    },
  },
  {
    id: 'v',
    op: 'behavior',
    page: 64,
    spec: {
      id: 'version-present',
      authorizationScheme: 'administration-rights',
      condition: { type: 'itemIsNotNull', item: 'P64_ID' },
      button: 'approve',
      kind: 'validation',
      sequence: 15,
      item: 'P64_STATUS',
      plsql: 'return :P64_VERSION_NO is not null;',
      errorMessage: 'Reload the current task.',
    },
  },
  {
    id: 'event',
    op: 'behavior',
    page: 64,
    spec: {
      kind: 'dynamicAction',
      id: 'update-selection',
      sequence: 25,
      when: { event: 'change', items: ['P64_STATUS'] },
      authorizationScheme: 'administration-rights',
      condition: { type: 'userIsAuthenticated' },
      actions: [
        {
          action: 'executeJsCode',
          id: 'notice',
          sequence: 5,
          javascript: "apex.debug.info('Selection changed');",
        },
        { action: 'refresh', id: 'refresh-listed', sequence: 10, region: 'results' },
      ],
    },
  },
];
async function setup(t: TestContext) {
  const { ctx, app } = await businessFixture(t);
  const relative = 'pages/p00064.apx',
    file = path.join(app, relative);
  await atomicWrite(file, page);
  await atomicWrite(path.join(app, 'pages/p00065.apx'), 'page 65 (\n    name: Other\n)\n');
  await atomicWrite(
    path.join(app, 'shared-components/authorizations.apx'),
    'authorization administration-rights (\n    name: Admin\n)\n',
  );
  const get = (values: Record<string, unknown>) =>
    targetedContext(ctx, '64', taskContextRequest.parse({ version: 1, ...values }));
  const request = async (ops: unknown[] = operations) => {
    const snap = await authorSnapshot(ctx);
    return changeSet(ctx, {
      version: 1,
      kind: 'changeSet',
      sourceRevision: snap.sourceRevision,
      profile: snap.profile,
      operations: ops,
    });
  };
  const pack = (options: Record<string, unknown> = {}) =>
    packRequest.parse({
      version: 1,
      kind: 'pack',
      page: 64,
      operation: 'executionPoint',
      intent: 'create',
      behavior: 'Run the exact process on submit',
      ...options,
    });
  return { ctx, app, request, get, file, relative, pack };
}
test('ancestor-bound targets, dependency scope, navigation, ambiguous candidates and digest continuation', async (t) => {
  const { get, app } = await setup(t);
  const both = await get({ targets: ['action:refresh'] });
  assert.equal(both.candidates['action:refresh']!.length, 2);
  assert.equal(both.requiresBroaderContext, true);
  const args = { targets: [both.candidates['action:refresh']![0]], limit: 1 };
  const a = await get(args);
  assert.equal(a.targets[0]!.target, 'action:alpha.refresh');
  assert.equal(a.nextOffset, 1);
  assert.ok(a.readSet['src/apex/app/shared-components/lovs/status-list.apx']);
  const detail = await get({ ...args, limit: 10, offset: 1, contextDigest: a.contextDigest });
  assert.ok(
    detail.dependencies.some(
      (d) => d.target === 'lov:status-list' && d.reason === 'listOfValues.lov' && d.digest,
    ),
  );
  assert.doesNotMatch(JSON.stringify(detail), /DO-NOT-INCLUDE/u);
  const nav = await get({ targets: ['dynamicAction:beta'] });
  assert.ok(
    nav.dependencies.some((d) => d.target === 'page:65' && d.reason === 'behavior.target.page' && d.digest),
  );
  await appendFile(path.join(app, 'shared-components/lovs/status-list.apx'), '// external');
  await assert.rejects(get({ ...args, offset: 1, contextDigest: a.contextDigest }), {
    code: 'CONTEXT_STALE',
  });
});
test('all three authoring families, scoped code, exact order, idempotency and manual-edit guard', async (t) => {
  const { app, ctx, file, request, get } = await setup(t);
  await readPageUnit(ctx, '64');
  const planned = await request();
  assert.equal(await readFile(file, 'utf8'), page);
  assert.equal(planned.writeSet.length, 1);
  await commitWrites(ctx, planned.planDigest);
  const unit = (await readPageUnit(ctx, '64')).unit;
  assert.equal(unit.observation.updates, 1);
  assert.equal(unit.observation.path, 'warm');
  const next = await readFile(file, 'utf8');
  for (const s of [
    'executionMappingIdentifier: 9473649890657320669',
    'whenButtonPressed: @approve',
    'authorizationScheme: @administration-rights',
    'type: userIsAuthenticated',
    'action: executeJsCode',
    'type: functionBodyReturningBoolean',
    'sequence: 25',
  ])
    assert.ok(next.includes(s), s);
  assert.ok((await request()).noOp);
  const result = await get({ targets: ['process:remember-selection'], includeCode: true });
  assert.equal(result.targets[0]!.point, 'processing');
  assert.equal(result.targets[0]!.condition, 'itemIsNotNull');
  assert.doesNotMatch(JSON.stringify(result), /Selection changed|DO-NOT-INCLUDE|return :P64_VERSION_NO/u);
  assert.match(JSON.stringify(result), /apex_debug/u);
  assert.ok(result.unresolved.some((s) => s.includes('plsqlCode')));
  assert.ok(result.dependencies.some((d) => d.target === 'scheme:administration-rights'));
  const original = await pageContext(ctx, '64');
  assert.equal(original.behaviors.filter((b) => b.address.kind === 'process').length, 1);
  const delta = contextDelta(page, next, file, ctx.config.projectId);
  for (const id of [
    'process:remember-selection',
    'validation:version-present',
    'dynamicAction:update-selection',
    'action:update-selection.notice',
  ])
    assert.ok(delta.inserted.some((d) => d.target === id));
  assert.deepEqual(contextDelta(next, '\n' + next, file).changed, []);
  assert.ok(contextDelta(next, page, file).removed.includes('validation:version-present'));
  const changed = next.replace('sequence: 40', 'sequence: 51');
  assert.deepEqual(
    contextDelta(next, changed, file).changed.map((d) => d.target),
    ['process:remember-selection'],
  );
  await writeFile(file, changed);
  await assert.rejects(request(), { code: 'BEHAVIOR_CONFLICT' });
  assert.equal(await readFile(file, 'utf8'), changed);
  assert.ok(await inventory(app));
});
test('missing reference, ambiguous order and unknown event fail before writes', async (t) => {
  const { app, request } = await setup(t),
    before = await inventory(app);
  const [p, v, da] = operations;
  for (const [op, change] of [
    [p, { point: 'invented' }],
    [v, { item: 'P64_ABSENT' }],
    [p, { button: 'other' }],
    [p, { authorizationScheme: 'absent' }],
    [da, { sequence: 10 }],
    [da, { when: { event: 'invented' } }],
    [da, { actions: [{ action: 'refresh', id: 'r', sequence: 1, region: 'other' }] }],
  ] as const)
    await assert.rejects(request([{ ...op, spec: { ...op!.spec, ...change } }]));
  await assert.rejects(
    request([p, { ...p, id: 'other', spec: { ...p!.spec, id: 'proc-b', sequence: 47 } }]),
    { code: 'BEHAVIOR_CONFLICT' },
  );
  assert.deepEqual(await inventory(app), before);
});
test('advisory source view rereads same-size, same-time bytes and reports cold, dirty, disabled and warm scopes', async (t) => {
  const { ctx, file, app, relative } = await setup(t),
    stamp = new Date(2026, 0, 1);
  await utimes(file, stamp, stamp);
  const a = await readPageUnit(ctx, '64');
  assert.equal(a.unit.observation.confidence, 'file-bytes-only');
  const b = await readPageUnit(ctx, '64');
  assert.equal(b.unit.observation.path, 'warm');
  const changed = page.replace('Tasks', 'Other');
  await writeFile(file, changed);
  await utimes(file, stamp, stamp);
  const c = await readPageUnit(ctx, '64');
  assert.equal(c.unit.digest, hash(changed));
  assert.equal(c.unit.observation.reason, 'external-bytes');
  dirtyView(app, 'watch-overflow');
  assert.equal((await readPageUnit(ctx, '64')).unit.observation.reason, 'watch-overflow');
  assert.equal(
    sourceUnit(app, relative, changed, 'new-profile').observation.reason,
    'profile-or-configuration',
  );
  const old = process.env.APEXREST_AUTHORING_INDEX;
  try {
    process.env.APEXREST_AUTHORING_INDEX = '0';
    const d = await readPageUnit(ctx, '64');
    assert.equal(d.unit.observation.path, 'disabled');
    assert.deepEqual(d.unit.parsed, c.unit.parsed);
  } finally {
    if (old === undefined) delete process.env.APEXREST_AUTHORING_INDEX;
    else process.env.APEXREST_AUTHORING_INDEX = old;
  }
});
test('formal packs separate sample and evidence, preserve mandatory references, respect byte budgets and reject stale sections', async (t) => {
  const { ctx, file, pack } = await setup(t);
  const r = await authorPack(ctx, pack());
  assert.deepEqual(r, await authorPack(ctx, pack()));
  assert.equal(r.status, 'ready');
  const serialized = JSON.stringify(r);
  for (const term of [
    'execution.point',
    'processing',
    'ajaxCallback',
    '<execution point>',
    'source.plsqlCode',
    'inventory/app/app',
    'Oracle sample only',
    'fragmentDigest',
    'unverified',
  ])
    assert.ok(serialized.includes(term), term);
  for (const [operation, key] of [
    ['validation', 'validation.plsqlFunctionBody'],
    ['region-refresh', 'affectedElements.region'],
  ] as const) {
    const variant = await authorPack(ctx, pack({ operation }));
    assert.ok(JSON.stringify(variant).includes(key));
  }
  const denied = await authorPack(ctx, pack(), async (args) => {
    if (args.id.endsWith('/app/app')) throw Error('missing');
    return exactReferenceRead(args);
  });
  assert.equal(denied.status, 'incomplete');
  const request = pack({ budgetBytes: 2048 }),
    short = await authorPack(ctx, request);
  assert.equal(short.status, 'needs-expansion');
  assert.ok(Buffer.byteLength(JSON.stringify(short)) <= 2048);
  const next = pack({
    budgetBytes: 2048,
    continuation: { packDigest: short.packDigest, section: 'contracts' },
  });
  const slice = await authorPack(ctx, next);
  assert.equal(slice.status, 'section');
  assert.ok(Buffer.byteLength(JSON.stringify(slice)) <= 2048);
  await appendFile(file, '// changed');
  await assert.rejects(authorPack(ctx, next), { code: 'PACK_STALE' });
  await assert.rejects(authorPack(ctx, pack({ profile: '26.1' })), { code: 'PACK_PROFILE_MISMATCH' });
});

test('Oracle 26.2 omits submitPage on exported native DML buttons but redirects and dynamic actions cannot submit', async (t) => {
  const { file, request } = await setup(t);
  for (const replacement of ['databaseAction: update', 'databaseAction: insert', 'databaseAction: delete']) {
    await atomicWrite(file, page.replace('action: submitPage', replacement));
    assert.equal((await request()).noOp, false);
  }
  for (const replacement of [
    'action: definedByDynamicAction',
    'action: redirectThisApp',
    'target: {\n                page: 65\n            }',
  ]) {
    await atomicWrite(file, page.replace('action: submitPage', replacement));
    await assert.rejects(request(), { code: 'BEHAVIOR_CONFLICT' });
  }
});

test('page-local validations and actions share pinned schemes across independent renderers', async (t) => {
  const { ctx, app, request } = await setup(t);
  await atomicWrite(
    path.join(app, 'pages/p00065.apx'),
    page.replaceAll('P64_', 'P65_').replace('page 64 (', 'page 65 ('),
  );
  const other = operations.slice(1).map((op) => ({
    ...JSON.parse(JSON.stringify(op).replaceAll('P64_', 'P65_')),
    page: 65,
    id: op.id + '-other',
  }));
  const edits = [...operations.slice(1), ...other];
  const parallel = await request(edits);
  const snapshot = await authorSnapshot(ctx);
  const serial = await changeSet(ctx, {
    version: 1,
    kind: 'changeSet',
    sourceRevision: snapshot.sourceRevision,
    profile: snapshot.profile,
    operations: edits,
    pageConcurrency: 1,
  });
  assert.equal(parallel.execution.strategy, 'worker-threads');
  assert.equal(parallel.planDigest, serial.planDigest);
  assert.deepEqual(parallel.diff, serial.diff);
  assert.equal((await request([...operations, ...other])).execution.reason, 'shared-allocation');
  await assert.rejects(
    request([
      ...edits.slice(0, -1),
      { ...other[1], spec: { ...other[1]!.spec, authorizationScheme: 'unknown-scheme' } },
    ]),
    { code: 'BEHAVIOR_CONFLICT' },
  );
  assert.equal((await authorSnapshot(ctx)).sourceRevision, snapshot.sourceRevision);
});
