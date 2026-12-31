// Compare trusted, packaged stdio MCP servers on the synthetic cases. The
// preview uses installed assets and SQLite. No browser, compiler or import.
import assert from 'node:assert/strict';
import path from 'node:path';
import { cp, copyFile, lstat, mkdir, mkdtemp, readFile, realpath, writeFile } from 'node:fs/promises';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { canonical, hash, inventory } from '../../packages/core/src/fs.ts';
import { readLocalEnv } from '../../packages/core/src/local-env.ts';
import { cases, expectedPage, grade, seedPage, targetFor } from './jev-cases.ts';

const flags = process.argv.slice(2);
const option = (name: string) => flags.find((f) => f.startsWith('--' + name + '='))?.slice(name.length + 3);
const live = flags.includes('--live'),
  inline = flags.includes('--inline'),
  drafts = flags.includes('--drafts'),
  individual = flags.includes('--individual'),
  images = option('images'),
  control = option('control'),
  assets = option('assets');
if (individual && option('repeat') !== undefined)
  throw Error('--individual runs the ten cases once each. Omit --repeat.');
const count = individual ? cases.length : Number(option('repeat') ?? 1),
  tag = option('tag');
if (
  !tag ||
  !/^[a-z0-9-]{1,28}$/u.test(tag) ||
  !control ||
  !assets ||
  !Number.isInteger(count) ||
  count < 1 ||
  count > 10
)
  throw Error(
    'Use --control=TRUSTED_31_PLUGIN --assets=INSTALLED_DIR --tag=NAME [--repeat=1..10 | --individual].',
  );
if (live !== Boolean(images)) throw Error('Use --live with --images=REVIEWED_DIR for a paid comparison.');
if (inline && !live) throw Error('--inline requires the live Jev arm.');
const seed = path.resolve(option('seed') ?? '.apexrest/bench/jev-seed');
const output = path.resolve('docs/evidence/jev32/host-' + tag + '.json');
const json = async (file: string) => JSON.parse(await readFile(file, 'utf8'));
const put = (file: string, data: unknown) => writeFile(file, JSON.stringify(data, null, 2) + '\n');
const config = await json(path.join(seed, 'apexrest.json'));
assert.equal(config.application.alias, 'JEV32LAB');
assert.equal(config.application.sourceDir, 'src/apex/JEV32LAB');
assert.equal(config.toolchain.profile, '26.2');
assert.equal(config.toolchain.lockFile, 'apexrest.toolchain.lock.json');
assert(!config.decisionApi && Object.keys(config.environments).length === 0);
const seedFiles = await inventory(path.join(seed, config.application.sourceDir));
assert(!Object.keys(seedFiles).some((f) => /^pages\/p000(?:1[1-9]|20)-/.test(f)));
const current = path.resolve('plugins/apexrest-apex');
for (const [plugin, version] of [
  [path.resolve(control), '3.1.0'],
  [current, '3.2.0'],
] as const)
  assert.equal((await json(path.join(plugin, '.codex-plugin/plugin.json'))).version, version);
const approved = new Map<number, string>();
const imageDigests: Record<number, string> = {};
if (images)
  for (const { id } of cases) {
    const file = path.resolve(images, id + '.jpg'),
      info = await lstat(file);
    if (!info.isFile() || info.nlink !== 1 || info.size > 4 * 1024 * 1024 || (await realpath(file)) !== file)
      throw Error('Use only reviewed, ordinary synthetic JPEGs named 11.jpg through 20.jpg.');
    approved.set(id, file);
    imageDigests[id] = hash(await readFile(file));
  }
const key = live
  ? process.env.TYPESAFE_API_KEY || (await readLocalEnv('.env.typesafe.local')).TYPESAFE_API_KEY
  : undefined;
