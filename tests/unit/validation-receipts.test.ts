import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { chmod, readFile, readdir, rm } from 'node:fs/promises';
import { businessFixture } from '../fixtures/business.ts';
import { canonical, hash, inventory, writeJson, atomicWrite } from '../../packages/core/src/fs.ts';
import {
  validateEffective,
  assertValidationInstallation,
} from '../../packages/core/src/validation-receipts.ts';
import { withTrace, traceReport } from '../../packages/core/src/spans.ts';
import { Fault } from '../../packages/core/src/result.ts';

const build = '26.3.0.260.1620';
const options = { skip: !process.getuid && 'Requires POSIX private records.' };
async function setup(t: test.TestContext, scope = 'project') {
  const saved = {
    APEXREST_VALIDATION_REUSE: process.env.APEXREST_VALIDATION_REUSE,
    APEXREST_HOME: process.env.APEXREST_HOME,
  };
  const { ctx, app } = await businessFixture(t);
  process.env.APEXREST_VALIDATION_REUSE = scope;
  const home = path.join(ctx.root, '.isolated-home');
  process.env.APEXREST_HOME = home;
  t.after(() => {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });
  const lock = path.join(ctx.root, ctx.config.toolchain.lockFile);
  await writeJson(lock, { artifacts: [{ id: 'sqlcl', version: build }] });
  const root =
    scope === 'project'
      ? path.join(ctx.root, '.apexrest/validation-receipts-v1')
      : path.join(home, 'validation-receipts-v1/machine');
  const state = {
    installation: hash('one') as string | undefined,
    helpHash: hash('help'),
    calls: 0,
    status: 'passed',
    output: 'Validation successful.',
    during: async () => {},
  };
  const capability = async () => ({
    version: 'SQLcl Release Production Build: ' + build,
    helpHash: state.helpHash,
  });
  const compiler = {
    validationInstallation: async () => state.installation,
    requireCapability: capability,
    validate: async (source: string) => {
      state.calls++;
      const sourceDigest = hash(canonical(await inventory(source)));
      const mmd = JSON.parse(await readFile(path.join(source, '.apex/apexlang.json'), 'utf8'));
      await state.during();
      return { status: state.status, sourceDigest, output: state.output, compiler: await capability(), mmd };
    },
  };
  const run = async () => validateEffective(ctx, compiler, app, 'project');
  return { ctx, app, lock, root, state, compiler, run };
}

test(
  'reuse binds the complete effective source, configuration, compiler, lock and marker, never the active page alone',
  options,
  async (t) => {
    const { ctx, app, compiler, run, state, lock, root } = await setup(t);
    const first = await validateEffective(ctx, compiler, app, 'composer');
    assert.equal(first.validationReceipt?.verdict, 'miss');
    assert.equal(first.validationReceipt?.compilerCalls, 1);
    await withTrace(async () => {
      const hit = await validateEffective(ctx, compiler, app, 'selected', undefined, first.sourceDigest);
      assert.equal(hit.validationReceipt?.reference?.digest, first.validationReceipt?.reference?.digest);
      assert.equal(hit.validationReceipt?.compilerCalls, 0);
      assert.equal(traceReport()?.spans[0]?.attributes?.validationReused, true);
    });
    assert.equal((await validateEffective(ctx, compiler, app, 'full')).validationReceipt?.verdict, 'hit');
    const file = path.join(root, (await readdir(root))[0]!);
    assert.doesNotMatch(await readFile(file, 'utf8'), /mock-only-fixture|navigation-menu|shared-components/u);
    assert.equal(state.calls, 1);
    await atomicWrite(path.join(app, 'shared-components/lovs/status-list.apx'), 'changed');
    assert.equal((await run()).validationReceipt?.verdict, 'miss');
    await writeJson(path.join(app, '.apex/apexlang.json'), { mmdVersion: '26.2.0+3479', edition: 'changed' });
    assert.equal((await run()).validationReceipt?.verdict, 'miss');
    await writeJson(lock, { artifacts: [{ id: 'sqlcl', version: build }], revision: 2 });
    assert.equal((await run()).validationReceipt?.verdict, 'miss');
    state.helpHash = hash('different options');
    assert.equal((await run()).validationReceipt?.verdict, 'miss');
    state.installation = hash('another installation');
    await assert.rejects(
      assertValidationInstallation(compiler, first.validationReceipt?.reference, first.sourceDigest),
      { code: 'SOURCE_DRIFT' },
    );
    assert.equal((await run()).validationReceipt?.verdict, 'miss');
    await assert.rejects(validateEffective(ctx, compiler, app, 'selected', undefined, first.sourceDigest), {
      code: 'SOURCE_DRIFT',
    });
    await writeJson(path.join(ctx.root, 'apexrest.json'), { ...ctx.config, projectId: 'other' });
    await assert.rejects(run(), { code: 'SOURCE_DRIFT' });
    assert.equal(state.calls, 6);
  },
);

