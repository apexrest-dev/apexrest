import type { ProjectContext } from './config.ts';
import { parse, environment } from './config.ts';
import { draftRequest, entityDraft, type DraftDependencies } from './entity-draft.ts';
import { commitWrites, sha, recoverWrites, recoveryRequest } from './source-journal.ts';
import { z } from 'zod';
import { planModule, moduleRequest } from './module-authoring.ts';
import { changeSet, authorSnapshot, changeSetRequest } from './change-set.ts';
import { repairRequest, repair, assertRepairProof } from './compiler-repair.ts';
import { Fault } from './result.ts';

import { packRequest, authorPack } from './author-pack.ts';
import { exchange, exchangeRequest } from './worker-exchange.ts';
import { workerRequest } from './worker-contract.ts';
import { workers } from './worker-coordinator.ts';
import { assertWorkerProof } from './worker-aggregate.ts';
const snapshotRequest = z.strictObject({ kind: z.literal('snapshot'), version: z.literal(1) });
const commitRequest = z.strictObject({ kind: z.literal('commit'), version: z.literal(1), planDigest: sha });
export const authorRequest = z.union([
  snapshotRequest,
  workerRequest,
  exchangeRequest,
  packRequest,
  repairRequest,
  commitRequest,
  recoveryRequest,
  changeSetRequest,
  moduleRequest,
  draftRequest,
]);
export interface AuthorInput {
  request: Record<string, unknown>;
  env?: string | undefined;
}
/** Keep one small discovery surface. Each adapter owns its complete, strict request contract. */
export async function author(ctx: ProjectContext, input: AuthorInput, deps: DraftDependencies) {
  switch (input.request.kind) {
    case 'exchange':
      return exchange(ctx, parse(exchangeRequest, input.request), deps.oracle, deps.signal);
    case 'workers':
      return workers(ctx, parse(workerRequest, input.request), deps.oracle, { signal: deps.signal });
    case 'pack':
      return authorPack(ctx, parse(packRequest, input.request));
    case 'repair':
      return repair(ctx, parse(repairRequest, input.request), deps.oracle, deps.signal);
    case 'module':
      return planModule(ctx, parse(moduleRequest, input.request), input.env);
    case 'snapshot':
      parse(snapshotRequest, input.request);
      return authorSnapshot(ctx);
    case 'changeSet':
      return changeSet(ctx, input.request, deps.signal);
    case 'commit':
      return commitWrites(ctx, parse(commitRequest, input.request).planDigest, {
        signal: deps.signal,
        verify: (plan) =>
          plan.kind === 'workers'
            ? assertWorkerProof(ctx, plan, deps.oracle, deps.signal)
            : assertRepairProof(ctx, plan, deps.oracle, deps.signal),
      });
    case 'recover':
      return recoverWrites(ctx, parse(recoveryRequest, input.request), { signal: deps.signal });
    case 'draft':
    case 'finalize':
      return entityDraft(ctx, parse(draftRequest, input.request), environment(ctx, input.env), deps);
    default:
      throw new Fault('INVALID_INPUT', 'Unsupported project author request kind.', 2);
  }
}
