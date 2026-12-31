import { assertReadableApplication } from '../source-lease.ts';
import fs from 'node:fs';
import path from 'node:path';
import { loadProject, type ProjectContext } from '../config.ts';
import { readFile, readdir, realpath } from 'node:fs/promises';
import { hash, hashFile, PREVIEW_STATE_DIR, inventory } from '../fs.ts';
import { Fault } from '../result.ts';
import { APEX_DOWNLOAD_URL, APEX_FULL_VERSION, defaultAssetsDir, loadAssets, setupAssets } from './assets.ts';
import { loadApplication } from './apexlang.ts';
import { localGaps } from './gaps.ts';
import { pageContext } from '../edit/patch.ts';
import { recordRevision, revisionOf, sourceInventories } from '../revision.ts';
import {
  describeReviewComment,
  listReviewComments,
  reviewFilePath,
  setReviewStatus,
  type ReviewComment,
} from './review.ts';
import type { Diagnostic } from './render.ts';
import { connectOracle } from './oracle/connect.ts';
import { checkApplication, PreviewServer, type PreviewPreparation } from './server.ts';
import {
  onPreviewShutdown,
  otherPreviews,
  registerPreview,
  stopOtherPreview,
  unregisterPreview,
  type PreviewEntry,
} from './registry.ts';

const running = new Map<string, PreviewServer>();
const inboxes = new WeakMap<PreviewServer, () => void>();
const drafts = new WeakSet<PreviewServer>();
// Internal operation state. Never accepted from CLI or MCP input or included in results.
type PreviewRun = PreviewPreparation & { draftOf?: string };
onPreviewShutdown(async () => {
  for (const [source, server] of [...running]) await stopServer(source, server);
});
const DIAGNOSTICS_LIMIT = 60;

/** Explicit sourceDir, else apexrest.json application.sourceDir, else a folder that holds application.apx. */
async function resolveSource(
  root: string,
  explicit: string | undefined,
  loaded?: ProjectContext | null,
): Promise<string> {
  let source = explicit ? path.resolve(root, explicit) : undefined;
  if (!source) {
    try {
      const ctx = loaded === undefined ? await loadProject(root) : loaded;
      source = ctx ? path.resolve(ctx.root, ctx.config.application.sourceDir) : path.resolve(root);
    } catch {
      source = path.resolve(root);
    }
  }
  if (!fs.existsSync(path.join(source, 'application.apx')))
    throw new Fault(
      'PREVIEW_SOURCE_MISSING',
      `${source} has no application.apx. Pass sourceDir with the APEXlang application folder.`,
      2,
    );
  const physical = await realpath(source);
  assertReadableApplication(physical);
  return physical;
}

// Use the native resolver used by loadProject on both sides. The legacy JS
// realpathSync can preserve an 8.3 temporary directory name on Windows.
async function projectSource(ctx: ProjectContext, physical: string) {
  const mapped = await realpath(path.resolve(ctx.root, ctx.config.application.sourceDir)).catch(
    () => undefined,
  );
  return mapped === physical;
}

/**
 * Preview data for a project's own application: the SQLite file under `.apexrest/preview/` and seeds
 * from the migrations (schema; PL/SQL units are skipped) followed by `<project>/.apex-local/*.sql`.
 * Nothing is written inside the deployed source tree. A legacy `<sourceDir>/.apex-local` keeps priority.
 */
async function projectData(
  root: string,
  sourceDir: string,
  project?: ProjectContext | null,
): Promise<{ database?: string; seedDirs?: string[]; parsingSchema?: string }> {
  let ctx;
  try {
    ctx = project === undefined ? await loadProject(root) : project;
  } catch {
    return {};
  }
  if (!ctx || !(await projectSource(ctx, sourceDir))) return {};
  const owners = new Set(Object.values(ctx.config.environments).map((e) => e.parsingSchema));
  const owner = owners.size === 1 ? { parsingSchema: [...owners][0]! } : {};
  if (fs.existsSync(path.join(sourceDir, '.apex-local'))) return owner;
  return {
    ...owner,
    database: path.join(ctx.root, '.apexrest', 'preview', 'preview.sqlite'),
    seedDirs: [path.resolve(ctx.root, ctx.config.database.migrationsDir), path.join(ctx.root, '.apex-local')],
  };
}

