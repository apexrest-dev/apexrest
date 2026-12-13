import type { ProjectContext } from './config.ts';
import { parse, environment } from './config.ts';
import { draftRequest, entityDraft, type DraftDependencies } from './entity-draft.ts';
import { Fault } from './result.ts';

export interface AuthorInput {
  request: Record<string, unknown>;
  env?: string | undefined;
}
/** Keep one small discovery surface. Each adapter owns its complete, strict request contract. */
export async function author(ctx: ProjectContext, input: AuthorInput, deps: DraftDependencies) {
  switch (input.request.kind) {
    case 'draft':
    case 'finalize':
      return entityDraft(ctx, parse(draftRequest, input.request), environment(ctx, input.env), deps);
    default:
      throw new Fault('INVALID_INPUT', 'Unsupported project author request kind.', 2);
  }
}