if (live && !key?.trim()) throw Error('Missing TypeSafe credential.');
await mkdir(path.dirname(output), { recursive: true });
await mkdir('.apexrest/bench', { recursive: true });
const root = await mkdtemp(path.resolve('.apexrest/bench/host-'));
await writeFile(output, '{}\n', { flag: 'wx' });
const env: Record<string, string> = {
  APEXREST_HOME: path.join(root, 'home'),
  APEXREST_USAGE: 'off',
  APEXREST_PREWARM: '0',
  APEXREST_PREVIEW_ASSETS: path.resolve(assets),
};
for (const [name, value] of Object.entries(process.env))
  if (
    value &&
    /^(userprofile|localappdata|appdata|home|systemroot|windir|path|temp|tmp|comspec|pathext)$/i.test(name)
  )
    env[name] = value;
const arms = drafts
  ? [
      { id: '31-merged', searches: 1 },
      { id: '31-reuse', searches: 1 },
      ...(!individual ? [{ id: '31-grouped', searches: 3 }] : []),
      { id: '32-merged', searches: 1 },
      { id: '32-bound-draft', searches: 0 },
      ...(live
        ? [
            { id: '32-jev', searches: 0 },
            { id: '32-jev-final', searches: 0 },
            { id: '32-jev-draft', searches: 0 },
          ]
        : []),
    ]
  : individual
    ? [
        { id: '31-independent', searches: 1 },
        { id: '31-reuse', searches: 1 },
        { id: '31-bound', searches: 0 },
        { id: '32-independent', searches: 1 },
        { id: '32-bound', searches: 0 },
        ...(live ? [{ id: '32-jev', searches: 0 }] : []),
      ]
    : [
        { id: '31-independent', searches: 10 },
        { id: '31-grouped', searches: 3 },
        { id: '31-merged', searches: 1 },
        { id: '31-bound', searches: 0 },
        { id: '32-independent', searches: 10 },
        ...(live ? [{ id: '32-jev', searches: 0 }] : []),
      ];
const workers = new Map<string, Client>();
const round = (x: number) => Math.round(x * 10) / 10;
const median = (values: number[]) => {
  const a = values.toSorted((a, b) => a - b);
  return round((a[Math.floor((a.length - 1) / 2)]! + a[Math.floor(a.length / 2)]!) / 2);
};
function inScope(page: ReturnType<typeof seedPage>) {
  // The ten-page fixture links Continue to page 11. In a one-page
  // application the only available destination is the starter's Home.
  if (individual && page.id === 20) page.buttons![0]!.target = { page: 1 };
  return page;
}
type View = { component: string; settings: Record<string, unknown> };
type Choice = View & { page: number; review?: { observed?: View | null } };
type Preview = {
  status?: string;
  counts?: { error: number; warning: number; info: number };
  scope?: string;
  applicationRevision?: string;
  url?: string;
  reused?: boolean;
  pages?: { id: string }[];
  screenshotInbox?: { url?: string };
  durationMs?: number;
};
type Data = Preview & {
  sourceDigest?: string;
  sourceChanged?: boolean;
  draftSpec?: string;
  draftRevision?: string;
  baseRevision?: string;
  journalId?: string;
  appliedSpec?: string;
  choices?: Choice[];
  selection?: { model?: string; usage?: { input_tokens: number } };
  output?: { artifactId?: string };
  preview?: Preview;
  content?: string;
  nextOffset?: number | null;
};
type Pass = {
  edit: boolean;
  calls: number;
  bytes: number;
  reads: number;
  ms: number;
  lookupMs: number;
  scaffoldMs: number;
  previewMs: number;
  digest: string;
  scope: string;
  counts: NonNullable<Preview['counts']>;
  reused: boolean;
  exact?: number;
  seen?: number;
  observed?: number;
  tokens?: number;
};
type Promotion = {
  ms: number;
  calls: number;
  digest: string;
  previewMs: number;
  counts: NonNullable<Preview['counts']>;
};
const results: {
  arm: string;
  run: number;
  pages: string[];
  total: number;
  passes: Pass[];
  promotion?: Promotion;
}[] = [];
const usage: number[] = [];
const record = (extra: object = {}) =>
  put(output, {
    count,
    inline,
    drafts,
    individual,
    node: process.version,
    fixture: hash(canonical(cases)),
    imageDigests,
    seed: hash(canonical(seedFiles)),
    usage,
    results,
    ...extra,
  });
