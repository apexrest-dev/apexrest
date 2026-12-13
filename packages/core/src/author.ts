import type { ProjectContext } from './config.ts';
import { parse, environment } from './config.ts';
import { draftRequest, entityDraft, type DraftDependencies } from './entity-draft.ts';
import { commitWrites, sha, recoverWrites, recoveryRequest } from './source-journal.ts';
import { z } from 'zod';
import { changeSet, authorSnapshot } from './change-set.ts';
import { Fault } from './result.ts';

export interface AuthorInput {
  request: Record<string, unknown>;
  env?: string | undefined;
}
/** Keep one small discovery surface. Each adapter owns its complete, strict request contract. */
export async function author(ctx: ProjectContext, input: AuthorInput, deps: DraftDependencies) {
  switch (input.request.kind) {
    case 'snapshot':
      parse(z.strictObject({ kind: z.literal('snapshot'), version: z.literal(1) }), input.request);
      return authorSnapshot(ctx);
    case 'changeSet':
      return changeSet(ctx, input.request);
    case 'commit':
      return commitWrites(
        ctx,
        parse(
          z.strictObject({ kind: z.literal('commit'), version: z.literal(1), planDigest: sha }),
          input.request,
        ).planDigest,
        { signal: deps.signal },
      );
    case 'recover':
      return recoverWrites(ctx, parse(recoveryRequest, input.request), { signal: deps.signal });
    case 'draft':
    case 'finalize':
      return entityDraft(ctx, parse(draftRequest, input.request), environment(ctx, input.env), deps);
    default:
      throw new Fault('INVALID_INPUT', 'Unsupported project author request kind.', 2);
  }
}
