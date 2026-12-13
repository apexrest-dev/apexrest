import path from 'node:path';
import { hash, canonical } from '../fs.ts';
import { type ProjectContext } from '../config.ts';
import { type ChangeManifest } from '../change-manifest.ts';
import { type WriteEntry } from '../composer/journal-writes.ts';
import { parseApexLang, type ApxComponent } from './apexlang.ts';
import { ApexLangDocument } from '../edit/apexlang-edit.ts';
import { componentRefs } from './source-index.ts';

/** Advisory only. Each lookup needs actual bytes. It cannot certify an inventory or deployment. */
type Unit = {
  digest: string;
  parsed: ApxComponent[];
  document?: ApexLangDocument | null;
  bytes: number;
  refs: Set<string>;
};
type View = {
  entries: Map<string, Unit>;
  profile?: string;
  reason: string;
  bytes: number;
  builds: number;
  hits: number;
  updates: number;
  invalidations: number;
};
const views = new Map<string, View>();
const enabled = () => !/^(?:0|false|off)$/iu.test(process.env.APEXREST_AUTHORING_INDEX ?? '');
const scope = (ctx: ProjectContext) => path.resolve(ctx.root, ctx.config.application.sourceDir);
export const authoringKey = (ctx: ProjectContext, profile?: string) =>
  hash(canonical({ parser: 1, profile, config: ctx.config }));
function keep(view: View, file: string, entry: Unit) {
  if (entry.bytes > 8 * 1024 * 1024) return;
  drop(view, file);
  view.entries.set(file, entry);
  view.bytes += entry.bytes;
  while (view.entries.size > 512 || view.bytes > 32 * 1024 * 1024)
    drop(view, view.entries.keys().next().value!);
}
function drop(view: View, file: string) {
  const current = view.entries.get(file);
  if (current) {
    view.entries.delete(file);
    view.bytes -= current.bytes;
  }
}
function clear(view: View, reason: string) {
  view.entries.clear();
  view.bytes = 0;
  view.reason = reason;
  view.invalidations++;
}
/** Shared changes invalidate known consumers. A missing definition, deletion or a global impact is broader. */
function invalidate(view: View, file: string, reason: string) {
  const old = view.entries.get(file);
  if (!file.startsWith('pages/') || /^pages\/p0+\D/u.test(file)) {
    if (!old || !file.startsWith('shared-components/') || old.parsed.some((c) => c.type === 'theme')) {
      clear(view, reason);
      return;
    }
    const names = new Set(old.parsed.map((c) => c.id.toLowerCase()));
    for (const [key, entry] of view.entries)
      if ([...entry.refs].some((ref) => names.has(ref.replace(/^\//u, '')))) drop(view, key);
  }
  drop(view, file);
  view.reason = reason;
  view.invalidations++;
}
export function dirtyView(root: string, reason = 'missed-events') {
  const view = views.get(path.resolve(root));
  if (view) clear(view, reason);
}
export function sourceUnit(
  root: string,
  file: string,
  source: string,
  profile?: string,
  structural = true,
  expected?: string,
) {
  const key = path.resolve(root),
    digest = hash(source),
    on = enabled();
  if (!on) views.delete(key);
  const speculative = !!expected && digest !== expected;
  let view = speculative ? undefined : views.get(key);
  if (!view) {
    view = { entries: new Map(), reason: 'cold', bytes: 0, builds: 0, hits: 0, updates: 0, invalidations: 0 };
    if (on && !speculative) {
      if (views.size >= 8) views.delete(views.keys().next().value!);
      views.set(key, view);
    }
  }
  if (profile) {
    if (view.profile && view.profile !== profile) clear(view, 'profile-or-configuration');
    view.profile = profile;
  }
  let entry = view.entries.get(file);
  if (entry && entry.digest !== digest) {
    invalidate(view, file, 'external-bytes');
    entry = undefined;
  }
  const hit = !!entry;
  if (!entry) {
    const parsed = parseApexLang(source, file),
      refs = new Set<string>();
    for (const item of parsed) componentRefs(item, refs);
    entry = { parsed, digest, bytes: Buffer.byteLength(source), refs };
    view.builds++;
    if (on) keep(view, file, entry);
  } else view.hits++;
  if (structural && entry.document === undefined) {
    try {
      entry.document = new ApexLangDocument(source);
    } catch {
      entry.document = null;
    }
  }
  return {
    digest,
    parsed: entry.parsed,
    document: entry.document,
    refs: entry.refs,
    observation: {
      confidence: 'file-bytes-only',
      path: on ? (hit ? 'warm' : 'rebuild') : 'disabled',
      reason: view.reason,
      builds: view.builds,
      hits: view.hits,
      updates: view.updates,
      invalidations: view.invalidations,
    },
  };
}
/** Called after the terminal journal record, or after the single-file writer verifies its postimage. */
export function committedView(
  ctx: ProjectContext,
  manifest: ChangeManifest,
  entries: Pick<WriteEntry, 'path' | 'preimage' | 'content'>[],
  restore = false,
) {
  const root = scope(ctx),
    view = views.get(root);
  if (!view || manifest.status !== 'written') return;
  if (!enabled()) {
    views.delete(root);
    return;
  }
  const prefix = ctx.config.application.sourceDir + '/';
  try {
    const paths = [...manifest.changedFiles, ...manifest.addedFiles, ...manifest.deletedFiles];
    if (
      paths.length !== manifest.count ||
      manifest.artifactId ||
      manifest.deletedFiles.length ||
      manifest.addedFiles.length
    ) {
      clear(view, 'add-delete-rename-or-incomplete');
      return;
    }
    for (const entry of entries) {
      if (!entry.path.startsWith(prefix) || !entry.path.endsWith('.apx')) continue;
      const file = entry.path.slice(prefix.length),
        prior = restore ? entry.content : entry.preimage,
        next = restore ? entry.preimage : entry.content;
      if (prior === next) continue;
      const observed = manifest.observed?.[entry.path];
      if (
        prior === null ||
        next === null ||
        observed?.before !== hash(prior) ||
        observed.after !== hash(next)
      ) {
        clear(view, 'unverified-delta');
        return;
      }
      const old = view.entries.get(file);
      if (old && old.digest !== observed.before) {
        clear(view, 'missed-events');
        return;
      }
      invalidate(view, file, 'committed-delta');
      sourceUnit(root, file, next, view.profile);
      view.updates++;
    }
    for (const file of paths)
      if (file.startsWith(prefix) && !entries.some((e) => e.path === file)) clear(view, 'unobserved-change');
  } catch {
    clear(view, 'unsupported-committed-source');
  }
}