async function worker(arm: string) {
  const prior = workers.get(arm);
  if (prior) return prior;
  const plugin = arm.startsWith('31') ? path.resolve(control!) : current;
  const client = new Client({ name: 'apexrest-local-stdio-bench', version: '3.2.0' });
  workers.set(arm, client);
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [path.join(plugin, 'runtime/mcp.mjs')],
    cwd: root,
    env: { ...env, ...(arm.startsWith('32-jev') && key ? { TYPESAFE_API_KEY: key } : {}) },
    stderr: 'ignore',
  });
  await client.connect(transport);
  assert((await client.listTools()).tools.some((t) => t.name === 'apexrest_project'));
  return client;
}
async function trial({ id: arm, searches }: (typeof arms)[number], run: number) {
  const tasks = individual ? [cases[run - 1]!] : cases;
  const ids = tasks.map((c) => String(c.id));
  const legacy = arm.startsWith('31'),
    jev = arm.startsWith('32-jev'),
    saveAfter = arm.endsWith('-draft'),
    draftFirst = saveAfter || arm === '32-jev-final';
  const client = await worker(arm);
  const project = await mkdtemp(path.join(root, 'app-'));
  await cp(path.join(seed, 'src'), path.join(project, 'src'), { recursive: true });
  await copyFile(path.join(seed, config.toolchain.lockFile), path.join(project, config.toolchain.lockFile));
  await put(path.join(project, 'apexrest.json'), {
    ...config,
    ...(jev
      ? { decisionApi: { provider: 'typesafe', enabled: true, allowScreenshots: true, timeoutMs: 8000 } }
      : {}),
  });
  const initial = { version: 1, targets: tasks.map((c) => targetFor(c)) };
  const followup = {
    version: 1,
    targets: tasks.map((c) => ({ ...targetFor(c, true), screenshot: c.id + '.jpg' })),
  };
  if (jev) {
    await put(path.join(project, 'bindings.json'), { pages: tasks.map((c) => inScope(seedPage(c))) });
    if (!inline) {
      await put(path.join(project, 'initial.json'), initial);
      await put(path.join(project, 'edit.json'), followup);
    }
    for (const { id } of tasks) {
      const target = path.join(project, id + '.jpg');
      await copyFile(approved.get(id)!, target);
      assert.equal(hash(await readFile(target)), imageDigests[id]);
    }
  } else {
    for (const edit of [false, true])
      await put(path.join(project, edit ? 'edit.json' : 'initial.json'), {
        pages: tasks.map((c) => inScope(expectedPage(c, legacy, edit))),
      });
  }
  let calls = 0,
    bytes = 0,
    reads = 0,
    issued = false;
  function decode(text: string): Data {
    if (key && text.includes(key)) throw Error('Unredacted result.');
    if (!text.startsWith('{')) throw Error('Expected a JSON tool result.');
    const result = JSON.parse(text);
    if (!result.ok) {
      const tokens =
        result.data?.jevInputTokens ??
        result.data?.selection?.usage?.input_tokens ??
        result.data?.details?.selection?.usage?.input_tokens;
      if (jev && Number.isSafeInteger(tokens)) usage.push(tokens);
      const code = result.diagnostics?.[0]?.code;
      const facts = [code, result.data?.task, result.data?.jevReason].filter(
        (value) => typeof value === 'string' && /^[a-z0-9_]{1,60}$/iu.test(value),
      );
      throw Error('Failed MCP operation: ' + result.operation + ' ' + facts.join(' '));
    }
    return result.data;
  }
  async function request(name: string, args: object) {
    calls++;
    const reply = await client.callTool({ name, arguments: { project, ...args } });
    bytes += Buffer.byteLength(JSON.stringify(reply));
    const content = reply.content;
    assert(Array.isArray(content) && content[0]?.type === 'text');
    return decode(content[0].text);
  }
  async function complete(data: Data) {
    assert(data.output?.artifactId);
    let offset: number | null = 0,
      text = '';
    while (offset !== null) {
      const part = await request('apexrest_artifact_read', { id: data.output.artifactId, offset });
      assert(typeof part.content === 'string' && part.nextOffset !== undefined);
      text += part.content;
      offset = part.nextOffset;
      if (++reads > 30) throw Error('Unexpected artifact size.');
    }
    return decode(text);
  }
  let previous: string | undefined, server: string | undefined, promotion: Promotion | undefined;
  const original = hash(canonical(seedFiles));
  const passes: Pass[] = [];
  try {
    for (const edit of [false, true]) {
      calls = bytes = reads = 0;
      const start = performance.now();
      const lookups = arm === '31-reuse' && edit ? 0 : searches;
      for (let i = 0; i < lookups; i++) {
        const group = tasks.slice(
          Math.floor((tasks.length * i) / lookups),
          Math.floor((tasks.length * (i + 1)) / lookups),
        );
        await request('apexrest_reference', {
          mode: 'select',
          request: group.map((c) => (edit ? c.edit : c.request)).join(' '),
          limit: 16,
        });
      }
      const picked = performance.now();
      const input = edit ? 'edit.json' : 'initial.json';
      const draft = draftFirst && (!edit || saveAfter);
      let data = await request('apexrest_project', {
        action: 'scaffold',
        specFile: jev ? (edit ? previous : 'bindings.json') : input,
        ...(jev
          ? inline
            ? {
                design: edit
                  ? { ...followup, expectedRevision: draftFirst ? original : passes[0]!.digest }
                  : initial,
              }
            : { designFile: input }
          : {}),
        ...(!legacy
          ? { preview: draft ? (jev && !edit ? 'draft-review' : 'draft') : jev && !edit ? 'review' : 'start' }
          : {}),
      });
      const scaffolded = performance.now();
      issued = true;
      if (
        !(draft ? data.draftRevision : data.sourceDigest) ||
        (!legacy && !data.preview?.url) ||
        (jev && (!(draft ? data.draftSpec : data.appliedSpec) || !data.choices))
      )
        data = await complete(data);
      previous = draft ? data.draftSpec : data.appliedSpec;
      const digest = draft ? data.draftRevision : data.sourceDigest;
      assert(digest && /^[0-9a-f]{64}$/.test(digest));
      let check: Preview | undefined, preview: Preview | undefined;
      if (legacy) {
        check = await request('apexrest_preview', {
          action: 'check',
          expectedRevision: digest,
          ...(edit ? { pages: ids } : {}),
        });
        if (!check.counts || !check.applicationRevision) check = await complete(check);
        preview = await request('apexrest_preview', { action: 'start' });
        if (!preview.url) preview = await complete(preview);
      } else preview = check = data.preview;
      const finished = performance.now();
      const tokens = data.selection?.usage?.input_tokens;
      if (jev && tokens) usage.push(tokens);
      assert(
        preview?.url && check?.status === 'checked' && check.counts && check.applicationRevision === digest,
      );
      assert.equal(check.counts.error, 0);
      assert.equal(check.scope, edit && !draftFirst ? 'pages' : 'full');
      assert.equal(new URL(preview.url).hostname, '127.0.0.1');
      assert(ids.every((id) => preview.pages?.some((p) => String(p.id) === id)));
      if (edit && !draftFirst) assert(server === preview.url && preview.reused === true);
      else server = preview.url;
      if (draft) {
        assert(
          data.status === 'draft' &&
            data.sourceChanged === false &&
            previous &&
            data.baseRevision === original,
        );
        assert(!data.journalId && !data.sourceDigest);
        // Verification is outside the measured interval, as is later cleanup.
        assert.equal(
          hash(canonical(await inventory(path.join(project, config.application.sourceDir)))),
          original,
        );
      }
      const pass: Pass = {
        edit,
        calls,
        bytes,
        reads,
        ms: round(finished - start),
        lookupMs: round(picked - start),
        scaffoldMs: round(scaffolded - picked),
        previewMs: legacy ? round(finished - scaffolded) : check.durationMs!,
        digest,
        scope: check.scope!,
        counts: check.counts,
        reused: !!preview.reused,
      };
      if (jev) {
        assert(tokens && tokens > 0 && data.selection?.model === 'jev-1.16.0');
        pass.tokens = tokens;
        if (!edit) assert(preview.screenshotInbox?.url);
        assert(previous && data.choices?.length === tasks.length);
        const got = (id: number) => data.choices!.find((x) => x.page === id);
        pass.exact = tasks.filter(
          (c) =>
            got(c.id)?.component === c.component && grade(edit ? c.updated : c.settings, got(c.id)?.settings),
        ).length;
        if (edit) {
          pass.seen = tasks.filter((c) => got(c.id)?.review?.observed?.component === c.component).length;
          pass.observed = tasks.filter((c) =>
            grade(c.settings, got(c.id)?.review?.observed?.settings),
          ).length;
        }
        assert.equal(pass.exact, tasks.length);
      }
      passes.push(pass);
    }
    if (saveAfter) {
      calls = bytes = reads = 0;
      const start = performance.now();
      let saved = await request('apexrest_project', {
        action: 'scaffold',
        specFile: previous,
        preview: 'start',
      });
      if (!saved.sourceDigest || !saved.preview?.url) saved = await complete(saved);
      const end = performance.now();
      assert(!saved.selection && saved.sourceDigest === passes[1]!.digest && saved.preview?.url);
      assert.equal(saved.preview.applicationRevision, saved.sourceDigest);
      assert.equal(saved.preview.status, 'checked');
      assert(saved.preview.counts && !saved.preview.counts.error && !saved.preview.counts.warning);
      assert.equal(
        hash(canonical(await inventory(path.join(project, config.application.sourceDir)))),
        saved.sourceDigest,
      );
      promotion = {
        ms: round(end - start),
        calls,
        digest: saved.sourceDigest,
        previewMs: saved.preview.durationMs!,
        counts: saved.preview.counts,
      };
    }
  } finally {
    if (issued) await request('apexrest_preview', { action: 'stop' });
  }
  const total = round(passes[0]!.ms + passes[1]!.ms);
  results.push({ arm, run, pages: ids, total, passes, ...(promotion ? { promotion } : {}) });
  console.log(
    run,
    arm,
    total,
    passes.map((p) => [p.ms, p.calls, p.reads, p.tokens ?? 0]),
  );
  await record();
}
try {
  for (let i = 1; i <= count; i++) {
    for (const a of i % 2 ? arms : arms.toReversed()) await trial(a, i);
    const controls = results.filter((r) => r.run === i && r.arm.startsWith('32'));
    for (const r of controls)
      assert.deepEqual(
        r.passes.map((p) => p.digest),
        controls[0]!.passes.map((p) => p.digest),
      );
  }
  const stats: Record<string, unknown> = {};
  const paired = results.filter((r) => r.arm === (drafts ? '32-jev-draft' : '32-jev'));
  for (const { id } of arms) {
    const rows = results.filter((r) => r.arm === id);
    stats[id] = {
      total: median(rows.map((r) => r.total)),
      sum: round(rows.reduce((acc, r) => acc + r.total, 0)),
      first: median(rows.map((r) => r.passes[0]!.ms)),
      second: median(rows.map((r) => r.passes[1]!.ms)),
      calls: median(rows.map((r) => r.passes[0]!.calls + r.passes[1]!.calls)),
      n: rows.length,
      ...(drafts
        ? {
            throughSave: median(rows.map((r) => r.total + (r.promotion?.ms ?? 0))),
            saves: rows.filter((r) => r.promotion).length,
          }
        : {}),
      ...(live ? { over2x: rows.filter((r, i) => r.total >= 2 * paired[i]!.total).length } : {}),
    };
  }
  await record({ stats });
  console.log(JSON.stringify(stats));
} catch (error) {
  await record({ failed: true });
  throw error;
} finally {
  await Promise.all([...workers.values()].map((client) => client.close()));
}
