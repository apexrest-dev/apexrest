import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { fixture } from '../fixtures/project.ts';
import { projectSchema, parse, loadProject } from '../../packages/core/src/config.ts';
import { hash, writeJson } from '../../packages/core/src/fs.ts';
import { referenceSelect } from '../../packages/core/src/reference-selection.ts';
import { referenceCandidates, referenceSearch } from '../../packages/core/src/references.ts';
import { rankSelection, selectionTerms } from '../../packages/core/src/selection-index.ts';
import { fitResults } from '../../packages/core/src/reference-index.ts';
import { schemas } from '../../packages/core/src/operations.ts';
import { dispatch } from '../../packages/core/src/service.ts';
import { toolOutput } from '../../packages/mcp/src/output.ts';
import { sanitized } from '../../packages/core/src/result.ts';
import { runProcess } from '../../packages/core/src/process.ts';

const resources = path.resolve('resources');
const keyName = 'APEXREST_DECISION_TEST_KEY';
const secret = 'sk-proj-test-only-0123456789abcdefghijklmnop';
const usage = {
  input_tokens: 100,
  input_tokens_details: { cached_tokens: 20, cache_write_tokens: 0 },
  output_tokens: 0,
  output_tokens_details: { reasoning_tokens: 0 },
  total_tokens: 100,
};

async function setup(t: TestContext, enabled = true) {
  const { ctx } = await fixture();
  const before = { resources: process.env.APEXREST_RESOURCES, key: process.env[keyName] };
  process.env.APEXREST_RESOURCES = resources;
  process.env[keyName] = secret;
  ctx.config.decisionApi = { enabled, apiKeyEnv: keyName, timeoutMs: 250 };
  await writeJson(path.join(ctx.root, 'apexrest.json'), ctx.config);
  t.after(async () => {
    if (before.resources === undefined) delete process.env.APEXREST_RESOURCES;
    else process.env.APEXREST_RESOURCES = before.resources;
    if (before.key === undefined) delete process.env[keyName];
    else process.env[keyName] = before.key;
    await rm(ctx.root, { recursive: true, force: true });
  });
  return ctx;
}
const unavailable: typeof fetch = async () => {
  throw new Error('Network must not be used');
};
type Body = { model: string; input: unknown; questions: { name: string; type: string }[] };
function responder(answer: (body: Body) => unknown): typeof fetch {
  return async (_url, options) => Response.json(answer(JSON.parse(String(options?.body)) as Body));
}
function decision(body: Body, probability = 0.9) {
  return {
    model: 'gpt-6-luna',
    answers: body.questions.map(({ name }) => ({ name, type: 'predicate', probability })),
    usage,
  };
}

test('selection configuration is opt-in, strict and bounded in runtime and operation schemas', async (t) => {
  const ctx = await setup(t);
  const config = parse(projectSchema, { ...ctx.config, decisionApi: {} });
  assert.deepEqual(config.decisionApi, { enabled: false, apiKeyEnv: 'OPENAI_API_KEY', timeoutMs: 3000 });
  for (const change of [
    { timeoutMs: 249 },
    { timeoutMs: 10001 },
    { envFile: '../secret' },
    { apiKeyEnv: 'INVALID-NAME' },
    { apiKey: secret },
    { enabled: 'yes' },
  ]) {
    assert.equal(projectSchema.safeParse({ ...ctx.config, decisionApi: change }).success, false);
  }
  assert.equal(schemas['docs.select'].parse({ request: 'cards' }).limit, 16);
  assert.equal(schemas['docs.select'].safeParse({ request: ' ', limit: 9 }).success, false);
  assert.equal(schemas['docs.select'].safeParse({ request: 'cards', limit: 17 }).success, false);
  assert.equal(schemas['docs.select'].safeParse({ request: 'x'.repeat(4001) }).success, false);
  assert.equal(schemas['docs.select'].safeParse({ request: 'cards', version: '27.1' }).success, false);
  assert.equal((await dispatch('reference', { mode: 'select', request: 'cards' })).exitCode, 2);
});

