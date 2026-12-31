import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { link, writeFile } from 'node:fs/promises';
import { answering, jevProject, response, shot, testKey, type Payload } from '../fixtures/jev.ts';
import { jevSettings, openAiKeyEnv, projectSchema } from '../../packages/core/src/config.ts';
import { componentKeys, contractId } from '../../packages/core/src/jev/catalog.ts';
import { callJev, jevModel, jevListPrice } from '../../packages/core/src/jev/client.ts';
import { readReview, verifyComponent } from '../../packages/core/src/jev/select.ts';
import { reviewedScreenshot } from '../../packages/core/src/jev/screenshot.ts';
import { referenceSelect } from '../../packages/core/src/reference-selection.ts';
import { schemas } from '../../packages/core/src/operations.ts';

test('Jev price estimate includes input only, using the published UTC boundary', () => {
  assert.deepEqual(jevListPrice(1000000, Date.UTC(2027, 0, 1) - 1), {
    inputUsdPerMillion: 0.021,
    estimatedCostUsd: 0.021,
  });
  assert.deepEqual(jevListPrice(1000000, Date.UTC(2027, 0, 1)), {
    inputUsdPerMillion: 0.042,
    estimatedCostUsd: 0.042,
  });
  assert.equal(jevListPrice(4708, Date.UTC(2026, 11, 30)).estimatedCostUsd, 0.000098868);
});

test('TypeSafe uses project consent, separate image consent, one endpoint and a reserved key', async (t) => {
  const { ctx, project, settings, save } = await jevProject(t);
  const defaults = jevSettings.parse({ provider: 'typesafe' });
  assert.equal(defaults.enabled, false);
  assert.equal(defaults.allowScreenshots, false);
  assert.equal(openAiKeyEnv.safeParse('typesafe_api_key').success, false);
  for (const decisionApi of [
    { ...settings, apiKeyEnv: 'OPENAI_API_KEY' },
    { ...settings, endpoint: 'https://example.invalid' },
    { ...settings, key: 'literal' },
    { enabled: true, allowScreenshots: true },
    { enabled: true, apiKeyEnv: 'TYPESAFE_API_KEY' },
  ])
    assert.equal(projectSchema.safeParse({ ...ctx.config, decisionApi }).success, false);
  let count = 0;
  const noCall = answering({}, () => count++);
  const input = { project, request: 'Tune', limit: 1, screenshot: 'review.png' };
  await assert.rejects(referenceSelect(input, undefined, noCall), { code: 'JEV_SCREENSHOT_DISABLED' });
  ctx.config.toolchain.profile = '26.1';
  await save();
  await assert.rejects(referenceSelect(input, undefined, noCall), { code: 'INVALID_INPUT' });
  ctx.config.toolchain.profile = '26.2';
  ctx.config.decisionApi = defaults;
  await save();
  await assert.rejects(referenceSelect({ ...input, component: 'chart' }, undefined, noCall), {
    code: 'INVALID_INPUT',
  });
  assert.equal(count, 0);
  assert.equal(schemas['docs.select'].safeParse({ ...input, screenshot: '../a.png' }).success, false);
  assert.equal(
    schemas['project.scaffold'].safeParse({ project, specFile: 'a.json', designFile: 'b.json' }).success,
    true,
  );
  const spec = { project, specFile: 'a.json' };
  const design = { version: 1, targets: [{ page: 1, target: 'region:orders', request: 'Use bars' }] };
  const operation = schemas['project.scaffold'];
  assert(operation.safeParse({ ...spec, design }).success);
  assert(!operation.safeParse({ ...spec, design, designFile: 'b.json' }).success);
  for (const rejected of ['b.json', null, {}, { ...design, extra: true }])
    assert(!operation.safeParse({ ...spec, design: rejected }).success);
});

test('each supported component resolves to a pinned, locally reviewed Oracle contract', async (t) => {
  await jevProject(t);
  assert.equal(new Set(componentKeys.map(contractId)).size, 21);
  for (const key of componentKeys) assert.equal((await verifyComponent(key, '26.2')).id, contractId(key));
});