// A draft uses the same local fixtures as the configured project but no shared
// SQLite file, comments, revision receipt, or Oracle connection.
async function draftData(root: string, original: string, project?: ProjectContext | null) {
  if (!project || !(await projectSource(project, original)))
    throw new Fault('SOURCE_DRIFT', 'The draft project no longer points to its original application.', 5);
  const { seedDirs, parsingSchema } = await projectData(root, original, project);
  return {
    database: ':memory:',
    seedDirs: seedDirs ?? [path.join(original, '.apex-local')],
    ...(parsingSchema ? { parsingSchema } : {}),
  };
}

function summarize(diagnostics: Diagnostic[]) {
  const count = (level: Diagnostic['level']) => diagnostics.filter((entry) => entry.level === level).length;
  // Within a level, accessibility advice comes last so that it never crowds out a fault.
  const rank = (entry: Diagnostic) =>
    ['error', 'warning', 'info'].indexOf(entry.level) * 2 + (entry.code?.startsWith('A11Y-') ? 1 : 0);
  const ranked = [...diagnostics].sort((a, b) => rank(a) - rank(b));
  return {
    counts: { error: count('error'), warning: count('warning'), info: count('info') },
    diagnostics: ranked.slice(0, DIAGNOSTICS_LIMIT),
    truncated: diagnostics.length > DIAGNOSTICS_LIMIT,
  };
}

/** Source features the preview never runs (read fresh, so edits after start are included). */
function gapsFor(sourceDir: string, pages?: string[], loaded?: ReturnType<typeof loadApplication>) {
  let gaps;
  try {
    gaps = localGaps(loaded ?? loadApplication(sourceDir)).filter(
      (gap) => !pages || gap.pageId === '0' || pages.includes(gap.pageId),
    );
  } catch {
    return {};
  }
  return gaps.length ? { notAppliedLocally: gaps.slice(0, DIAGNOSTICS_LIMIT) } : {};
}

/**
 * Makes sure the Universal Theme assets exist before a start or check. A missing install is set up
 * here (from the cached APEX distribution, or downloaded once) instead of returning an error that
 * only asks the caller to run setup.
 */
async function assetsReady(
  assetsDir: string | undefined,
  installedOnly: boolean,
  preparation: PreviewPreparation,
): Promise<void> {
  try {
    loadAssets(assetsDir, preparation);
    return;
  } catch {
    if (installedOnly)
      throw new Fault(
        'PREVIEW_ASSETS_MISSING',
        'Set up preview assets before previewing the saved revision.',
        3,
        'blocked',
      );
  }
  try {
    await previewSetup({ assetsDir });
    loadAssets(assetsDir, preparation);
  } catch (error) {
    throw new Fault('PREVIEW_ASSETS_MISSING', (error as Error).message, 3, 'blocked', {
      nextActions: [
        'The automatic preview setup failed. Run apexrest preview setup with --zip and a local apex_26.2 zip, or check network access to download.oracle.com.',
      ],
    });
  }
}

export async function previewSetup(input: {
  zip?: string | undefined;
  assetsDir?: string | undefined;
  sha256?: string | undefined;
}) {
  const assets = await setupAssets({
    ...(input.assetsDir ? { assetsDir: input.assetsDir } : {}),
    ...(input.zip ? { zipPath: input.zip } : {}),
    ...(input.sha256 ? { expectedSha256: input.sha256 } : {}),
    onProgress: (message) => process.stderr.write(`[preview] ${message}\n`),
  });
  return {
    assetsDir: assets.dir,
    apexVersion: assets.manifest.apexVersion,
    files: assets.manifest.files,
    sha256: assets.manifest.sha256,
    source: assets.manifest.source,
    templates: assets.theme.length,
  };
}

