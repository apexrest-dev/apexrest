import type { TestContext } from 'node:test';
import path from 'node:path';
import { businessFixture, samples } from './business.ts';
import { loadEntity } from '../../packages/core/src/entities.ts';
import { authorSnapshot, changeSet } from '../../packages/core/src/change-set.ts';
import { moduleRequest, planModule } from '../../packages/core/src/module-authoring.ts';
import { type AggregateCompiler } from '../../packages/core/src/worker-aggregate.ts';
import { type SchedulerOptions } from '../../packages/core/src/worker-scheduler.ts';
import { workerGraph, workerRequest } from '../../packages/core/src/worker-contract.ts';
import { workers } from '../../packages/core/src/worker-coordinator.ts';
import { atomicWrite, hash, inventory } from '../../packages/core/src/fs.ts';
import { revisionOf } from '../../packages/core/src/revision.ts';

export const exact = '9100724900310000123';
export async function workerFixture(
  t: TestContext,
  kind: 'changeSet' | 'module' | 'broken' | 'collision' = 'changeSet',
) {
  const base = await businessFixture(t),
    { ctx, app } = base;
  if (kind !== 'module')
    for (const page of [1, 2]) {
      const process =
        page === 1 || kind === 'collision'
          ? '\n    process existing (\n        advanced {\n            executionMappingIdentifier: ' +
            exact +
            '\n        }\n    )'
          : '';
      const layout =
        kind === 'broken' && page === 1
          ? '\n        sequence: 17\n        layout {\n            slot: body\n        }'
          : '';
      await atomicWrite(
        path.join(app, 'pages/p0000' + page + '.apx'),
        'page ' +
          page +
          ' (\n    name: "Test"\n    region orders (\n        type: interactiveReport' +
          layout +
          '\n    )' +
          process +
          '\n)\n',
      );
    }
  const { sourceRevision, profile, source } = await authorSnapshot(ctx);
  const plan =
    kind === 'module'
      ? await planModule(
          ctx,
          moduleRequest.parse({
            version: 1,
            kind: 'module',
            profile,
            sourceRevision,
            instance: 'invoices',
            entities: [{ id: 'accounts', digest: (await loadEntity(ctx, 'accounts')).digest }],
            recipes: [
              { id: 'accounts', request: samples[1] },
              { id: 'archive', requires: ['accounts'], request: samples[2] },
            ],
            navigation: { root: 'accounts', members: ['archive'] },
          }),
        )
      : await changeSet(ctx, {
          version: 1,
          kind: 'changeSet',
          profile,
          sourceRevision,
          operations: [
            {
              op: 'staticLov',
              id: 'review',
              identity: 'review-states',
              name: 'REVIEW_STATES',
              values: ['A', 'B'],
            },
            ...[1, 2].flatMap((page) => [
              {
                op: 'item',
                page,
                id: 'state-' + page,
                item: { name: 'P' + page + '_STATE', region: 'orders', type: 'selectList', label: 'State' },
              },
              {
                op: 'bind',
                page,
                id: 'bind-' + page,
                item: { handle: 'state-' + page, kind: 'item' },
                lov: { handle: 'review', kind: 'lov' },
              },
            ]),
          ],
        });
  const input = { version: 1 as const, kind: 'workers' as const, planDigest: plan.planDigest };
  const compiler = {
    version: 'SQLcl: Release 26.3.0.0 Production Build: 26.3.0.260.1620',
    helpHash: hash('help'),
  };
  const stages: string[] = [];
  const oracle: AggregateCompiler = {
    compilerInstallation: async () => hash('fixture compiler'),
    validationInstallation: async () => undefined,
    requireCapability: async () => compiler,
    async validate(root) {
      stages.push(root);
      return {
        status: 'passed',
        compiler,
        sourceDigest: revisionOf(await inventory(root)),
        output: 'OK',
        mmd: { mmdVersion: '26.2.0+3479' },
      };
    },
  };
  const run = async (opts: Record<string, unknown> = {}, adapter: SchedulerOptions = {}) => {
    const graph = await workerGraph(ctx, input);
    const result = await workers(
      ctx,
      workerRequest.parse({ ...input, action: 'run', contractDigest: graph.contractDigest, ...opts }),
      oracle,
      adapter,
    );
    if (result.status === 'planned') throw Error('expected run');
    return result;
  };
  return { ...base, plan, input, source, stages, oracle, run };
}
