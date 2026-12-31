import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { copyFile, readFile, writeFile, appendFile } from 'node:fs/promises';
import { workspace } from '../fixtures/preview.ts';
import { jevProject, answering } from '../fixtures/jev.ts';
import { inventory, exists, writeJson } from '../../packages/core/src/fs.ts';
import { scaffold, scaffoldDraft } from '../../packages/core/src/scaffold.ts';
import { previewStatus, previewStart, previewStop } from '../../packages/core/src/preview/service.ts';
import { revisionOf } from '../../packages/core/src/revision.ts';
import { designSchema } from '../../packages/core/src/jev/schema.ts';
import { dispatch } from '../../packages/core/src/service.ts';

async function setup(t: TestContext, images = true) {
  const { assets, app } = await workspace(t);
  const f = await jevProject(t, images);
  await copyFile(path.join(app, 'application.apx'), path.join(f.root, 'application.apx'));
  const old = process.env.APEXREST_PREVIEW_ASSETS;
  process.env.APEXREST_PREVIEW_ASSETS = assets;
  t.after(() => {
    if (old === undefined) delete process.env.APEXREST_PREVIEW_ASSETS;
    else process.env.APEXREST_PREVIEW_ASSETS = old;
  });
  const config = {
    pages: [
      {
        id: 11,
        name: 'Private screen',
        regions: [{ id: 'remarks', name: 'Private note', type: 'staticContent' }],
        items: [
          { name: 'P11_NOTE', type: 'textarea', region: 'remarks', label: 'Text', width: 37, height: 4 },
        ],
      },
    ],
  };
  await writeJson(path.join(f.project, 'spec.json'), config);
  const design = designSchema.parse({
    version: 1,
    targets: [{ page: 11, target: 'item:P11_NOTE', dimension: 'height', request: 'Show eight lines.' }],
  });
  return {
    ...f,
    design,
    config,
    async stop() {
      await previewStop(f.project, { project: f.project }).catch((e: unknown) =>
        assert.equal((e as { code: string }).code, 'PREVIEW_NOT_RUNNING'),
      );
    },
    async running() {
      return (await previewStatus(f.project, { project: f.project })).running;
    },
  };
}

test('a series of draft previews leaves the application untouched until one exact journaled promotion', async (t) => {
  const { root, ctx, project, design, stop, running } = await setup(t);
  const before = await inventory(root);
  let calls = 0;
  try {
    const first = await scaffoldDraft(ctx, 'spec.json', true);
    assert.equal(first.status, 'draft');
    assert.equal(first.sourceChanged, false);
    assert(!('journalId' in first || 'sourceDigest' in first || 'appliedSpec' in first));
    assert.equal(first.baseRevision, revisionOf(before));
    assert.equal(first.draftRevision, first.preview.applicationRevision);
    assert.equal(first.preview.status, 'checked', JSON.stringify(first.preview.diagnostics));
    assert('screenshotInbox' in first.preview && first.preview.screenshotInbox);
    assert('pages' in first.preview);
    assert.match(await (await fetch(first.preview.pages[0]!.url)).text(), /P11_NOTE/);
    const next = await scaffoldDraft(
      ctx,
      first.draftSpec,
      false,
      { ...design, expectedRevision: first.baseRevision },
      undefined,
      answering({ task1_height: 'n8' }, (p) => {
        calls++;
        assert.doesNotMatch(JSON.stringify(p), /Private screen|Private note|P11_NOTE|drafts|spec\.json/);
      }),
    );
    assert.equal(next.choices?.[0]?.settings.height, 8);
    assert.notEqual(first.draftRevision, next.draftRevision);
    assert.equal(next.baseRevision, first.baseRevision);
    assert.deepEqual(await inventory(root), before);
    assert(!(await exists(path.join(project, '.apexrest/scaffold.json'))));
    assert(!(await exists(path.join(project, '.apexrest/authoring/journal.json'))));
    assert(!(await exists(path.join(project, '.apexrest/revisions.json'))));
    assert(!(await exists(path.join(project, '.apexrest/preview/preview.sqlite'))));
    const servers = await running();
    assert.equal(servers.length, 1);
    assert('url' in next.preview && next.preview.url === servers[0]?.url);
    const promoted = await scaffold(ctx, next.draftSpec);
    assert(promoted.journalId && promoted.appliedSpec);
    assert.equal(promoted.sourceDigest, next.draftRevision);
    assert.equal(revisionOf(await inventory(root)), next.draftRevision);
    assert.equal((await running()).length, 0);
    assert.equal(calls, 1);
    assert.deepEqual(
      JSON.parse(await readFile(path.join(project, promoted.appliedSpec), 'utf8')).pages[0].items[0].height,
      8,
    );
  } finally {
    await stop();
  }
});