export async function previewStart(
  root: string,
  input: {
    sourceDir?: string | undefined;
    assetsDir?: string | undefined;
    port?: number | undefined;
    reset?: boolean | undefined;
    sampleRows?: number | undefined;
    user?: string | undefined;
    toolbar?: boolean | undefined;
    screenshotInbox?: boolean | undefined;
    env?: string | undefined;
    commit?: boolean | undefined;
  },
  // A post-write preview must never replace a connected or incompatible live session.
  checkedSource?: string,
  preparation: PreviewRun = {},
) {
  const { draftOf } = preparation;
  const retainExisting = checkedSource !== undefined;
  if (draftOf && (!retainExisting || !input.sourceDir || input.env || input.commit))
    throw new Fault('INVALID_INPUT', 'A draft server needs an isolated, checked SQLite source.', 2);
  const commit = input.commit === true;
  if (commit && !input.env)
    throw new Fault(
      'INVALID_INPUT',
      "commit needs env: it commits requests to that environment's local Oracle database. The SQLite preview keeps its data anyway.",
      2,
    );
  // Only a post-write start can reuse this read. Ordinary starts can spend
  // time downloading assets and must still reload the project afterwards.
  const project = retainExisting ? await loadProject(root) : undefined;
  const sourceDir = await resolveSource(root, input.sourceDir, project);
  if (retainExisting && sourceDir !== checkedSource)
    throw new Fault(
      'SOURCE_DRIFT',
      'The project now points to a different application. Repeat the preview check.',
      5,
      'conflict',
    );
  const inboxProject = input.screenshotInbox
    ? await (await import('../jev/inbox.ts')).captureProject(root, draftOf ?? sourceDir)
    : undefined;
  const describeStart = async (server: PreviewServer, reused: boolean) => {
    const description = describe(server, reused, retainExisting);
    if (!inboxProject) return description;
    const { startInbox } = await import('../jev/inbox.ts');
    const { url, expiresAt, stop } = await startInbox(inboxProject, draftOf ?? sourceDir);
    inboxes.get(server)?.();
    inboxes.set(server, stop);
    return { ...description, screenshotInbox: { url, expiresAt } };
  };
  await assetsReady(input.assetsDir, retainExisting, preparation);
  const data = draftOf
    ? await draftData(root, draftOf, project)
    : await projectData(root, sourceDir, project);
  const previous = running.get(sourceDir);
  if (previous && (draftOf || drafts.has(previous)))
    throw new Fault('PREVIEW_IN_USE', 'A preview draft already owns this folder.', 5, 'blocked');
  if (
    previous &&
    !input.reset &&
    previous.options.parsingSchema === data.parsingSchema &&
    input.port === undefined &&
    (previous.options.oracle?.environment ?? undefined) === input.env &&
    (previous.options.oracle?.commit === true) === commit
  )
    return describeStart(previous, true);
  if (previous && retainExisting)
    throw new Fault(
      'PREVIEW_IN_USE',
      'A different preview is running. Inspect its status before switching.',
      5,
      'blocked',
    );
  if (previous) await stopServer(sourceDir, previous);
  const oracle = input.env ? await connectOracle(root, input.env, undefined, { commit }) : undefined;
  const reviewFile = draftOf
    ? reviewFilePath(path.dirname(sourceDir))
    : project
      ? reviewFilePath(project.root)
      : await reviewFileFor(root);
  const onLoad = draftOf ? undefined : await previewRevisionRecorder(root, sourceDir, project);
  const server = new PreviewServer(
    {
      reviewFile,
      ...(onLoad ? { onLoad } : {}),
      ...(oracle ? { oracle } : {}),
      ...(data.parsingSchema ? { parsingSchema: data.parsingSchema } : {}),
      ...(data.seedDirs ? { seedDirs: data.seedDirs } : {}),
      ...(data.database && !oracle ? { database: data.database } : {}),
      sourceDir,
      ...(input.assetsDir ? { assetsDir: input.assetsDir } : {}),
      ...(input.port === undefined ? {} : { port: input.port }),
      ...(input.reset ? { reset: true } : {}),
      ...(input.sampleRows === undefined ? {} : { sampleRows: input.sampleRows }),
      ...(input.user ? { user: input.user } : {}),
      ...(input.toolbar === undefined ? {} : { toolbar: input.toolbar }),
    },
    preparation,
  );
  await server.start();
  running.set(sourceDir, server);
  if (draftOf) drafts.add(server);
  const address = new URL(server.url);
  registerPreview({
    port: Number(address.port),
    host: address.hostname.replace(/^\[|\]$/g, ''),
    url: server.url,
    sourceDir,
    ...(server.options.oracle ? { environment: server.options.oracle.environment } : {}),
  });
  try {
    return await describeStart(server, false);
  } catch (error) {
    await stopServer(sourceDir, server);
    throw error;
  }
}

