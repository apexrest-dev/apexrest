import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { THEME_SQL, workspace } from '../fixtures/preview.ts';
import { jevProject, shot } from '../fixtures/jev.ts';
import { inventory, writeJson } from '../../packages/core/src/fs.ts';
import { loadProject } from '../../packages/core/src/config.ts';
import { applicationManifest } from '../../packages/core/src/change-manifest.ts';
import { revisionOf } from '../../packages/core/src/revision.ts';
import { previewScaffold } from '../../packages/core/src/preview/scaffold.ts';
import { previewStart, previewStatus, previewStop } from '../../packages/core/src/preview/service.ts';
import { captureProject, startInbox } from '../../packages/core/src/jev/inbox.ts';
import { reviewedScreenshot } from '../../packages/core/src/jev/screenshot.ts';

const upload = (url: string, images: string[], origin = new URL(url).origin) =>
  fetch(url, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify(images),
    signal: AbortSignal.timeout(3000),
  });
const unavailable = async (url: string) =>
  assert(!(await fetch(url, { signal: AbortSignal.timeout(2000) }).catch(() => null))?.ok);
test('the isolated inbox permits only local reviewed images. It never writes into application source or publishes a filename', async (t) => {
  const { ctx, project, root, settings, save } = await jevProject(t, true);
  await assert.rejects(captureProject(project, project), { code: 'JEV_SCREENSHOT_DISABLED' });
  const inbox = await startInbox(ctx, root);
  t.after(inbox.stop);
  const { url } = inbox;
  assert.equal(new URL(url).hostname, '127.0.0.1');
  const get = await fetch(url);
  assert.equal(get.headers.get('cache-control'), 'no-store');
  assert.match(get.headers.get('content-security-policy')!, /frame-ancestors 'none'/u);
  const page = await get.text();
  assert.match(page, /Save reviewed screenshots locally/u);
  assert(!page.includes(project));
  assert.doesNotMatch(page, /api\.typesafe|TYPESAFE_API_KEY/);
  const valid = shot().toString('base64');
  assert.equal((await fetch(new URL(url).origin)).status, 404);
  assert.equal((await upload(url, [valid], 'https://host.invalid')).status, 403);
  for (const payload of [[], [valid, 'not-a-picture'], Array(11).fill(valid)]) {
    assert.equal((await upload(url, payload)).status, 400);
  }
  settings.allowScreenshots = false;
  await save();
  assert.equal((await upload(url, [valid])).status, 400);
  settings.allowScreenshots = true;
  await save();
  const result = await upload(url, [valid, shot(400, 300).toString('base64')]);
  assert(result.ok);
  const files = (await result.json()) as string[];
  assert.equal(files.length, 2);
  assert.match(files[0]!, /^\.apexrest\/preview\/screenshots\/[a-f0-9-]+\/1\.png$/u);
  assert(!(await readFile(path.join(project, files[0]!))).includes('hidden-metadata'));
  assert.equal((await reviewedScreenshot(project, files[1]!)).width, 400);
  await unavailable(url);
});
test('preview start requires image opt-in. Reuse rotates the private link and stop closes it', async (t) => {
  const { root, assets } = await workspace(
    t,
    {},
    '',
    THEME_SQL.replace('#FORM_CLOSE#', '#FORM_CLOSE##DEVELOPER_TOOLBAR#'),
  );
  const previous = process.env.APEXREST_HOME;
  process.env.APEXREST_HOME = path.join(root, '.private-home');
  const config = {
    schemaVersion: 1,
    projectId: 'review',
    application: { sourceDir: 'app', alias: 'demo' },
    database: { migrationsDir: 'db/migrations', packagesDir: 'db/packages' },
    toolchain: { profile: '26.2', lockFile: 'toolchain.json' },
    environments: {},
    artifacts: { directory: '.apexrest/artifacts', retentionDays: 7 },
    decisionApi: { provider: 'typesafe', enabled: true, allowScreenshots: false },
  };
  const save = () => writeJson(path.join(root, 'apexrest.json'), config);
  let running = false;
  try {
    await writeJson(path.join(root, 'app/.apex/apexlang.json'), { mmdVersion: '26.2.0+3479' });
    await save();
    await assert.rejects(previewStart(root, { assetsDir: assets, screenshotInbox: true }), {
      code: 'JEV_SCREENSHOT_DISABLED',
    });
    const normal = await previewStart(root, { assetsDir: assets, port: 0 });
    running = true;
    assert(!('screenshotInbox' in normal));
    config.decisionApi.allowScreenshots = true;
    await save();
    const current = await inventory(path.join(root, 'app'));
    const written = {
      sourceDigest: revisionOf(current),
      pages: [
        { id: 1, name: 'Home' },
        { id: 2, name: 'Unchanged' },
      ],
      manifest: await applicationManifest(
        await loadProject(root),
        { ...current, 'pages/p00001-home.apx': '0'.repeat(64) },
        current,
      ),
    };
    const missing = await previewScaffold(root, written, 'start', undefined, path.join(root, 'no-assets'));
    assert.equal(missing.preview.status, 'unavailable');
    assert.match(missing.nextAction, /retry only the preview/);
    assert.equal(missing.sourceDigest, written.sourceDigest);
    const stale = await previewScaffold(
      root,
      { ...written, sourceDigest: 'f'.repeat(64) },
      'review',
      undefined,
      assets,
    );
    assert.equal(stale.preview.status, 'stale');
    assert(!('url' in stale.preview));
    const check = await previewScaffold(root, written, 'check', undefined, assets);
    assert.equal(check.preview.status, 'checked');
    assert(!('url' in check.preview));
    assert.deepEqual(check.preview.checkedPages, ['1']);
    const uncertain = await previewScaffold(
      root,
      { ...written, manifest: { ...written.manifest, revision: null } },
      'check',
      undefined,
      assets,
    );
    assert.equal(uncertain.preview.scope, 'full');
    assert(uncertain.preview.checkedPages?.includes('2'));
    const combined = await previewScaffold(root, written, 'review', undefined, assets);
    assert('url' in combined.preview);
    assert.equal(combined.preview.reused, true);
    assert.equal(combined.preview.url, normal.url);
    const toolbar = /id="apexLocalToolbar"/;
    assert.match(await (await fetch(combined.preview.pages[0]!.url)).text(), toolbar);
    await assert.rejects(previewStart(root, { assetsDir: assets }, path.join(root, 'different')), {
      code: 'SOURCE_DRIFT',
    });
    assert.equal(combined.preview.scope, 'pages');
    assert.deepEqual(
      combined.preview.pages.map((p) => p.id),
      ['1'],
    );
    assert.equal(combined.preview.mode, 'sqlite');
    assert.equal(combined.preview.applicationRevision, written.sourceDigest);
    assert('screenshotInbox' in combined.preview);
    const start = async () => {
      const next = await previewStart(root, { assetsDir: assets, screenshotInbox: true });
      assert(next.reused);
      assert.equal(normal.url, next.url);
      return (next as { screenshotInbox: { url: string } }).screenshotInbox.url;
    };
    const first = await start();
    const second = await start();
    assert.notEqual(new URL(second).origin, new URL(normal.url).origin);
    assert(!JSON.stringify(await previewStatus(root)).includes(second));
    await unavailable(first);
    assert((await fetch(second)).ok);
    await previewStop(root, { all: true });
    running = false;
    await unavailable(second);
    const fresh = await previewScaffold(root, written, 'review', undefined, assets);
    assert('url' in fresh.preview);
    running = true;
    assert.equal(fresh.preview.reused, false);
    const clean = await fetch(fresh.preview.pages[0]!.url);
    assert(clean.ok);
    const html = await clean.text();
    assert.match(html, /P1_TITLE/);
    assert.doesNotMatch(html, toolbar);
  } finally {
    if (running) await previewStop(root, { all: true });
    if (previous === undefined) delete process.env.APEXREST_HOME;
    else process.env.APEXREST_HOME = previous;
  }
});
