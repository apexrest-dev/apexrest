import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { answering, jevProject, response, shot, testKey, type Payload } from '../fixtures/jev.ts';
import { apexSnapshot, inventory, writeJson } from '../../packages/core/src/fs.ts';
import { prepareScaffold, scaffold, scaffoldSchema } from '../../packages/core/src/scaffold.ts';
import { designSchema } from '../../packages/core/src/jev/schema.ts';
import { failure } from '../../packages/core/src/result.ts';

async function setup(t: TestContext) {
  const base = await jevProject(t, true);
  const { ctx, project } = base;
  const sql = 'select product, quantity from confidential_binding';
  const columns = [
    { name: 'PRODUCT', heading: 'Product', dataType: 'varchar2' },
    { name: 'QUANTITY', heading: 'Amount', dataType: 'number' },
  ];
  const region = { id: 'sales', name: 'Private region', type: 'classicReport', sql, columns };
  const item = {
    name: 'P11_NOTE',
    type: 'textarea',
    region: 'note',
    label: 'Private note',
    width: 40,
    height: 6,
  };
  const page = {
    id: 11,
    name: 'Private page',
    regions: [region, { id: 'note', type: 'staticContent', name: 'Notes' }],
    items: [item],
  };
  const chart = {
    page: 11,
    target: 'region:sales',
    request: 'Show a trend line',
    allow: ['chart', 'classicReport'],
  };
  const field = { page: 11, target: 'item:P11_NOTE', request: 'Increase height to ten lines' };
  const spec = (p: unknown) => writeJson(path.join(project, 'spec.json'), { pages: [p] });
  const targets = (...targets: unknown[]) =>
    writeJson(path.join(project, 'design.json'), { version: 1, targets });
  await spec(page);
  await targets(chart, field);
  const apply = (fetcher: typeof fetch, source = 'spec.json') =>
    scaffold(ctx, source, undefined, 'design.json', undefined, fetcher);
  return { ...base, chart, field, page, sql, region, targets, spec, apply };
}
const picks = { task2_axes: 'height', task1_view: 'chart', task1_chartType: 'line', task2_height: 'n10' };

test('paid failures return validated usage without leaking the request or inventing a charge', async (t) => {
  const { apply, project, root } = await setup(t);
  const before = await inventory(root);
  const result = async (fetcher: typeof fetch) => {
    const error = await apply(fetcher).then(
      () => assert.fail('expected no write'),
      (error: unknown) => error,
    );
    const reply = failure('project.scaffold', error);
    assert(!reply.ok);
    assert.doesNotMatch(
      JSON.stringify(reply),
      /confidential_binding|synthetic-key-for-unit-tests|Show a trend|P11_NOTE|private-feedback|Bearer|questions"/u,
    );
    return reply.data as Record<string, unknown>;
  };
  const uncertain = await result(answering({ ...picks, task2_height: 'keep' }));
  assert.equal(uncertain.task, 'task2');
  assert.equal(uncertain.jevInputTokens, 100);
  assert.equal(uncertain.jevOutputTokens, 20);
  assert.equal(uncertain.jevStatus, 200);
  assert.equal(typeof uncertain.estimatedCostUsd, 'number');
  const invalid = await result(answering({ ...picks, task1_view: 'private-feedback' }));
  assert.equal(invalid.jevReason, 'invalid_response');
  assert.equal(invalid.jevInputTokens, 100);
  const unavailable = await result(async () => new Response('private-feedback', { status: 503 }));
  assert.equal(unavailable.jevReason, 'http_error');
  assert.equal(unavailable.jevStatus, 503);
  assert(!('estimatedCostUsd' in unavailable || 'jevInputTokens' in unavailable));
  const drift = await result(answering(picks, () => writeJson(path.join(project, 'design.json'), {})));
  assert.equal(drift.jevInputTokens, 100);
  assert.deepEqual(await inventory(root), before);
});