/**
 * When the preview renders a project's own APEXlang folder, records the project source revision
 * of each successful load as `preview` in `.apexrest/revisions.json`, so status shows what the
 * preview rendered next to validated, importing and deployed revisions. Best effort: recording
 * never affects rendering, and an older load's result never replaces a newer one.
 */
export async function previewRevisionRecorder(root: string, sourceDir: string, loaded?: ProjectContext) {
  let ctx;
  try {
    ctx = loaded ?? (await loadProject(root));
  } catch {
    return undefined;
  }
  const appDir = await realpath(sourceDir).catch(() => undefined);
  if (!appDir || !(await projectSource(ctx, appDir))) return undefined;
  const project = ctx;
  const known = new Map<string, { signature: string; sha: string }>();
  return (startedAt: string, snapshot?: Map<string, string>) => {
    void (async () => {
      const files = await previewInventory(project, known);
      // Bind the record to what was rendered: every loaded .apx file must still have the signature
      // of the snapshot the load used; otherwise a newer load records its own revision.
      if (snapshot)
        for (const [relative, signature] of snapshot)
          if (statSafe(path.join(appDir, relative)) !== signature) return;
      await recordRevision(project.root, 'preview', {
        revision: revisionOf(files),
        startedAt,
        finishedAt: new Date().toISOString(),
      });
    })().catch(() => undefined);
  };
}

const statSafe = (file: string) => {
  try {
    const info = fs.statSync(file);
    return `${info.size}:${info.mtimeMs}:${file.endsWith('.apx') ? hash(fs.readFileSync(file)) : info.ctimeMs}`;
  } catch {
    return undefined;
  }
};

/**
 * The project source inventory (the same files and digests as `sourceInventory`) for preview
 * status, checking application component bytes even when size and modification time are unchanged.
 * This is a display record of what the preview rendered, not a deployment guard: plans, backups
 * and imports keep reading fresh bytes through `sourceInventory`.
 */
async function previewInventory(ctx: ProjectContext, known: Map<string, { signature: string; sha: string }>) {
  const files: Record<string, string> = {};
  const seen = new Set<string>();
  const add = async (relative: string, full: string) => {
    const signature = statSafe(full);
    if (!signature) return;
    seen.add(relative);
    const previous = known.get(relative);
    const size = Number(signature.split(':')[0]);
    const sha = full.endsWith('.apx')
      ? signature.split(':').at(-1)!
      : previous?.signature === signature
        ? previous.sha
        : size <= 1024 * 1024
          ? hash(await readFile(full))
          : await hashFile(full);
    known.set(relative, { signature, sha });
    files[relative] = sha;
  };
  const visit = async (root: string, prefix: string, dir: string, top: boolean) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (top && entry.name === PREVIEW_STATE_DIR && entry.isDirectory()) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) await visit(root, prefix, full, false);
      else if (entry.isFile())
        await add(prefix + '/' + path.relative(root, full).split(path.sep).join('/'), full);
    }
  };
  for (const relative of [
    ctx.config.application.sourceDir,
    ctx.config.database.migrationsDir,
    ctx.config.database.packagesDir,
  ]) {
    const dir = path.resolve(ctx.root, relative);
    if (fs.existsSync(dir)) await visit(dir, relative, dir, true);
  }
  for (const relative of ['package.json', 'package-lock.json']) {
    const full = path.join(ctx.root, relative);
    if (fs.existsSync(full)) await add(relative, full);
  }
  for (const relative of [...known.keys()]) if (!seen.has(relative)) known.delete(relative);
  return Object.fromEntries(Object.entries(files).sort());
}

async function stopServer(sourceDir: string, server: PreviewServer): Promise<void> {
  inboxes.get(server)?.();
  inboxes.delete(server);
  let port: number | undefined;
  try {
    port = Number(new URL(server.url).port);
  } catch {
    // Already stopped.
  }
  await server.stop();
  running.delete(sourceDir);
  if (port !== undefined) unregisterPreview(port);
}

/** Only this process's superseded draft can be retired implicitly. Never stop
 * another CLI, a normal project preview, or a connected application. */
export async function retireDraft(sourceDir: string) {
  const server = running.get(sourceDir);
  if (server && drafts.has(server)) await stopServer(sourceDir, server);
}

