import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { resourceRoot } from '../../packages/core/src/project.ts';
import { loadProject } from '../../packages/core/src/config.ts';
import { OracleAdapter } from '../../packages/core/src/oracle.ts';
import { latestRelease, profileLockName, reviewedProfiles } from '../../packages/core/src/profiles.ts';
import { compilerForBuild, metadataCompilerBuild } from '../../packages/core/src/project-compiler.ts';
import registry from '../../toolchains/compatibility.json' with { type: 'json' };
import {
  ToolchainService,
  lockedArtifacts,
  platformProfile,
  runtimeState,
  treeDigest,
} from '../../packages/installer/src/toolchain.ts';

const LEGACY_SQLCL = '26.1.2.132.1334';
const PROFILE_SQLCL = '26.3.0.260.1620';
const posixOnly = process.platform === 'win32' ? 'Fixture executables use a POSIX shell.' : false;
const platform = (() => {
  try {
    return platformProfile();
  } catch {
    return undefined;
  }
})();
const supported = platform ? false : 'No locked client profile for this platform.';

interface LockFile {
  artifacts: { id: string; version: string; os: string; arch: string; executable: string; sha256: string }[];
}
const readLock = async (name: string) =>
  JSON.parse(await readFile(path.join(resourceRoot(), 'toolchains', name), 'utf8')) as LockFile;

test('the default follows the newest supported profile and the matching SQLcl lock on every platform', async () => {
  const newest = reviewedProfiles[0]!;
  assert.equal(latestRelease, newest.apex);
  assert.ok(
    registry.profiles.every((entry) => entry.apex.localeCompare(latestRelease, 'en', { numeric: true }) <= 0),
  );
  assert.equal(registry.baseline.apex, latestRelease);
  assert.ok(registry.baseline.apexPatch.startsWith(latestRelease + '.'));
  assert.equal(registry.baseline.mmd, newest.mmd);
  assert.equal(registry.baseline.sqlcl, newest.sqlcl);
  for (const profile of reviewedProfiles) {
    const lock = await readLock(profileLockName(profile.apex as typeof latestRelease));
    const builds = lock.artifacts.filter((a) => a.id === 'sqlcl');
    assert.ok(builds.length && builds.every((a) => a.version === profile.sqlcl));
  }
});

async function temporary(t: test.TestContext) {
  const root = await realpath(await mkdtemp(path.join(tmpdir(), 'apexrest-setup-lock-')));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}
/** A configured project with the 26.2 profile and the reviewed 26.2 lock, as project init writes it. */
async function project26(root: string, lock?: LockFile) {
  const dir = path.join(root, 'project');
  await mkdir(dir, { recursive: true });
  await writeFile(
    path.join(dir, 'apexrest.json'),
    JSON.stringify({
      schemaVersion: 1,
      projectId: 'lock-fixture',
      application: { sourceDir: 'src/apex/lock-fixture', alias: 'lock-fixture' },
      database: { migrationsDir: 'src/database/migrations', packagesDir: 'src/database/packages' },
      toolchain: { lockFile: 'apexrest.toolchain.lock.json', profile: '26.2' },
      environments: {},
      artifacts: { directory: '.apexrest/artifacts', retentionDays: 7 },
    }),
  );
  await writeFile(
    path.join(dir, 'apexrest.toolchain.lock.json'),
    JSON.stringify(lock ?? (await readLock('toolchain-26.2.lock.json'))),
  );
  return dir;
}
function isolateProbes(t: test.TestContext, root: string) {
  // Discovered programs must not decide the result: no SQLcl or Java outside the fixture home.
  const saved = { sqlcl: process.env.APEXREST_SQLCL, java: process.env.APEXREST_JAVA_HOME };
  process.env.APEXREST_SQLCL = path.join(root, 'no-sqlcl', 'sql');
  delete process.env.APEXREST_JAVA_HOME;
  t.after(() => {
    if (saved.sqlcl === undefined) delete process.env.APEXREST_SQLCL;
    else process.env.APEXREST_SQLCL = saved.sqlcl;
    if (saved.java !== undefined) process.env.APEXREST_JAVA_HOME = saved.java;
  });
}
const sqlclStep = (plan: Awaited<ReturnType<ToolchainService['plan']>>) =>
  plan.steps.find((step) => step.artifact.id === 'sqlcl')!;

