import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { canonical, hash, inventory } from '../../packages/core/src/fs.ts';
import { OracleAdapter } from '../../packages/core/src/oracle.ts';
import { Fault } from '../../packages/core/src/result.ts';
import type { Environment } from '../../packages/core/src/config.ts';
import {
  nativePageContents,
  nativePageSql,
  observePageExport,
  pageWitness,
} from '../../packages/core/src/page-export-proof.ts';

const app = '123',
  release = '26.2.1',
  name = 'pages/p00003-orders.apx';
const file = 'application/pages/page_00003.sql';
const baseline = [
  'page 3 (',
  '    name: Orders',
  '    title: Orders',
  '    region details (',
  '        name: Detail',
  '        column TOTAL (',
  '            heading {',
  '                heading: Total',
  '            }',
  '        )',
  '    )',
  '    pageItem P3_ORDER (',
  '        label {',
  '            label: Order',
  '        }',
  '    )',
  '    button save (',
  '        label: Save',
  '    )',
  ')',
  '',
].join('\n');

const page = [
  'prompt --application/pages/page_00003',
  'begin',
  '--   Manifest',
  '--     PAGE: 00003',
  '--   Manifest End',
  'wwv_flow_imp.component_begin (',
  " p_release=>'26.2.1'",
  ',p_default_application_id=>123',
  ');',
  'wwv_flow_imp_page.create_page(',
  ' p_id=>3',
  ",p_name=>'Orders'",
  ",p_step_title=>'Orders'",
  ',p_required_role=>wwv_flow_imp.id(12345678909)',
  ');',
  'wwv_flow_imp_page.create_page_plug(',
  " p_static_id=>'details'",
  ",p_plug_source=>'select total from orders'",
  ');',
  'wwv_flow_imp_page.create_region_column(',
  " p_name=>'TOTAL'",
  ",p_heading=>'Total'",
  ');',
  'wwv_flow_imp_page.create_ig_report_view(',
  ' p_id=>wwv_flow_imp.id(12345678901)',
  ',p_report_id=>wwv_flow_imp.id(12345678900)',
  ",p_view_type=>'GRID'",
  ');',
  'wwv_flow_imp_page.create_ig_report_column(',
  ' p_id=>wwv_flow_imp.id(12345678902)',
  ',p_view_id=>wwv_flow_imp.id(12345678901)',
  ',p_column_id=>wwv_flow_imp.id(12345678910)',
  ',p_display_seq=>20',
  ');',
  'wwv_flow_imp_page.create_page_item(',
  " p_name=>'P3_ORDER'",
  ",p_prompt=>'Order'",
  ');',
  'wwv_flow_imp_page.create_page_button(',
  " p_static_id=>'save'",
  ",p_button_image_alt=>'Save'",
  ');',
  'wwv_flow_imp.component_end;',
  'end;',
  '/',
  '',
].join('\n');

const edited = baseline
  .replace('title: Orders', 'title: Orders by date')
  .replace('heading: Total', 'heading: Balance')
  .replace('label: Order', 'label: Order number')
  .replace('label: Save', 'label: Update');
const changed = page
  .replace("p_step_title=>'Orders'", "p_step_title=>'Orders by date'")
  .replace("'Total'", "'Balance'")
  .replace("'Order'", "'Order number'")
  .replace("'Save'", "'Update'")
  .replaceAll('12345678901', '22345678901')
  .replace('12345678902', '22345678902');
const native = (sql = page) =>
  new Map([
    ['install.sql', 'wrapper'],
    ['application/create_application.sql', 'app'],
    [file, sql],
  ]);