test('long prose uses OR aliases, retains later needs and excludes unresolved or incompatible records', () => {
  const base = {
    title: 'Interactive grid',
    kind: 'template',
    family: 'regions',
    version: '26.1@pin',
    readiness: 'ready',
    text: 'interactive grid editable rows',
  };
  const query =
    'Потрібно зробити сторінку для роботи щодня з великою кількістю замовлень різних користувачів та інших довільних потреб. Додай редагування через ig';
  const ranked = rankSelection(
    [
      { ...base, id: 'grid' },
      { ...base, id: 'bad', readiness: 'unresolved' },
      { ...base, id: 'other', version: '26.2' },
    ],
    query,
    '26.1',
  );
  assert.deepEqual(
    ranked.map((r) => r.id),
    ['grid'],
  );
});

test('precomputed catalog words retain fresh request scores without exposing the index', () => {
  const entries = [
    { id: 'template:chart', title: 'Bar chart', text: 'chart using regions and numeric values' },
    { id: 'template:grid', title: 'Interactive grid', text: 'editable columns' },
    { id: 'template:line', title: 'Line chart', text: 'ordered dates and numeric values' },
  ].map((e) => ({ ...e, version: '26.2@pin', kind: 'template', family: 'region', readiness: 'ready' }));
  const indexed = entries.map((e) => ({ ...e, indexed: selectionTerms(e.id, e.title, e.text) }));
  for (const request of ['bar chart', 'редагування через ig', 'ordered dates', 'line chart', 'bar chart']) {
    const raw = rankSelection(entries, request, '26.2');
    assert(raw.length);
    assert.deepEqual(rankSelection(indexed, request, '26.2'), raw);
    assert(raw.every((hit) => !('indexed' in hit) && !('text' in hit)));
  }
  assert.deepEqual(rankSelection(indexed, 'bar chart', '26.2@other'), []);
});

test('hydration uses one exact document without contaminating subsequent query rankings', async (t) => {
  await setup(t, false);
  const contract = 'oracle:26.2:inventory/app/page/region/plugin-variants/chart/chart';
  const sample = 'oracle:26.2:public-template/sample-charts/p00004-pie';
  const options = { corpus: 'components', include: 'code', limit: 1 } as const;
  for (const id of [contract, sample]) {
    const selected = await referenceSearch(id, '26.2', { ...options, selectedOnly: true });
    assert.equal(selected.length, 1);
    assert.equal(selected[0]!.id, id);
    assert.equal(selected[0]!.totalMatches, 1);
    const ranked = await referenceSearch(id, '26.2', options);
    assert.equal(ranked[0]?.id, id);
    assert(ranked[0]!.totalMatches > 1);
    assert.deepEqual(await referenceSearch(id, '26.2', { ...options, selectedOnly: true }), selected);
    assert.deepEqual(await referenceSearch(id + '-missing', '26.2', { ...options, selectedOnly: true }), []);
    assert.deepEqual(await referenceSearch(id, '26.2@other', { ...options, selectedOnly: true }), []);
    assert.deepEqual(await referenceSearch(id, '26.2', options), ranked);
  }
  assert.deepEqual(
    await referenceSearch(contract, '26.2', { corpus: 'apexlang', family: 'other', selectedOnly: true }),
    [],
  );
});

