import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import type { ProjectContext } from './config.ts';
import { canonical, contained, hash } from './fs.ts';
import { Fault } from './result.ts';
import { syncPath, type SourceSnapshot } from './sync.ts';
import { currentAuthorPlan } from './source-journal.ts';
import { pageGroups } from './page-groups.ts';
import { ApexLangDocument, type ComponentNode } from './edit/apexlang-edit.ts';
import type { PageDelivery } from './partial-import.ts';

const pageNumber = (file: string) => Number(/^pages\/p(\d{5})(?:-[\w-]+)?\.apx$/u.exec(file)?.[1]);
const dependency = z.tuple([z.number().int().positive(), z.number().int().positive()]);

async function source(ctx: ProjectContext, snapshot: SourceSnapshot, file: string) {
  const text = await readFile(await contained(await syncPath(ctx, snapshot.directory), file), 'utf8');
  if (hash(text) !== snapshot.files[file])
    throw new Fault('SOURCE_DRIFT', 'Page input changed during partitioning.', 5);
  return text;
}

function identity(text: string, page: number) {
  const doc = new ApexLangDocument(text);
  const root = doc.roots[0];
  if (doc.roots.length !== 1 || root?.kind !== 'page' || root.key !== String(page)) return;
  const alias = root.properties.get('alias')?.value;
  if (
    !alias ||
    !/^(?:[\w-]+|"[\w-]+")$/u.test(alias) ||
    /^"?(?:LOGIN(?:[-_]PAGE)?|GLOBAL[-_]PAGE)"?$/iu.test(alias)
  )
    return;
  // A mapping or non-page-local item move can transfer ownership between files in one transaction.
  const globals: string[] = [];
  const visit = (node: ComponentNode) => {
    if (node.kind === 'pageItem' && !node.key.toUpperCase().startsWith('P' + page + '_'))
      globals.push(node.key);
    for (const [name, prop] of node.properties)
      if (/mappingIdentifier$/iu.test(name)) globals.push(name + '=' + prop.value);
    node.children.forEach(visit);
  };
  visit(root);
  return { alias, globals: globals.sort() };
}

/** Conservatively keep both old and new page targets, including declarative links and item binds. */
function references(text: string, page: number, selected: Set<number>, edges: [number, number][]) {
  const link = (target: number) => {
    if (selected.has(target) && page !== target) edges.push([page, target]);
  };
  // Match the whole scalar, including the delimiter. A numeric prefix can start a dynamic expression.
  for (const match of text.matchAll(
    /\b(?:page|pageId|targetPage(?:Id)?|pageTarget|pageAlias|p_page(?:_id)?)\s*(?::|=>)\s*(?:(?:"(\d+)"|'(\d+)'|(\d+))(?=[ \t]*(?:[,);}\r\n]|$)))?/giu,
  )) {
    const value = match[1] ?? match[2] ?? match[3];
    if (!value) return false;
    link(Number(value));
  }
  for (const match of text.matchAll(/\bf\?p=(?:[^:\s]*:(\d+)(?=[:\s'")#]|$))?/giu)) {
    if (!match[1]) return false;
    link(Number(match[1]));
  }
  // An embedded friendly URL can address any alias. Keep such pages in the same native batch.
  if (/\/(?:ords\/)?r\/[^/\s]+\/[^/\s]+\//iu.test(text)) return false;
  for (const match of text.matchAll(/\bP(\d+)_/giu)) link(Number(match[1]));
  return true;
}

/** One bounded wave of native -files calls. No additional application, target, grant or lease. */
export async function planPageDelivery(
  ctx: ProjectContext,
  files: string[],
  before: SourceSnapshot,
  effective: SourceSnapshot,
  local: Record<string, string>,
  risks: string[],
  limit: number,
): Promise<PageDelivery> {
  const batch = (reason: string): PageDelivery => ({
    version: 1,
    strategy: 'batch',
    limit,
    reason,
    groups: [files],
  });
  if (limit === 1) return batch('single-batch-requested');
  if (risks.length) return batch('security-or-reviewed-risk');
  const pages = files.map(pageNumber);
  if (pages.some((n) => !n || n === 9999) || new Set(pages).size !== pages.length)
    return batch('shared-global-login-or-ambiguous-page');
  const pageFiles = new Map<number, string>();
  for (const file of Object.keys(before.files)) {
    const match = /^pages\/p(\d+)/u.exec(file);
    if (!match) continue;
    const page = Number(match[1]);
    if (pageFiles.has(page) && pages.includes(page)) return batch('ambiguous-page');
    pageFiles.set(page, file);
  }
  if (files.some((file) => pageFiles.get(pageNumber(file)) !== file || !effective.files[file]))
    return batch('existing-pages-required');

  const edges: [number, number][] = [];
  const selected = new Set(pages),
    aliases = new Set<string>();
  const author = await currentAuthorPlan(ctx, local);
  if (author) {
    const deps = z.array(dependency).safeParse(author.details.pageDependencies);
    if (!deps.success) return batch('unresolved-author-dependencies');
    edges.push(...deps.data);
  }
  for (const file of files) {
    const page = pageNumber(file);
    const previous = await source(ctx, before, file),
      next = await source(ctx, effective, file);
    try {
      const prior = identity(previous, page),
        desired = identity(next, page);
      if (!prior || !desired || canonical(prior) !== canonical(desired))
        return batch('page-identity-or-mapping-change');
      const alias = desired.alias.replaceAll('"', '').toUpperCase();
      if (aliases.has(alias)) return batch('ambiguous-page-alias');
      aliases.add(alias);
      if (!references(previous, page, selected, edges) || !references(next, page, selected, edges))
        return batch('unresolved-page-reference');
    } catch (error) {
      if (error instanceof Fault) return batch('unresolved-page-layout');
      throw error;
    }
  }
  const groups = pageGroups(pages, edges, limit).map((group) => group.map((page) => pageFiles.get(page)!));
  if (groups.length < 2) return batch('linked-pages');
  return { version: 1, strategy: 'parallel', limit, reason: 'independent-page-groups', groups };
}

export function previewPageDelivery(delivery: PageDelivery) {
  return {
    strategy: delivery.strategy,
    reason: delivery.reason,
    limit: delivery.limit,
    sessions: delivery.groups.length,
    groups: delivery.groups.map((files) => ({
      count: files.length,
      files: files.slice(0, 10),
      truncated: files.length > 10,
    })),
    atomicity: delivery.strategy === 'parallel' ? 'independent-commits' : 'single-import',
  };
}