test('one text call selects several components, settings and provider usage with no project context', async (t) => {
  const { project } = await jevProject(t);
  const calls: { payload: Payload; options: RequestInit; url: string }[] = [];
  const request = 'Show a line and three cards in a row';
  const fetcher = answering(
    {
      primary: 'chart',
      needs_cards: 'include',
      needs_button: 'absent',
      set_chartType: 'line',
      set_gridColumns: 'n3',
    },
    (payload, options, url) => calls.push({ payload, options, url }),
  );
  const r = await referenceSelect({ project, request, limit: 8 }, undefined, fetcher);
  assert.equal(calls.length, 1);
  const { payload, options, url } = calls[0]!;
  assert.equal(url, 'https://api.typesafe.ai/v1/systemone');
  assert.equal(options.redirect, 'error');
  assert.equal(options.method, 'POST');
  assert.deepEqual(options.headers, {
    'Content-Type': 'application/json',
    Authorization: 'Bearer ' + testKey,
  });
  assert.equal(payload.model, 'jev-1.16.0');
  assert.deepEqual(payload.state, { request });
  assert.equal(payload.assets, undefined);
  assert.doesNotMatch(
    JSON.stringify(payload),
    /synthetic-key-for-unit-tests|FIXTURE|apexrest-test-|toolchain\.json/,
  );
  assert.deepEqual(
    r.results.map((v) => [v.component, v.settings]),
    [
      ['chart', { chartType: 'line' }],
      ['cards', { gridColumns: 3 }],
    ],
  );
  assert.equal(r.selection.method, 'typesafe-jev');
  assert.deepEqual(r.selection.usage, { input_tokens: 100, output_tokens: 20, total_tokens: 120 });
  assert(!JSON.stringify(r).includes(request));
  assert(!JSON.stringify(r).includes(testKey));
});

test('compound requests separate shared properties and survive an uncertain main classification', async (t) => {
  const { project } = await jevProject(t);
  const input = {
    project,
    request:
      'A regular field 48 characters wide, a number field of width 12, an all-day calendar and a date-and-time picker.',
    limit: 8,
  };
  const decisions = await referenceSelect(input, undefined, async (_url, init) => {
    const body = JSON.parse(String(init?.body));
    const answer = response(body, {
      primary: 'none',
      needs_textField: 'include',
      needs_numberField: 'include',
      needs_calendar: 'include',
      needs_datePicker: 'include',
      needs_button: 'include',
      needs_cards: 'include',
      set_textField_width: 'n48',
      set_numberField_width: 'n12',
      set_calendar_showTime: 'dateOnly',
      set_datePicker_showTime: 'timed',
    });
    answer.answers.needs_button!.probabilities = { include: 0.94, absent: 0.06 };
    answer.answers.needs_cards!.confidence = 0.1;
    return Response.json(answer);
  });
  assert.equal(decisions.selection.method, 'typesafe-jev');
  assert.deepEqual(Object.fromEntries(decisions.results.map((x) => [x.component, x.settings])), {
    textField: { width: 48 },
    numberField: { width: 12 },
    calendar: { showTime: false },
    datePicker: { showTime: true },
  });
  const capped = await referenceSelect(
    { ...input, limit: 2 },
    undefined,
    answering({
      primary: 'none',
      needs_textField: 'include',
      needs_numberField: 'include',
      needs_datePicker: 'include',
    }),
  );
  assert.equal(capped.results.length, 2);
});

