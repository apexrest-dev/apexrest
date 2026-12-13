import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cp, rm, writeFile } from 'node:fs/promises';
import { fixture } from '../fixtures/project.ts';
import { APP, workspace } from '../fixtures/preview.ts';
import { LocalDatabase } from '../../packages/core/src/preview/database.ts';
import { PreviewServer } from '../../packages/core/src/preview/server.ts';
import { previewCheck } from '../../packages/core/src/preview/service.ts';

test('preview resolves the configured owner only in local table references', (t) => {
  const db = new LocalDatabase(':memory:', 'MY_APP');
  t.after(() => db.close());
  db.execute('create table tasks (id integer primary key, title text)');
  db.execute("insert into tasks values (1,'from MY_APP.TASKS')");
  assert.equal(db.scalar('select title from my_app.tasks'), 'from MY_APP.TASKS');
  assert.equal(db.scalar('select my_app.title from tasks my_app'), 'from MY_APP.TASKS');
  assert.equal(db.scalar('select b.id from MY_APP.tasks a, MY_APP.tasks b where a.id=b.id'), 1);
  assert.equal(
    db.scalar("select extract(year from MY_APP.created) from (select '2026-03-04' created from dual) MY_APP"),
    2026,
  );
  assert.equal(db.scalar('select a.id from "MY_APP"."TASKS" a join MY_APP.tasks b on a.id=b.id'), 1);
  assert.equal(db.scalar("select 'from MY_APP.TASKS' from dual"), 'from MY_APP.TASKS');
  assert.throws(() => db.query('select * from OTHER.tasks'), /no such table/iu);
  assert.throws(() => db.query('select * from "my_app".tasks'), /no such table/iu);
});

test('project preview uses a single parsing schema and never invents a table for an unrecognized owner', async (t) => {
  const home = 'pages/p00001-home.apx';
  const { app, assets } = await workspace(t, {
    [home]: APP[home]!.replace('from tasks', 'from fixture.tasks'),
  });
  const { ctx } = await fixture();
  t.after(() => rm(ctx.root, { recursive: true, force: true }));
  const target = path.resolve(ctx.root, ctx.config.application.sourceDir);
  await cp(app, target, { recursive: true });
  const check = () => previewCheck(ctx.root, { assetsDir: assets, pages: ['1'] });
  const result = await check();
  assert.equal(result.counts.error, 0, JSON.stringify(result.diagnostics));
  assert.equal(result.status, 'checked');
  const cfg = ctx.config;
  cfg.environments.qa = { ...cfg.environments.dev!, parsingSchema: 'SECOND' };
  await writeFile(path.join(ctx.root, 'apexrest.json'), JSON.stringify(cfg));
  const ambiguous = await check();
  assert.ok(ambiguous.diagnostics.some((x) => x.level === 'error' && /fixture\.tasks/iu.test(x.message)));
  assert.ok(!ambiguous.diagnostics.some((x) => /created.*sample rows/iu.test(x.message)));
});

test('auto-created local data supports composite primary keys across report and form pages', async (t) => {
  const { app, assets } = await workspace(t);
  const server = new PreviewServer({ sourceDir: app, assetsDir: assets, database: ':memory:' });
  t.after(() => server.db.close());
  const r = server.renderer;
  const ctx = r.prepare({ id: 's', items: {}, user: 'dev', pagination: {} }, '1');
  const keys = ['ORDER_ID', 'LINE_ID'].map((name) => ({ name, type: 'number', pk: true }));
  assert.ok(r.ensureTable(ctx, 'ORDER_LINES', keys));
  assert.deepEqual(
    server.db
      .tableColumns('ORDER_LINES')
      .filter((x) => x.pk)
      .map((x) => x.name),
    ['ORDER_ID', 'LINE_ID'],
  );
  assert.equal(server.db.scalar('select count(*) from ORDER_LINES'), 8);
  server.db.execute('insert into ORDER_LINES values (1,77)');
  assert.throws(() => server.db.execute('insert into ORDER_LINES values (1,77)'), /unique/iu);
  assert.throws(() => server.db.execute('insert into ORDER_LINES values (null,78)'), /not null/iu);
  assert.ok(r.ensureTable(ctx, 'ONE_KEY', [keys[0]!]));
  server.db.execute('insert into ONE_KEY default values');
  assert.equal(server.db.scalar('select count(*) from ONE_KEY'), 9);
});

test('generated map layers preview only matching SDO JSON and flag the Oracle Spatial check', async (t) => {
  const key = 'pages/p00007-map.apx';
  const fixtureSql =
    "select d.ID, d.SHAPE, 'zones:' || d.ID APX_FEATURE_ID from (select ID, SHAPE from zones) d where d.ID is not null and d.SHAPE is not null and d.SHAPE.sdo_srid = 4326 and d.SHAPE.sdo_gtype = 2003 and sdo_geom.validate_geometry_with_context(d.SHAPE,0.005) = 'TRUE'";
  const { app, assets } = await workspace(t, {
    [key]: `page 7 (
    name: Area
    title: Area
    region city (
        name: City
        type: map
        layout {
            sequence: 10
            slot: body
        }
        layer zones (
            name: Zones
            layerType: polygons
            source {
                type: sqlQuery
                sqlQuery: ${fixtureSql}
            }
            columnMapping {
                geometryColumn: SHAPE
                primaryKeyColumn: APX_FEATURE_ID
            }
        )
    )
)
`,
  });
  const server = new PreviewServer({ sourceDir: app, assetsDir: assets, database: ':memory:' });
  t.after(() => server.db.close());
  const { db, renderer } = server;
  db.execute('create table zones (id number,shape varchar2(4000))');
  const geometry = (srid: number, type: number) =>
    JSON.stringify({
      SDO_SRID: srid,
      SDO_GTYPE: type,
      SDO_ELEM_INFO: [1, 1003, 3],
      SDO_ORDINATES: [10, 50, 12, 52],
    });
  for (const [index, shape] of [
    geometry(4326, 2003),
    geometry(3857, 2003),
    geometry(4326, 2001),
    'malformed',
    null,
  ].entries()) {
    db.execute('insert into zones (id,shape) values (:key,:value)', { key: index + 1, value: shape });
  }
  const ctx = renderer.prepare({ id: 'm', items: {}, user: 'dev', pagination: {} }, '7');
  const html = renderer.renderPage(ctx);
  assert.equal(
    (html.match(/class="apex-local-map-shape"/gu) ?? []).length,
    1,
    JSON.stringify(renderer.diagnostics),
  );
  assert.equal(renderer.diagnostics.filter((d) => d.level === 'error').length, 0);
  assert.ok(renderer.diagnostics.some((d) => d.level === 'warning' && d.message.includes('Oracle Spatial')));
  assert.throws(
    () => db.query(fixtureSql),
    /syntax error/iu,
    'the preview adapter is scoped to managed map layers',
  );
});
