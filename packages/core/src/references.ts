import path from 'node:path';
import { stat, readFile, realpath } from 'node:fs/promises';
import {
  referenceWords,
  referenceTerms,
  referenceStem,
  referenceStems,
  referenceQueryTerms,
  queryPhrase,
  stemmedReference,
  routingReference,
  navigationalQuery,
  identifierQuery,
  canonicalReference,
  primaryCodeBlock,
  boundCode,
  scoreReference,
  buildReferencePostings,
  fitResults,
  codeWanted,
  CODE_LIMIT,
  SEARCH_LINKS,
  SEARCH_PAGE_BYTES,
  searchPayloadBytes,
  type CodeBlock,
} from './reference-index.ts';
import { resourceRoot } from './project.ts';
import { loadProject, managedHome } from './config.ts';
import { latestRelease, projectRelease } from './profiles.ts';
import { readJson, exists, writeJson, canonical, hash } from './fs.ts';
import { composerProfiles } from './composer/profiles.ts';
import { exactReadMetadata, Fault, sanitized, verifiedVendorReferencePage } from './result.ts';
import { qualifiedRecipes262, recipe262Read } from './reference-recipes262.ts';
import { catalogSearch, catalogRead } from './composer/catalog.ts';
import { componentSearch, componentRead, componentCandidates } from './components.ts';
import { patternSearch, patternRead, patternCandidates } from './patterns.ts';
import { publicTemplateSearch, publicTemplateRead, publicTemplateCandidates } from './public-templates.ts';
import { rankSelection, selectionTerms } from './selection-index.ts';