test('setup for a 26.2 project plans the SQLcl its toolchain lock pins', { skip: supported }, async (t) => {
  const root = await temporary(t);
  isolateProbes(t, root);
  const project = await project26(root);
  const home = path.join(root, 'home');
  const explicit = await new ToolchainService().plan({ home, dryRun: true, project });
  assert.equal(sqlclStep(explicit).artifact.version, PROFILE_SQLCL);
  assert.equal(sqlclStep(explicit).destination, path.join(home, 'toolchains', 'sqlcl', PROFILE_SQLCL));
  assert.deepEqual(explicit.toolchain, {
    source: 'project',
    project,
    lockFile: 'apexrest.toolchain.lock.json',
    profile: '26.2',
  });
  // The project of the current folder is used the same way when --project is absent.
  const fromFolder = await new ToolchainService().plan({ home, dryRun: true, cwd: project });
  assert.equal(sqlclStep(fromFolder).artifact.version, PROFILE_SQLCL);
  assert.equal(fromFolder.toolchain.source, 'project');
});

test('setup without a project picks the latest reviewed profile', { skip: supported }, async (t) => {
  const root = await temporary(t);
  isolateProbes(t, root);
  const plan = await new ToolchainService().plan({ home: path.join(root, 'home'), dryRun: true, cwd: root });
  assert.equal(sqlclStep(plan).artifact.version, PROFILE_SQLCL);
  assert.deepEqual(plan.toolchain, { source: 'baseline', lockFile: 'toolchains/toolchain-26.2.lock.json' });
  assert.deepEqual(
    plan.steps.map((step) => step.artifact.id),
    ['node', 'java', 'sqlcl'],
  );
});

test(
  'an older managed compiler cannot override a project lock or redirect execution through the project',
  { skip: supported },
  async (t) => {
    const root = await temporary(t);
    const before = { ...process.env };
    t.after(() => {
      process.env = before;
    });
    const home = path.join(root, 'home');
    process.env.APEXREST_HOME = home;
    delete process.env.APEXREST_SQLCL;
    const filename = process.platform === 'win32' ? 'sql.exe' : 'sql';
    const bin = path.join(root, 'bin');
    const candidate = path.join(bin, filename);
    await mkdir(bin);
    await writeFile(candidate, 'fixture');
    process.env.PATH = ['.', bin].join(path.delimiter);
    const managed = (build: string) =>
      path.join(home, 'toolchains', 'sqlcl', build, 'sqlcl', 'bin', filename);
    const legacy = managed(LEGACY_SQLCL);
    await mkdir(path.dirname(legacy), { recursive: true });
    await writeFile(legacy, 'fixture');
    await writeFile(path.join(home, 'runtime.json'), JSON.stringify({ sqlcl: legacy }));
    const ctx = await loadProject(await project26(root));
    const adapter = new OracleAdapter().forProject(ctx);
    assert.equal((await adapter.settings()).executable, candidate);
    assert.equal(await compilerForBuild('../other', legacy), legacy);
    const metadata = path.join(root, '.apex', 'apexlang.json');
    await mkdir(path.dirname(metadata));
    await writeFile(metadata, JSON.stringify({ mmdVersion: '26.2.0+3479' }));
    assert.equal(await metadataCompilerBuild(metadata), PROFILE_SQLCL);
    assert.equal((await new OracleAdapter().forSourceMetadata(metadata).settings()).executable, candidate);
    await writeFile(metadata, JSON.stringify({ mmdVersion: '26.1.0+3102' }));
    assert.equal((await new OracleAdapter().forSourceMetadata(metadata).settings()).executable, legacy);
    await writeFile(metadata, JSON.stringify({ mmdVersion: '26.2.0+9999' }));
    assert.equal(await metadataCompilerBuild(metadata), undefined, 'never guess a build for unknown MMD');
    const matching = managed(PROFILE_SQLCL);
    await mkdir(path.dirname(matching), { recursive: true });
    await writeFile(matching, 'fixture');
    assert.equal((await adapter.settings()).executable, candidate, 'one operation keeps the same compiler');
    assert.equal((await new OracleAdapter().forProject(ctx).settings()).executable, matching);
    process.env.APEXREST_SQLCL = legacy;
    const override = new OracleAdapter().forProject(ctx);
    assert.equal((await override.settings()).executable, legacy);
    override.capabilities = async () => ({
      version: 'SQLcl Build: ' + LEGACY_SQLCL,
      helpHash: 'fixture',
      help: '',
      commands: { validate: true },
    });
    await assert.rejects(override.requireCapability('validate'), { code: 'PROFILE_COMPILER_MISMATCH' });
  },
);