test('stale or modified draft sources and specs cannot trigger a new decision or a project write', async (t) => {
  const { ctx, project, root, stop, design } = await setup(t);
  try {
    const d = await scaffoldDraft(ctx, 'spec.json', false);
    let calls = 0;
    const again = async () =>
      scaffoldDraft(
        ctx,
        d.draftSpec,
        false,
        design,
        undefined,
        answering({ task1_height: 'n8' }, () => calls++),
      );
    const spec = path.join(project, d.draftSpec);
    const source = path.join(path.dirname(spec), 'app/application.apx');
    const current = path.join(root, 'application.apx');
    for (const file of [spec, source, current, path.join(project, 'toolchain.json')]) {
      const bytes = await readFile(file);
      await appendFile(file, '\n');
      await assert.rejects(again(), { code: 'DRAFT_CHANGED' });
      await assert.rejects(scaffold(ctx, d.draftSpec), { code: 'DRAFT_CHANGED' });
      await writeFile(file, bytes);
    }
    assert.equal(calls, 0);
    assert(!(await exists(path.join(project, '.apexrest/authoring/journal.json'))));
    await assert.rejects(
      scaffoldDraft(
        ctx,
        d.draftSpec,
        false,
        design,
        undefined,
        answering({ task1_height: 'n8' }, () => appendFile(source, '\n')),
      ),
      { code: 'DRAFT_CHANGED' },
    );
  } finally {
    await stop();
  }
});

test('draft and review are explicit and isolated from an existing preview, the project database and other servers', async (t) => {
  const { ctx, project, root, stop, running, design } = await setup(t, false);
  try {
    const normal = await previewStart(project, { toolbar: false });
    const before = await inventory(root);
    let calls = 0;
    await assert.rejects(
      scaffoldDraft(
        ctx,
        'spec.json',
        true,
        design,
        undefined,
        answering({ task1_height: 'n8' }, () => calls++),
      ),
      { code: 'JEV_SCREENSHOT_DISABLED' },
    );
    assert.equal(calls, 0);
    const p = { action: 'scaffold', project, specFile: 'spec.json', preview: 'draft' };
    assert(!(await dispatch('project', { ...p, env: 'dev' })).ok);
    const first = await dispatch('project', p);
    assert(first.ok, JSON.stringify(first.diagnostics));
    const d = first.data as Awaited<ReturnType<typeof scaffoldDraft>>;
    assert.equal(d.status, 'draft');
    assert(!('screenshotInbox' in d.preview));
    assert('url' in d.preview && d.preview.url !== normal.url);
    assert.equal((await running()).length, 2);
    await scaffoldDraft(ctx, d.draftSpec, false);
    const servers = await running();
    assert.equal(servers.length, 2);
    assert(servers.some((s) => s.url === normal.url));
    assert.deepEqual(before, await inventory(root));
  } finally {
    await stop();
  }
});

test('a missing preview install blocks a draft before any provider request', async (t) => {
  const { ctx, project, design, running, stop } = await setup(t);
  process.env.APEXREST_PREVIEW_ASSETS = path.join(project, 'missing-assets');
  let calls = 0;
  try {
    await assert.rejects(
      scaffoldDraft(
        ctx,
        'spec.json',
        false,
        design,
        undefined,
        answering({ task1_height: 'n8' }, () => calls++),
      ),
      { code: 'PREVIEW_ASSETS_MISSING' },
    );
    assert.equal(calls, 0);
    assert.equal((await running()).length, 0);
    assert(!(await exists(path.join(project, '.apexrest/drafts'))));
  } finally {
    await stop();
  }
});

test('draft previews reject unexpected private paths, active writers and aborted inputs', async (t) => {
  const { project, ctx, root, stop, running } = await setup(t);
  try {
    await assert.rejects(scaffoldDraft(ctx, 'spec.json', false, undefined, AbortSignal.abort()), {
      code: 'CANCELLED',
    });
    await writeFile(path.join(root, '.env.local'), 'EXAMPLE=fixture');
    await assert.rejects(scaffoldDraft(ctx, 'spec.json', false), { code: 'DRAFT_UNSAFE_SOURCE' });
    await writeJson(path.join(project, '.apexrest/composer/ownership.lock'), { id: 'busy' });
    await assert.rejects(scaffoldDraft(ctx, 'spec.json', false), { code: 'LOCKED' });
    assert.equal((await running()).length, 0);
  } finally {
    await stop();
  }
});