test('fixed selection asks only relevant parameters and does not invent a catalog fallback', async (t) => {
  const { project } = await jevProject(t);
  const input = {
    project,
    request: 'Use ten lines and leave the width as is',
    component: contractId('textarea'),
    limit: 16,
  };
  let asked: string[] = [];
  const r = await referenceSelect(
    input,
    undefined,
    answering({ set_height: 'n10' }, (p) => {
      asked = Object.keys(p.questions);
    }),
  );
  assert.deepEqual(asked, ['set_height', 'set_width']);
  assert.deepEqual(r.results[0]?.settings, { height: 10 });
  const keep = await referenceSelect(input, undefined, answering({}));
  assert.deepEqual(keep.results[0]?.settings, {});
  const missing = await referenceSelect(
    input,
    undefined,
    async () => new Response('sensitive provider text', { status: 503 }),
  );
  assert.deepEqual(missing.results, []);
  assert.equal(missing.selection.fallbackReason, 'http_error');
  assert(!JSON.stringify(missing).includes('sensitive'));
  delete process.env.TYPESAFE_API_KEY;
  const local = await referenceSelect(
    { project, request: 'interactive report', limit: 1 },
    undefined,
    answering({}),
  );
  assert.equal(local.selection.fallbackReason, 'missing_key');
  assert.equal(local.selection.method, 'local');
  assert(local.results.length > 0);
  for (const component of ['selectList', '__proto__', 'oracle:26.1:button'])
    await assert.rejects(referenceSelect({ ...input, component }, undefined, answering({})), {
      code: 'INVALID_INPUT',
    });
});

test('exact requested integers extend the allowed range of presets without accepting rounded or out-of-range values', async (t) => {
  const { project } = await jevProject(t);
  const edit = {
    project,
    request: 'Show 7 visible lines with a width of 37 characters.',
    limit: 1,
    component: 'textarea',
  };
  const r = await referenceSelect(edit, undefined, answering({ set_height: 'n7', set_width: 'n37' }));
  assert.deepEqual(r.results[0]?.settings, { height: 7, width: 37 });
  const disallowed = await referenceSelect(
    { ...edit, request: 'Make it 23 lines tall' },
    undefined,
    answering({ set_height: 'n23' }),
  );
  assert.equal(disallowed.selection.fallbackReason, 'invalid_response');
  const table = { ...edit, component: 'classicReport', request: 'Change the page size to 11 rows.' };
  const rounded = await referenceSelect(table, undefined, answering({ set_rowsPerPage: 'n10' }));
  assert.equal(rounded.selection.fallbackReason, 'invalid_response');
  const exact = await referenceSelect(table, undefined, answering({ set_rowsPerPage: 'n11' }));
  assert.deepEqual(exact.results[0]?.settings, { rowsPerPage: 11 });
});

test('read-only selection preserves relative operations separately from explicit totals', async (t) => {
  const { project } = await jevProject(t);
  const input = {
    project,
    request: 'Додай два рядки і встанови ширину 37 символів.',
    limit: 1,
    component: 'textarea',
  };
  const hit = await referenceSelect(
    input,
    undefined,
    answering({ set_axes: 'both', set_height: 'add2', set_width: 'n37' }),
  );
  assert.deepEqual(hit.results[0]?.settings, { width: 37 });
  assert.deepEqual(hit.results[0]?.adjustments, { height: { operation: 'add', amount: 2 } });
  const fake = await referenceSelect(input, undefined, answering({ set_height: 'add5' }));
  assert.equal(fake.selection.fallbackReason, 'invalid_response');
  const absolute = await referenceSelect(
    { ...input, request: 'Set the height to 2 lines.' },
    undefined,
    answering({ set_height: 'add2' }),
  );
  assert.equal(absolute.selection.fallbackReason, 'invalid_response');
});

test('screen review requires stronger evidence for secondary controls and estimated field dimensions', () => {
  const review = readReview(
    {
      observed: { value: 'textarea', probability: 0.9 },
      seen_width: { value: 'n30', probability: 0.75 },
      seen_height: { value: 'n8', probability: 0.99 },
      visible_textarea: { value: 'yes', probability: 0.91 },
      visible_datePicker: { value: 'yes', probability: 0.98 },
      visible_displayOnly: { value: 'yes', probability: 0.94 },
    },
    '',
    { component: 'textarea', probability: 1, settings: { width: 45, height: 8 }, probabilities: {} },
    5,
  );
  assert.deepEqual(
    review.visible?.map((v) => v.component),
    ['datePicker', 'textarea'],
  );
  assert.deepEqual(review.observed?.settings, { height: 8 });
  assert.deepEqual(
    review.checks.map((c) => c.status),
    ['verify', 'match'],
  );
});

