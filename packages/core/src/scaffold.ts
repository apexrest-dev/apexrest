import { assertReadable, withSourceWriter } from './source-lease.ts';
import path from 'node:path';
import { processMappings } from './authoring-identities.ts';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  apexSnapshot,
  atomicWrite,
  canonical,
  contained,
  exists,
  hash,
  inventory,
  readJson,
  parallelFiles,
} from './fs.ts';
import { environment, parse, type ProjectContext } from './config.ts';
import { Fault, type FaultDetails } from './result.ts';
import { planWrites, freezeWrites, commitWrites } from './source-journal.ts';
import { currentHash } from './composer/journal-writes.ts';
import { safePath } from './composer/formats.ts';
import { sourceRelease } from './partial-import.ts';
import { get, ref, parseApexLang } from './preview/apexlang.ts';
import { scaffoldObservationsSql } from './scaffold-observations.ts';
import { scaffoldSchema, type ScaffoldSpec } from './scaffold-spec.ts';
import type { Design } from './jev/schema.ts';
import type { DraftInput } from './preview/draft.ts';
import {
  renderRegion,
  renderPageBody,
  renderProcess,
  validateSpec,
  pageGuards,
} from './scaffold-renderer.ts';
import { declarations, editSpans } from './composer/reader.ts';

import { resolveScaffoldLovs, checkReadSet } from './recipe-catalog.ts';
export { scaffoldSchema, renderRegion };
const stateSchema = z.strictObject({
  version: z.literal(1),
  files: z.record(z.string(), z.string()),
  shells: z.record(z.string(), z.string()),
  navigation: z.record(z.string(), z.string()).optional(),
  modules: z.record(z.string(), z.string()).optional(),
});
const q = (value: string) => JSON.stringify(value);
const slug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'page';
const group = (name: string, body: string, level = 2) =>
  `${'    '.repeat(level)}${name} {\n${body}\n${'    '.repeat(level)}}`;
const property = (name: string, value: string, level = 3) => `${'    '.repeat(level)}${name}: ${value}`;
const block = (head: string, body: string, level = 1) =>
  `${'    '.repeat(level)}${head} (\n${body}\n${'    '.repeat(level)})`;

/** Render the preallocated file without consulting or updating any shared resource. */
export function standalonePage(page: ScaffoldSpec['pages'][number], name: string, body: string) {
  return (
    block(
      `page ${page.id}`,
      [
        property('name', q(page.name), 1),
        property(
          'alias',
          // The compiler requires upper-case aliases (VALUE_NOT_UPPERCASE), given or derived.
          q(
            (
              page.alias ??
              path
                .basename(name)
                .replace(/^p\d+-/, '')
                .replace(/\.apx$/, '')
            ).toUpperCase(),
          ),
          1,
        ),
        property('title', q(page.name), 1),
        group(
          'appearance',
          (page.mode === 'modalDialog'
            ? property('pageMode', 'modalDialog', 2) + '\n' + property('dialogTemplate', '@/modal-dialog', 2)
            : property('pageTemplate', '@/standard', 2)) +
            '\n' +
            property('templateOptions', '#DEFAULT#', 2),
          1,
        ),
        pageGuards(page),
        body,
      ].join('\n'),
      0,
    ) + '\n'
  );
}

/** Local source generation only. Oracle compiler, plan and import remain the ship workflow. */
export async function scaffold(
  ctx: ProjectContext,
  specFile: string,
  name?: string,
  designInput?: string | Design,
  signal?: AbortSignal,
  fetcher?: typeof fetch,
) {
  const report = await withSpec(ctx, specFile, designInput, signal, fetcher, async (input) => {
    const written = await scaffoldSpec(
      ctx,
      input.spec,
      input.raw,
      name,
      input.check,
      input.dependencies,
      input.snapshot,
    );
    if (input.prior) await input.prior.retire();
    return written;
  });
  return {
    ...report,
    ...(designInput !== undefined || report.usedDraft
      ? {
          appliedSpec: path.join(report.stage, 'spec.json'),
          nextAction: 'apexrest_preview action:check with expectedRevision set to sourceDigest',
        }
      : {}),
  };
}