test(
  'tampering, unknown profiles, absent identity, privacy failure and opt-out fall back to validation',
  options,
  async (t) => {
    const { app, root, state, run } = await setup(t);
    await run();
    const file = path.join(root, (await readdir(root))[0]!);
    const saved = JSON.parse(await readFile(file, 'utf8'));
    saved.proof.provenance = 'aggregate';
    await writeJson(file, saved);
    assert.equal((await run()).validationReceipt?.verdict, 'invalid');
    await chmod(root, 0o755);
    assert.equal((await run()).validationReceipt?.reason, 'storage-or-identity-unavailable');
    await chmod(root, 0o700);
    state.installation = undefined;
    assert.equal((await run()).validationReceipt?.verdict, 'incompatible');
    state.installation = hash('one');
    await writeJson(path.join(app, '.apex/apexlang.json'), { mmdVersion: '26.3.0+1111' });
    assert.equal((await run()).validationReceipt?.verdict, 'incompatible');
    process.env.APEXREST_VALIDATION_REUSE = 'off';
    assert.equal((await run()).validationReceipt, undefined);
    assert.equal(state.calls, 6);
  },
);

test(
  'no cancelled, failed, incomplete, warning, drifted or unverified stage publishes a positive entry',
  options,
  async (t) => {
    const { ctx, root, app, state, compiler, run } = await setup(t);
    const stop = new AbortController();
    state.during = async () => stop.abort();
    await assert.rejects(validateEffective(ctx, compiler, app, 'project', stop.signal), {
      code: 'CANCELLED',
    });
    state.during = async () => {
      throw new Error('injected failure');
    };
    await assert.rejects(run(), /injected failure/);
    state.during = async () => {};
    state.status = 'incomplete';
    await run();
    state.status = 'passed';
    state.output = 'Warning\nValidation successful.';
    await run();
    state.output = 'Validation successful.';
    await assert.rejects(
      validateEffective(ctx, compiler, app, 'composer', undefined, undefined, async () => {
        throw new Fault('COMPOSITION_DRIFT', 'changed', 5);
      }),
      { code: 'COMPOSITION_DRIFT' },
    );
    state.during = async () => atomicWrite(path.join(app, 'application.apx'), 'new version');
    await assert.rejects(run(), { code: 'SOURCE_DRIFT' });
    assert.deepEqual(await readdir(root), []);
  },
);

test(
  'process-independent scope needs identical project identity and content, a private signing key and bounded retention',
  options,
  async (t) => {
    const { ctx, app, root, compiler, run, state, lock } = await setup(t, 'machine');
    const other = await businessFixture(t);
    await atomicWrite(path.join(other.ctx.root, ctx.config.toolchain.lockFile), await readFile(lock));
    const start = await run();
    assert.equal(start.validationReceipt?.scope, 'machine');
    const another = () => validateEffective(other.ctx, compiler, other.app, 'project');
    assert.equal((await another()).validationReceipt?.verdict, 'hit');
    assert.equal(state.calls, 1);
    await rm(path.join(root, '..', 'integrity.key'));
    assert.equal((await another()).validationReceipt?.verdict, 'invalid');
    await atomicWrite(path.join(other.app, 'application.apx'), 'other');
    assert.equal((await another()).validationReceipt?.verdict, 'miss');
    await atomicWrite(path.join(root, 'untouched'), 'unrelated');
    for (let i = 0; i < 25; i++) {
      await atomicWrite(path.join(app, 'application.apx'), 'revision-' + i);
      await run();
    }
    assert.equal((await readdir(root)).filter((f) => f.endsWith('.json')).length, 24);
    assert.equal(await readFile(path.join(root, 'untouched'), 'utf8'), 'unrelated');
  },
);