test('inline refinements bind the last render and reject stale edits before any paid call', async (t) => {
  const { ctx, apply, root, project, field } = await setup(t);
  const first = await apply(answering(picks));
  const design = designSchema.parse({
    version: 1,
    expectedRevision: first.sourceDigest,
    targets: [{ ...field, request: 'Add two more lines' }],
  });
  let calls = 0;
  const seen: Payload[] = [];
  const fetcher = answering({ task1_axes: 'height', task1_height: 'add2' }, (payload) => {
    calls++;
    seen.push(payload);
  });
  const edit = () => scaffold(ctx, first.appliedSpec!, undefined, design, undefined, fetcher);
  const next = await edit();
  assert.equal(next.choices?.[0]?.settings.height, 12);
  assert.notEqual(next.sourceDigest, first.sourceDigest);
  assert.equal(JSON.stringify(seen).includes(first.sourceDigest), false);
  assert.doesNotMatch(JSON.stringify(seen), /P11_NOTE|confidential_binding|appliedSpec|expectedRevision/);
  const before = await inventory(root);
  await assert.rejects(edit(), { code: 'SOURCE_DRIFT' });
  await writeJson(path.join(project, 'design.json'), design);
  await assert.rejects(apply(fetcher, first.appliedSpec), { code: 'SOURCE_DRIFT' });
  assert.equal(calls, 1);
  assert.deepEqual(await inventory(root), before);
});

test('inline controls accept only bounded JSON designs, never a filename or provider override', async (t) => {
  const { ctx, field } = await setup(t);
  const data = { version: 1, targets: [field] };
  for (const extra of [
    { expectedRevision: 'old' },
    { provider: 'other' },
    { request: 'task' },
    { sql: 'unauthorized' },
  ])
    assert(!designSchema.safeParse({ ...data, ...extra }).success);
  const oversized = designSchema.parse({
    version: 1,
    targets: Array.from({ length: 10 }, (_, i) => ({ ...field, page: i + 1, request: '\u0002'.repeat(800) })),
  });
  let calls = 0;
  await assert.rejects(
    scaffold(
      ctx,
      'spec.json',
      undefined,
      oversized,
      undefined,
      answering({}, () => calls++),
    ),
    { code: 'INVALID_INPUT', message: /32 KiB/ },
  );
  assert.equal(calls, 0);
});

test('preparation rejects a changed application snapshot and a project that withdrew its approval', async (t) => {
  const { root, ctx, page, settings, save, apply } = await setup(t);
  const previous = await apexSnapshot(root);
  await writeFile(path.join(root, 'new.apx'), '// concurrent user edit');
  await assert.rejects(prepareScaffold(ctx, scaffoldSchema.parse({ pages: [page] }), undefined, previous), {
    code: 'SOURCE_DRIFT',
  });
  const before = await inventory(root);
  await assert.rejects(
    apply(
      answering(picks, async () => {
        settings.allowScreenshots = false;
        await save();
      }),
    ),
    { code: 'SOURCE_DRIFT' },
  );
  assert.deepEqual(await inventory(root), before);
});

test('one Jev batch binds a view and tunes a different control. Reusing the exact spec needs no new view lookup', async (t) => {
  const { apply, project, sql, targets, root } = await setup(t);
  const calls: Payload[] = [];
  const first = await apply(answering(picks, (p) => calls.push(p)));
  assert.equal(calls.length, 1);
  assert.doesNotMatch(
    JSON.stringify(calls[0]),
    /Private|confidential_binding|PRODUCT|P11_NOTE|region:sales|toolchain|apexrest-test/,
  );
  assert.equal(first.selection?.method, 'typesafe-jev');
  assert.equal(first.selection?.questionCount, 6);
  assert.deepEqual(
    first.choices?.map((c) => c.settings),
    [{ chartType: 'line' }, { height: 10 }],
  );
  assert.equal(first.compilerValidation, 'required-by-ship');
  assert.equal(first.manifest.status, 'written');
  const staged = async (file: string) =>
    JSON.parse(await readFile(path.join(project, file), 'utf8')).pages[0];
  const page = await staged(first.appliedSpec!);
  assert.equal(page.regions[0].series[0].sql, sql);
  assert.equal(page.regions[0].series[0].valueColumn, 'QUANTITY');
  assert.equal(page.items[0].width, 40);
  assert.equal(page.items[0].height, 10);
  const filename = first.files.find((name) => name.startsWith('pages/p00011-'));
  assert.match(
    await readFile(path.join(root, filename!), 'utf8'),
    /template: @\/optional-above[\s\S]+height: 10[\s\S]+width: 40/,
  );
  assert.equal((await staged('spec.json')).regions[0].type, 'classicReport');
  assert(!JSON.stringify(first).includes(testKey));
  assert(!JSON.stringify(first).includes('confidential_binding'));
  await targets({ page: 11, target: 'region:sales', request: 'Switch to bars' });
  const next = await apply(
    answering({ task1_chartType: 'bar' }, (p) => calls.push(p)),
    first.appliedSpec,
  );
  assert.deepEqual(Object.keys(calls[1]!.questions), ['task1_chartType']);
  const edited = await staged(next.appliedSpec!);
  assert.equal(edited.regions[0].chartType, 'bar');
  assert.equal(edited.regions[0].series[0].sql, sql);
  assert.deepEqual(edited.items, page.items);
  assert.deepEqual(next.manifest.affectedPages, ['11']);
});

