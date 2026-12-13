import { randomUUID } from 'node:crypto';
import type { ProjectContext } from './config.ts';
import { ArtifactService } from './artifacts.ts';
import { correlationId } from './spans.ts';
import { revisionOf, sourceChange, type Inventory, type SourceChange } from './revision.ts';

export interface ChangeManifest {
  version: 1;
  operationId: string;
  status: 'planned' | 'written';
  revisionKind: 'project' | 'application' | 'partial';
  revision: string | null;
  previousRevision: string | null;
  scopeCompleteness: 'page-only' | 'full-check-required';
  reasons: string[];
  affectedPages: string[];
  changedFiles: string[];
  addedFiles: string[];
  deletedFiles: string[];
  count: number;
  artifactId?: string;
  observed?: Record<string, { before: string | null; after: string | null }>;
}

/** Advisory authoring impact. Only an observed revision can narrow a subsequent local check. */
export async function changeManifest(
  ctx: ProjectContext,
  change: SourceChange,
  options: {
    before?: Inventory;
    after?: Inventory;
    operationId?: string;
    consumers?: string[];
    application?: boolean;
    planned?: boolean;
  } = {},
): Promise<ChangeManifest> {
  const { changedFiles, addedFiles, removedFiles: deletedFiles } = change;
  const paths = [...changedFiles, ...addedFiles, ...deletedFiles];
  const reasons: string[] = [];
  if (options.planned) reasons.push('planned-only');
  if (change.previousRevision === null) reasons.push('missing-baseline');
  if (change.affectedPages === 'unknown') reasons.push('shared-global-or-unresolved');
  if (deletedFiles.length) reasons.push('removed-source');
  if (!paths.length) reasons.push('empty-change');
  const pages = change.affectedPages === 'unknown' ? (options.consumers ?? []) : change.affectedPages;
  if (!pages.length && !reasons.length) reasons.push('no-page-identity');
  const detail = {
    changedFiles,
    addedFiles,
    deletedFiles,
    affectedPages: pages,
    ...(options.before && options.after
      ? {
          observed: Object.fromEntries(
            paths.map((file) => [
              file,
              { before: options.before![file] ?? null, after: options.after![file] ?? null },
            ]),
          ),
        }
      : {}),
  };
  const manifest: ChangeManifest = {
    version: 1,
    operationId: options.operationId ?? correlationId() ?? randomUUID(),
    status: options.planned ? 'planned' : 'written',
    revisionKind: options.planned ? 'partial' : options.application ? 'application' : 'project',
    revision: options.planned ? null : change.revision,
    previousRevision: options.planned ? null : change.previousRevision,
    scopeCompleteness: reasons.length ? 'full-check-required' : 'page-only',
    reasons,
    count: paths.length,
    ...detail,
  };
  if (paths.length <= 20 && pages.length <= 20 && Buffer.byteLength(JSON.stringify(detail)) <= 4096)
    return manifest;
  // A diagnostic archive failure after a durable commit cannot turn it into an interrupted write.
  const artifactId = await new ArtifactService(ctx)
    .saveJson(manifest, 'change-manifest')
    .catch(() => undefined);
  const { observed: _observed, ...base } = manifest;
  return {
    ...base,
    changedFiles: [],
    addedFiles: [],
    deletedFiles: [],
    affectedPages: [],
    ...(artifactId ? { artifactId } : {}),
    scopeCompleteness: 'full-check-required',
    reasons: [...reasons, artifactId ? 'read-full-artifact' : 'manifest-artifact-unavailable'],
  };
}

export async function applicationManifest(
  ctx: ProjectContext,
  before: Inventory,
  after: Inventory,
  operationId?: string,
  planned = false,
) {
  const prefix = ctx.config.application.sourceDir;
  const asProject = (files: Inventory) =>
    Object.fromEntries(Object.entries(files).map(([file, sha]) => [prefix + '/' + file, sha]));
  const previous = asProject(before),
    next = asProject(after);
  const change = sourceChange(previous, next, prefix);
  return changeManifest(
    ctx,
    { ...change, revision: revisionOf(after), previousRevision: revisionOf(before) },
    { application: true, planned, before: previous, after: next, ...(operationId ? { operationId } : {}) },
  );
}

export function previewPages(manifest: ChangeManifest, currentRevision: string) {
  if (
    manifest.status !== 'written' ||
    manifest.revisionKind === 'partial' ||
    manifest.scopeCompleteness !== 'page-only' ||
    manifest.revision !== currentRevision ||
    !manifest.affectedPages.length ||
    manifest.deletedFiles.length ||
    manifest.artifactId
  )
    return undefined;
  return manifest.affectedPages;
}
