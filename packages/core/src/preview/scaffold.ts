import type { scaffold } from '../scaffold.ts';
import { previewPages, type ChangeManifest } from '../change-manifest.ts';
import { Fault } from '../result.ts';
import { previewCheck, previewStart } from './service.ts';

type Written = Awaited<ReturnType<typeof scaffold>>;
type Committed = Pick<Written, 'sourceDigest' | 'pages'> & {
  manifest: ChangeManifest;
};

/** One agent turn for materialization and local feedback. The write has already
 * committed. Never translate a later preview problem into a request to repeat it.
 * The scaffold's optional observation environment is deliberately not forwarded. */
export async function previewScaffold<T extends Committed>(
  root: string,
  written: T,
  mode: 'check' | 'start' | 'review',
  signal?: AbortSignal,
  assetsDir?: string,
) {
  const followup =
    'Keep the written files. Run apexrest_preview action:check separately with expectedRevision set to sourceDigest.';
  // The staged spec can include the entire application on a one-field adjustment.
  // Narrow the check only when the committed change manifest proves the scope.
  const checkedPages = previewPages(written.manifest, written.sourceDigest);
  const pages = checkedPages ?? written.pages.map((p) => String(p.id));
  const begin = performance.now();
  let checked;
  try {
    const preparation = {};
    const result = await previewCheck(
      root,
      { assetsDir, pages: checkedPages, expectedRevision: written.sourceDigest },
      signal,
      true,
      preparation,
    );
    checked = {
      status: result.status,
      scope: result.scope,
      applicationRevision: result.applicationRevision,
      checkedPages: result.checkedPages,
      counts: result.counts,
      diagnostics: result.diagnostics,
      truncated: result.truncated,
      ...('notAppliedLocally' in result ? { notAppliedLocally: result.notAppliedLocally } : {}),
    };
    if (result.applicationRevision !== written.sourceDigest)
      return {
        ...written,
        preview: { ...checked, status: 'stale', code: 'SOURCE_DRIFT' },
        nextAction: followup,
      };
    if (signal?.aborted) throw new Fault('CANCELLED', 'Preview cancelled after writing.', 6, 'cancelled');
    if (result.status !== 'checked') return { ...written, preview: checked, nextAction: followup };
    if (mode === 'check')
      return {
        ...written,
        preview: { ...checked, durationMs: Math.round(performance.now() - begin) },
        nextAction: 'Inspect local preview diagnostics. Browser and Oracle verification are separate.',
      };
    // On a fresh review the floating developer bar could cover controls near
    // the bottom of the screenshot. An existing session keeps its preferences.
    const started = await previewStart(
      root,
      { assetsDir, ...(mode === 'review' ? { screenshotInbox: true, toolbar: false } : {}) },
      result.sourceDir,
      preparation,
    );
    return {
      ...written,
      preview: {
        ...checked,
        durationMs: Math.round(performance.now() - begin),
        url: started.url,
        reused: started.reused,
        mode: 'sqlite' as const,
        pages: started.pages.filter((p) => pages.includes(p.id)).map(({ id, url }) => ({ id, url })),
        ...('screenshotInbox' in started ? { screenshotInbox: started.screenshotInbox } : {}),
      },
      nextAction: 'Inspect the requested pages in the host browser. Local preview is not Oracle evidence.',
    };
  } catch (error) {
    return {
      ...written,
      preview: {
        ...checked,
        status: 'unavailable',
        code: error instanceof Fault ? error.code : 'PREVIEW_FAILED',
      },
      nextAction:
        error instanceof Fault && error.code === 'PREVIEW_ASSETS_MISSING'
          ? 'Keep the written files. Set up preview assets and retry only the preview.'
          : followup,
    };
  }
}