export async function scaffoldDraft(
  ctx: ProjectContext,
  specFile: string,
  review: boolean,
  designInput?: string | Design,
  signal?: AbortSignal,
  fetcher?: typeof fetch,
) {
  const { checkDraftProject, renderDraft } = await import('./preview/draft.ts');
  const assets = await checkDraftProject(ctx, review);
  return withSpec(ctx, specFile, designInput, signal, fetcher, async (input) => {
    const plan = await prepareScaffold(ctx, input.spec, undefined, input.snapshot);
    await input.check(plan);
    return renderDraft(ctx, plan, input, review, assets, signal);
  });
}

type PreparedScaffold = Awaited<ReturnType<typeof prepareScaffold>>;

/** Both preview drafts and durable edits use the same decisions and input guards. */
async function withSpec<T extends object>(
  ctx: ProjectContext,
  specFile: string,
  designInput: string | Design | undefined,
  signal: AbortSignal | undefined,
  fetcher: typeof fetch | undefined,
  apply: (
    input: DraftInput & {
      dependencies: Record<string, string>;
      snapshot: Awaited<ReturnType<typeof apexSnapshot>> | undefined;
    },
  ) => Promise<T>,
) {
  const file = await contained(ctx.root, specFile);
  const relative = (location: string) => path.relative(ctx.root, location).split(path.sep).join('/');
  const isDraft = /^\.apexrest\/drafts\//iu.test(relative(file));
  if (isDraft) await safePath(ctx.root, relative(file));
  const raw = await readFile(file, 'utf8');
  if (Buffer.byteLength(raw) > 256 * 1024)
    throw new Fault('INVALID_INPUT', 'Scaffold specification exceeds 256 KiB.', 2);
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    throw new Fault('INVALID_INPUT', 'specFile must contain valid JSON.', 2);
  }
  const specDigest = hash(raw);
  const parsed = parse(scaffoldSchema, input);
  // Check the previous local snapshot against its content address before any paid call.
  const prior = isDraft
    ? await (
        await import('./preview/draft.ts')
      ).openDraft(ctx, relative(file), specDigest, await prepareScaffold(ctx, parsed))
    : undefined;
  let facts: FaultDetails | undefined;
  try {
    let prepared: Awaited<ReturnType<typeof apexSnapshot>> | undefined;
    const design =
      designInput === undefined
        ? undefined
        : await (async () => {
            assertReadable(ctx.root);
            const { designScaffold } = await import('./jev/design.ts');
            const source = await safePath(ctx.root, ctx.config.application.sourceDir);
            if (source === ctx.root)
              throw new Fault('INVALID_INPUT', 'Jev needs a dedicated application source directory.', 2);
            // Let the catalog and network run beside a read-only scan. Never hold the write lease
            // while waiting for the provider. Both jobs settle before returning or starting a write.
            const baseline = apexSnapshot(source);
            const [outcome, snapshot] = await Promise.allSettled([
              designScaffold(
                ctx,
                parsed,
                designInput,
                baseline,
                (details) => {
                  facts = details;
                },
                signal,
                fetcher,
              ),
              baseline,
            ]);
            if (outcome.status === 'rejected') throw outcome.reason;
            if (snapshot.status === 'rejected') throw snapshot.reason;
            prepared = snapshot.value;
            return outcome.value;
          })();
    const exact = design ? JSON.stringify(design.spec) : raw;
    if (Buffer.byteLength(exact) > 256 * 1024)
      throw new Fault('INVALID_INPUT', 'Resulting scaffold exceeds 256 KiB.', 2);
    const designInputs = Object.fromEntries(
      (design?.dependencies ?? []).map(({ location, digest }) => [relative(location), digest]),
    );
    const report = await apply({
      spec: design?.spec ?? parsed,
      raw: exact,
      prior,
      check: async (plan: PreparedScaffold) => {
        if (signal?.aborted) throw new Fault('CANCELLED', 'Scaffold cancelled.', 6, 'cancelled');
        await design?.checkInputs();
        await prior?.verify(plan, !design);
        const observed = await parallelFiles(
          Object.entries(designInputs),
          async ([path, digest]) => hash(await readFile(await safePath(ctx.root, path), 'utf8')) === digest,
        );
        if (hash(await readFile(file, 'utf8')) !== specDigest || observed.includes(false))
          throw new Fault(
            'SOURCE_DRIFT',
            'The scaffold specification changed. Check the inputs and try again.',
            5,
          );
      },
      dependencies: { [relative(file)]: specDigest, ...designInputs },
      snapshot: prepared,
    });
    return {
      ...report,
      ...(prior ? { usedDraft: true as const } : {}),
      ...(design
        ? {
            selection: design.selection,
            choices: design.choices,
          }
        : {}),
    };
  } catch (error) {
    if (facts && error instanceof Fault) error.details = { ...error.details, ...facts };
    throw error;
  }
}