function describe(server: PreviewServer, reused: boolean, alreadyChecked = false) {
  return {
    url: server.url,
    reused,
    sourceDir: server.options.sourceDir,
    database: server.db.file,
    apexVersion: APEX_FULL_VERSION,
    pages: server.pages(),
    note: server.options.oracle
      ? `Connected preview: application data and PL/SQL run in Oracle environment ${server.options.oracle.environment} (${server.options.oracle.target}); ${server.options.oracle.commit ? 'commit mode: successful requests are committed, failed ones rolled back' : 'every request is rolled back'}. Rendering is still simulated; not import or browser evidence.`
      : 'Local simulation with Universal Theme 26.2 assets and SQLite. Not Oracle evidence; PL/SQL beyond the local interpreter is skipped.',
    data: server.options.oracle
      ? {
          mode: 'oracle',
          environment: server.options.oracle.environment,
          target: server.options.oracle.target,
          commit: server.options.oracle.commit === true,
        }
      : { mode: 'sqlite' },
    ...summarize(server.diagnostics()),
    // A combined scaffold already returns the gaps from the exact checked
    // revision. Avoid parsing the application again for a discarded copy.
    ...(alreadyChecked ? {} : gapsFor(server.options.sourceDir)),
  };
}

interface PreviewSelector {
  project?: string | undefined;
  sourceDir?: string | undefined;
  port?: number | undefined;
}

interface Listed {
  url: string;
  port: number;
  sourceDir: string;
  pid: number;
  owner: PreviewEntry['owner'] | 'this-process';
  environment?: string;
  entry?: PreviewEntry;
  server?: PreviewServer;
}

/** In-process servers first, then live servers of other processes from the registry. */
async function listPreviews(): Promise<Listed[]> {
  const local: Listed[] = [...running].map(([sourceDir, server]) => ({
    url: server.url,
    port: Number(new URL(server.url).port),
    sourceDir,
    pid: process.pid,
    owner: 'this-process' as const,
    ...(server.options.oracle ? { environment: server.options.oracle.environment } : {}),
    server,
  }));
  const others: Listed[] = (await otherPreviews()).map((entry) => ({
    url: entry.url,
    port: entry.port,
    sourceDir: entry.sourceDir,
    pid: entry.pid,
    owner: entry.owner,
    ...(entry.environment ? { environment: entry.environment } : {}),
    entry,
  }));
  return [...local, ...others];
}

/**
 * Builds a filter from the selectors: sourceDir matches that application folder exactly, project
 * alone matches every preview whose folder lies inside the project, port matches the port. With no
 * selector, stop targets the project's own application (as before) and status lists everything.
 */
async function selector(root: string, input: PreviewSelector, fallback: 'project-source' | 'all') {
  const tests: ((entry: Listed) => boolean)[] = [];
  const described: string[] = [];
  const none = input.sourceDir === undefined && input.project === undefined && input.port === undefined;
  if (input.sourceDir !== undefined || (fallback === 'project-source' && none)) {
    const source = await resolveSource(root, input.sourceDir);
    tests.push((entry) => entry.sourceDir === source);
    described.push(source);
  } else if (input.project !== undefined) {
    let projectRoot: string;
    try {
      projectRoot = await realpath(path.resolve(input.project));
    } catch {
      throw new Fault('INVALID_INPUT', `Project directory ${input.project} does not exist.`, 2);
    }
    tests.push(
      (entry) => entry.sourceDir === projectRoot || entry.sourceDir.startsWith(projectRoot + path.sep),
    );
    described.push(`project ${projectRoot}`);
  }
  if (input.port !== undefined) {
    const port = input.port;
    tests.push((entry) => entry.port === port);
    described.push(`port ${port}`);
  }
  return {
    match: (entry: Listed) => tests.every((check) => check(entry)),
    described: described.join(', '),
  };
}

const summaryOf = (entry: Listed) => ({
  url: entry.url,
  port: entry.port,
  sourceDir: entry.sourceDir,
  pid: entry.pid,
  owner: entry.owner,
  ...(entry.environment ? { environment: entry.environment } : {}),
  ...(entry.server ? summarize(entry.server.diagnostics()).counts : {}),
  ...(entry.server ? gapsFor(entry.sourceDir) : {}),
});