test(
  'an explicit project must be configured and pin only reviewed artifacts',
  { skip: supported },
  async (t) => {
    const root = await temporary(t);
    await assert.rejects(
      lockedArtifacts({ project: root }, platform!.os, platform!.arch),
      (error: { code?: string }) => error.code === 'PROJECT_NOT_CONFIGURED',
    );
    const lock = await readLock('toolchain-26.2.lock.json');
    for (const artifact of lock.artifacts) if (artifact.id === 'sqlcl') artifact.sha256 = 'a'.repeat(64);
    const project = await project26(root, lock);
    await assert.rejects(
      lockedArtifacts({ project }, platform!.os, platform!.arch),
      (error: { code?: string }) => error.code === 'TOOLCHAIN_LOCK_UNREVIEWED',
    );
    await rm(path.join(project, 'apexrest.toolchain.lock.json'));
    await assert.rejects(
      lockedArtifacts({ project }, platform!.os, platform!.arch),
      (error: { code?: string }) => error.code === 'TOOLCHAIN_LOCK_REQUIRED',
    );
  },
);

test(
  'setup records the project SQLcl with integrity data and never downgrades it to the baseline',
  { skip: posixOnly || supported },
  async (t) => {
    const root = await temporary(t);
    isolateProbes(t, root);
    const project = await project26(root);
    const home = path.join(root, 'home');
    const locks = [await readLock('toolchain.lock.json'), await readLock('toolchain-26.2.lock.json')];
    // Both SQLcl builds (and the shared Node.js/Java) are already installed, as observed on the host.
    const installed = new Map<string, string>();
    for (const lock of locks)
      for (const artifact of lock.artifacts.filter(
        (a) => a.os === platform!.os && a.arch === platform!.arch,
      )) {
        const destination = path.join(home, 'toolchains', artifact.id, artifact.version);
        const executable = path.join(destination, artifact.executable);
        await mkdir(path.dirname(executable), { recursive: true });
        const reported = artifact.id === 'node' ? 'v' + artifact.version : artifact.version;
        await writeFile(executable, `#!/bin/sh\necho "${artifact.id} ${reported}"\n`, { mode: 0o755 });
        installed.set(`${artifact.id}@${artifact.version}`, destination);
      }
    const old = installed.get(`sqlcl@${LEGACY_SQLCL}`)!,
      current = installed.get(`sqlcl@${PROFILE_SQLCL}`)!;
    // An earlier installation still points runtime.json at the 26.1 build.
    await writeFile(
      path.join(home, 'runtime.json'),
      JSON.stringify({ schemaVersion: 1, sqlcl: path.join(old, 'sqlcl/bin/sql'), components: {} }),
    );
    const apply = () =>
      new ToolchainService().apply({
        home,
        cacheDir: path.join(root, 'cache'),
        offline: true,
        yes: true,
        project,
      });

    const repaired = await apply();
    assert.equal(repaired.status, 'toolchain-verified');
    assert.equal('toolchain' in repaired && repaired.toolchain.source, 'project');
    const sqlcl = locks[1]!.artifacts.find(
      (a) => a.id === 'sqlcl' && a.os === platform!.os && a.arch === platform!.arch,
    )!;
    const state = await runtimeState(home);
    assert.equal(state.sqlcl, path.join(current, sqlcl.executable));
    assert.equal(state.integrity?.sqlcl?.destination, current);
    assert.equal(state.integrity?.sqlcl?.treeSha256, await treeDigest(current));

    // A recorded 26.3 runtime is verified in place and kept on a repeated run.
    await apply();
    const again = await runtimeState(home);
    assert.equal(again.sqlcl, state.sqlcl);
    assert.deepEqual(again.integrity?.sqlcl, state.integrity?.sqlcl);
    // The baseline build stays installed but unselected.
    assert.equal((await readFile(path.join(old, 'sqlcl/bin/sql'), 'utf8')).includes(LEGACY_SQLCL), true);
  },
);