test('disabled selection never reads credentials or calls the network and returns bounded local references', async (t) => {
  const ctx = await setup(t, false);
  ctx.config.toolchain.profile = '26.1';
  ctx.config.decisionApi!.envFile = 'missing.env';
  await writeJson(path.join(ctx.root, 'apexrest.json'), ctx.config);
  const result = await referenceSelect(
    { project: ctx.root, request: 'картка показника interactive grid', limit: 8 },
    undefined,
    unavailable,
  );
  assert.equal(result.selection.method, 'local');
  assert.equal(result.selection.fallbackReason, 'disabled');
  assert.ok(result.results.length);
  const recipe = await referenceSelect(
    { project: ctx.root, request: 'metric card', limit: 1 },
    undefined,
    unavailable,
  );
  assert.ok('code' in recipe.results[0]! && recipe.results[0].code);
  assert.ok(Buffer.byteLength(JSON.stringify(sanitized(result))) <= 7000);
  assert.equal(result.selection.usage, undefined);
  const output = await toolOutput(
    { ...(await dispatch('docs.select', { project: ctx.root, request: 'cards' })), data: result },
    ctx.root,
  );
  assert.ok(Buffer.byteLength(JSON.stringify(output)) <= 8192);
});

test('one real-shaped Decisions request selects multiple known IDs, maps names and preserves ties', async (t) => {
  const ctx = await setup(t);
  const request = 'Interactive grid with cards and chart';
  const local = await referenceCandidates(request, '26.1');
  let calls = 0;
  const transport: typeof fetch = async (url, options) => {
    calls++;
    assert.equal(url, 'https://api.openai.com/v1/decisions');
    assert.equal(options!.redirect, 'error');
    assert.equal((options!.headers as Record<string, string>).Authorization, `Bearer ${secret}`);
    const body = JSON.parse(String(options!.body)) as Body;
    assert.equal(body.model, 'gpt-6-luna');
    assert.ok(body.questions.length <= 64);
    assert.equal(body.questions.length, local.length);
    const messages = body.input as { content: { type: string; data?: Record<string, unknown>[] }[] }[];
    const sent = messages[0]!.content.find((part) => part.type === 'input_json')!.data!;
    for (const entry of sent) {
      assert.deepEqual(Object.keys(entry).sort(), [
        'family',
        'id',
        'kind',
        'readiness',
        'summary',
        'title',
        'version',
      ]);
      assert.ok(String(entry.summary).length <= 600);
    }
    assert.doesNotMatch(
      String(options!.body),
      /mock-only-fixture|databaseIdentity|parsingSchema|application\.apx/,
    );
    const response = decision(body, 0.1);
    response.answers[0]!.probability = 0.8;
    response.answers[1]!.probability = 0.9;
    response.answers[2]!.probability = 0.9;
    response.answers.reverse();
    return Response.json(response);
  };
  const result = await referenceSelect(
    { project: ctx.root, request, version: '26.1', limit: 3 },
    undefined,
    transport,
  );
  assert.equal(calls, 1);
  assert.equal(result.selection.method, 'openai-decisions');
  assert.deepEqual(
    result.results.map((r) => r.id),
    [local[1]!.id, local[2]!.id, local[0]!.id],
  );
  assert.deepEqual(
    result.results.map((r) => r.probability),
    [0.9, 0.9, 0.8],
  );
  assert.deepEqual(result.selection.usage, usage);
  assert.ok(!JSON.stringify(result).includes(secret));
});