/**
 * Stops matching previews: in-process servers directly, CLI-owned servers of other processes by
 * SIGTERM (waiting for the port to close). Previews hosted by another MCP process are never
 * signalled. A stop that stops nothing fails (`not_found`, or `blocked` when only hosted ones match).
 */
export async function previewStop(root: string, input: PreviewSelector & { all?: boolean | undefined }) {
  const listed = await listPreviews();
  const filter = input.all ? undefined : await selector(root, input, 'project-source');
  const targets = filter ? listed.filter(filter.match) : listed;
  const stopped: string[] = [];
  const notStopped: { url: string; sourceDir: string; pid: number; reason: string }[] = [];
  let hosted = false;
  for (const target of targets) {
    if (target.server) {
      await stopServer(target.sourceDir, target.server);
      stopped.push(target.sourceDir);
    } else if (target.entry?.owner === 'cli') {
      if (await stopOtherPreview(target.entry)) stopped.push(target.sourceDir);
      else
        notStopped.push({
          url: target.url,
          sourceDir: target.sourceDir,
          pid: target.pid,
          reason: `Process ${target.pid} did not close port ${target.port} within 10 seconds.`,
        });
    } else {
      hosted = true;
      notStopped.push({
        url: target.url,
        sourceDir: target.sourceDir,
        pid: target.pid,
        reason: `Hosted by another APEXREST MCP process (pid ${target.pid}); stop it from that session with apexrest_preview action:stop.`,
      });
    }
  }
  if (!stopped.length && notStopped.length)
    throw new Fault(
      'PREVIEW_STOP_FAILED',
      notStopped.map((entry) => `${entry.url}: ${entry.reason}`).join(' '),
      hosted ? 5 : 1,
      hosted ? 'blocked' : 'failed',
    );
  if (!stopped.length) {
    const others = listed.map((entry) => `${entry.url} (${entry.sourceDir})`).join('; ');
    throw new Fault(
      'PREVIEW_NOT_RUNNING',
      `No running preview matches ${filter?.described || 'the selection'}; nothing was stopped.` +
        (others ? ` Running: ${others}.` : ' No preview is running.'),
      2,
      'not_found',
      {
        nextActions: [
          'Run apexrest preview status to list running previews with their source folders and ports.',
        ],
      },
    );
  }
  const remaining = (await listPreviews()).map((entry) => entry.sourceDir);
  return { stopped, ...(notStopped.length ? { notStopped } : {}), running: remaining };
}

/** Assets state and every running preview (this process and others), optionally filtered. */
export async function previewStatus(root = process.cwd(), input: PreviewSelector = {}) {
  const filter = await selector(root, input, 'all');
  return {
    assetsDir: defaultAssetsDir(),
    assetsInstalled: fs.existsSync(path.join(defaultAssetsDir(), 'manifest.json')),
    download: APEX_DOWNLOAD_URL,
    running: (await listPreviews()).filter(filter.match).map(summaryOf),
  };
}