test('a visual edit separates chart intent from observation and reports uncertain scores without writing', async (t) => {
  const { apply, project, root, targets } = await setup(t);
  const first = await apply(answering(picks));
  const before = await inventory(root);
  const request = 'Use vertical bars instead of a line.';
  await writeFile(path.join(project, 'sales.png'), shot());
  await targets({ page: 11, target: 'region:sales', request, screenshot: 'sales.png' });
  const decisions = {
    task1_chartType: 'bar',
    task1_observed: 'chart',
    task1_seen_chartType: 'line',
    task1_issue: 'keep',
  };
  const weak: typeof fetch = async (url, init) => {
    const data = (await (await answering(decisions)(url, init)).json()) as ReturnType<typeof response>;
    data.answers.task1_chartType!.confidence = 0.49;
    return Response.json(data);
  };
  await assert.rejects(apply(weak, first.appliedSpec), (fault: unknown) => {
    const result = failure('project.scaffold', fault);
    assert(!result.ok);
    const facts = result.data as Record<string, unknown>;
    assert.equal(facts.jevParameter, 'chartType');
    assert.equal(facts.jevConfidence, 0.49);
    assert.equal(facts.jevProbability, 1);
    assert.equal(facts.jevInputTokens, 100);
    assert.doesNotMatch(JSON.stringify(result), /Use vertical bars|sales\.png|confidential_binding/u);
    return true;
  });
  assert.deepEqual(await inventory(root), before);
  const edited = await apply(
    answering(decisions, ({ questions }) => {
      const desired = questions.task1_chartType!.instructions;
      assert(desired.includes(request));
      assert.match(desired, /Ignore every image/);
      assert(!questions.task1_seen_chartType!.instructions.includes(request));
      assert.match(questions.task1_seen_chartType!.instructions, /screen1/);
    }),
    first.appliedSpec,
  );
  assert.equal(edited.choices?.[0]?.settings.chartType, 'bar');
  assert.equal(edited.choices?.[0]?.review?.observed?.settings.chartType, 'line');
});

