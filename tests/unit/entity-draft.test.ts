import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { rm, stat } from 'node:fs/promises';
import { fixture } from '../fixtures/project.ts';
import { author } from '../../packages/core/src/author.ts';
import type { DraftDependencies } from '../../packages/core/src/entity-draft.ts';
import type { OracleAdapter } from '../../packages/core/src/oracle.ts';
import { exists, writeJson } from '../../packages/core/src/fs.ts';
import { loadEntity } from '../../packages/core/src/entities.ts';

const table = {
  name: 'CUSTOMERS',
  id: 'customer',
  read: { scheme: 'allow' },
  write: { scheme: 'edit', operations: ['insert', 'update'], lostUpdate: 'rowValues' },
  keyGeneration: { ID: 'database' },
};
const request = { kind: 'draft', version: 1, destination: 'crm', tables: [table, table] };
async function setup(t: test.TestContext) {
  const { ctx } = await fixture();
  t.after(() => rm(ctx.root, { recursive: true, force: true }));
  const calls: string[] = [];
  const state = { spatialOwner: '', dataType: 'VARCHAR2', fk: false, verified: 0, paginate: false };
  const oracle = {
    verifyTarget: async () => {
      state.verified++;
    },
    jsonQueryBatch: async (batch: { sql: string; bindings: Record<string, string> }[]) => [
      [],
      ...batch.slice(1).map(({ sql, bindings }) => {
        const name = bindings.p_name!,
          owner = bindings.p_owner!,
          offset = Number(bindings.p_offset);
        calls.push(owner + '.' + name + ':' + offset);
        assert.match(sql, /from all_(?:objects|tab_columns|constraints)/iu);
        if (owner === 'DENIED') return [];
        if (sql.includes('from all_objects')) return [{ object_name: name, object_type: 'TABLE' }];
        const columns = [
          { table_name: name, column_name: 'ID', data_type: 'NUMBER', nullable: 'N', data_length: 22 },
          {
            table_name: name,
            column_name: 'NAME',
            data_type: state.dataType,
            nullable: 'Y',
            char_length: 100,
          },
        ];
        if (sql.includes('all_tab_columns'))
          return state.spatialOwner
            ? [
                ...columns,
                {
                  table_name: name,
                  column_name: 'SHAPE',
                  data_type: 'SDO_GEOMETRY',
                  data_type_owner: state.spatialOwner,
                  nullable: 'Y',
                },
              ]
            : columns;
        const common = { status: 'ENABLED', validated: 'VALIDATED', table_name: name };
        const members: Record<string, unknown>[] = [
          { ...common, constraint_name: 'PK', constraint_type: 'P', column_name: 'ID', position: 1 },
        ];
        if (state.paginate)
          for (let i = 0; i < 98; i++)
            members.push({ ...common, constraint_name: 'CHECK' + i, constraint_type: 'C' });
        if (state.fk && owner === 'FIXTURE')
          for (const [i, column] of ['ID', ...(state.paginate ? ['NAME'] : [])].entries())
            members.push({
              ...common,
              constraint_name: 'EXTERNAL',
              constraint_type: 'R',
              column_name: column,
              position: i + 1,
              r_owner: 'EXTRA',
              r_constraint_name: 'PK',
            });
        return members.slice(offset, offset + 100);
      }),
    ],
  } as unknown as OracleAdapter;
  const deps: DraftDependencies = { oracle, connection: async () => ({}) as never };
  const run = (r: Record<string, unknown>) =>
    author(ctx, { env: 'dev', request: r }, deps) as Promise<
      Awaited<ReturnType<typeof import('../../packages/core/src/entity-draft.ts').entityDraft>>
    >;
  return { ctx, calls, state, run };
}
test('draft deduplicates reads and guards fresh finalization, destination and observation without changing existing contracts', async (t) => {
  const { ctx, calls, state, run } = await setup(t);
  const first = await run(request);
  assert.equal(first.entities[0]?.ready, true);
  assert.equal(calls.length, 3);
  assert.equal(state.verified, 1);
  const file = path.join(ctx.root, first.file),
    mtime = (await stat(file)).mtimeMs;
  assert.deepEqual(await run(request), first);
  assert.equal((await stat(file)).mtimeMs, mtime);
  assert.equal(await exists(path.join(ctx.root, 'entities/customer.json')), false);
  const approve = {
    ...request,
    kind: 'finalize',
    entity: 'customer',
    expectedTargetDigest: first.targetDigest,
    expectedDraftDigest: first.draftDigest,
    expectedDestinationDigest: null,
  };
  await assert.rejects(run({ ...approve, expectedTargetDigest: 'a'.repeat(64) }), { code: 'TARGET_CHANGED' });
  state.dataType = 'TIMESTAMP(6) WITH TIME ZONE';
  await assert.rejects(run(approve), { code: 'METADATA_CHANGED' });
  state.dataType = 'VARCHAR2';
  const result = await run(approve);
  assert.equal(result.finalized, true);
  const stored = await loadEntity(ctx, 'customer');
  assert.equal(stored.contract.schemaVersion, 2);
  await assert.rejects(run(approve), { code: 'DESTINATION_CHANGED' });
  await writeJson(path.join(ctx.root, stored.file), { ...stored.contract, label: 'Reviewed' });
  const manually = await loadEntity(ctx, 'customer');
  await assert.rejects(run({ ...approve, expectedDestinationDigest: manually.fileDigest }), {
    code: 'ENTITY_REVIEW_REQUIRED',
  });
  assert.equal((await loadEntity(ctx, 'customer')).contract.label, 'Reviewed');
});
test('foreign keys retain ordered members across pages and unsupported types remain unresolved', async (t) => {
  const { run, state, calls } = await setup(t);
  state.fk = true;
  state.paginate = true;
  state.dataType = 'NCLOB';
  const result = await run({ ...request, tables: [{ ...table, read: undefined, keyGeneration: {} }] });
  assert.equal(result.entities[0]?.ready, false);
  assert.equal(state.verified, 2);
  assert.ok(calls.every((c) => c.startsWith('FIXTURE.CUSTOMERS:')));
  assert.deepEqual(
    result.entities[0]?.relationships[0]?.pairs.map((p) => p.local),
    ['ID', 'NAME'],
  );
  for (const reason of ['authorization.read', 'keyGeneration.ID', 'NCLOB', 'EXTRA.PK'])
    assert.match(result.entities[0]!.unresolved.join(' '), new RegExp(reason, 'u'));
});
test('explicit owner scope handles duplicate object names, unavailable owners and never widens the default', async (t) => {
  const { calls, run, state } = await setup(t);
  const tables = [
    { ...table, owner: 'FIXTURE', links: { EXTERNAL: { id: 'external', target: 'other', nullable: false } } },
    { ...table, id: 'other', owner: 'EXTRA', privilegesReviewed: true, write: null },
    { ...table, id: 'missing', owner: 'DENIED', write: null },
  ];
  state.fk = true;
  await assert.rejects(run({ ...request, tables }), { code: 'SCHEMA_DENIED' });
  assert.deepEqual(calls, []);
  const result = await run({ ...request, tables, mode: 'selected' });
  const objects = result.entities.map((e) => e.object);
  assert.deepEqual(objects, ['DENIED.CUSTOMERS', 'EXTRA.CUSTOMERS', 'FIXTURE.CUSTOMERS']);
  assert.deepEqual(
    result.entities.map((e) => e.ready),
    [false, true, true],
  );
  assert.equal(result.entities[2]?.relationships[0]?.status, 'reviewed');
  assert.equal(result.entities[2]?.relationships[0]?.pairs[0]?.remote, 'ID');
  assert.equal(calls.length, 9);
});

test('Oracle named geometry needs an exact type owner, explicit semantics and a read-only decision', async (t) => {
  const { state, run } = await setup(t);
  state.spatialOwner = 'MDSYS';
  const selected = { ...table, write: null };
  const unreviewed = await run({ ...request, tables: [selected] });
  assert.ok(unreviewed.entities[0]?.unresolved.some((item) => item.includes('spatial.SHAPE')));
  const spatial = {
    SHAPE: { oracleType: 'MDSYS.SDO_GEOMETRY', srid: 4326, shape: 'polygon', nullable: true },
  };
  const read = () => run({ ...request, tables: [{ ...selected, spatial }] });
  const first = await read();
  assert.equal(first.entities[0]?.ready, true);
  assert.equal((await run({ ...request, tables: [{ ...table, spatial }] })).entities[0]?.ready, false);
  state.spatialOwner = 'OTHER';
  assert.equal((await read()).entities[0]?.ready, false);
});
