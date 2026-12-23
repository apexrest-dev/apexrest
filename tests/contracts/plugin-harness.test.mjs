import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import {
  defaultCatalog,
  harnessEnvironment,
  parityReferences,
  loadHarness,
  privateCopy,
  projectLockDigest,
  budgetKey,
  inspectResponse,
  regressionGate,
  prerequisite,
  readQualificationEnv,
} from '../../scripts/lib/plugin-harness.mjs';

test('parity retains explicit tools and uses only the requested release references', () => {
  const values = {
    APEXREST_SQLCL: '/compiler/bin/sql',
    APEXREST_HOME: '/home',
    APEXREST_JAVA_HOME: '/jdk',
    APEXREST_PREWARM: '0',
    APEXREST_USAGE: '0',
  };
  assert.deepEqual(harnessEnvironment({ ...values, DB_PASSWORD: 'dummy', APEXREST_TOKEN: 'dummy' }), values);
  assert.deepEqual(parityReferences('26.1'), { dashboard: { corpus: 'patterns' }, page: 'grammar:page' });
  assert.deepEqual(parityReferences('26.2'), {
    dashboard: { corpus: 'components', kind: 'template' },
    page: 'oracle:26.2:inventory/app/page/page',
  });
  assert.throws(() => parityReferences('missing'));
});

test('default harness selects the current extension, isolates legacy cases and refuses mismatches', async () => {
  const h = await loadHarness({});
  assert.equal(h.profile, '26.2');
  assert.equal(h.catalogFile, resolve(defaultCatalog));
  assert.equal(h.catalog.apexRelease, '26.2.x');
  const legacy = await loadHarness({ profile: '26.1' });
  assert.equal(legacy.catalog.apexRelease, '26.1.x');
  assert.equal(legacy.catalogFile, resolve('tests/plugin-server', h.catalog.extends));
  await assert.rejects(loadHarness({ catalog: legacy.catalogFile }), /mismatch/);
  await assert.rejects(loadHarness({ profile: '26.1', catalog: defaultCatalog }), /mismatch/);
  await assert.rejects(loadHarness({ profile: '26.3' }), /Unknown APEX profile/);
});

