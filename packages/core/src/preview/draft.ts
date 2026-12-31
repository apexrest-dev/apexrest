import { randomUUID } from 'node:crypto';
import { mkdir, open, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { ProjectContext } from '../config.ts';
import { safePath } from '../composer/formats.ts';
import { currentHash } from '../composer/journal-writes.ts';
import { canonical, hash, inventory, parallelFiles } from '../fs.ts';
import { projectRelease } from '../profiles.ts';
import { revisionOf, sourceRelease } from '../revision.ts';
import { Fault } from '../result.ts';
import type { prepareScaffold } from '../scaffold.ts';
import type { ScaffoldSpec } from '../scaffold-spec.ts';
import { assertReadable } from '../source-lease.ts';
import { loadAssets, type AssetCache } from './assets.ts';
import { previewCheck, previewStart, retireDraft } from './service.ts';

type Plan = Awaited<ReturnType<typeof prepareScaffold>>;
export type DraftInput = {
  spec: ScaffoldSpec;
  raw: string;
  prior: Awaited<ReturnType<typeof openDraft>> | undefined;
  check: (plan: Plan) => Promise<void>;
};

function changed(): never {
  throw new Fault(
    'DRAFT_CHANGED',
    'The project, draft or its inputs changed. Make a new draft from the current source.',
    5,
    'conflict',
  );
}

function checkActive(ctx: ProjectContext, signal?: AbortSignal) {
  assertReadable(ctx.root);
  if (signal?.aborted) throw new Fault('CANCELLED', 'Draft cancelled.', 6, 'cancelled');
}

export async function checkDraftProject(ctx: ProjectContext, review: boolean) {
  checkActive(ctx);
  const source = await safePath(ctx.root, ctx.config.application.sourceDir);
  await safePath(source, '.apex/apexlang.json');
  const first = path.relative(ctx.root, source).split(path.sep)[0]?.toLowerCase();
  if (
    !first ||
    first === '.apexrest' ||
    (await projectRelease(ctx)) !== '26.2' ||
    (await sourceRelease(source)) !== '26.2'
  )
    throw new Fault('INVALID_INPUT', 'Use a dedicated 26.2 application source folder for draft preview.', 2);
  await safePath(ctx.root, '.apexrest/drafts');
  if (review) await (await import('../jev/inbox.ts')).captureProject(ctx.root, source);
  // A draft only exists for its preview. Fail before charging for a decision
  // if the local renderer has not been installed.
  const assets: AssetCache = {};
  try {
    loadAssets(undefined, assets);
    return assets;
  } catch {
    throw new Fault(
      'PREVIEW_ASSETS_MISSING',
      'Set up local preview assets before making a draft.',
      3,
      'blocked',
    );
  }
}

function projection(plan: Plan) {
  const files = { ...plan.before };
  for (const [file, text] of Object.entries(plan.writes)) files[file] = hash(text);
  return files;
}

// The spec filename binds the exact input to both revisions. A draft grants no
// write permission. Promotion regenerates from the original application through
// the normal journal, never by copying files back from the preview directory.
function fingerprint(ctx: ProjectContext, plan: Plan, specDigest: string) {
  const baseRevision = revisionOf(plan.before);
  const draftRevision = revisionOf(projection(plan));
  const base = hash(canonical([ctx.config.projectId, plan.release, baseRevision, plan.inputs]));
  return { baseRevision, draftRevision, base, tag: hash(canonical([base, specDigest, draftRevision])) };
}

export async function openDraft(ctx: ProjectContext, relative: string, specDigest: string, plan: Plan) {
  const match = /^(\.apexrest\/drafts\/[a-f0-9-]{36})\/spec-([0-9a-f]{64})\.json$/u.exec(relative);
  const original = fingerprint(ctx, plan, specDigest);
  if (!match || match[2] !== original.tag) return changed();
  const app = match[1] + '/app';
  const sourceDir = await safePath(ctx.root, app);
  const verify = async (current: Plan, promote: boolean) => {
    const next = fingerprint(ctx, current, specDigest);
    if (
      original.base !== next.base ||
      (promote && next.tag !== original.tag) ||
      (await safePath(ctx.root, app)) !== sourceDir ||
      revisionOf(await inventory(sourceDir)) !== original.draftRevision
    )
      changed();
  };
  await verify(plan, true);
  return {
    verify,
    // A previous process may still own its own CLI server. Never signal it.
    retire: () => retireDraft(sourceDir).catch(() => undefined),
  };
}

const maxBytes = 32 * 1024 * 1024;
function tooLarge(): never {
  throw new Fault(
    'DRAFT_TOO_LARGE',
    'Drafts support up to 2,048 application files and 32 MiB. Use standard scaffolding for larger applications.',
    2,
  );
}

/** Build only in a private, never reused directory. No hard links, existing
 * project SQLite state, migrations, secrets from the project root or live edits. */
async function stage(ctx: ProjectContext, plan: Plan, folder: string, signal?: AbortSignal) {
  const expected = projection(plan);
  const files = Object.keys(expected);
  if (files.length > 2048) tooLarge();
  if (
    files.some((f) =>
      /(?:^|\/)(?:\.env[^/]*|\.git|\.apexrest|wallet|private)(?:\/|$)|[\\:]|\.(?:pem|p12|pfx|sso|key)$/iu.test(
        f,
      ),
    )
  )
    throw new Fault(
      'DRAFT_UNSAFE_SOURCE',
      'Remove private or unsupported paths from the application source before making a draft.',
      2,
    );
  await mkdir(await safePath(ctx.root, '.apexrest/drafts'), { recursive: true, mode: 0o700 });
  await mkdir(await safePath(ctx.root, folder), { mode: 0o700 });
  const dir = await safePath(ctx.root, folder + '/app');
  await mkdir(dir, { mode: 0o700 });
  const parents = new Set(files.map((f) => path.posix.dirname(f)).filter((f) => f !== '.'));
  await parallelFiles([...parents], async (parent) => {
    await mkdir(await safePath(dir, parent), { recursive: true, mode: 0o700 });
  });
  let remaining = maxBytes;
  await parallelFiles(files, async (file) => {
    if (signal?.aborted) throw new Fault('CANCELLED', 'Draft cancelled.', 6, 'cancelled');
    let bytes: Buffer;
    if (Object.hasOwn(plan.writes, file)) {
      bytes = Buffer.from(plan.writes[file]!);
      if ((remaining -= bytes.length) < 0) tooLarge();
    } else {
      const handle = await open(await safePath(plan.root, file), 'r');
      try {
        const info = await handle.stat();
        if (!info.isFile() || info.nlink !== 1) return changed();
        if ((remaining -= info.size) < 0) tooLarge();
        bytes = await handle.readFile();
      } finally {
        await handle.close();
      }
    }
    if (hash(bytes) !== expected[file]) changed();
    await writeFile(await safePath(dir, file), bytes, { flag: 'wx', mode: 0o600 });
  });
  return dir;
}

export async function renderDraft(
  ctx: ProjectContext,
  plan: Plan,
  input: DraftInput,
  review: boolean,
  assets: AssetCache,
  signal?: AbortSignal,
) {
  const begin = performance.now();
  checkActive(ctx, signal);
  const specDigest = hash(input.raw);
  const { baseRevision, draftRevision, tag } = fingerprint(ctx, plan, specDigest);
  const folder = '.apexrest/drafts/' + randomUUID();
  const draftSpec = folder + '/spec-' + tag + '.json';
  const sourceDir = await stage(ctx, plan, folder, signal);
  const preparation = { ...assets, draftOf: plan.root };
  const checked = await previewCheck(
    ctx.root,
    { sourceDir, expectedRevision: draftRevision },
    signal,
    true,
    preparation,
  );
  if (checked.applicationRevision !== draftRevision || checked.sourceDir !== sourceDir) changed();
  const common = {
    status: 'draft' as const,
    sourceChanged: false as const,
    baseRevision,
    draftRevision,
    specDigest,
    draftSpec,
  };
  const details = {
    status: checked.status,
    scope: checked.scope,
    applicationRevision: checked.applicationRevision,
    counts: checked.counts,
    diagnostics: checked.diagnostics,
    truncated: checked.truncated,
    checkedPages: checked.checkedPages,
    ...('notAppliedLocally' in checked ? { notAppliedLocally: checked.notAppliedLocally } : {}),
  };
  try {
    const started =
      checked.status === 'checked'
        ? await previewStart(
            ctx.root,
            { sourceDir, toolbar: false, screenshotInbox: review },
            sourceDir,
            preparation,
          )
        : undefined;
    const [current, staged, inputs] = await Promise.all([
      inventory(await safePath(ctx.root, ctx.config.application.sourceDir)),
      inventory(await safePath(ctx.root, folder + '/app')),
      parallelFiles(
        Object.entries(plan.inputs),
        async ([file, digest]) => (await currentHash(ctx, file)) === digest,
      ),
    ]);
    if (
      revisionOf(current) !== baseRevision ||
      revisionOf(staged) !== draftRevision ||
      inputs.includes(false)
    )
      changed();
    await input.check(plan);
    checkActive(ctx, signal);
    await writeFile(await safePath(ctx.root, draftSpec), input.raw, { flag: 'wx', mode: 0o600 });
    const pages = new Set(input.spec.pages.map((p) => String(p.id)));
    if (started && input.prior) await input.prior.retire();
    return {
      ...common,
      preview: {
        ...details,
        durationMs: Math.round(performance.now() - begin),
        ...(started
          ? {
              mode: 'sqlite' as const,
              reused: false,
              url: started.url,
              port: Number(new URL(started.url).port),
              pages: started.pages.filter((p) => pages.has(p.id)).map(({ id, url }) => ({ id, url })),
              ...('screenshotInbox' in started ? { screenshotInbox: started.screenshotInbox } : {}),
            }
          : {}),
      },
      nextAction: started
        ? 'Draft only. Inspect the preview. Use draftSpec as specFile for another draft or omit draft mode and design to write this version through the source journal.'
        : 'Draft only. Resolve preview findings before saving any source.',
    };
  } catch (error) {
    await retireDraft(sourceDir).catch(() => undefined);
    throw error;
  }
}