test('a visual switch reuses exact local data bindings and preserves other edits across view families', async (t) => {
  const { apply, project, sql, chart, field, page, region, spec, targets, root } = await setup(t);
  const first = await apply(answering(picks));
  await writeFile(path.join(project, 'screen.png'), shot());
  const choose = (request: string, allow: string[]) =>
    writeJson(path.join(project, 'design.json'), {
      version: 1,
      bindingsFile: 'spec.json',
      targets: [{ ...chart, request, allow, screenshot: 'screen.png' }],
    });
  const read = async (file: string) => JSON.parse(await readFile(path.join(project, file), 'utf8')).pages[0];
  const current = await read(first.appliedSpec!);
  await choose('Replace the graph with three cards per row.', ['chart', 'cards']);
  const answer = {
    task1_observed: 'chart',
    task1_issue: 'keep',
    task1_view: 'cards',
    task1_gridColumns: 'n3',
  };
  const before = await inventory(root);
  let calls = 0;
  const ask = answering(answer, (p) => {
    calls++;
    assert.doesNotMatch(JSON.stringify(p), /confidential_binding|PRODUCT|P11_NOTE|spec\.json|Private/);
  });
  const source = current.regions[0];
  for (const patch of [
    { xTitle: 'Explicit axis' },
    { authorizationScheme: 'admin' },
    { series: [{ ...source.series[0], link: { page: 11 } }] },
    { series: [{ ...source.series[0], itemsToSubmit: [field.target.slice(5)] }] },
    { series: [{ ...source.series[0], sql: 'select other, source from elsewhere' }] },
  ]) {
    await writeJson(path.join(project, 'modified.json'), {
      pages: [{ ...current, regions: [{ ...source, ...patch }, current.regions[1]] }],
    });
    await assert.rejects(apply(ask, 'modified.json'), { code: 'INVALID_INPUT' });
  }
  await spec({
    ...page,
    regions: [{ ...region, sql: 'select amount, name from elsewhere' }, page.regions[1]],
  });
  await assert.rejects(apply(ask, first.appliedSpec), { code: 'INVALID_INPUT' });
  assert.equal(calls, 0);
  await spec(page);
  await assert.rejects(
    apply(
      answering(answer, () => spec({ ...page, name: 'Changed' })),
      first.appliedSpec,
    ),
    { code: 'SOURCE_DRIFT' },
  );
  assert.deepEqual(await inventory(root), before);
  await spec(page);
  const second = await apply(ask, first.appliedSpec);
  assert.equal(calls, 1);
  const cards = await read(second.appliedSpec!);
  assert.equal(cards.regions[0].sql, sql);
  assert.equal(cards.regions[0].type, 'cards');
  assert.equal(cards.regions[0].gridColumns, 3);
  assert.deepEqual(cards.items, current.items);
  assert.equal(second.choices?.[0]?.review?.sameComponent, false);
  assert(Object.hasOwn(second.manifest.readSet, 'spec.json'));
  await choose('Use a data table with filtering and 17 rows per page.', [
    'interactiveReport',
    'classicReport',
  ]);
  const third = await apply(
    answering({
      task1_observed: 'cards',
      task1_issue: 'keep',
      task1_view: 'interactiveReport',
      task1_rowsPerPage: 'n17',
    }),
    second.appliedSpec,
  );
  const restored = await read(third.appliedSpec!);
  assert.deepEqual(restored.regions[0], { ...region, type: 'interactiveReport', rowsPerPage: 17 });
  assert.deepEqual(restored.items, current.items);
  await choose('Keep the searchable interactive table.', ['classicReport', 'interactiveReport']);
  const fourth = await apply(
    answering({ task1_observed: 'interactiveReport', task1_issue: 'keep', task1_view: 'interactiveReport' }),
    third.appliedSpec,
  );
  assert.deepEqual(await read(fourth.appliedSpec!), restored);
  await targets(field);
  await writeJson(path.join(project, 'design.json'), {
    version: 1,
    bindingsFile: 'spec.json',
    targets: [field],
  });
  await assert.rejects(apply(ask, fourth.appliedSpec), { code: 'INVALID_INPUT' });
});

test('Jev can request changes relative to the exact local spec without receiving or guessing its values', async (t) => {
  const { field, page, targets, spec, apply, project } = await setup(t);
  page.items[0]!.width = 47;
  await spec(page);
  await targets({ ...field, request: 'Double the number of lines and make it 3 characters narrower.' });
  const first = await apply(
    answering({ task1_axes: 'both', task1_height: 'double', task1_width: 'subtract3' }, (p) => {
      assert.doesNotMatch(JSON.stringify(p), /47|P11_NOTE|Private note|confidential_binding/);
      assert.equal(Object.keys(p.questions).length, 3);
    }),
  );
  assert.deepEqual(first.choices?.[0]?.settings, { height: 12, width: 44 });
  assert.deepEqual(first.choices?.[0]?.adjustments, {
    height: { operation: 'double' },
    width: { operation: 'subtract', amount: 3 },
  });
  await targets({ ...field, request: 'Додай два рядки. Ширину не змінюй.' });
  const second = await apply(answering({ task1_axes: 'height', task1_height: 'add2' }), first.appliedSpec);
  const updated = JSON.parse(await readFile(path.join(project, second.appliedSpec!), 'utf8')).pages[0]
    .items[0];
  assert.equal(updated.height, 14);
  assert.equal(updated.width, 44);
  await targets({ ...field, request: 'Halve the visible line count.' });
  const third = await apply(answering({ task1_axes: 'height', task1_height: 'halve' }), second.appliedSpec);
  assert.deepEqual(third.choices?.[0]?.settings, { height: 7 });
});