export async function prepareScaffold(
  ctx: ProjectContext,
  spec: ScaffoldSpec,
  moduleOwner?: string,
  prepared?: Awaited<ReturnType<typeof apexSnapshot>>,
) {
  assertReadable(ctx.root);
  const resolved = await resolveScaffoldLovs(ctx, spec);
  spec = resolved.spec;
  const readSet = Object.fromEntries(resolved.dependencies.map((d) => [d.file, d.digest]));
  validateSpec(spec);
  const root = await contained(ctx.root, ctx.config.application.sourceDir);
  const release = await sourceRelease(root);
  if (release !== '26.1' && release !== '26.2')
    throw new Fault(
      'SCAFFOLD_RELEASE_UNSUPPORTED',
      'Scaffolding requires an Oracle-generated 26.1 or 26.2 application.',
      3,
    );

  const stateFile = await safePath(ctx.root, '.apexrest/scaffold.json');
  const stateDigest = await currentHash(ctx, '.apexrest/scaffold.json');
  const state: z.infer<typeof stateSchema> = (await exists(stateFile))
    ? parse(stateSchema, await readJson(stateFile))
    : {
        version: 1 as const,
        files: {} as Record<string, string>,
        shells: {} as Record<string, string>,
        navigation: {} as Record<string, string>,
      };
  const ownedNavigation = (state.navigation ??= {});
  const snapshot = prepared ?? (await apexSnapshot(root));
  if (prepared && (prepared.root !== root || canonical(await inventory(root)) !== canonical(prepared.hashes)))
    throw new Fault(
      'SOURCE_DRIFT',
      'Application source changed while Jev was choosing settings. No source changed by this operation.',
      5,
    );
  const before = snapshot.hashes,
    writes: Record<string, string> = {};
  const conflict = (name: string) =>
    new Fault(
      'LOCAL_EDITS_CONFLICT',
      `Scaffold cannot replace unowned or edited source: ${name}. Preserve the file and edit it manually.`,
      5,
      'conflict',
    );
  const navFile =
    release === '26.1' ? 'shared-components/lists.apx' : 'shared-components/lists/navigation-menu.apx';
  const navigation = await snapshot.read(navFile);
  const nav = parseApexLang(navigation, navFile);
  const menus = nav.filter((node) => node.type === 'list' && node.id === 'navigation-menu');
  if (menus.length !== 1) throw conflict(navFile);
  const menu = menus[0]!;
  let navText = navigation;
  const aliases = new Map<string, number>();
  const pageFiles = Object.keys(before).filter((name) => name.startsWith('pages/') && name.endsWith('.apx'));
  const names = await parallelFiles(pageFiles, async (file) =>
    parseApexLang(await snapshot.read(file), file).flatMap((node) =>
      node.type === 'page' && typeof node.props.alias === 'string'
        ? [[node.props.alias.toUpperCase(), Number(node.id)] as const]
        : [],
    ),
  );
  for (const rows of names) for (const [alias, id] of rows) aliases.set(alias, id);
  for (const page of spec.pages) {
    const files = Object.keys(before).filter(
      (f) =>
        f.startsWith('pages/') &&
        /^p\d+-/.test(path.basename(f)) &&
        Number(/^p(\d+)-/.exec(path.basename(f))?.[1]) === page.id,
    );
    if (files.length > 1) throw conflict(`page ${page.id}`);
    let alias = page.alias?.toLowerCase() ?? slug(page.name);
    if (!page.alias) {
      const base = alias;
      for (
        let attempt = 0;
        alias === 'page' ||
        (aliases.has(alias.toUpperCase()) && aliases.get(alias.toUpperCase()) !== page.id);
        attempt++
      ) {
        alias = `${base}-${page.id}${attempt ? '-' + attempt : ''}`;
      }
    }
    if (
      page.alias &&
      aliases.has(page.alias.toUpperCase()) &&
      aliases.get(page.alias.toUpperCase()) !== page.id
    )
      throw conflict(`page alias ${page.alias}`);
    const name = files[0] ?? `pages/p${String(page.id).padStart(5, '0')}-${alias}.apx`;
    aliases.set(
      (
        page.alias ??
        path
          .basename(name)
          .replace(/^p\d+-/, '')
          .replace(/\.apx$/, '')
      ).toUpperCase(),
      page.id,
    );
    if (
      files[0] &&
      page.alias &&
      !state.shells[name] &&
      page.alias.toLowerCase() !==
        path
          .basename(name)
          .replace(/^p\d+-/, '')
          .replace(/\.apx$/, '')
    )
      throw conflict('Changing a page alias requires an explicit source rename.');
    if (
      (state.modules?.[name] && state.modules[name] !== moduleOwner) ||
      (moduleOwner && files[0] && state.modules?.[name] !== moduleOwner)
    )
      throw conflict('Different owner for ' + name);
    if (moduleOwner) (state.modules ??= {})[name] = moduleOwner;
    const mappings =
      files[0] && state.files[name] ? processMappings(await snapshot.read(name)) : new Map<string, string>();
    const body = renderPageBody(page, release, { mappings });
    if (
      (state.shells[name] || (page.id === 1 && files[0] && !state.files[name])) &&
      (page.condition || page.authorizationScheme || page.buildOption)
    )
      throw conflict('Preserve the existing Home page security; place guards on its regions and processes.');
    if (files[0] && !state.files[name]) {
      const old = await snapshot.read(name);
      const [home, ...extra] = parseApexLang(old, name);
      // The sole special case: append to Oracle's blank Home, retaining all its properties.
      if (
        page.id !== 1 ||
        extra.length ||
        home?.type !== 'page' ||
        home.id !== '1' ||
        home.children.length !== 1 ||
        home.children[0]!.id !== 'app-name' ||
        home.children[0]!.props.type !== 'staticContent'
      )
        throw conflict(name);
      if (page.alias && page.alias !== home.props.alias) throw conflict('existing Home page alias');
      state.shells[name] = old
        .replace(/^    name: .+$/m, () => '    name: ' + q(page.name))
        .replace(/^    title: .+$/m, () => '    title: ' + q(page.name));
      const shell = state.shells[name]!;
      const close = shell.lastIndexOf(')');
      writes[name] = shell.slice(0, close) + body + '\n' + shell.slice(close);
    } else {
      if (files[0] && state.files[name] !== before[name]) throw conflict(name);
      let shell = state.shells[name];
      if (shell) {
        if (page.alias && page.alias !== parseApexLang(shell, name)[0]?.props.alias)
          throw conflict('existing Home page alias');
        shell = shell
          .replace(/^    name: .+$/m, () => '    name: ' + q(page.name))
          .replace(/^    title: .+$/m, () => '    title: ' + q(page.name));
        state.shells[name] = shell;
      }
      writes[name] = shell
        ? shell.slice(0, shell.lastIndexOf(')')) + body + '\n' + shell.slice(shell.lastIndexOf(')'))
        : standalonePage(page, name, body);
    }
    const entry = menu.children.find(
      (e) => e.type === 'entry' && String(get(e.props, 'link.target.page')) === String(page.id),
    );
    const menuAuthorization = release === '26.2' ? page.authorizationScheme : undefined;
    const menuGuard = menuAuthorization
      ? group('security', property('authorizationScheme', '@' + menuAuthorization))
      : '';
    // Dialog pages open from other pages, so they stay out of the menu unless asked.
    if ((page.navigation ?? page.mode !== 'modalDialog') === false) {
      if (!entry) continue;
      if (entry.id !== `scaffold-p${page.id}` || !ownedNavigation[entry.id])
        throw conflict(`${navFile} unowned entry ${entry.id}`);
      const nodes = declarations(navText),
        owner = nodes.find((node) => node.kind === 'list' && node.key === 'navigation-menu');
      const node = nodes.find(
        (node) =>
          node.kind === 'entry' &&
          node.key === entry.id &&
          owner &&
          node.start > owner.start &&
          node.end < owner.end,
      );
      if (!node || ownedNavigation[entry.id] !== node.digest) throw conflict(`${navFile} entry ${entry.id}`);
      navText = editSpans(navText, [{ ...node, expectedDigest: node.digest, content: '' }]);
      delete ownedNavigation[entry.id];
      continue;
    }
    if (entry && (entry.id === `scaffold-p${page.id}` || (page.id === 1 && state.shells[name]))) {
      const owners = declarations(navText),
        owner = owners.find((node) => node.kind === 'list' && node.key === 'navigation-menu');
      const node = owners.find(
        (node) =>
          node.kind === 'entry' &&
          node.key === entry.id &&
          owner &&
          node.start > owner.start &&
          node.end < owner.end,
      );
      if (!node) throw conflict(navFile);
      const old = navText.slice(node.start, node.end);
      if (ownedNavigation[entry.id] && ownedNavigation[entry.id] !== hash(old))
        throw conflict(`${navFile} entry ${entry.id}`);
      if (
        !ownedNavigation[entry.id] &&
        state.files[navFile] &&
        state.files[navFile] !== before[navFile] &&
        entry.props.label !== page.name
      )
        throw conflict(`${navFile} entry ${entry.id}`);
      if (!/^        label: .+$/m.test(old)) throw conflict(navFile);
      if (
        (page.navigationParent || moduleOwner) &&
        ref(entry.props, 'layout.parentEntry') !== page.navigationParent
      )
        throw conflict('Changing a navigation parent requires explicit review.');
      let content = old.replace(/^        label: .+$/m, () => '        label: ' + q(page.name));
      if (release === '26.2' && entry.id === 'scaffold-p' + page.id) {
        const previous = ref(entry.props, 'security.authorizationScheme');
        if (previous && previous !== menuAuthorization)
          throw conflict('Changing an existing navigation authorization requires explicit review.');
        if (menuGuard && !previous) {
          if (!ownedNavigation[entry.id] || /^[ \t]*security\s*\{/mu.test(old))
            throw conflict('Review the existing navigation security before changing it.');
          content = content.replace(/^        link \{/mu, () => menuGuard + '\n        link {');
          if (!content.includes(menuGuard)) throw conflict('Unknown navigation link layout.');
        }
      }
      navText = editSpans(navText, [
        {
          ...node,
          expectedDigest: node.digest,
          content,
        },
      ]);
      ownedNavigation[entry.id] = hash(content);
    }
    if (!entry) {
      const id = `scaffold-p${page.id}`;
      if (menu.children.some((e) => e.id === id)) throw conflict(navFile);
      const addition = block(
        `entry ${id}`,
        [
          property('label', q(page.name), 2),
          group(
            'layout',
            property('sequence', String(page.id + 10), 3) +
              (page.navigationParent ? '\n' + property('parentEntry', '@' + page.navigationParent, 3) : ''),
          ),
          ...(menuGuard ? [menuGuard] : []),
          group('link', group('target:', property('page', String(page.id), 4), 3)),
        ].join('\n'),
      );
      const owner = declarations(navText).find(
        (node) => node.kind === 'list' && node.key === 'navigation-menu',
      );
      if (!owner) throw conflict(navFile);
      const at = navText.lastIndexOf(')', owner.end - 1);
      navText = navText.slice(0, at) + addition + '\n' + navText.slice(at);
      const nodes = declarations(navText),
        scope = nodes.find((node) => node.kind === 'list' && node.key === 'navigation-menu');
      const added = nodes.find(
        (node) =>
          node.kind === 'entry' &&
          node.key === id &&
          scope &&
          node.start > scope.start &&
          node.end < scope.end,
      );
      if (!added) throw conflict(navFile);
      ownedNavigation[id] = hash(navText.slice(added.start, added.end));
    }
  }
  if (navText !== navigation) writes[navFile] = navText;
  if (spec.applicationProcesses !== undefined) {
    const file = 'shared-components/app-processes.apx';
    if (state.files[file] && state.files[file] !== before[file]) throw conflict(file);
    const old = before[file] ? await snapshot.read(file) : '';
    const shell = state.shells[file] ?? old;
    for (const source of Object.keys(before).filter((name) => name.endsWith('.apx'))) {
      const text = source === file ? shell : await snapshot.read(source);
      if (!/\bappProcess\s/.test(text)) continue;
      const nodes = parseApexLang(text, source);
      const found = (list: typeof nodes): boolean =>
        list.some(
          (node) =>
            (node.type === 'appProcess' &&
              spec.applicationProcesses!.some((process) => process.id === node.id)) ||
            found(node.children),
        );
      if (found(nodes)) throw conflict(source);
    }
    state.shells[file] = shell;
    writes[file] =
      shell +
      (spec.applicationProcesses.length ? '\n' : '') +
      spec.applicationProcesses
        .map((value, i) => renderProcess({ ...value, sequence: value.sequence ?? (i + 1) * 10 }, i, true))
        .join('\n');
  }
  if (spec.applicationName) {
    const name = 'application.apx';
    const original = await snapshot.read(name);
    if (!/^    name: .+$/m.test(original)) throw conflict(name);
    writes[name] = original.replace(/^    name: .+$/m, () => '    name: ' + q(spec.applicationName!));
  }
  // Execution IDs are numeric but kept as strings when checking existing vendor IDs.
  // The generated 15-digit range stays exact in JavaScript; no 20-digit rounding collisions.
  const executionIds = new Map<string, string>();
  for (const source of new Set([...Object.keys(before), ...Object.keys(writes)])) {
    if (!source.endsWith('.apx')) continue;
    const text = writes[source] ?? (await snapshot.read(source));
    if (!text.includes('executionMappingIdentifier')) continue;
    const nodes = parseApexLang(text, source);
    const check = (list: typeof nodes) => {
      for (const node of list) {
        const mapping = get(node.props, 'advanced.executionMappingIdentifier');
        if (mapping !== undefined) {
          const key = String(mapping),
            previous = executionIds.get(key);
          if (previous && (writes[source] || writes[previous])) throw conflict(`execution ID ${key}`);
          executionIds.set(key, source);
        }
        check(node.children);
      }
    };
    check(nodes);
  }
  // Every output is parsed before any source is touched. Keep a durable before/after
  // tree for inspection/recovery if the process stops between atomic file writes.
  for (const [name, value] of Object.entries(writes)) {
    const nodes = parseApexLang(value, name);
    const unique = (list: typeof nodes) => {
      // Anonymous components (grid display columns, branches) have no identity to collide.
      const keys = list.filter((node) => node.id).map((node) => `${node.type}:${node.id}`);
      if (new Set(keys).size !== keys.length) throw conflict(`duplicate components in ${name}`);
      list.forEach((node) => unique(node.children));
    };
    unique(nodes);
  }
  for (const [name, value] of Object.entries(writes)) state.files[name] = hash(value);
  const planned: Record<string, string> = Object.fromEntries(
    Object.entries(writes).map(([file, text]) => [ctx.config.application.sourceDir + '/' + file, text]),
  );
  planned['.apexrest/scaffold.json'] = JSON.stringify(state, null, 2) + '\n';
  const inputs = {
    ...readSet,
    '.apexrest/scaffold.json': stateDigest,
    'apexrest.json': await currentHash(ctx, 'apexrest.json'),
    [ctx.config.toolchain.lockFile]: await currentHash(ctx, ctx.config.toolchain.lockFile),
  };
  return { root, before, writes, planned, release, resolved, readSet, inputs, state };
}
/**
 * Generates a parsed specification from a file or an expanded recipe. `raw` is the exact input
 * text (staged and digested); `recheck` runs right before the write and throws when an input the
 * specification came from changed.
 */
export async function scaffoldSpec(
  ctx: ProjectContext,
  spec: ScaffoldSpec,
  raw: string,
  name: string | undefined,
  recheck: (prepared: PreparedScaffold) => Promise<void>,
  dependencies: Record<string, string> = {},
  prepared?: Awaited<ReturnType<typeof apexSnapshot>>,
) {
  const target = name ? environment(ctx, name) : undefined;
  const specDigest = hash(raw);
  return withSourceWriter(ctx, async () => {
    const planInputs = await prepareScaffold(ctx, spec, undefined, prepared);
    const { root, before, writes, planned, release, resolved, readSet, inputs } = planInputs;
    const stage = await contained(ctx.root, `.apexrest/scaffolds/${randomUUID()}`);
    await atomicWrite(path.join(stage, 'spec.json'), raw);
    const observationsFile = path.join(stage, 'observations.sql');
    if (target && release === '26.2')
      await atomicWrite(
        observationsFile,
        await scaffoldObservationsSql(
          target,
          spec.pages.map((p) => p.id),
        ),
      );
    // Only the operation's private, uniquely named staging directory can be written in parallel.
    // The journal still replaces one application file at a time with fresh preconditions.
    await parallelFiles(Object.entries(writes), async ([name, value]) => {
      if (before[name])
        await atomicWrite(path.join(stage, 'before', name), await readFile(await contained(root, name)));
      await atomicWrite(path.join(stage, 'after', name), value);
    });
    if (canonical(await inventory(root)) !== canonical(before))
      throw new Fault('SOURCE_DRIFT', 'Source changed during scaffolding; staged outputs retained.', 5);
    await recheck(planInputs);
    await checkReadSet(ctx, readSet);
    const plan = await planWrites(ctx, {
      kind: 'scaffold',
      source: before,
      profile: release,
      readSet: { ...inputs, ...dependencies },
      writes: planned,
      details: { specDigest, pages: spec.pages.map((p) => p.id) },
    });
    const { planDigest } = await freezeWrites(ctx, plan);
    const committed = await commitWrites(ctx, planDigest);
    const after = await inventory(root);
    return {
      manifest: committed.manifest,
      planDigest,
      journalId: committed.journalId,
      dependencies: resolved.dependencies,
      files: Object.keys(writes),
      pages: spec.pages.map((p) => ({ id: p.id, name: p.name })),
      sourceDigest: hash(canonical(after)),
      specDigest,
      compilerValidation: 'required-by-ship',
      nextAction: 'apexrest_ship mode:apply',
      stage: path.relative(ctx.root, stage),
      ...(target && release === '26.2'
        ? {
            readback: {
              sqlFile: path.relative(ctx.root, observationsFile),
              environment: name,
              connectionRef: target.readConnectionRef,
              purpose:
                'Only if requested: manually execute read-only metadata/query observations after import. Not executed by scaffold or ship.',
            },
          }
        : {}),
      ...(target && release === '26.1'
        ? {
            readbackUnavailable:
              'The optional scaffold SQL observations are qualified for 26.2 only. Use scoped metadata reads for 26.1.',
          }
        : {}),
    };
  });
}
