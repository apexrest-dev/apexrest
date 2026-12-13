import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, appendFile } from 'node:fs/promises';
import path from 'node:path';
import { businessFixture } from '../fixtures/business.ts';
import { ApexLangDocument, applyEdits } from '../../packages/core/src/edit/apexlang-edit.ts';
import { COMPOSER_262_PROFILE } from '../../packages/core/src/composer/profiles.ts';
import {
  inspectDiagnostic,
  planRepairEdit,
  diagnosticSchema,
} from '../../packages/core/src/compiler-rules.ts';
import { annotateCompilerFault, makeReport, storeReport } from '../../packages/core/src/compiler-report.ts';
import {
  repair,
  assertRepairProof,
  repairRequest,
  batchChanges,
  type RepairCompiler,
} from '../../packages/core/src/compiler-repair.ts';
import { atomicWrite, hash, inventory } from '../../packages/core/src/fs.ts';
import { revisionOf } from '../../packages/core/src/revision.ts';
import { authorSnapshot } from '../../packages/core/src/change-set.ts';
import { commitWrites } from '../../packages/core/src/source-journal.ts';
import { Fault, failure } from '../../packages/core/src/result.ts';

const compiler = {
  version: 'SQLcl: Release 26.3.0.0 Production Build: 26.3.0.260.1620',
  helpHash: hash('help'),
};
const installation = hash('pinned installation');
const identity = {
  project: 'fixture',
  directory: 'src/apex/app',
  profile: COMPOSER_262_PROFILE,
  sourceRevision: hash('revision'),
  compiler: compiler.version,
  helpHash: compiler.helpHash,
  installation,
  mmd: '26.2.0+3479',
  metadataDigest: hash('metadata'),
};
const file = 'pages/p00001.apx';
const broken = (id = 1) =>
  [
    'page ' + id + ' (',
    '    name: "Test"',
    '    region orders (',
    '        type: interactiveReport',
    '        sequence: 17',
    '        layout {',
    '            slot: body',
    '        }',
    '        // keep me',
    '        source {',
    '            sqlQuery:',
    '                ```sql',
    "                select 'sequence: 35' from dual",
    '                ```',
    '        }',
    '    )',
    ')',
    '',
  ].join('\r\n');