test('API failures and unusable answers fall back once without exposing remote content or key', async (t) => {
  const ctx = await setup(t);
  const cases: [typeof fetch, string][] = [
    [async () => new Response(secret, { status: 429 }), 'http_error'],
    [
      async () => {
        throw new Error(secret);
      },
      'network_error',
    ],
    [async () => new Response('{'), 'invalid_response'],
    [async () => new Response('x'.repeat(65537)), 'invalid_response'],
    [responder((b) => ({ ...decision(b), model: 'invented-model' })), 'invalid_response'],
    [
      responder((b) => ({
        ...decision(b),
        answers: [{ name: 'invented', type: 'predicate', probability: 1 }],
      })),
      'invalid_response',
    ],
    [
      responder((b) => ({
        ...decision(b),
        answers: b.questions.map(() => ({ name: 'candidate_0', type: 'predicate', probability: 1 })),
      })),
      'invalid_response',
    ],
    [responder((b) => ({ ...decision(b), answers: [] })), 'invalid_response'],
    [responder((b) => ({ ...decision(b), answers: [{ name: 'candidate_0', type: 'refusal' }] })), 'refusal'],
    [responder((b) => decision(b, 1.1)), 'invalid_response'],
    [responder((b) => decision(b, 0.49)), 'no_confident_match'],
  ];
  for (const [transport, reason] of cases) {
    let calls = 0;
    const result = await referenceSelect(
      { project: ctx.root, request: 'cards chart', limit: 2 },
      undefined,
      async (...args) => {
        calls++;
        return transport(...args);
      },
    );
    assert.equal(calls, 1);
    assert.equal(result.selection.method, 'local');
    assert.equal(result.selection.fallbackReason, reason);
    assert.ok(result.results.length);
    assert.ok(!JSON.stringify(result).includes(secret));
  }
  delete process.env[keyName];
  assert.equal(
    (await referenceSelect({ project: ctx.root, request: 'cards', limit: 1 }, undefined, unavailable))
      .selection.fallbackReason,
    'missing_key',
  );
});

test('deadlines include body reads and cancellation stops selection instead of falling back', async (t) => {
  const ctx = await setup(t);
  const hang: typeof fetch = async (_url, options) =>
    new Promise((_resolve, reject) => {
      options!.signal!.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
    });
  const result = await referenceSelect({ project: ctx.root, request: 'cards', limit: 1 }, undefined, hang);
  assert.equal(result.selection.fallbackReason, 'timeout');
  const bodyHang: typeof fetch = async (_url, options) =>
    new Response(
      new ReadableStream({
        start(controller) {
          options!.signal!.addEventListener('abort', () => controller.error(new Error('aborted body')), {
            once: true,
          });
        },
      }),
    );
  assert.equal(
    (await referenceSelect({ project: ctx.root, request: 'cards', limit: 1 }, undefined, bodyHang)).selection
      .fallbackReason,
    'timeout',
  );
  const controller = new AbortController();
  const pending = referenceSelect(
    { project: ctx.root, request: 'cards', limit: 1 },
    controller.signal,
    async (...args) => {
      setTimeout(() => controller.abort(), 10);
      return hang(...args);
    },
  );
  await assert.rejects(pending, { code: 'CANCELLED', exitCode: 6 });
  await assert.rejects(
    referenceSelect({ project: ctx.root, request: 'cards', limit: 1 }, controller.signal, unavailable),
    { code: 'CANCELLED' },
  );
});

test('ignored literal ENV files provide fallback credentials; tracked files and symlinks do not', async (t) => {
  const ctx = await setup(t);
  delete process.env[keyName];
  await runProcess({ executable: 'git', args: ['init', '-q'], cwd: ctx.root });
  await writeFile(path.join(ctx.root, '.gitignore'), '.env\n');
  await writeFile(path.join(ctx.root, '.env'), `${keyName}='${secret}'\nUNUSED='$(never-execute)'\n`);
  ctx.config.decisionApi!.envFile = '.env';
  await writeJson(path.join(ctx.root, 'apexrest.json'), ctx.config);
  const transport = responder((body) => decision(body));
  assert.equal(
    (await referenceSelect({ project: ctx.root, request: 'cards', limit: 1 }, undefined, transport)).selection
      .method,
    'openai-decisions',
  );
  await runProcess({ executable: 'git', args: ['add', '-f', '.env'], cwd: ctx.root });
  assert.equal(
    (await referenceSelect({ project: ctx.root, request: 'cards', limit: 1 }, undefined, unavailable))
      .selection.fallbackReason,
    'credential_unavailable',
  );
  process.env[keyName] = secret;
  assert.equal(
    (await referenceSelect({ project: ctx.root, request: 'cards', limit: 1 }, undefined, transport)).selection
      .method,
    'openai-decisions',
    'environment wins without reading the tracked file',
  );
  delete process.env[keyName];
  await runProcess({ executable: 'git', args: ['rm', '--cached', '-f', '.env'], cwd: ctx.root });
  await writeFile(path.join(ctx.root, '.private'), `${keyName}=${secret}`);
  await rm(path.join(ctx.root, '.env'));
  await symlink('.private', path.join(ctx.root, '.env'));
  assert.equal(
    (await referenceSelect({ project: ctx.root, request: 'cards', limit: 1 }, undefined, unavailable))
      .selection.fallbackReason,
    'credential_unavailable',
  );
  assert.deepEqual((await loadProject(ctx.root)).config.decisionApi, ctx.config.decisionApi);
});