test('a relative direction for one dimension cannot silently resize the other', async (t) => {
  const { field, page, spec, project, apply, root } = await setup(t);
  Object.assign(page.items[0]!, { height: 4, width: 45 });
  await spec(page);
  await writeFile(path.join(project, 'review.png'), shot());
  await writeJson(path.join(project, 'design.json'), {
    version: 1,
    request: 'Збільш удвічі кількість рядків у полі приміток, не змінюючи ширини.',
    targets: [{ page: field.page, target: field.target, subject: 'примітки', screenshot: 'review.png' }],
  });
  const before = await inventory(root);
  const edit = { task1_height: 'double', task1_width: 'double', task1_observed: 'textarea' };
  await assert.rejects(apply(answering({ ...edit, task1_axes: 'keep' })), { code: 'JEV_UNCERTAIN' });
  await assert.rejects(apply(answering({ ...edit, task1_axes: 'both', task1_width: 'keep' })), {
    code: 'JEV_UNCERTAIN',
  });
  await assert.rejects(
    apply(async (_url, init) => {
      const data = JSON.parse(await ((init!.body as FormData).get('request') as Blob).text());
      const r = response(data, { ...edit, task1_axes: 'height' });
      r.answers.task1_axes!.confidence = 0.1;
      return Response.json(r);
    }),
    { code: 'JEV_UNCERTAIN' },
  );
  assert.deepEqual(await inventory(root), before);
  const result = await apply(
    answering({ ...edit, task1_axes: 'height' }, (data) => {
      assert.match(data.questions.task1_axes!.instructions, /примітки/u);
      assert(!Object.hasOwn(data.questions, 'task1_seen_axes'));
    }),
  );
  assert.deepEqual(result.choices?.[0]?.settings, { height: 8 });
  assert.deepEqual(result.choices?.[0]?.adjustments, { height: { operation: 'double' } });
  const saved = JSON.parse(await readFile(path.join(project, result.appliedSpec!), 'utf8'));
  assert.equal(saved.pages[0].items[0].width, 45);
  assert.equal(saved.pages[0].items[0].height, 8);
});

test('a bound textarea dimension sends just one setting question and cannot update a sibling value', async (t) => {
  const { targets, chart, field, project, apply } = await setup(t);
  let calls = 0;
  for (const target of [
    { ...chart, dimension: 'height' },
    { ...field, dimension: 'sql' },
  ]) {
    await targets(target);
    await assert.rejects(apply(answering({}, () => calls++)), { code: 'INVALID_INPUT' });
  }
  assert.equal(calls, 0);
  await targets({ ...field, request: 'Double the width', dimension: 'width' });
  const result = await apply(
    answering({ task1_width: 'double' }, (data) => {
      calls++;
      assert.deepEqual(Object.keys(data.questions), ['task1_width']);
    }),
  );
  assert.equal(calls, 1);
  const saved = JSON.parse(await readFile(path.join(project, result.appliedSpec!), 'utf8'));
  assert.equal(saved.pages[0].items[0].height, 6);
  assert.equal(saved.pages[0].items[0].width, 80);
});