const en = (id = 1) => ({
  file: 'pages/p0000' + id + '.apx',
  line: 5,
  column: 8,
  type: 'INVALID_PROPERTY',
  message: 'Invalid property: sequence',
});
test('addressed inventory repair preserves comments and literal bodies, stable report and stale retry', async () => {
  const doc = new ApexLangDocument(broken());
  const { fact, edits } = await inspectDiagnostic(identity, en(), doc);
  assert.deepEqual(diagnosticSchema.parse(fact), (await inspectDiagnostic(identity, en(), doc)).fact);
  assert.deepEqual(fact.component?.ancestors, [{ kind: 'page', id: '1' }]);
  const candidate = await planRepairEdit(identity, fact, doc);
  assert.equal(candidate.status, 'planned');
  assert.equal(candidate.edits.length, 2);
  const after = applyEdits(doc.source, edits);
  assert.match(after, /layout \{\r\n(?: +slot: body\r\n)? +sequence: 17/u);
  assert.equal(after.slice(after.indexOf('//')), broken().slice(broken().indexOf('//')));
  for (const stale of [new ApexLangDocument(after), new ApexLangDocument(broken() + '\n')])
    assert.equal((await planRepairEdit(identity, fact, stale)).status, 'stale');
  assert.equal((await planRepairEdit({ ...identity, compiler: 'other' }, fact, doc)).status, 'stale');
  assert.equal((await planRepairEdit(identity, { ...fact, suggestedEdits: [] }, doc)).status, 'stale');
  for (const body of [
    broken().replace('slot: body', 'sequence: 77'),
    broken().replace('sequence: 17', 'sequence: 17 // mine'),
  ])
    assert.equal((await inspectDiagnostic(identity, en(), new ApexLangDocument(body))).edits.length, 0);
  assert.throws(
    () => new ApexLangDocument(broken().replace('        // keep me', '        layout {\n        }')),
  );
});
test('hidden heading requires an exact hidden classic report column and never consumes a comment', async () => {
  const source = [
    'page 1 (',
    '    region reports (',
    '        type: classicReport',
    '        column ID (',
    '            type: hidden',
    '            heading {',
    '                heading: "Name"',
    '            }',
    '            layout {',
    '                sequence: 12',
    '            }',
    '        )',
    '    )',
    ')',
  ].join('\n');
  const d = { ...en(), line: 7, message: 'Invalid property: heading' };
  const result = await inspectDiagnostic(identity, d, new ApexLangDocument(source));
  assert.equal(result.fact.suggestedEdits[0]?.rule, 'hidden-heading');
  assert.equal(
    applyEdits(source, result.edits),
    source
      .split('\n')
      .filter((_, i) => i < 5 || i > 7)
      .join('\n'),
  );
  for (const text of [
    source.replace('classicReport', 'interactiveReport'),
    source.replace('type: hidden', 'type: plainText'),
    source.replace('heading: "Name"', '// heading: "Name"'),
    source.replace('sequence: 12', '// hidden'),
  ])
    assert.equal((await inspectDiagnostic(identity, d, new ApexLangDocument(text))).edits.length, 0);
});
test('required values, unknown properties and mapping collisions never infer business choices', async () => {
  const doc = new ApexLangDocument(broken().replace('        sequence: 17\r\n', ''));
  const required = {
    ...en(),
    line: 3,
    type: 'MISSING_REQUIRED_PROPERTY',
    message: 'Missing required parameter (97): layout - sequence (number)',
  };
  const { fact } = await inspectDiagnostic(identity, required, doc);
  assert.equal(fact.classification, 'needs-value');
  assert.equal(fact.suggestedEdits.length, 0);
  assert.equal((await planRepairEdit(identity, fact, doc, '14')).status, 'planned');
  assert.equal((await planRepairEdit(identity, fact, doc, '10\nundo')).status, 'not-applicable');
  for (const [msg, category] of [
    ['Missing required parameter (961): source - tableName (string)', 'required-property'],
    ['Missing required parameter (1): advanced - executionMappingIdentifier (string)', 'missing-mapping'],
    ['advanced.executionMappingIdentifier: null', 'missing-mapping'],
    ['advanced.executionMappingIdentifier: 991289516388594213', 'mapping-collision'],
  ] as const) {
    const r = await inspectDiagnostic(
      identity,
      { ...required, type: msg.startsWith('Missing') ? required.type : 'DUPLICATED_COMPONENT', message: msg },
      doc,
      '12',
    );
    assert.equal(r.fact.category, category);
    assert.deepEqual(r.edits, []);
  }
  for (const change of [
    { line: 900 },
    { line: 13 },
    { message: 'Invalid property: foo' },
    { file: '../page.apx' },
  ])
    assert.equal(
      (await inspectDiagnostic(identity, { ...en(), ...change }, new ApexLangDocument(broken()))).edits
        .length,
      0,
    );
  assert.throws(
    () =>
      batchChanges('hello', [
        { start: 1, end: 3, content: '' },
        { start: 2, end: 4, content: '' },
      ]),
    { code: 'REPAIR_OVERLAP' },
  );
});
async function setup(t: TestContext, two = false) {
  const { ctx, app } = await businessFixture(t);
  const errors = two ? [en(), en(2)] : [en()];
  for (const e of errors) await atomicWrite(path.join(app, e.file), broken(e === errors[0] ? 1 : 2));
  const snapshot = await authorSnapshot(ctx);
  const binding = {
    ...identity,
    project: ctx.config.projectId,
    sourceRevision: snapshot.sourceRevision,
    metadataDigest: snapshot.source['.apex/apexlang.json']!,
  };
  const report = await makeReport(app, snapshot.source, binding, errors, 'SQLcl output');
  const saved = await storeReport(ctx, report);
  const input = repairRequest.parse({
    version: 1,
    kind: 'repair',
    profile: binding.profile,
    sourceRevision: binding.sourceRevision,
    allow: ['move-property'],
    report: { id: saved.compilerReport, digest: saved.reportDigest },
  });
  const stages: string[] = [];
  const oracle: RepairCompiler = {
    compilerInstallation: async () => installation,
    requireCapability: async () => compiler,
    async validate(root) {
      stages.push(root);
      for (const entry of errors)
        if ((await readFile(path.join(root, entry.file), 'utf8')).includes('\n        sequence: 17'))
          throw new Fault('VALIDATION_FAILED', 'fail', 1, 'failed', { diagnostics: errors });
      return {
        status: 'passed',
        compiler,
        sourceDigest: revisionOf(await inventory(root)),
        output: 'OK',
        mmd: { mmdVersion: binding.mmd },
      };
    },
  };
  return { app, ctx, input, oracle, stages, snapshot, binding };
}
for (const two of [false, true])
  test(
    'one verified batch, isolated staging, explicit exact commit and retry, two files=' + two,
    async (t) => {
      const { ctx, app, input, oracle, snapshot, stages } = await setup(t, two);
      const [first, second] = await Promise.all([repair(ctx, input, oracle), repair(ctx, input, oracle)]);
      assert.equal(first.status, 'ready-to-apply');
      assert.equal(second.status, 'ready-to-apply');
      assert.equal(first.applied.length, two ? 2 : 1);
      assert.equal(first.compilerCalls, 1);
      assert.equal(first.reportReused, true);
      assert.equal(first.remainingCount, 0);
      assert.equal(new Set(stages).size, 2);
      assert.deepEqual(await readdir(path.join(ctx.root, '.apexrest/authoring/stage')), []);
      assert.deepEqual(await inventory(app), snapshot.source);
      const approved = first as typeof first & { planDigest: string; plannedRevision: string };
      await assert.rejects(
        commitWrites(ctx, approved.planDigest, {
          verify: (p) =>
            assertRepairProof(ctx, p, { ...oracle, compilerInstallation: async () => hash('other') }),
        }),
        { code: 'REPAIR_PROOF_INVALID' },
      );
      assert.deepEqual(await inventory(app), snapshot.source);
      await commitWrites(ctx, approved.planDigest, { verify: (p) => assertRepairProof(ctx, p, oracle) });
      assert.equal(revisionOf(await inventory(app)), approved.plannedRevision);
      assert.equal((await commitWrites(ctx, approved.planDigest)).reused, true);
      await assert.rejects(repair(ctx, input, oracle), { code: 'REPAIR_REPORT_STALE' });
    },
  );
test('unverified stages and changed source cannot receive a proof or a write', async (t) => {
  const { ctx, app, input, oracle, snapshot } = await setup(t);
  const result = await repair(ctx, { ...input, report: undefined }, oracle);
  assert.equal(result.status, 'ready-to-apply');
  assert.equal(result.compilerCalls, 2);
  await assert.rejects(
    repair(ctx, input, {
      ...oracle,
      async validate(stage) {
        const proof = await oracle.validate(stage);
        await appendFile(path.join(stage, file), '// changed');
        return proof;
      },
    }),
    { code: 'SOURCE_DRIFT' },
  );
  assert.deepEqual(await inventory(app), snapshot.source);
  await appendFile(path.join(app, file), '// manual');
  await assert.rejects(
    commitWrites(ctx, (result as typeof result & { planDigest: string }).planDigest, {
      verify: (p) => assertRepairProof(ctx, p, oracle),
    }),
    { code: 'SOURCE_DRIFT' },
  );
  assert.match(await readFile(path.join(app, file), 'utf8'), /manual$/u);
});
test('stop conditions preserve the staged diff without exposing a plan', async (t) => {
  const { ctx, app, input, oracle, snapshot } = await setup(t);
  const stopped = await repair(ctx, { ...input, allow: ['hidden-heading'] }, oracle);
  assert.equal(stopped.status, 'no-applicable-rules');
  assert.equal(stopped.compilerCalls, 0);
  for (const status of ['timeout', 'cancelled', 'pass-limit', 'repeated-diagnostics']) {
    const cancel = new AbortController();
    const r = await repair(
      ctx,
      { ...input, passes: status === 'pass-limit' ? 1 : 2, timeoutMs: status === 'timeout' ? 250 : 30000 },
      {
        ...oracle,
        async validate(_stage, signal) {
          if (status === 'cancelled') cancel.abort();
          if (status === 'timeout')
            await new Promise<void>((resolve) => {
              const timer = setTimeout(resolve, 2000);
              signal!.addEventListener('abort', () => {
                clearTimeout(timer);
                resolve();
              });
            });
          throw new Fault('VALIDATION_FAILED', 'fail', 1, 'failed', {
            diagnostics: status === 'pass-limit' ? [{ ...en(), line: 4 }] : [en()],
          });
        },
      },
      cancel.signal,
    );
    assert.equal(r.status, status);
    assert.equal(r.diff.length, 1);
    assert.equal('planDigest' in r, false);
  }
  assert.deepEqual(await inventory(app), snapshot.source);
});
test('bounded report keeps raw hints, stable entries, unrecognized formats and digest-bound artifacts', async (t) => {
  const { ctx, binding } = await setup(t);
  const entries = Array.from({ length: 59 }, () => ({ ...en(), hint: 'Keep me' }));
  const problem = new Fault('VALIDATION_FAILED', 'broken', 1, 'failed', {
    compiledInputs: binding,
    diagnostics: entries,
    output: 'raw report',
  });
  await annotateCompilerFault(ctx, problem);
  const result = failure('apex.validate', problem);
  assert.equal(result.diagnostics.length, 50);
  assert.equal(result.diagnostics[0]?.hint, 'Keep me');
  assert.equal(result.diagnostics[0]?.repair?.id, result.diagnostics[49]?.repair?.id);
  assert.equal(problem.details!.diagnosticsTruncated, true);
  assert.equal(problem.details!.diagnosticCount, 59);
  assert.ok(problem.details!.compilerReport);
  const unknown = new Fault('VALIDATION_FAILED', 'unknown', 1, 'failed', {
    compiledInputs: binding,
    diagnostics: [{ message: 'Unparsed' }],
    output: '??',
  });
  await annotateCompilerFault(ctx, unknown);
  assert.equal(unknown.details!.compilerFormat, 'unknown');
  assert.equal(unknown.details!.repairable, 0);
  assert.equal(unknown.details!.output, '??');
});