export async function previewCheck(
  root: string,
  input: {
    sourceDir?: string | undefined;
    assetsDir?: string | undefined;
    pages?: string[] | undefined;
    expectedRevision?: string | undefined;
    sampleRows?: number | undefined;
    env?: string | undefined;
  },
  signal?: AbortSignal,
  installedOnly = false,
  preparation: PreviewRun = {},
) {
  const { draftOf } = preparation;
  if (draftOf && (!installedOnly || !input.sourceDir || input.env))
    throw new Fault('INVALID_INPUT', 'A draft check requires an isolated SQLite source.', 2);
  function checkCancellation() {
    if (signal?.aborted) throw new Fault('CANCELLED', 'Preview check cancelled.', 6, 'cancelled');
  }
  checkCancellation();
  const project = await loadProject(root).catch(() => null);
  const sourceDir = await resolveSource(root, input.sourceDir, project);
  const ctx = project && (await projectSource(project, sourceDir)) ? project : undefined;
  const observe = async () => {
    if (!ctx) {
      const app = revisionOf(await inventory(sourceDir));
      return { app, revision: app };
    }
    const { files, application } = await sourceInventories(ctx);
    if (!application || !(await projectSource(ctx, sourceDir)))
      throw new Fault('SOURCE_DRIFT', 'Application directory changed during preview.', 5, 'conflict');
    return { app: revisionOf(application), revision: revisionOf(files) };
  };
  const initial = await observe();
  const requestedPages = input.pages ?? [];
  const stale =
    input.expectedRevision !== undefined &&
    input.expectedRevision !== initial.revision &&
    input.expectedRevision !== initial.app;
  if (
    requestedPages.some((id) => !/^\d{1,5}$/.test(id)) ||
    new Set(requestedPages.map(Number)).size !== requestedPages.length
  )
    throw new Fault('INVALID_INPUT', 'Give unique numeric page IDs.', 2);
  const pages =
    !stale && requestedPages.length && !requestedPages.some((id) => Number(id) === 0)
      ? requestedPages.map((id) => String(Number(id)))
      : undefined;
  const selected = pages ? loadApplication(sourceDir) : undefined;
  const ambiguous = selected?.ambiguousPages?.find((id) => pages?.includes(id));
  if (ambiguous) throw new Fault('PAGE_AMBIGUOUS', `Several pages declare ID ${ambiguous}.`, 5, 'conflict');
  const missing = pages?.filter((id) => !selected!.pages.has(id)) ?? [];
  const scope = {
    sourceDir,
    requestedPages,
    revision: initial.revision,
    applicationRevision: initial.app,
    scope: pages ? 'pages' : 'full',
    ...(stale
      ? { fallback: 'stale-revision' }
      : !pages && requestedPages.length
        ? { fallback: 'global-page' }
        : {}),
  };
  checkCancellation();
  if (missing.length) {
    const errors = missing.map((id) => ({ id, name: id, bytes: 0, error: `Page ${id} does not exist.` }));
    return {
      ...scope,
      status: 'missing-pages',
      checkedPages: [] as string[],
      pages: errors,
      ...summarize(
        errors.map((p) => ({ level: 'error', page: p.id, message: p.error, code: 'PAGE_NOT_FOUND' })),
      ),
      ...gapsFor(sourceDir, [], selected),
    };
  }
  await assetsReady(input.assetsDir, installedOnly, preparation);
  const { seedDirs, parsingSchema } = draftOf
    ? await draftData(root, draftOf, project)
    : await projectData(root, sourceDir, ctx ?? null);
  checkCancellation();
  const oracle = input.env ? await connectOracle(root, input.env) : undefined;
  const result = checkApplication(
    {
      sourceDir,
      ...(oracle ? { oracle } : {}),
      ...(parsingSchema ? { parsingSchema } : {}),
      ...(seedDirs ? { seedDirs } : {}),
      ...(input.assetsDir ? { assetsDir: input.assetsDir } : {}),
      ...(pages ? { pages } : {}),
      ...(input.sampleRows === undefined ? {} : { sampleRows: input.sampleRows }),
      toolbar: false,
    },
    preparation,
  );
  const checkedPages = result.pages.filter((p) => !p.error).map((p) => p.id);
  const gaps = gapsFor(sourceDir, checkedPages, preparation.checked?.app);
  const current = await observe();
  checkCancellation();
  if (initial.app !== current.app || initial.revision !== current.revision)
    throw new Fault(
      'SOURCE_DRIFT',
      'Source changed during preview. Repeat the check on the new revision.',
      5,
      'conflict',
    );
  return {
    ...scope,
    status: result.diagnostics.some((d) => d.level === 'error') ? 'findings' : 'checked',
    checkedPages,
    pages: result.pages,
    ...summarize(result.diagnostics),
    ...gaps,
  };
}

/** Review comments of the project the preview runs for (`.apexrest/review/comments.json`). */
async function reviewFileFor(root: string): Promise<string> {
  try {
    return reviewFilePath((await loadProject(root)).root);
  } catch {
    return reviewFilePath(path.resolve(root));
  }
}

/** Review comments left in the browser, with their component, source location and request. */
async function previewComments(
  root: string,
  input: { status?: 'open' | 'resolved' | 'all' | undefined; page?: string | undefined },
) {
  const file = await reviewFileFor(root);
  const comments = listReviewComments(file, {
    status: input.status ?? 'open',
    ...(input.page ? { page: input.page } : {}),
  });
  const contexts = await reviewContexts(root, comments);
  return {
    file,
    status: input.status ?? 'open',
    count: comments.length,
    comments: comments.map((comment) => {
      const context = contexts.get(comment.id);
      return context ? { ...comment, context } : comment;
    }),
    summary: comments.map(describeReviewComment),
    ...(comments.length
      ? {
          next: 'Apply each comment: for one with context, use project patch with context.target and context.digest (changedSinceSelection says the file moved on since the comment); otherwise edit the APEXlang source at file:line. Validate, then call preview resolve with the ids and a short note.',
        }
      : {}),
  };
}