async function pair(t: test.TestContext) {
  const dir = await mkdtemp(path.join(tmpdir(), 'page-proof-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const directory = path.join(dir, 'source'),
    sqlRoot = path.join(dir, 'sql');
  await mkdir(path.join(directory, 'pages'), { recursive: true });
  await mkdir(path.join(sqlRoot, 'pages'), { recursive: true });
  await writeFile(path.join(directory, 'application.apx'), 'app');
  await writeFile(path.join(directory, name), baseline);
  for (const [rel, text] of native())
    await writeFile(path.join(sqlRoot, rel.replace(/^application\//u, '')), text);
  const witness = async (apx = baseline, sql = native()) => {
    await writeFile(path.join(directory, name), apx);
    return pageWitness({
      app,
      release,
      files: await inventory(directory),
      combined: false,
      apxRoot: directory,
      sqlRoot: sql,
    });
  };
  return { directory, sqlRoot, witness };
}
test('only corresponding title, item, button and heading changes can reuse an observed layout', async (t) => {
  const { witness } = await pair(t);
  const base = await witness();
  const next = await witness(edited, native(changed));
  assert.equal(base.captions, 4);
  assert.equal(base.gridReferences, 3);
  assert.equal(base.layout, next.layout);
  assert.notEqual(base.native, next.native);
  assert.notEqual(base.apexlang, next.apexlang);
  assert.notEqual((await witness(edited)).layout, base.layout);
  assert.notEqual((await witness(baseline, native(changed))).layout, base.layout);
  for (const modified of [
    changed.replace('12345678909', '98765432109'),
    changed.replace('select total', 'select salary'),
    changed.replace('display_seq=>20', 'display_seq=>10'),
    changed.replace("p_static_id=>'save'", "p_static_id=>'discard'"),
    changed.replace('12345678910', '12345678911'),
    changed.replace('12345678900', '92345678900'),
  ])
    assert.notEqual((await witness(edited, native(modified))).layout, base.layout);
  assert.notEqual(
    (await witness(edited, native(changed).set('application/create_application.sql', 'changed'))).layout,
    base.layout,
  );
  assert.notEqual(
    (await witness(edited.replace('name: Orders', 'name: Different'), native(changed))).layout,
    base.layout,
  );
});
test('reject ambiguous ownership, hidden references, fake calls in literals and incomplete exports', async (t) => {
  const { witness } = await pair(t);
  for (const invalid of [
    page.replace('p_view_id=>wwv_flow_imp.id(12345678901)', 'p_view_id=>wwv_flow_imp.id(12345678999)'),
    page.replace('12345678902', '12345678901'),
    page.replace('p_id=>3', 'p_id=>4'),
    page.replace('26.2.1', '26.2.2'),
    page.replace('select total', "select\n,p_step_title=>'Orders'\n total"),
    page.replace("p_prompt=>'Order'", "p_prompt=>'Order'\n,p_prompt=>'Order'"),
    page.replace('wwv_flow_imp.component_end;', ''),
  ])
    await assert.rejects(witness(baseline, native(invalid)));
  await assert.rejects(witness(baseline, native().set('application/shared.sql', '12345678901')));
  const missing = native();
  missing.delete(file);
  await assert.rejects(witness(baseline, missing));
});
test('each phase reads Oracle, and only matching, independent Oracle views can establish the first pairing', async (t) => {
  const { directory, sqlRoot } = await pair(t);
  const binding = randomUUID();
  let reads = 0,
    pairs = 0;
  let liveSql = page;
  const observe = async (phase: 'plan' | 'prewrite' | 'readback', key = binding) =>
    observePageExport({
      app,
      files: await inventory(directory),
      binding: key,
      candidate: { project: 'test', release, directory, phase },
      live: async () => {
        reads++;
        return native(liveSql);
      },
      paired: async () => {
        pairs++;
        return { sqlRoot, directory, output: 'paired' };
      },
    });
  assert.equal(await observe('readback'), undefined);
  liveSql = changed;
  assert.equal(await observe('plan'), undefined);
  assert.equal(await observe('prewrite'), undefined);
  liveSql = page;
  assert.equal((await observe('plan'))?.proof.method, 'native-apexlang-pair');
  assert.equal((await observe('prewrite'))?.proof.method, 'native-sql-comparison');
  assert.equal((await observe('readback'))?.proof.method, 'native-sql-comparison');
  assert.equal(await observe('prewrite', randomUUID()), undefined);
  liveSql = page.replace('select total', 'select id');
  assert.equal(await observe('prewrite'), undefined);
  assert.equal(await observe('readback'), undefined);
  assert.equal(reads, 6);
  assert.equal(pairs, 2);
  // A second independently exported layout never displaces the still
  // valid original in the same session. Each check must read the live SQL.
  liveSql = page.replace("p_step_title=>'Orders'", "p_step_title=>'Orders | History'");
  await writeFile(path.join(directory, name), baseline.replace('title: Orders', 'title: Orders | History'));
  await writeFile(path.join(sqlRoot, file.replace(/^application\//u, '')), liveSql);
  assert.equal((await observe('plan'))?.proof.method, 'native-apexlang-pair');
  liveSql = page;
  await writeFile(path.join(directory, name), baseline);
  assert.equal((await observe('readback'))?.proof.method, 'native-sql-comparison');
  assert.equal(await observe('readback', randomUUID()), undefined);
  assert.equal(pairs, 3);
  assert.equal(reads, 8);
});
test('SQL transport accepts exact UTF-8 bytes and rejects truncated, malformed, duplicated or foreign rows', () => {
  const text = 'З'.repeat(480) + 'Меню';
  const hex = (s: string) => Buffer.from(s).toString('hex').toUpperCase();
  const one = { fn: 'f123/' + file, seq: 1, n: 1, len: text.length, part: hex(text.slice(0, 480)) };
  const two = { ...one, seq: 2, part: hex(text.slice(480)) };
  assert.equal(nativePageContents(app, [one, two]).get(file), text);
  for (const bad of [
    [],
    [one],
    [two, one],
    [one, one],
    [one, { ...two, n: 2 }],
    [one, { ...two, part: 'FF' }],
    [one, { ...two, part: 'B' }],
    [one, { ...two, len: 1 }],
    [{ ...one, fn: 'f124/' + file }, two],
    [{ ...one, fn: 'f123/../b.sql' }, two],
  ])
    assert.throws(() => nativePageContents(app, bad));
  assert.throws(() => nativePageSql('42;commit'));
  assert.match(nativePageSql(app), /apex_export\.get_application\(p_application_id=>case when exists/u);
});

test('batched extraction checks current target identifiers before evaluating the export', () => {
  const sql = nativePageSql(app);
  for (const token of [
    'case when exists',
    ':p_db',
    ':p_service',
    ':p_owner',
    ':p_workspace',
    ':p_workspace_id',
    ':p_alias',
    'version_no from apex_release',
    'then 123 else 1/0 end',
  ])
    assert.ok(sql.includes(token));
  assert.throws(() => nativePageSql('42 or 1=1'));
});

test('Ukrainian captions require the exact SQLcl UNISTR value and matching owner', async (t) => {
  const { witness } = await pair(t);
  const old = await witness(baseline, native());
  const apx = baseline.replace('title: Orders', "title: Рахунки + O'Brien");
  const encoded = "unistr('\\0420\\0430\\0445\\0443\\043D\\043A\\0438 + O''Brien')";
  const updated = page.replace("p_step_title=>'Orders'", 'p_step_title=>' + encoded);
  assert.equal((await witness(apx, native(updated))).layout, old.layout);
  for (const sql of [
    updated.replace('\\0420', '\\0421'),
    updated.replace(encoded, encoded + "||'x'"),
    updated.replace('unistr(', 'upper('),
  ])
    assert.notEqual((await witness(apx, native(sql))).layout, old.layout);
});

test('sync keeps only the native APEXlang tree, qualifies matching SQL and refuses a failed target guard', async (t) => {
  const { directory, sqlRoot } = await pair(t);
  const old = process.env.APEXREST_HOME;
  const home = path.join(path.dirname(directory), 'home');
  process.env.APEXREST_HOME = home;
  t.after(() => {
    if (old === undefined) delete process.env.APEXREST_HOME;
    else process.env.APEXREST_HOME = old;
  });
  const oracle = new OracleAdapter();
  oracle.settings = async () => ({
    schemaVersion: 1,
    executable: 'sql',
    javaHome: undefined,
    mode: 'cli',
    mcpRestrictLevel: '4',
    databaseTransport: 'direct',
  });
  oracle.requireCapability = async () => ({ version: 'SQLcl: Release 26.3.0', helpHash: 'fixture' });
  oracle.targetVersions = async () => ({ apexVersion: release, databaseVersion: '23.26.1' });
  const env = {
    applicationId: 123,
    workspace: 'TEST',
    parsingSchema: 'TEST',
    databaseIdentity: { dbUniqueName: 'TEST', serviceName: 'TEST' },
  } as Environment;
  const connection = { kind: 'sqlcl-store' as const, name: 'fixture' };
  const ctx = { project: directory, workspace: '100000000000000001', alias: 'SYNC-APP' };
  const exports: string[] = [];
  let mode = 'pair';
  oracle.jsonQueryBatch = async (qs) => {
    assert.equal(qs.length, 1);
    assert.ok(qs[0]!.large);
    assert.equal(qs[0]!.bindings!.p_workspace_id, ctx.workspace);
    assert.equal(qs[0]!.bindings!.p_alias, ctx.alias);
    if (mode === 'error') throw new Fault('ORACLE_COMMAND_FAILED', 'Guard refused target');
    if (mode === 'large') return [[]];
    const rows = [];
    for (const [rel, content] of native(mode === 'mismatch' ? changed : page)) {
      for (let offset = 0; offset < content.length; offset += 480) {
        rows.push({
          fn: 'f123/' + rel,
          part: Buffer.from(content.slice(offset, offset + 480))
            .toString('hex')
            .toUpperCase(),
          len: content.length,
          n: 3,
          seq: 1 + offset / 480,
        });
      }
    }
    return [rows];
  };
  oracle.session = async (command, _connection, _mutating, _signal, stage) => {
    const dest = path.join(stage!, 'app');
    await cp(directory, dest, { recursive: true });
    const split = command.includes('APEXLANG,SQL -split');
    exports.push(split ? 'split' : 'plain');
    if (split && mode !== 'missing') await cp(sqlRoot, path.join(dest, 'f123'), { recursive: true });
    return {
      output: 'fixture',
      stdout: 'fixture',
      stderr: '',
      code: 0,
      work: stage!,
      timedOut: false,
      cancelled: false,
      truncated: false,
    };
  };
  const expected = await inventory(directory);
  const sync = () => oracle.exportApplication(env, connection, 'APEXLANG', undefined, ctx);
  for (const entry of ['pair', 'mismatch', 'large', 'missing']) {
    mode = entry;
    exports.length = 0;
    const result = await sync();
    assert.deepEqual(result.files, expected);
    assert.equal(result.digest, hash(canonical(expected)));
    assert.deepEqual(
      exports,
      entry === 'pair' ? ['split'] : entry === 'large' ? ['plain'] : ['split', 'plain'],
    );
    await oracle.discardStage(result.stage);
  }
  mode = 'error';
  exports.length = 0;
  await assert.rejects(sync(), { code: 'ORACLE_COMMAND_FAILED' });
  assert.deepEqual(exports, []);
});

test('region titles stay bound to the exact plug or classic report static ID and native field', async (t) => {
  const { witness } = await pair(t);
  for (const [kind, field] of [
    ['create_page_plug', 'plug_name'],
    ['create_report_region', 'name'],
  ] as const) {
    const original = page
      .replace('create_page_plug(', kind + '(')
      .replace(" p_static_id=>'details'", " p_static_id=>'details'\n,p_" + field + "=>'Detail'");
    const base = await witness(baseline, native(original));
    assert.equal(base.captions, 5);
    const proposed = baseline.replace('name: Detail', 'name: Order detail');
    const actual = original.replace("=>'Detail'", "=>'Order detail'");
    const confirmed = await witness(proposed, native(actual));
    assert.equal(confirmed.layout, base.layout);
    assert.notEqual(confirmed.native, base.native);
    assert.notEqual((await witness(proposed, native(original))).layout, base.layout);
    assert.notEqual((await witness(baseline, native(actual))).layout, base.layout);
    for (const text of [
      actual.replace("p_static_id=>'details'", "p_static_id=>'different'"),
      actual.replace(
        'p_' + field + "=>'Order detail'",
        'p_' + (field === 'name' ? 'plug_name' : 'name') + "=>'Order detail'",
      ),
      actual.replace(
        "p_plug_source=>'select total from orders'",
        "p_plug_source=>'select total from another_view'",
      ),
    ])
      assert.notEqual((await witness(proposed, native(text))).layout, base.layout);
  }
});