test('one Ukrainian edit can set opposite time options without leaking either date binding', async (t) => {
  const { page, spec, project, apply } = await setup(t);
  const request = 'Для відправки прибери час, для прибуття увімкни.';
  const names = ['P11_OUTBOUND', 'P11_INBOUND'];
  const subjects = ['відправка', 'прибуття'];
  await spec({
    ...page,
    items: names.map((name, i) => ({
      name,
      region: 'note',
      type: 'datePicker',
      label: 'Internal ' + i,
      showTime: i === 0,
    })),
  });
  await writeJson(path.join(project, 'design.json'), {
    version: 1,
    request,
    targets: names.map((name, i) => ({ page: 11, target: 'item:' + name, subject: subjects[i] })),
  });
  let calls = 0;
  const written = await apply(
    answering({ task1_showTime: 'dateOnly', task2_showTime: 'timed' }, (p) => {
      calls++;
      assert.doesNotMatch(JSON.stringify(p), /P11_|Internal|confidential_binding/);
      assert.equal(Object.keys(p.questions).length, 2);
      for (const [i, subject] of subjects.entries()) {
        const instruction = p.questions['task' + (i + 1) + '_showTime']!.instructions;
        assert(instruction.includes(request));
        assert(instruction.includes(JSON.stringify(subject)));
        assert(!instruction.includes(JSON.stringify(subjects[1 - i])));
      }
    }),
  );
  assert.equal(calls, 1);
  const result = JSON.parse(await readFile(path.join(project, written.appliedSpec!), 'utf8'));
  assert.deepEqual(
    result.pages[0].items.map((item: { showTime: boolean }) => item.showTime),
    [false, true],
  );
  await writeFile(path.join(project, 'schedule.png'), shot());
  const reverse = 'Увімкни час для відправки та прибери його для прибуття.';
  await writeJson(path.join(project, 'design.json'), {
    version: 1,
    request: reverse,
    expectedRevision: written.sourceDigest,
    targets: names.map((name, i) => ({
      page: 11,
      target: 'item:' + name,
      subject: subjects[i],
      screenshot: 'schedule.png',
      visualHint: i ? 'Bottom field' : 'Top field',
    })),
  });
  const edited = await apply(
    answering(
      {
        task1_showTime: 'timed',
        task2_showTime: 'dateOnly',
        task1_observed: 'datePicker',
        task2_observed: 'datePicker',
        task1_seen_showTime: 'dateOnly',
        task2_seen_showTime: 'timed',
        task1_issue: 'keep',
        task2_issue: 'keep',
      },
      (p) => {
        calls++;
        assert.equal(Object.keys(p.assets!).length, 1);
        for (const [i, subject] of subjects.entries()) {
          const task = 'task' + (i + 1) + '_';
          const instruction = p.questions[task + 'showTime']!.instructions;
          assert(instruction.includes(reverse) && instruction.includes(JSON.stringify(subject)));
          assert.doesNotMatch(instruction, /screen1|Top field|Bottom field/);
          assert(!p.questions[task + 'seen_showTime']!.instructions.includes(reverse));
          assert(
            p.questions[task + 'seen_showTime']!.instructions.includes(i ? 'Bottom field' : 'Top field'),
          );
        }
      },
    ),
    written.appliedSpec,
  );
  assert.equal(calls, 2);
  assert.deepEqual(
    edited.choices?.map((c) => [c.settings.showTime, c.review?.observed?.settings.showTime]),
    [
      [true, false],
      [false, true],
    ],
  );
});

test('one public request binds separate subjects, including two fields of the same type', async (t) => {
  const { field, chart, page, spec, project, apply, root } = await setup(t);
  const request = 'Plot the sales trend with a line. Show 4 rows for Notes and 7 for Comment.';
  page.items.push({ ...page.items[0]!, name: 'P11_COMMENT' });
  await spec(page);
  const targets = [
    { page: 11, target: chart.target, subject: 'sales trend', allow: chart.allow },
    { page: 11, target: field.target, subject: 'Notes' },
    { page: 11, target: 'item:P11_COMMENT', subject: 'Comment' },
  ];
  const save = () => writeJson(path.join(project, 'design.json'), { version: 1, request, targets });
  const before = await inventory(root);
  targets[2]!.subject = '  NOTES  ';
  await save();
  await assert.rejects(apply(answering({})), { code: 'INVALID_INPUT' });
  assert.deepEqual(await inventory(root), before);
  targets[2]!.subject = 'Comment';
  await save();
  const replies: Payload[] = [];
  const first = await apply(
    answering({ ...picks, task2_height: 'n4', task3_height: 'n7' }, (p) => replies.push(p)),
  );
  assert.equal(replies.length, 1);
  const payload = replies[0]!;
  assert.deepEqual(payload.state, { brief: request });
  assert.match(payload.questions.task1_view!.instructions, /sales trend/);
  assert.match(payload.questions.task2_height!.instructions, /Notes/);
  assert.match(payload.questions.task3_height!.instructions, /Comment/);
  assert.doesNotMatch(
    JSON.stringify(payload),
    /Private|confidential_binding|P11_NOTE|P11_COMMENT|region:sales/,
  );
  const rendered = JSON.parse(await readFile(path.join(project, first.appliedSpec!), 'utf8'));
  assert.deepEqual(
    rendered.pages[0].items.map((item: { height: number }) => item.height),
    [4, 7],
  );
  assert.equal(designSchema.safeParse({ version: 1, request, targets: [field] }).success, false);
  assert.equal(
    designSchema.safeParse({ version: 1, request, targets: [{ ...field, subject: 'Notes' }] }).success,
    false,
  );
});