type Kind = 'grammar' | 'template' | 'contract' | 'guide';
export type Reference = {
  id: string;
  version: string;
  source: string;
  text: string;
  title?: string;
  kind?: Kind;
  family?: string;
  requires?: string[];
  related?: string[];
  sha256?: string;
  /** Reviewed source or compiler evidence; never implies a deployed runtime check. */
  verification?: string;
  /** Byte-exact official document loaded only when a result is read. text is a routing summary. */
  document?: string;
  contentSha256?: string;
  contentLength?: number;
};
/** A resolved link: the agent can choose the next read without fetching the target first. */
export type ReferenceLink = { id: string; title: string | null; kind: string | null };
export const references: Reference[] = [
  {
    id: 'apexlang-lifecycle',
    version: '26.1',
    source: 'https://docs.oracle.com/en/database/oracle/sql-developer-command-line/26.1/sqcug/apexlang.html',
    text: 'Generate starter files using apex generate -name "Name" -dir ./fresh. Validate with apex validate -input ./application. Export requires a connection and always uses fresh staging. Import deploys the full application and requires a reviewed plan. Preserve .apex/apexlang.json and its compiler metadata.',
  },
  {
    id: 'deployment-safety',
    version: '1.0.0',
    source: 'docs/deployment-safety.md',
    text: 'Use an explicit environment. Plans bind source hashes and target identity. Recheck drift, acquire local coordination and create an export backup before writes. Clean APEX deployment needs no service tables. Local runners must share one managed home; independent machines need external serialization. DDL cannot be generally rolled back. Interrupted writes require reconciliation. Production deployment and restore are forbidden. The identified DEV/QA/TEST application task authorizes its import; actual local task-scoped DB changes need no separate risk prompt, while remote dangerous operations require exact-plan human confirmation. Browser checks are requested separately.',
  },
];
async function referenceText(entry: Reference): Promise<string> {
  if (!entry.document) return entry.text;
  const invalid = () =>
    new Fault('REFERENCE_CATALOG_INVALID', 'The official reference document failed integrity checks.', 3);
  if (
    !/^documents\/[a-z0-9/.-]+\.md$/.test(entry.document) ||
    entry.document.split('/').includes('..') ||
    !/^[a-f0-9]{64}$/.test(entry.contentSha256 ?? '') ||
    !Number.isInteger(entry.contentLength)
  )
    throw invalid();
  const root = await realpath(path.join(resourceRoot(), 'references/26.2'));
  const file = await realpath(path.join(root, entry.document));
  const relative = path.relative(root, file);
  if (!relative || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) throw invalid();
  const info = await stat(file);
  if (info.size > 4 * 1024 * 1024) throw invalid();
  const text = await readFile(file, 'utf8');
  if (text.length !== entry.contentLength || hash(text) !== entry.contentSha256) throw invalid();
  return text;
}
function versionMatches(actual: string, requested?: string) {
  if (!requested) return true;
  // A release selector includes its pinned snapshot. An explicit snapshot remains exact.
  return actual === requested || (!requested.includes('@') && actual.split('@')[0] === requested);
}
type PropertyFacet = { terms: string[]; context: string[] };
/** Read only RHS symbol edges; comments and quoted terminals do not establish ownership. */
function grammarSymbols(text: string) {
  const declaration = text.match(/^<[^>\n]+>\s*::=/);
  if (!declaration) return [];
  const symbols = new Set<string>();
  let comment = 0;
  let quote = '';
  for (let i = declaration[0].length; i < text.length; i++) {
    const char = text[i];
    const pair = text.slice(i, i + 2);
    if (comment) {
      if (pair === '(*') (comment++, i++);
      else if (pair === '*)') (comment--, i++);
    } else if (quote) {
      if (char === '\\') i++;
      else if (char === quote) {
        if (text[i + 1] === quote) i++;
        else quote = '';
      }
    } else if (pair === '(*') {
      comment++;
      i++;
    } else if (char === '"' || char === "'") quote = char;
    else if (char === '<') {
      const symbol = text.slice(i).match(/^<([A-Za-z][\w-]*)>/);
      if (symbol) {
        symbols.add(symbol[1]!);
        i += symbol[0].length - 1;
      }
    }
  }
  return quote || comment ? [] : [...symbols];
}
// A 26.2 inventory heading can be as short as "tool" or "version".
// Score the owner path only when the query names the declaration itself.
// A workspace component can also have a natural name in its vendor file path.
function inventoryNames(reference: Reference) {
  if (reference.kind !== 'contract' || !reference.family?.startsWith('inventory/')) return;
  const path = reference.family.slice('inventory/'.length).split('/');
  const leaf = path.pop();
  if (!leaf) return;
  const names = [referenceStems(leaf)];
  const directory = /^- filePath: `[^`\n]*\/([^/`]+)\/<filename>\.apx`/m.exec(
    reference.text.slice(0, 512),
  )?.[1];
  if (directory) names.push(referenceStems(directory));
  const parent = path.filter((part) => part !== 'plugin-variants').at(-1);
  return {
    names,
    owners: new Set(referenceStems(path.join(' '))),
    parent: parent ? referenceStems(parent) : [],
  };
}
// Action variants in the Oracle catalog use verbs. Task descriptions often
// use the corresponding noun and put the object first.
const actionNames = new Map([
  ['invocation', 'invoke'],
  ['execution', 'execute'],
  ['creation', 'create'],
  ['deletion', 'delete'],
  ['submission', 'submit'],
  ['refreshing', 'refresh'],
]);
// Normalize prose only for the release-specific inventory. Preserve literal
// grammar symbols, property names and every identifier lookup.
const inventoryAliases = new Map([
  ['javascript', 'js'],
  ['run', 'execute'],
  ['initialize', 'initialization'],
  ['initialise', 'initialization'],
  ['automatic', 'auto'],
]);
function inventoryTerms(query: string) {
  const terms = referenceQueryTerms(
    query.replace(/\bJavaScript\b/gi, 'javascript').replace(/ії(?=\P{L}|$)/gu, 'ія'),
  );
  for (const term of terms) {
    const alternate = inventoryAliases.get(term.stem);
    if (alternate) term.alternatives.push([alternate]);
  }
  return terms.length > 1 ? terms.filter((term) => term.stem !== 'from') : terms;
}
function inventoryContext(terms: ReturnType<typeof referenceQueryTerms>) {
  // Use the same component vocabulary for owner matches and body lookup.
  // Leave the original query intact for identifier and property routing.
  const words = terms.map((term) => {
    if (/\p{Script=Cyrillic}/u.test(term.stem))
      return term.alternatives.find((a) => a.length === 1 && /^[a-z]+$/.test(a[0]!))?.[0] ?? term.stem;
    return term.stem;
  });
  const alternatives = new Set(
    terms.flatMap((term) => term.alternatives.filter((a) => a.length === 1).map((a) => a[0]!)),
  );
  for (const word of words) {
    const verb = actionNames.get(word);
    if (verb) alternatives.add(verb);
  }
  return { words, alternatives, phrase: ' ' + words.join(' ') + ' ' };
}
function inventoryMatch(
  declaration: ReturnType<typeof inventoryNames>,
  { words, alternatives, phrase }: ReturnType<typeof inventoryContext>,
) {
  if (!declaration) return 0;
  let score = 0;
  for (const name of declaration.names) {
    if (!name.length) continue;
    const at = phrase.indexOf(' ' + name.join(' ') + ' ');
    const owners = words.filter((stem) => declaration.owners.has(stem) && !name.includes(stem)).length;
    // A qualified variant can appear in a different word order. Match all
    // parts and require an owner or a recognized synonym of the variant.
    if (at < 0) {
      const synonym = words.some((word) => name.includes(inventoryAliases.get(word) ?? ''));
      if (name.length > 1 && (owners || synonym) && name.every((word) => alternatives.has(word)))
        score = Math.max(score, name.length * 60 + owners * 90);
      // A fully qualified parent can disambiguate a shortened variant name.
      else if (
        synonym &&
        declaration.parent.length > 1 &&
        declaration.parent.every((word) => alternatives.has(word))
      )
        score = Math.max(score, owners * 80);
      continue;
    }
    const qualified =
      declaration.parent.length > 0 &&
      phrase.includes(' ' + [...declaration.parent, ...name].join(' ') + ' ');
    score = Math.max(score, name.length * 70 + owners * 110 + (at === 0 ? 80 : 0) + (qualified ? 140 : 0));
  }
  return score;
}

function indexReferences(
  upstream: Reference[],
  file?: string,
  digest?: string,
  release: string = latestRelease,
  searchDigest?: string,
) {
  const builtins = references.filter(
    (entry) => entry.version === release || entry.id === 'deployment-safety',
  );
  const entries = [...builtins, ...upstream];
  const byId = new Map<string, Reference>();
  const bySymbol = new Map<string, string>();
  const positionById = new Map<string, number>();
  const searchable = entries.map((reference, position) => {
    if (!byId.has(reference.id)) {
      byId.set(reference.id, reference);
      positionById.set(reference.id, position);
    }
    const symbol = reference.text.match(/^<([^>\n]+)>\s*::=/)?.[1];
    if (symbol) bySymbol.set(symbol, reference.id);
    const title = reference.title ?? symbol ?? reference.id;
    return {
      reference,
      title,
      // Title stems, routing/canonical flags and normalized bodies are derived on first use.
      declaration: undefined as ReturnType<typeof inventoryNames>,
      selection: undefined as ReturnType<typeof selectionTerms> | undefined,
      titleText: undefined as string | undefined,
      titleStems: undefined as Set<string> | undefined,
      routing: undefined as boolean | undefined,
      canonical: undefined as boolean | undefined,
      lower: undefined as string | undefined,
      bodyText: undefined as string | undefined,
      code: undefined as CodeBlock | null | undefined,
    };
  });
  // The grammar names a property group separately from its defining properties.
  // Derive that relationship from real productions, rather than a component-specific
  // query table, so prose can find a property's definition despite extra context words.
  const propertyFacets = new Map<number, PropertyFacet>();
  const propertyOwners = new Map<string, string[]>();
  const ownerReachability = new Map<string, Set<string> | null>();
  const ownsGroup = (owner: string, group: string) => {
    if (!ownerReachability.has(owner)) {
      const seen = new Set([owner]);
      const queue = [owner];
      let bounded = true;
      for (let cursor = 0; cursor < queue.length && bounded; cursor++) {
        const id = bySymbol.get(queue[cursor]!);
        const production = id ? byId.get(id) : undefined;
        if (production?.kind !== 'grammar') continue;
        for (const child of grammarSymbols(production.text)) {
          if (!child.startsWith(owner + '-') || seen.has(child)) continue;
          // A bounded traversal may decline a boost, never invent an owning edge.
          if (seen.size >= 2048) {
            bounded = false;
            break;
          }
          seen.add(child);
          queue.push(child);
        }
      }
      ownerReachability.set(owner, bounded ? seen : null);
    }
    return ownerReachability.get(owner)?.has(group) ?? false;
  };
  for (const [position, { reference }] of searchable.entries()) {
    if (reference.kind !== 'grammar') continue;
    const symbol = reference.text.match(/^<([^>\n]+)-property>\s*::=/)?.[1];
    if (!symbol) continue;
    const groupId = bySymbol.get(symbol);
    if (!groupId) continue;
    const group = byId.get(groupId);
    const label = group?.text.match(/^<[^>\n]+>\s*::=\s*<indent>\s*"([A-Za-z][\w]*)"/)?.[1];
    if (!group || !label || !group.text.includes('"{"')) continue;
    const propertyLineId = bySymbol.get(symbol + '-property-line');
    const propertyLine = propertyLineId ? byId.get(propertyLineId) : undefined;
    const groupSymbols = grammarSymbols(group.text);
    if (
      !groupSymbols.includes(symbol + '-property') &&
      !(
        groupSymbols.includes(symbol + '-property-line') &&
        propertyLine &&
        grammarSymbols(propertyLine.text).includes(symbol + '-property')
      )
    )
      continue;
    const suffix = '-' + referenceWords(label).join('-');
    if (!symbol.endsWith(suffix)) continue;
    const ownerSymbol = symbol.slice(0, -suffix.length);
    const ownerId = bySymbol.get(ownerSymbol);
    if (!ownerId || !ownsGroup(ownerSymbol, symbol)) continue;
    const terms = referenceStems(label);
    // One-letter grammar disambiguators (column-g, parameter-c) are not user context.
    const context = referenceStems(ownerSymbol).filter((term) => term.length > 1 && !terms.includes(term));
    if (!terms.length || !context.length) continue;
    propertyFacets.set(position, { terms, context });
    propertyOwners.set(reference.id, [groupId, ownerId]);
  }
  let pendingPostings: Promise<Record<string, number[]>> | undefined;
  const postings = () =>
    (pendingPostings ??= (async () => {
      // Legacy catalogs keep full bodies inline and have no independently bound
      // accelerator digest. Derive their postings rather than trust unbound bytes.
      if (file && searchDigest && /^[a-f0-9]{64}$/.test(searchDigest)) {
        try {
          const rawSearch = await readFile(path.join(path.dirname(file), 'search.json'), 'utf8');
          const prebuilt = JSON.parse(rawSearch) as {
            schemaVersion?: unknown;
            indexSha256?: unknown;
            postings?: unknown;
          } | null;
          if (
            hash(rawSearch) === searchDigest &&
            prebuilt &&
            prebuilt.schemaVersion === 1 &&
            prebuilt.indexSha256 === digest &&
            prebuilt.postings &&
            !Array.isArray(prebuilt.postings) &&
            Object.keys(prebuilt.postings).length > 0 &&
            Object.values(prebuilt.postings as Record<string, unknown>).every(
              (list) =>
                Array.isArray(list) &&
                list.every(
                  (n: unknown) => Number.isInteger(n) && Number(n) >= 0 && Number(n) < upstream.length,
                ),
            )
          ) {
            const result = buildReferencePostings(builtins);
            for (const [term, list] of Object.entries(prebuilt.postings as Record<string, number[]>))
              result[term] = [...(result[term] ?? []), ...list.map((position) => position + builtins.length)];
            return result;
          }
        } catch {
          /* Missing/stale/corrupt optional accelerator: rebuild from the actual corpus. */
        }
      }
      return buildReferencePostings(
        await Promise.all(entries.map(async (entry) => ({ ...entry, text: await referenceText(entry) }))),
      );
    })());
  // Stems group the raw posting words once per corpus revision; stem membership sets are
  // built on demand and shared by every query that uses the same stem.
  let stemWords: Map<string, string[]> | undefined;
  const stemSets = new Map<string, Set<number>>();
  const positionsForStem = async (stem: string) => {
    let set = stemSets.get(stem);
    if (set) return set;
    const lists = await postings();
    if (!stemWords) {
      stemWords = new Map();
      for (const word of Object.keys(lists)) {
        const key = referenceStem(word);
        const group = stemWords.get(key);
        if (group) group.push(word);
        else stemWords.set(key, [word]);
      }
    }
    set = new Set<number>();
    for (const word of stemWords.get(stem) ?? []) for (const position of lists[word] ?? []) set.add(position);
    stemSets.set(stem, set);
    return set;
  };
  const link = (id: string): ReferenceLink => {
    const position = positionById.get(id);
    const entry = position === undefined ? undefined : searchable[position];
    return { id, title: entry?.title ?? null, kind: entry?.reference.kind ?? null };
  };
  return {
    upstream,
    byId,
    bySymbol,
    positionById,
    searchable,
    propertyFacets,
    propertyOwners,
    postings,
    positionsForStem,
    link,
    queries: new Map<string, number[]>(),
  };
}
const cached = new Map<string, { stamp: string; pending: Promise<ReturnType<typeof indexReferences>> }>();
/** Explicit selectors win, then the project's profile or exported MMD, then the latest bundle. */
export async function resolveReferenceVersion(project?: string, version?: string) {
  if (version) return version;
  return project ? projectRelease(await loadProject(project)) : latestRelease;
}
async function referenceIndex(version: string = latestRelease) {
  const release = version.split('@')[0] === '26.2' ? '26.2' : '26.1';
  const file = path.join(resourceRoot(), 'references', ...(release === '26.2' ? ['26.2'] : []), 'index.json');
  let info;
  try {
    info = await stat(file, { bigint: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    cached.delete(file);
    return indexReferences([], undefined, undefined, release);
  }
  let stamp = `${info.dev}:${info.ino}:${info.size}:${info.mtimeNs}:${info.ctimeNs}`;
  if (release === '26.2') {
    const manifestInfo = await stat(path.join(path.dirname(file), 'oracle-snapshot.json'), { bigint: true });
    stamp += `:${manifestInfo.ino}:${manifestInfo.size}:${manifestInfo.mtimeNs}:${manifestInfo.ctimeNs}`;
  }
  // Accelerator creation/deletion/replacement must invalidate query/posting caches,
  // including edits that preserve mtime or the authoritative index itself.
  try {
    const searchInfo = await stat(path.join(path.dirname(file), 'search.json'), { bigint: true });
    stamp += `:${searchInfo.ino}:${searchInfo.size}:${searchInfo.mtimeNs}:${searchInfo.ctimeNs}`;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    stamp += ':no-search-accelerator';
  }
  const prior = cached.get(file);
  if (prior?.stamp === stamp) return prior.pending;
  const pending = readFile(file, 'utf8').then(async (raw) => {
    const entries = JSON.parse(raw) as Reference[];
    let searchDigest: string | undefined;
    if (release === '26.2') {
      const manifest = (await readJson(path.join(path.dirname(file), 'oracle-snapshot.json'))) as {
        release?: string;
        indexSha256?: string;
        searchSha256?: string;
        records?: number;
      };
      if (
        manifest.release !== release ||
        manifest.indexSha256 !== hash(raw) ||
        manifest.records !== entries.length ||
        new Set(entries.map((entry) => entry.id)).size !== entries.length ||
        entries.some(
          (entry) =>
            !entry.id.startsWith('oracle:26.2:') ||
            !versionMatches(entry.version, release) ||
            typeof entry.text !== 'string' ||
            entry.text.length > 600_000 ||
            entry.sha256 !== hash(entry.text) ||
            (entry.document !== undefined &&
              (!/^documents\/[a-z0-9/.-]+\.md$/.test(entry.document) ||
                entry.document.split('/').includes('..') ||
                !/^[a-f0-9]{64}$/.test(entry.contentSha256 ?? '') ||
                !Number.isInteger(entry.contentLength) ||
                entry.contentLength! < 0 ||
                entry.contentLength! > 4 * 1024 * 1024)),
        )
      )
        throw new Fault(
          'REFERENCE_CATALOG_INVALID',
          'The reviewed 26.2 reference snapshot failed integrity checks.',
          3,
        );
      searchDigest = manifest.searchSha256;
    }
    return indexReferences(entries, file, hash(raw), release, searchDigest);
  });
  // Keep a bounded cache even when callers switch many resource roots during tests.
  if (cached.size >= 8) cached.delete(cached.keys().next().value!);
  cached.set(file, { stamp, pending });
  try {
    return await pending;
  } catch (error) {
    if (cached.get(file)?.pending === pending) cached.delete(file);
    throw error;
  }
}
export type SearchOptions = {
  project?: string | undefined;
  corpus?: 'apexlang' | 'components' | 'patterns' | 'blocks' | 'blueprints' | undefined;
  profile?: string | undefined;
  status?: string | undefined;
  locale?: string | undefined;
  cursor?: string | undefined;
  kind?: Kind | undefined;
  family?: string | undefined;
  offset?: number | undefined;
  limit?: number | undefined;
  /** `code`: inline the primary code block of every hit; `metadata`: none. Default: top hit only. */
  include?: 'code' | 'metadata' | undefined;
  /** Component/pattern corpora hide `unresolved` records unless this is set. */
  includeUnresolved?: boolean | undefined;
  /** Internal hydration of one preselected, verified catalog ID. No fuzzy matches or search pagination. */
  selectedOnly?: boolean;
};
function snippet(text: string, lower: string, query: string, terms: string[]) {
  let matchOffset = lower.indexOf(query.trim().toLowerCase());
  if (matchOffset < 0) {
    const pattern = referenceWords(query).join('[\\s._:-]*');
    if (pattern) matchOffset = lower.search(new RegExp(pattern, 'u'));
  }
  if (matchOffset < 0) {
    const locations = terms.map((term) => lower.indexOf(term)).filter((offset) => offset >= 0);
    matchOffset = locations.length ? Math.min(...locations) : -1;
  }
  const offset = Math.max(0, Math.min(matchOffset - 160, text.length - 1200));
  return {
    text: text.slice(offset, offset + 1200),
    offset,
    matchOffset: matchOffset < 0 ? null : matchOffset,
    length: text.length,
    nextOffset: offset + 1200 < text.length ? offset + 1200 : null,
  };
}
export async function referenceSearch(query: string, version?: string, options: SearchOptions = {}) {
  const selectedVersion = await resolveReferenceVersion(
    options.project,
    version ?? (query.trim().startsWith('oracle:26.2:') ? '26.2' : undefined),
  );
  if (query.trim().startsWith('oracle:26.2:') && selectedVersion.split('@')[0] !== '26.2') return [];
  // The separate release corpus also preserves custom fixture versions in the legacy index.
  const filterVersion = version || (options.project ? selectedVersion : undefined);
  if (options.corpus === 'blocks' || options.corpus === 'blueprints') {
    const found = await catalogSearch(query, { ...options, ...(version ? { version } : {}) });
    return found.results.map((hit) => ({
      ...hit,
      source: 'bundled-composer-catalog',
      version: 'version' in hit ? hit.version : '1',
      kind: 'template' as const,
      family: 'composer',
      text: hit.title,
      offset: 0,
      matchOffset: 0,
      length: hit.title.length,
      nextOffset: null,
      requires: [],
      totalMatches: found.totalMatches,
      nextResultOffset: found.nextResultOffset,
    }));
  }
  if (options.corpus === 'components') {
    const official = selectedVersion.split('@')[0] === '26.2';
    if (official && query.trim().startsWith('component:')) return [];
    if (official)
      if (options.kind === 'template' || query.trim().startsWith('oracle:26.2:public-template/'))
        return publicTemplateSearch(query, selectedVersion, options);
    if (official)
      return referenceSearch(query, selectedVersion, {
        ...options,
        corpus: 'apexlang',
        kind: 'contract',
        family: 'inventory',
      });
    return componentSearch(query, selectedVersion, options);
  }
  if (query.trim().startsWith('oracle:26.2:public-template/'))
    return publicTemplateSearch(query, selectedVersion, options);
  if (options.corpus === 'patterns') return patternSearch(query, selectedVersion, options);
  const terms =
    selectedVersion.split('@')[0] === '26.2' && !identifierQuery(query) && options.kind !== 'grammar'
      ? inventoryTerms(query)
      : referenceQueryTerms(query);
  if (!terms.length) return [];
  const index = await referenceIndex(selectedVersion);
  const key = JSON.stringify([query.trim(), filterVersion, options.kind, options.family]);
  let ranked: number[] | undefined;
  if (options.selectedOnly) {
    // Keep this out of the ordinary query cache. Ranking the ID as prose would rescan
    // the whole catalog for each of the up to sixteen documents in a selection.
    const position = index.positionById.get(query.trim());
    if (position === undefined) return [];
    const entry = index.searchable[position]!.reference;
    if (
      !versionMatches(entry.version, filterVersion) ||
      (options.kind && entry.kind !== options.kind) ||
      (options.family && entry.family !== options.family && !entry.family?.startsWith(options.family + '/'))
    )
      return [];
    ranked = [position];
  } else ranked = index.queries.get(key);
  if (!ranked) {
    // Per-term membership from postings alone: an alternative with several stems is an
    // intersection, a term is the union of its alternatives, and a candidate must satisfy at
    // least half of the terms. No document body is touched in this pass.
    const total = index.searchable.length;
    const counts = new Uint8Array(total);
    for (const term of terms) {
      const positions = new Set<number>();
      for (const alternative of term.alternatives) {
        const sets: Set<number>[] = [];
        for (const stem of alternative) sets.push(await index.positionsForStem(stem));
        sets.sort((a, b) => a.size - b.size);
        for (const position of sets[0]!) if (sets.every((set) => set.has(position))) positions.add(position);
      }
      for (const position of positions) counts[position]!++;
    }
    const phrase = queryPhrase(terms);
    const inventoryQuery = inventoryContext(terms);
    const navigational = navigationalQuery(query);
    const identifier = identifierQuery(query);
    // A bare production name is an identifier lookup; a prose word that happens to equal a
    // grammar symbol ("button", "region") still ranks the family templates first.
    const symbolic = identifier || options.kind === 'grammar' || query.trim().startsWith('grammar:');
    const exactId =
      index.byId.get(query.trim()) ??
      (symbolic
        ? index.byId.get(index.bySymbol.get(query.trim().replace(/^grammar:/, '')) ?? '')
        : undefined);
    const quotedQuery = '"' + query.trim() + '"';
    const quotable = identifier || options.kind === 'grammar';
    const normalizedQuery = queryPhrase(terms);
    const propertyMatches = new Map<number, number>();
    const propertyIntent =
      options.kind === 'grammar' ||
      terms.some((term) => ['property', 'attribute', 'grammar', 'syntax'].includes(term.stem));
    // Preserve identifier lookups and ordinary component-generation queries. A
    // one-word group such as page/card/region needs explicit property intent;
    // its name is otherwise easily confused with the requested component itself.
    for (const [position, facet] of exactId || identifier ? [] : index.propertyFacets) {
      if (facet.terms.length < 2 && !propertyIntent) continue;
      const labelMatches =
        normalizedQuery.includes(' ' + facet.terms.join(' ') + ' ') ||
        terms.some((term) => term.stem === facet.terms.join(''));
      if (!labelMatches) continue;
      const contextMatches = facet.context.filter((context) =>
        terms.some((term) =>
          term.alternatives.some((alternative) => alternative.length === 1 && alternative[0] === context),
        ),
      ).length;
      if (contextMatches) propertyMatches.set(position, 1200 + contextMatches * 100);
    }
    const scoreAt = (position: number, final: boolean) => {
      const entry = index.searchable[position]!;
      const { reference } = entry;
      const kind = reference.kind;
      if (!entry.titleStems) {
        entry.declaration = inventoryNames(reference);
        const titleStems = referenceStems(entry.title);
        entry.titleText = ' ' + titleStems.join(' ') + ' ';
        entry.titleStems = new Set(titleStems);
        entry.routing = routingReference(reference.id, entry.title);
        entry.canonical = canonicalReference(reference.id);
      }
      const score = scoreReference({
        terms,
        phrase,
        navigational,
        exact: reference === exactId,
        matched: counts[position]!,
        titleText: entry.titleText!,
        titleStems: entry.titleStems,
        // A production name wins outright; in prose queries the template of that family does.
        titleWeight: kind === 'grammar' && !identifier && options.kind !== 'grammar' ? 150 : 2000,
        // Prefer concrete templates, then the owning contract; grammar wrappers and incidental
        // productions rank below unless a production or property name is being looked up.
        prior:
          kind === 'template'
            ? 100
            : kind === 'contract'
              ? 5 + (identifier ? 100 : inventoryMatch(entry.declaration, inventoryQuery))
              : kind === 'grammar'
                ? (identifier || options.kind === 'grammar' ? 0 : -40) +
                  (entry.title.endsWith('-line') ? -20 : 0)
                : 0,
        routing: entry.routing!,
        canonical: entry.canonical!,
        length: reference.text.length,
        // A quoted token marks the production that defines a property or keyword.
        quoted: quotable && reference.text.includes(quotedQuery),
        bodyText: final ? () => (entry.bodyText ??= stemmedReference(reference.text)) : undefined,
      });
      const propertyScore = propertyMatches.get(position);
      return propertyScore === undefined ? score : (score ?? 0) + propertyScore;
    };
    const first: { position: number; score: number }[] = [];
    const half = terms.length / 2;
    for (let position = 0; position < total; position++) {
      const r = index.searchable[position]!.reference;
      if (counts[position]! < half && r !== exactId && !propertyMatches.has(position)) continue;
      if (
        !versionMatches(r.version, filterVersion) ||
        (options.kind && r.kind !== options.kind) ||
        (options.family && r.family !== options.family && !r.family?.startsWith(options.family + '/'))
      )
        continue;
      const score = scoreAt(position, false);
      if (score !== null) first.push({ position, score });
    }
    first.sort((a, b) => b.score - a.score || a.position - b.position);
    // Phrase and adjacency bonuses need the normalized body (built once per corpus revision)
    // and at least two terms. Every full-coverage candidate near the top
    // joins the pool (a defining production can trail title-only matches until its phrase and
    // quoted-token bonuses are known), bounded by the amount of body text to normalize.
    let pool = 0;
    if (terms.length > 1) {
      let budget = 800_000;
      for (const { position } of first) {
        const full = counts[position]! === terms.length;
        budget -= index.searchable[position]!.reference.text.length;
        if (pool >= 400 || (budget < 0 && pool >= 60) || (!full && pool >= 120)) break;
        pool++;
      }
    }
    const final = first
      .slice(0, pool)
      .map(({ position }) => ({ position, score: scoreAt(position, true)! }))
      .sort((a, b) => b.score - a.score || a.position - b.position);
    ranked = [...final, ...first.slice(pool)].map(({ position }) => position);
    if (index.queries.size >= 64) index.queries.delete(index.queries.keys().next().value!);
    index.queries.set(key, ranked);
  }
  const offset = options.offset ?? 0;
  const limit = options.limit ?? 3;
  const link = index.link;
  const words = referenceTerms(query);
  const results = await Promise.all(
    ranked.slice(offset, offset + limit).map(async (position, i) => {
      const entry = index.searchable[position]!;
      const { reference: r, title } = entry;
      const text = await referenceText(r);
      const requires = r.requires ?? [];
      const related = [...new Set([...(index.propertyOwners.get(r.id) ?? []), ...(r.related ?? [])])];
      const code = codeWanted(options.include, offset, i)
        ? (entry.code ??= r.kind === 'grammar' ? null : primaryCodeBlock(text, CODE_LIMIT))
        : undefined;
      return {
        id: r.id,
        title,
        version: r.version,
        source: r.source,
        kind: r.kind ?? 'guide',
        family: r.family ?? 'workflow',
        ...(r.verification ? { verification: r.verification } : {}),
        ...snippet(text, text.toLowerCase(), query, words),
        ...(code ? { code: boundCode(code, CODE_LIMIT) } : {}),
        requires,
        requiresReferences: requires.slice(0, SEARCH_LINKS).map(link),
        requiresCount: requires.length,
        relatedReferences: related.slice(0, SEARCH_LINKS).map(link),
        relatedCount: related.length,
        totalMatches: ranked.length,
        nextResultOffset: offset + limit < ranked.length ? offset + limit : null,
      };
    }),
  );
  const budget = limit === 3 ? SEARCH_PAGE_BYTES : Math.min(16000, 2500 * limit);
  return fitResults(results, budget, (page) => searchPayloadBytes(sanitized(page), limit));
}
/** Only verified bundled metadata participates in the optional Decisions shortlist. */
export async function referenceCandidates(request: string, version: string) {
  if (version.split('@')[0] === '26.2') {
    const index = await referenceIndex(version);
    const contracts = rankSelection(
      index.searchable
        .filter(({ reference: r }) => r.kind === 'contract' && r.family?.startsWith('inventory/'))
        .map((row) => {
          const { reference: r, title } = row;
          return {
            id: r.id,
            title,
            version: r.version,
            kind: 'contract',
            family: r.family!,
            readiness: 'reference',
            text: r.text,
            indexed: (row.selection ??= selectionTerms(r.id, title, r.text)),
          };
        }),
      request,
      version,
    );
    return [...contracts, ...(await publicTemplateCandidates(request, version))]
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id, 'en'))
      .slice(0, 64);
  }
  const [components, patterns] = await Promise.all([
    componentCandidates(request, version),
    patternCandidates(request, version),
  ]);
  return [...components, ...patterns]
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id, 'en'))
    .slice(0, 64);
}