test('26.2 candidates include inventory contracts and public pages, never 26.1 recipes; overrides stay exact', async (t) => {
  const ctx = await setup(t, false);
  ctx.config.toolchain.profile = '26.2';
  await writeJson(path.join(ctx.root, 'apexrest.json'), ctx.config);
  const candidates = await referenceCandidates('interactive grid', '26.2');
  assert.ok(candidates.some((c) => c.id.startsWith('oracle:26.2:inventory/')));
  assert.ok(candidates.some((c) => c.id.startsWith('oracle:26.2:public-template/')));
  const result = await referenceSelect(
    { project: ctx.root, request: 'interactive grid', limit: 8 },
    undefined,
    unavailable,
  );
  assert.ok(result.results.every((r) => r.id.startsWith('oracle:26.2:')));
  assert.ok(result.results.length);
  const override = await referenceSelect(
    { project: ctx.root, request: 'cards', version: '26.1', limit: 2 },
    undefined,
    unavailable,
  );
  assert.ok(override.results.every((r) => r.version.startsWith('26.1')));
  assert.deepEqual(await referenceCandidates('cards', '26.2@unreviewed'), []);
});

test('eight 26.2 selections retain the grid contract after compacting metadata to the response budget', async (t) => {
  const ctx = await setup(t);
  const request =
    'Таблична частина документа: редагована інтерактивна сітка з кількістю, ціною та сумою рядка; додавання і видалення рядків.';
  const candidates = await referenceCandidates(request, '26.2');
  const contract = 'oracle:26.2:inventory/app/page/region/plugin-variants/interactive-grid/interactive-grid';
  assert.ok(candidates.some((entry) => entry.id === contract));
  const pages = candidates.filter((entry) => entry.id.startsWith('oracle:26.2:public-template/'));
  const ids = [...pages.slice(0, 6).map((entry) => entry.id), contract, pages[6]!.id];
  const result = await referenceSelect(
    { project: ctx.root, request, version: '26.2', limit: 8 },
    undefined,
    responder((body) => {
      const answer = decision(body, 0.1);
      for (const [i, id] of ids.entries())
        answer.answers[candidates.findIndex((entry) => entry.id === id)]!.probability = 0.99 - i * 0.01;
      return answer;
    }),
  );
  assert.deepEqual(
    result.results.map((entry) => entry.id),
    ids,
  );
  // The selected contract carries a working grid block; examples raise the budget to 24,000 bytes.
  const grid = result.results.find((entry) => entry.id === contract) as {
    example?: { text: string; id: string };
  };
  assert.match(grid.example!.text, /type: interactiveGrid/u);
  assert.match(grid.example!.id, /^oracle:26\.2:public-template\//u);
  // A result with a working example drops its routing summary and links.
  for (const key of ['text', 'source', 'requiresReferences', 'relatedReferences'])
    assert.equal(key in grid, false);
  assert.ok(Buffer.byteLength(JSON.stringify(sanitized(result))) <= 28000);
  const output = await toolOutput(
    {
      ...(await dispatch('docs.select', { project: ctx.root, request: 'cards' })),
      operation: 'reference',
      data: result,
    },
    ctx.root,
  );
  assert.ok(Buffer.byteLength(JSON.stringify(output)) <= 32768);
});

test('26.2 examples carry the allowed values of their enum properties within a small allowance', async (t) => {
  const ctx = await setup(t, false);
  ctx.config.toolchain.profile = '26.2';
  await writeJson(path.join(ctx.root, 'apexrest.json'), ctx.config);
  const request =
    'Metric cards, line chart, interactive report, modal dialog form with select list and switch, classic report with select list filter, button with execute code process, navigation menu entries, breadcrumb.';
  const result = await referenceSelect({ project: ctx.root, request, limit: 16 }, undefined, unavailable);
  type Entry = { id: string; values?: Record<string, string>; note?: string; example?: { note?: string } };
  const results = result.results as unknown as Entry[];
  const pages = (result.pageExamples ?? []) as unknown as Entry[];
  const classic = results.find((entry) => entry.id.endsWith('/classic-report/classic-report'))!;
  // The list the compiler accepts for a classic report, not the union of every region's lists.
  assert.match(classic.values!['pagination.type']!, /^showAll \| .* \| nextAndPreviousLinks$/u);
  assert.doesNotMatch(classic.values!['pagination.type']!, /rowRangesXToY\b|scroll/u);
  // The modal form page lists the values of the buttons and dynamic actions it shows.
  assert.match(pages[0]!.values!['button.behavior.action']!, /\bredirectThisApp\b/u);
  assert.match(pages[0]!.values!['dynamicAction.when.event']!, /\bapexafterclosedialog\b/u);
  // The process rule is said once, on the first process.
  const notes = [...results, ...pages].flatMap((entry) => [entry.note, entry.example?.note]).filter(Boolean);
  assert.equal(notes.length, 1);
  assert.match(notes[0]!, /executionMappingIdentifier/u);
  assert.match(results.find((entry) => /\/process\//u.test(entry.id))!.example!.note!, /different integer/u);
  // A list is given once, and all lists together stay within 1,500 bytes on top of the budget.
  const lists = [...results, ...pages].flatMap((entry) => Object.values(entry.values ?? {}));
  assert.ok(lists.length >= 8);
  assert.equal(new Set(lists).size, lists.length);
  const bytes = (value: unknown) => Buffer.byteLength(JSON.stringify(sanitized(value)));
  const bare = structuredClone(result) as unknown as { results: Entry[]; pageExamples: Entry[] };
  for (const entry of [...bare.results, ...bare.pageExamples]) delete entry.values;
  assert.ok(bytes(bare) <= 30000);
  assert.ok(bytes(result) - bytes(bare) <= 1500);
  const output = await toolOutput(
    {
      ...(await dispatch('docs.select', { project: ctx.root, request: 'cards' })),
      operation: 'reference',
      data: result,
    },
    ctx.root,
  );
  // Inline: the whole selection travels in the tool result, not as an artifact preview.
  const text = (output as unknown as { content: { text: string }[] }).content[0]!.text;
  assert.ok(text.includes('pagination.type') && text.includes('"pageExamples"'));
  assert.ok(text.length <= 32768);
  assert.ok(text.length - JSON.stringify(sanitized(result)).length < 400, 'envelope overhead');
});

test('catalog and selected document integrity failures cannot become successful fallback results', async (t) => {
  const ctx = await setup(t, false);
  ctx.config.toolchain.profile = '26.1';
  await writeJson(path.join(ctx.root, 'apexrest.json'), ctx.config);
  const privateResources = path.join(ctx.root, 'resources');
  await mkdir(privateResources);
  await Promise.all(
    ['components', 'patterns'].map((dir) =>
      cp(path.join(resources, dir), path.join(privateResources, dir), { recursive: true }),
    ),
  );
  process.env.APEXREST_RESOURCES = privateResources;
  const entry = (await referenceCandidates('metric card', '26.1'))[0]!;
  const folder = entry.id.startsWith('pattern:') ? 'patterns' : 'components';
  const index = JSON.parse(await readFile(path.join(privateResources, folder, 'index.json'), 'utf8'));
  const metadata = index.find((item: { id: string }) => item.id === entry.id);
  const document = path.join(privateResources, folder, metadata.document);
  await writeFile(document, 'tampered');
  await assert.rejects(
    referenceSelect({ project: ctx.root, request: 'metric card', limit: 1 }, undefined, unavailable),
    /checksum/,
  );
  const manifestFile = path.join(privateResources, folder, 'manifest.json');
  const manifest = JSON.parse(await readFile(manifestFile, 'utf8'));
  manifest.indexSha256 = hash('tampered');
  await writeJson(manifestFile, manifest);
  await assert.rejects(
    referenceSelect({ project: ctx.root, request: 'metric card', limit: 1 }, undefined, unavailable),
    /hashes disagree/,
  );
});

test('26.2 candidates include the components a request names, not only large regions', async () => {
  const ids = (
    await referenceCandidates(
      'dashboard with metric cards and a line chart; interactive report; modal form with a select list and a switch item; button with a PL/SQL process; navigation menu list entries; breadcrumbs',
      '26.2',
    )
  ).map((candidate) => candidate.id.replace('oracle:26.2:inventory/app/', ''));
  for (const id of [
    'page/page-item/plugin-variants/switch/switch',
    'page/page-item/plugin-variants/select-list/select-list',
    'page/process/plugin-variants/execute-code/execute-code',
    'page/button/button',
    'list/entry/entry',
    'breadcrumb/entry/entry',
  ])
    assert.ok(ids.includes(id), id);
});

test('results without summary text (they carry an example) still fit an exceeded budget', () => {
  const results = [
    { id: 'a', example: { text: 'x'.repeat(4000) } },
    { id: 'b', text: 'y'.repeat(2000), example: { text: 'z'.repeat(4000) } },
    { id: 'c', skeleton: 'entry <name> (\n)' },
  ] as unknown as Parameters<typeof fitResults>[0];
  const size = (page: typeof results) => JSON.stringify(page).length;
  assert.doesNotThrow(() => fitResults(results, 1000, size));
  assert.ok((results[1] as { text: string }).text.length <= 300);
});
test('exact ID reads verify namespace, profile, dependencies and bytes without invoking Decisions', async (t) => {
  const ctx = await setup(t);
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    throw new Error('unexpected selector request');
  };
  t.after(() => {
    globalThis.fetch = original;
  });
  const input = {
    project: ctx.root,
    mode: 'read',
    corpus: 'components',
    id: 'component:catalog',
    profile: '26.1',
    limit: 25,
  };
  const first = await dispatch('reference', input);
  assert.equal(first.ok, true, JSON.stringify(first.diagnostics));
  const item = first.data as {
    selectionPath: string;
    remoteCalls: number;
    truncated: boolean;
    nextOffset: number;
    sha256: string;
    requires: string[];
    profile: string;
  };
  assert.equal(item.selectionPath, 'exact-id');
  assert.equal(item.remoteCalls, 0);
  assert.equal(item.profile, '26.1');
  assert.equal(item.truncated, true);
  assert.equal(item.nextOffset, 25);
  assert.match(item.sha256, /^[a-f0-9]{64}$/u);
  assert.ok(Array.isArray(item.requires));
  for (const mismatch of [
    { id: 'component:missing' },
    { corpus: 'patterns' },
    { version: '26.2' },
    { profile: 'unsupported' },
  ])
    assert.equal((await dispatch('reference', { ...input, ...mismatch })).ok, false);
  const block = { ...input, corpus: 'blocks', id: 'block:crud/report-dialog@1.1.0' };
  assert.equal((await dispatch('reference', block)).ok, false);
  assert.equal((await dispatch('reference', { ...block, profile: '26.2' })).ok, true);
  const example = { ...input, corpus: 'blueprints', id: 'blueprint:crm@1.0.0' };
  assert.equal((await dispatch('reference', example)).ok, true);
  assert.equal(calls, 0);
});