test('a weak second dimension blocks the entire resize including an otherwise valid page change', async (t) => {
  const { field, chart, targets, apply, root } = await setup(t);
  const before = await inventory(root);
  await targets(chart, { ...field, request: 'Double the height and add 3 characters to the width.' });
  for (const width of ['add3', 'keep']) {
    await assert.rejects(
      apply(async (_url, init) => {
        const payload: Payload = JSON.parse(String(init?.body));
        const data = response(payload, {
          ...picks,
          task2_axes: 'both',
          task2_height: 'double',
          task2_width: width,
        });
        data.answers.task2_width!.confidence = 0.4;
        return Response.json(data);
      }),
      { code: 'JEV_UNCERTAIN' },
    );
    assert.deepEqual(await inventory(root), before);
  }
});

test('relative edits reject missing, fractional and out-of-range results for the complete batch', async (t) => {
  const { field, chart, page, targets, spec, apply, root, project } = await setup(t);
  const before = await inventory(root);
  for (const height of [undefined, 5, 12, 2]) {
    const request = height === 12 ? 'Double the lines' : 'Halve the visible lines';
    await spec({ ...page, items: [{ ...page.items[0], height }] });
    await targets(chart, { ...field, request });
    await assert.rejects(apply(answering({ ...picks, task2_height: height === 12 ? 'double' : 'halve' })), {
      code: 'JEV_UNCERTAIN',
    });
    assert.deepEqual(await inventory(root), before);
  }
  await writeFile(path.join(project, 'screen.png'), shot());
  await targets({ ...field, request: 'Double the number of visible lines', screenshot: 'screen.png' });
  const reviewed = await apply(
    answering({
      task1_axes: 'height',
      task1_height: 'double',
      task1_seen_height: 'n8',
      task1_observed: 'textarea',
    }),
  );
  assert.deepEqual(reviewed.choices?.[0]?.settings, { height: 4 });
  assert.deepEqual(reviewed.choices?.[0]?.review?.observed?.settings, { height: 8 });
});

test('two public locators reuse one screen without disclosing bound page names or identifiers', async (t) => {
  const { chart, field, targets, apply, project } = await setup(t);
  await writeFile(path.join(project, 'screen.png'), shot());
  await targets({ ...chart, visualHint: 'left side' });
  await assert.rejects(apply(answering(picks)), { code: 'INVALID_INPUT' });
  await targets(
    { ...chart, visualHint: 'left side', screenshot: 'screen.png' },
    { ...field, visualHint: 'right side', screenshot: 'screen.png' },
  );
  const calls: Payload[] = [];
  const r = await apply(
    answering(
      {
        ...picks,
        task1_observed: 'chart',
        task1_issue: 'keep',
        task2_observed: 'textarea',
        task2_issue: 'keep',
      },
      (p) => calls.push(p),
    ),
  );
  assert.equal(r.choices?.length, 2);
  assert.deepEqual(Object.keys(calls[0]!.state), ['screen1']);
  assert.equal(Object.keys(calls[0]!.assets!).length, 1);
  assert.match(calls[0]!.questions.task1_observed!.instructions, /left side/);
  assert.match(calls[0]!.questions.task2_seen_height!.instructions, /right side/);
  assert.doesNotMatch(JSON.stringify(calls), /screen\.png|P11_NOTE|region:sales|confidential_binding/);
});

test('one visual revision isolates images, observed options and desired values in a single request', async (t) => {
  const { chart, field, targets, apply, project } = await setup(t);
  await writeFile(path.join(project, 'chart.png'), shot());
  await writeFile(path.join(project, 'note.png'), shot(340, 280, 2));
  await targets({ ...chart, screenshot: 'chart.png' }, { ...field, screenshot: 'note.png' });
  const bodies: Payload[] = [];
  const r = await apply(
    answering(
      {
        ...picks,
        task1_observed: 'classicReport',
        task1_issue: 'keep',
        task2_observed: 'textarea',
        task2_issue: 'keep',
        task2_seen_height: 'n6',
      },
      (p) => bodies.push(p),
    ),
  );
  assert.equal(bodies.length, 1);
  const { state, questions, assets } = bodies[0]!;
  assert.deepEqual(Object.keys(state), ['screen1', 'screen2']);
  assert.notEqual(state.screen1, state.screen2);
  assert.equal(Object.keys(assets!).length, 2);
  assert.doesNotMatch(JSON.stringify(bodies), /confidential_binding|chart\.png|note\.png/);
  assert(!questions.task1_observed!.instructions.includes(chart.request));
  assert(!questions.task2_height!.instructions.includes(chart.request));
  assert(questions.task2_height!.instructions.includes(field.request));
  assert.equal(r.choices![0]!.review?.sameComponent, false);
  assert.equal(r.choices![1]!.review?.checks[0]?.status, 'different');
  assert.equal(r.choices![1]!.review?.checks[0]?.observed, 6);
});