/**
 * Revision-bound context of each comment's selected component: its patch target, the current
 * page-file digest (the `expectedDigest` for `project patch`), whether the file changed since
 * the selection, and the component's current editable values from `project context`.
 */
async function reviewContexts(root: string, comments: ReviewComment[]) {
  const out = new Map<string, Record<string, unknown>>();
  const wanted = comments.filter((comment) => comment.target.patch && comment.target.sourcePage);
  if (!wanted.length) return out;
  let ctx;
  try {
    ctx = await loadProject(root);
  } catch {
    return out;
  }
  const pages = new Map<string, Awaited<ReturnType<typeof pageContext>> | undefined>();
  for (const comment of wanted) {
    const page = comment.target.sourcePage!;
    if (!pages.has(page)) pages.set(page, await pageContext(ctx, page).catch(() => undefined));
    const context = pages.get(page);
    if (!context) continue;
    const target = comment.target.patch!;
    const same = (value: unknown) => String(value).toUpperCase() === target.toUpperCase();
    const component =
      target === 'page'
        ? context.page
        : target.startsWith('column:')
          ? context.regions.flatMap((region) => region.columns).find((column) => same(column.target))
          : [...context.regions, ...context.items, ...context.buttons].find((entry) => same(entry.target));
    out.set(comment.id, {
      page: page,
      file: context.file,
      target,
      digest: context.digest,
      ...(comment.target.digest ? { changedSinceSelection: comment.target.digest !== context.digest } : {}),
      ...(component
        ? { component: target.startsWith('region:') ? { ...component, columns: undefined } : component }
        : { missing: true }),
    });
  }
  return out;
}

async function previewResolve(
  root: string,
  input: { ids?: string[] | undefined; note?: string | undefined; reopen?: boolean | undefined },
) {
  const ids = input.ids ?? [];
  if (
    !ids.length ||
    ids.length > 500 ||
    ids.some((id) => typeof id !== 'string' || !/^rc-[\w-]{1,60}$/u.test(id))
  )
    throw new Fault('INVALID_INPUT', 'resolve needs 1-500 review comment ids (rc-...)', 2);
  const file = await reviewFileFor(root);
  const result = setReviewStatus(file, ids, input.reopen ? 'open' : 'resolved', input.note || undefined);
  return { file, status: input.reopen ? 'open' : 'resolved', ...result };
}

/** Routes the composite MCP tool and the granular CLI commands. */
export async function previewDispatch(
  operation: string,
  parsed: Record<string, unknown>,
  root: string,
  signal?: AbortSignal,
) {
  const { action, ...input } = parsed as Record<string, never> & { action?: string };
  const selected = operation === 'preview' ? String(action) : operation.slice('preview.'.length);
  if (input.screenshotInbox !== undefined && selected !== 'start')
    throw new Fault('INVALID_INPUT', 'screenshotInbox applies only to preview start.', 2);
  if ((input as { commit?: boolean }).commit && selected !== 'start')
    throw new Fault('INVALID_INPUT', 'commit applies only to preview start with env', 2);
  switch (selected) {
    case 'setup':
      return previewSetup(input);
    case 'start':
      return previewStart(root, input);
    case 'check': {
      const result = await previewCheck(root, input, signal);
      if (result.status === 'missing-pages')
        throw new Fault('PAGE_NOT_FOUND', result.pages.map((p) => p.error).join(' '), 2, 'failed', {
          requestedPages: result.requestedPages,
          revision: result.revision,
          checkedPages: [],
        });
      return result;
    }
    case 'stop':
      return previewStop(root, input);
    case 'comments':
      return previewComments(root, input);
    case 'resolve':
      return previewResolve(root, input);
    case 'status':
      // The MCP tool always carries its project; its status keeps listing every running preview.
      return operation === 'preview'
        ? previewStatus(root, { sourceDir: input.sourceDir, port: input.port })
        : previewStatus(root, input);
    default:
      throw new Fault('INVALID_INPUT', `Unknown preview action: ${selected}`, 2);
  }
}