test('a whole screen distinguishes visible controls from requested changes and caps each independently', async (t) => {
  const { project } = await jevProject(t, true);
  await writeFile(path.join(project, 'private-page.png'), shot());
  const payloads: Payload[] = [];
  const r = await referenceSelect(
    { project, request: 'Replace with cards', limit: 2, screenshot: 'private-page.png' },
    undefined,
    answering(
      {
        primary: 'cards',
        observed: 'classicReport',
        issue: 'keep',
        visible_classicReport: 0.99,
        visible_button: 1,
        visible_textField: 0.95,
        visible_map: 0.94,
      },
      (p) => payloads.push(p),
    ),
  );
  assert.equal(payloads.length, 1);
  assert.equal(r.results.length, 1);
  assert.equal(r.results[0]!.component, 'cards');
  assert.deepEqual(
    r.review?.visible?.map((x) => x.component),
    ['button', 'classicReport'],
  );
  assert(!payloads[0]!.questions.visible_button!.instructions.includes('Replace with cards'));
});

test('review reports differences, uncertain controls and advice while omitting metadata and local paths', async (t) => {
  const { project } = await jevProject(t, true);
  await writeFile(path.join(project, 'private-name.png'), shot());
  const calls: Payload[] = [];
  const options: RequestInit[] = [];
  const request = 'Use a donut instead';
  const input = { project, request, limit: 1, screenshot: 'private-name.png' };
  const r = await referenceSelect(
    input,
    undefined,
    answering(
      {
        primary: 'chart',
        set_chartType: 'donut',
        observed: 'chart',
        seen_chartType: 'bar',
        issue: 'clipped',
      },
      (p, o) => {
        calls.push(p);
        options.push(o);
      },
    ),
  );
  assert.equal(calls.length, 1);
  const body = calls[0]!;
  assert.equal(new Headers(options[0]!.headers).get('TypeSafe-Danger-Zone-Images'), 'true');
  assert.deepEqual(Object.keys(body.state), ['screenshot']);
  assert.match(body.state.screenshot!, /^[a-f0-9-]{36}$/u);
  const asset = body.assets![body.state.screenshot!]!;
  const parts = options[0]!.body as FormData;
  assert.deepEqual([...parts.keys()], ['request', 'image1']);
  const file = parts.get(asset.part) as File;
  assert.equal(file.type, 'image/png');
  assert.equal(file.name, 'image1.png');
  const clean = Buffer.from(await file.arrayBuffer());
  assert(!clean.includes('hidden-metadata'));
  assert.doesNotMatch(JSON.stringify(body), /private-name|apexrest-test-/);
  assert(!body.questions.observed!.instructions.includes(request));
  assert(body.questions.primary!.instructions.includes(request));
  assert.equal(r.review?.observed?.component, 'chart');
  assert.deepEqual(r.review?.checks, [
    { property: 'chartType', desired: 'donut', observed: 'bar', status: 'different' },
  ]);
  assert.equal(r.review?.focus?.right, 0.9);
  assert.match(r.review!.advice!, /width/);
  assert(!JSON.stringify(r).includes(clean.toString('base64')));
  const unknown = await referenceSelect(
    { ...input, component: 'textarea' },
    undefined,
    answering({ set_height: 'n6', observed: 'textarea', issue: 'empty' }),
  );
  assert.equal(unknown.review?.checks[0]?.status, 'verify');
  assert.equal(unknown.review?.issue, 'uncertain');
  const none = await referenceSelect(input, undefined, answering({ primary: 'none', observed: 'none' }));
  assert.deepEqual(none.results, []);
  assert.equal(none.review?.observed, null);
  assert.equal(none.selection.fallbackReason, 'no_confident_match');
});