test('qualification copies preserve the configured nested lock and refuse a missing or escaping lock', async (t) => {
  const { mkdir, mkdtemp, writeFile, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const root = await mkdtemp(resolve(tmpdir(), 'apexrest-harness-'));
  t.after(() => rm(root, { force: true, recursive: true }));
  const project = resolve(root, 'project');
  const config = {
    application: { sourceDir: 'app' },
    toolchain: { profile: '26.2', lockFile: 'toolchains/toolchain-26.2.lock.json' },
  };
  await mkdir(resolve(project, 'app'), { recursive: true });
  await mkdir(resolve(project, 'toolchains'));
  await writeFile(resolve(project, 'apexrest.json'), JSON.stringify(config));
  await writeFile(resolve(project, 'app/application.apx'), 'application test');
  await writeFile(resolve(project, config.toolchain.lockFile), await readFile(config.toolchain.lockFile));
  const copy = await privateCopy(project, resolve(root, 'copy'));
  assert.equal(await projectLockDigest(copy, config), await projectLockDigest(project, config));
  config.toolchain.lockFile = 'missing.lock.json';
  await writeFile(resolve(project, 'apexrest.json'), JSON.stringify(config));
  await assert.rejects(privateCopy(project, resolve(root, 'missing')), { code: 'ENOENT' });
  config.toolchain.lockFile = '../outside.lock.json';
  await writeFile(resolve(project, 'apexrest.json'), JSON.stringify(config));
  await assert.rejects(privateCopy(project, resolve(root, 'unsafe')), /relative project path/);
});

test('legacy qualification ENV is literal and still rejects malformed or duplicate keys', async () => {
  const { mkdtemp, writeFile, rm } = await import('node:fs/promises'),
    os = await import('node:os'),
    path = await import('node:path');
  const dir = await mkdtemp(path.join(os.tmpdir(), 'qualification-env-')),
    file = path.join(dir, 'test.env');
  const helper = {
    readLocalEnv: async () => {
      throw Object.assign(new Error('synthetic notation'), { code: 'ENV_FILE_INVALID' });
    },
  };
  try {
    await writeFile(file, 'workspace:\n  name: TEST\n  password: $(not-executed)\n');
    const result = await readQualificationEnv(file, helper);
    assert.equal(result['workspace.password'], '$(not-executed)');
    await writeFile(file, 'workspace:\n  name: TEST\n  name: OTHER\n');
    await assert.rejects(readQualificationEnv(file, helper), /Duplicate/);
    await writeFile(file, 'not valid\n');
    await assert.rejects(readQualificationEnv(file, helper), /Unrecognized/);
    await assert.rejects(
      readQualificationEnv(file, {
        readLocalEnv: async () => {
          throw Object.assign(new Error('unsafe'), { code: 'ENV_FILE_UNSAFE' });
        },
      }),
      /unsafe/,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test('fake MCP response budgets classify tool/action and separate size from failure', async () => {
  const { quality } = await loadHarness({});
  for (const [name, args, key] of [
    ['apexrest_project', { action: 'inspect', detail: 'summary' }, 'projectSummary'],
    ['apexrest_metadata_read', {}, 'metadataPageDefaultLimit'],
    ['apexrest_reference', { mode: 'search', limit: 3 }, 'referenceSearchLimit3'],
    ['apexrest_reference', { mode: 'read' }, 'referenceRead'],
    ['apexrest_ship', { mode: 'plan' }, 'plan'],
  ])
    assert.equal(budgetKey(name, args, { ok: true }), key);
  assert.equal(budgetKey('any', {}, { ok: false }), 'error');
  const r = inspectResponse(quality, 'apexrest_ship', { mode: 'plan' }, { ok: true, data: 'x'.repeat(9000) });
  assert.equal(r.overrun, true);
  assert.equal(r.stackTrace, false);
});
test('regression gates require quality and complete equal fingerprints', async () => {
  const { quality } = await loadHarness({}),
    b = { medianMs: 100, p95Ms: 200 },
    e = { machine: { a: 1 }, sqlcl: '26', target: 1 };
  assert.equal(regressionGate(quality, b, { medianMs: 125, p95Ms: 250 }, e, e, true).regression, true);
  assert.equal(regressionGate(quality, b, { medianMs: 105, p95Ms: 205 }, e, e, true).regression, false);
  assert.equal(regressionGate(quality, b, b, null, e, true).regression, 'not_comparable');
  assert.equal(regressionGate(quality, b, b, e, e, false).regression, 'not_comparable');
});
test('unmet P2 prerequisites are never skipped-success', () => {
  const d = { id: 'A261-053', prerequisite: 'P2 read pool required' };
  assert.equal(prerequisite(d), d.prerequisite);
  assert.equal(prerequisite(d, { readPool: true }), null);
  assert.equal(
    prerequisite({ id: 'A261-067', prerequisite: 'prewarm required' }, { readPool: true }),
    'prewarm required',
  );
});
test(
  'harness subprocess timeout kills descendants that ignore TERM',
  { skip: process.platform === 'win32' },
  async () => {
    const { runProcess } = await import('../../scripts/lib/plugin-harness.mjs');
    const result = await runProcess('sh', ['-c', 'sh -c \'trap "" TERM; sleep 30\' & echo $!; wait'], {
      timeoutMs: 100,
    });
    assert.equal(result.timedOut, true);
    const pid = Number(result.stdout.trim());
    assert.ok(pid > 0);
    const stopped = async () => {
      try {
        process.kill(pid, 0);
        if (process.platform === 'linux') {
          // A killed orphan may retain its PID until init reaps the zombie.
          const stat = await readFile(`/proc/${pid}/stat`, 'utf8');
          return stat.slice(stat.lastIndexOf(')') + 2).startsWith('Z ');
        }
        return false;
      } catch (error) {
        if (error.code === 'ESRCH' || error.code === 'ENOENT') return true;
        throw error;
      }
    };
    const deadline = Date.now() + 5000;
    let terminated = await stopped();
    while (!terminated && Date.now() < deadline) {
      await delay(25);
      terminated = await stopped();
    }
    assert.equal(terminated, true, 'The descendant must terminate after the timeout.');
  },
);