test('no change or partial write when any target is uncertain, malformed or unavailable', async (t) => {
  const { apply, root } = await setup(t);
  const before = await inventory(root);
  for (const [code, fetcher] of [
    ['JEV_UNCERTAIN', answering({ ...picks, task2_height: 'keep' })],
    ['JEV_UNCERTAIN', answering({ ...picks, task1_chartType: 'keep' })],
    ['JEV_UNCERTAIN', answering({ ...picks, task1_view: 'none' })],
    ['JEV_UNAVAILABLE', answering({ ...picks, task1_view: 'button' })],
    ['JEV_UNAVAILABLE', async () => new Response('cannot authorize', { status: 401 })],
    [
      'JEV_UNCERTAIN',
      async (_url: unknown, o?: RequestInit) => {
        const r = response(JSON.parse(String(o!.body)), picks);
        r.answers.task2_height!.confidence = 0.1;
        return Response.json(r);
      },
    ],
  ] as const) {
    await assert.rejects(apply(fetcher), { code });
    assert.deepEqual(await inventory(root), before);
  }
});

test('reject stale screenshots, specs and design files before touching APEX sources', async (t) => {
  const { project, root, apply, targets, field, spec, page } = await setup(t);
  const before = await inventory(root);
  const picture = path.join(project, 'shot.png');
  await writeFile(picture, shot());
  await targets({ ...field, screenshot: 'shot.png' });
  const p = { task1_axes: 'height', task1_height: 'n10', task1_observed: 'textarea', task1_issue: 'keep' };
  await assert.rejects(apply(answering(p, () => writeFile(picture, shot(284, 280)))), {
    code: 'SOURCE_DRIFT',
  });
  await assert.rejects(apply(answering(p, () => targets(field))), { code: 'SOURCE_DRIFT' });
  await assert.rejects(
    apply(
      answering({ task1_axes: 'height', task1_height: 'n10' }, () =>
        spec({ ...page, name: 'Interleaved edit' }),
      ),
    ),
    { code: 'SOURCE_DRIFT' },
  );
  assert.deepEqual(await inventory(root), before);
});

test('opt-in design cannot change an unbound target, discard a link or cross release and catalog boundaries', async (t) => {
  const { apply, project, root, chart, field, region, targets, spec, page } = await setup(t);
  let count = 0;
  const fetcher = answering(picks, () => count++);
  for (const bad of [
    [field, field],
    [{ ...chart, target: 'region:unknown' }],
    [{ ...chart, allow: ['chart', 'chart'] }],
    [{ ...field, allow: ['chart', 'cards'] }],
    [{ ...chart, page: 27 }],
  ]) {
    await targets(...bad);
    await assert.rejects(apply(fetcher), { code: 'INVALID_INPUT' });
  }
  assert.equal(
    designSchema.safeParse({ version: 1, targets: [{ ...field, sql: 'changed' }] }).success,
    false,
  );
  assert.equal(designSchema.safeParse({ version: 1, targets: Array(11).fill(field) }).success, false);
  await targets(chart);
  for (const override of [
    { link: { page: 11 } },
    { columns: [...region.columns].reverse() },
    { rowsPerPage: 5 },
  ]) {
    await spec({ ...page, regions: [{ ...region, ...override }, page.regions[1]] });
    await assert.rejects(apply(fetcher), { code: 'INVALID_INPUT' });
  }
  await spec(page);
  await writeJson(path.join(project, '.test-home/settings.json'), {
    schemaVersion: 1,
    catalog: { enabled: false },
  });
  await assert.rejects(apply(fetcher), /catalog/i);
  await writeJson(path.join(root, '.apex/apexlang.json'), { mmdVersion: '26.1.0+3102' });
  await assert.rejects(apply(fetcher), { code: 'INVALID_INPUT' });
  assert.equal(count, 0);
});