test('image guard rejects URLs, non-images, invalid dimensions, corrupt content, links and batches beyond the pixel cap', async (t) => {
  const { project, ctx, settings } = await jevProject(t, true);
  const file = path.join(project, 'bad.png');
  for (const name of [
    'https://example.invalid/test.png',
    '../bad.jpg',
    'bad.svg',
    'C:\\test.png',
    'bad.png:meta',
    './bad.png',
  ])
    await assert.rejects(reviewedScreenshot(project, name), { code: 'JEV_SCREENSHOT_INVALID' });
  const broken = shot();
  broken[45] = broken[45]! ^ 1;
  for (const data of [
    shot(279, 500),
    shot(300, 1569),
    shot().subarray(0, -1),
    broken,
    Buffer.alloc(64),
    Buffer.concat([shot(), Buffer.from('payload')]),
  ]) {
    await writeFile(file, data);
    await assert.rejects(reviewedScreenshot(project, 'bad.png'), { code: 'JEV_SCREENSHOT_INVALID' });
  }
  await writeFile(path.join(project, 'bad.jpg'), shot());
  await assert.rejects(reviewedScreenshot(project, 'bad.jpg'), { code: 'JEV_SCREENSHOT_INVALID' });
  await writeFile(file, shot(1568, 1568));
  let calls = 0;
  const multi = await callJev(
    ctx,
    settings,
    {
      state: {},
      questions: { a: { type: 'noul', instructions: 'Question' } },
      screenshots: { a: 'bad.png', b: 'bad.png' },
    },
    undefined,
    answering({}, (p) => {
      assert.equal(p.state.a, p.state.b);
      assert.equal(Object.keys(p.assets!).length, 1);
    }),
  );
  assert(multi.answers);
  for (const name of ['b.png', 'c.png', 'd.png']) await writeFile(path.join(project, name), shot(1568, 1568));
  const batch = {
    state: {},
    questions: { a: { type: 'noul' as const, instructions: 'Question' } },
    screenshots: { a: 'bad.png', b: 'b.png', c: 'c.png', d: 'd.png' },
  };
  await assert.rejects(
    callJev(
      ctx,
      settings,
      batch,
      undefined,
      answering({}, () => calls++),
    ),
    { code: 'JEV_SCREENSHOT_INVALID' },
  );
  assert.equal(calls, 0);
  await link(file, path.join(project, 'linked.png'));
  await assert.rejects(reviewedScreenshot(project, 'linked.png'), { code: 'JEV_SCREENSHOT_INVALID' });
});

test('reject malformed results and preserve only trustworthy counters. Bound time, bytes and cancellations', async (t) => {
  const { ctx, settings } = await jevProject(t);
  const input = {
    state: {},
    questions: { p: { type: 'choice' as const, instructions: 'Compare', criteria: { a: 'A', b: 'B' } } },
  };
  const base = response({ ...input, model: jevModel }, { p: 'a' });
  const a = base.answers.p!;
  for (const answers of [
    {},
    { p: a, extra: a },
    { p: { ...a, choice: 'hallucinated' } },
    { p: { ...a, probabilities: { a: 1 } } },
    { p: { ...a, probabilities: { a: 0.2, b: 0.8 } } },
    { p: { ...a, probabilities: { a: 0.9, b: 0.9 } } },
    { p: { ...a, confidence: 1.1 } },
  ]) {
    const r = await callJev(ctx, settings, input, undefined, async () => Response.json({ ...base, answers }));
    assert.equal(r.selection.fallbackReason, 'invalid_response');
    assert.equal(r.selection.usage?.total_tokens, 120);
    assert.equal(r.answers, undefined);
  }
  const attempt = async (fetcher: typeof fetch) =>
    (await callJev(ctx, settings, input, undefined, fetcher)).selection.fallbackReason;
  assert.equal(await attempt(async () => Response.json({ ...base, model: 'other' })), 'invalid_response');
  assert.equal(await attempt(async () => new Response('x'.repeat(65537))), 'invalid_response');
  assert.equal(
    await attempt(async () => {
      throw Error('key redacted');
    }),
    'network_error',
  );
  assert.equal(
    await attempt(
      async (_, opts) =>
        new Promise((_, reject) => {
          const timer = setTimeout(() => reject(Error('missing timeout')), 1200);
          opts!.signal!.addEventListener('abort', () => {
            clearTimeout(timer);
            reject(Error('deadline'));
          });
        }),
    ),
    'timeout',
  );
  const cancel = new AbortController();
  await assert.rejects(
    callJev(ctx, settings, input, cancel.signal, async () => {
      cancel.abort();
      return Response.json(base);
    }),
    { code: 'CANCELLED' },
  );
  await assert.rejects(callJev(ctx, settings, input, cancel.signal, answering({})), { code: 'CANCELLED' });
});
