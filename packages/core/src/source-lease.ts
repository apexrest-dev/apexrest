import { AsyncLocalStorage } from 'node:async_hooks';
import path from 'node:path';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import type { ProjectContext } from './config.ts';
import { withLock, guardWrites, contained } from './fs.ts';
import { Fault } from './result.ts';

const lock = '.apexrest/composer/ownership.lock';
const journals = { composer: '.apexrest/composer/journal.json', author: '.apexrest/authoring/journal.json' };
type Channel = keyof typeof journals;
const local = new AsyncLocalStorage<{ root: string; assert: () => Promise<void> }>();
function checkJournals(root: string, except?: Channel) {
  for (const [kind, file] of Object.entries(journals)) {
    if (kind === except) continue;
    const full = path.resolve(root, file);
    if (!existsSync(full)) continue;
    let completed = false;
    try {
      const entry = JSON.parse(readFileSync(full, 'utf8'));
      completed =
        entry.phase === 'completed' &&
        entry.schemaVersion === 1 &&
        typeof entry.id === 'string' &&
        Array.isArray(entry.records) &&
        (kind === 'composer' || entry.completed?.length === entry.records.length);
    } catch {
      /* A partial journal is never proof of completion. */
    }
    if (!completed)
      throw new Fault(
        'RECOVERY_REQUIRED',
        'An incomplete ' +
          kind +
          ' journal blocks the source revision. Inspect ' +
          file +
          ' and explicitly resume or restore.',
        5,
        'blocked',
        { journal: file },
      );
  }
}
export function assertReadable(root: string) {
  if (local.getStore()?.root === root) return;
  checkJournals(root);
  if (existsSync(path.resolve(root, lock)))
    throw new Fault(
      'LOCKED',
      'A project source writer is active. Retry after its checkpoint.',
      5,
      'conflict',
    );
}
/** Enforce the same boundary for explicit source folders and live preview reloads. */
export function assertReadableApplication(directory: string) {
  const physical = existsSync(directory) ? realpathSync.native(directory) : path.resolve(directory);
  let dir = physical;
  for (;;) {
    const config = path.join(dir, 'apexrest.json');
    if (existsSync(config)) {
      let mapped: string | undefined;
      try {
        mapped = JSON.parse(readFileSync(config, 'utf8')).application?.sourceDir;
      } catch {
        /* Unmanaged sources have no journal. */
      }
      if (mapped) {
        const candidate = path.resolve(dir, mapped);
        if (candidate === physical || (existsSync(candidate) && realpathSync.native(candidate) === physical))
          assertReadable(dir);
      }
      return;
    }
    const parent = path.dirname(dir);
    if (parent === dir) return;
    dir = parent;
  }
}
export async function assertSourceLease(ctx: ProjectContext) {
  const lease = local.getStore();
  if (lease?.root !== ctx.root)
    throw new Fault('LEASE_LOST', 'Source write needs project ownership.', 5, 'conflict');
  await lease.assert();
}
/** Source lease is always outermost. Only the matching recovery adapter may enter an interrupted journal. */
export async function withSourceWriter<T>(
  ctx: ProjectContext,
  body: () => Promise<T>,
  recovery?: Channel,
): Promise<T> {
  const active = local.getStore();
  if (active?.root === ctx.root) {
    await active.assert();
    return body();
  }
  return withLock(await contained(ctx.root, lock), async (assert) => {
    checkJournals(ctx.root, recovery);
    return local.run({ root: ctx.root, assert }, () => guardWrites(assert, body));
  });
}