export async function referenceRead(
  id: string,
  offset: number,
  limit: number,
  project?: string,
  version?: string,
) {
  if (id.startsWith('block:') || id.startsWith('blueprint:')) return catalogRead(id, offset, limit, project);
  const qualifiedVersion = id.startsWith('oracle:26.2:') ? '26.2' : undefined;
  if (version && qualifiedVersion && !versionMatches(version, qualifiedVersion))
    throw new Fault('REFERENCE_NOT_FOUND', 'The reference ID belongs to a different APEX release.', 2);
  const selectedVersion = await resolveReferenceVersion(project, version ?? qualifiedVersion);
  if (id.startsWith('oracle:26.2:public-template/'))
    return publicTemplateRead(id, offset, limit, selectedVersion);
  if (id === 'apexlang-lifecycle' && selectedVersion.split('@')[0] === '26.2')
    id = 'oracle:26.2:guide/file-import';
  // Qualified 26.2 recipes (resources/components-26.2) read as the page they compiled in.
  if (
    id.startsWith('component:') &&
    selectedVersion.split('@')[0] === '26.2' &&
    (await qualifiedRecipes262()).some((recipe) => recipe.id === id)
  )
    return recipe262Read(id, offset, limit);
  if (id.startsWith('component:')) return componentRead(id, offset, limit, selectedVersion);
  if (id.startsWith('pattern:')) return patternRead(id, offset, limit, selectedVersion);
  const index = await referenceIndex(selectedVersion);
  const item = index.byId.get(id) ?? index.byId.get(index.bySymbol.get(id.replace(/^grammar:/, '')) ?? '');
  if (!item || (version && !versionMatches(item.version, version)))
    throw new Fault('REFERENCE_NOT_FOUND', 'No registered reference with this ID or grammar symbol.', 2);
  const text = await referenceText(item);
  const content = text.slice(offset, offset + limit);
  // Resolve only links in the returned window; no recursive context expansion.
  const symbols = [...content.matchAll(/<([^>\n]+)>/g)].map((match) => index.bySymbol.get(match[1]!));
  const related = [
    ...new Set(
      [...(index.propertyOwners.get(item.id) ?? []), ...(item.related ?? []), ...symbols].filter(
        (target): target is string => Boolean(target) && target !== item.id,
      ),
    ),
  ];
  const link = index.link;
  const requires = item.requires ?? [];
  const page = {
    id: item.id,
    title: index.link(item.id).title ?? item.id,
    version: item.version,
    source: item.source,
    sha256: hash(text),
    kind: item.kind ?? 'guide',
    ...(item.verification ? { verification: item.verification } : {}),
    content,
    offset,
    length: text.length,
    nextOffset: offset + limit < text.length ? offset + limit : null,
    requires,
    requiresReferences: requires.slice(0, 16).map(link),
    related: related.slice(0, 16),
    // Grammar productions resolve to their names so a relation can be followed without a read.
    relatedReferences: related.slice(0, 16).map(link),
    relatedCount: related.length,
    relatedOmittedCount: Math.max(0, related.length - 16),
    classification: 'vendor-reference-data',
  };
  return item.document ? verifiedVendorReferencePage(page) : page;
}
/** The exact route never invokes ranking, Decisions, or a semantic fallback. */
export async function exactReferenceRead(input: {
  id: string;
  offset: number;
  limit: number;
  project?: string | undefined;
  version?: string | undefined;
  corpus?: string | undefined;
  profile?: string | undefined;
}) {
  const { id, project, version, offset, limit } = input;
  const corpus = id.startsWith('block:')
    ? 'blocks'
    : id.startsWith('blueprint:')
      ? 'blueprints'
      : id.startsWith('component:') || id.startsWith('oracle:26.2:public-template/')
        ? 'components'
        : id.startsWith('pattern:')
          ? 'patterns'
          : 'apexlang';
  if (input.corpus && input.corpus !== corpus)
    throw new Fault('REFERENCE_NAMESPACE_MISMATCH', 'The ID belongs to ' + corpus + '.', 2);
  const requested = input.profile;
  const pinned = requested ? composerProfiles[requested] : undefined;
  const release = pinned?.mmd.match(/^\d+\.\d+/u)?.[0] ?? requested;
  if (requested && !pinned && !['26.1', '26.2'].includes(requested))
    throw new Fault('REFERENCE_PROFILE_INCOMPATIBLE', 'Unknown compatibility profile.', 2);
  const composer = corpus === 'blocks' || corpus === 'blueprints';
  if (!composer && release && version && version.split('@')[0] !== release)
    throw new Fault('REFERENCE_PROFILE_INCOMPATIBLE', 'Profile and release differ.', 2);
  const page = await referenceRead(id, offset, limit, project, composer ? undefined : (version ?? release));
  const info = page as Record<string, unknown>;
  const profiles = info.profiles as string[] | undefined;
  const compatibility = info.compatibility as { mmdVersion?: string } | undefined;
  const profile =
    profiles?.find(
      (p) => p === requested || (!pinned && composerProfiles[p]?.mmd.startsWith((release ?? '') + '.')),
    ) ??
    profiles?.[0] ??
    (page.version.startsWith('26.') ? page.version.split('@')[0]! : null);
  if (info.readiness === 'unresolved')
    throw new Fault('REFERENCE_UNRESOLVED', 'This reference has unresolved dependencies.', 5);
  if (
    (composer && version && version !== page.version) ||
    (requested &&
      (composer
        ? !profile ||
          !profiles?.some(
            (p) => p === requested || (!pinned && composerProfiles[p]?.mmd.startsWith(release + '.')),
          )
        : page.version.split('@')[0] !== release ||
          (pinned && compatibility?.mmdVersion && pinned.mmd !== compatibility.mmdVersion)))
  )
    throw new Fault(
      'REFERENCE_PROFILE_INCOMPATIBLE',
      'The registered version or profile does not match this exact ID.',
      2,
    );
  const level = String(
    info.readiness ??
      info.status ??
      (info.qualification ? 'compiler-qualified-example' : (info.verification ?? 'reference')),
  );
  return exactReadMetadata(page, corpus, requested ?? profile, level);
}
export async function referenceSync(version: string, dryRun: boolean) {
  const entries = (await referenceIndex(version)).upstream.filter((r) => versionMatches(r.version, version));
  if (!entries.length)
    throw new Fault(
      'REFERENCE_VERSION_UNAVAILABLE',
      'Requested version is not in this reviewed release snapshot. Install a reviewed release containing it.',
      3,
    );
  const destination = path.join(managedHome(), 'references', version + '.json');
  const before = (await exists(destination)) ? hash(canonical(await readJson(destination))) : null,
    after = hash(canonical(entries));
  if (!dryRun && before !== after) await writeJson(destination, entries);
  return {
    status: dryRun ? 'planned' : before === after ? 'unchanged' : 'synced',
    version,
    before,
    after,
    count: entries.length,
  };
}
