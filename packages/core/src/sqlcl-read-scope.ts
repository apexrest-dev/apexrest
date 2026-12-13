import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { closeSqlclReadScope } from './sqlcl-session.ts';

/**
 * One connected SQLcl server per operation, plus bounded sibling readers for page exports.
 *
 * Planning and applying a deployment read the target many times (identity,
 * versions, metadata, exports). Each read used to start its own SQLcl JVM and
 * connection, about 2-3 s before the query ran; an export also loaded its
 * classes again. Inside a read scope those batches run on one server: every
 * observation is still a new query against the database at the moment it is
 * requested, and the adapter resets the session state before each batch.
 *
 * The scope never carries a write: a write runs as its own restricted SQLcl
 * process or prepared import server. Reads after a write (post-import
 * verification) are new queries on the scope's server; each batch starts with
 * ROLLBACK and a package-state reset, so they observe the committed result.
 */
interface ReadScope {
  id: string;
  siblings: Map<number, string>;
}
const storage = new AsyncLocalStorage<ReadScope>();

export function connectedReadsDisabled() {
  return /^(?:0|false|off)$/i.test(process.env.APEXREST_CONNECTED_READS ?? '');
}
/** Nested calls share the outer scope. Only an explicit broker lease can
 * keep its primary reader. All sibling readers close after one operation. */
export async function withConnectedReads<T>(action: () => Promise<T>, leasedReader?: string): Promise<T> {
  if (storage.getStore() || connectedReadsDisabled()) return action();
  const scope: ReadScope = { id: leasedReader ?? randomUUID(), siblings: new Map() };
  try {
    return await storage.run(scope, action);
  } finally {
    await Promise.all(
      [...(leasedReader ? [] : [scope.id]), ...scope.siblings.values()].map((id) => closeSqlclReadScope(id)),
    );
  }
}
/** Extra readers are private to the outer operation. They never accept an import or a script. */
export async function pageExportReader<T>(index: number, run: () => Promise<T>) {
  const parent = storage.getStore();
  if (!parent || index === 0) return run();
  if (!parent.siblings.has(index)) parent.siblings.set(index, randomUUID());
  return storage.run({ ...parent, id: parent.siblings.get(index)! }, run);
}
/** Recovery starts independently of an interrupted caller, even inside a shared ship intent.
 * Subsequent observations in this operation still issue separate, reset SQLcl batches. */
export function withFreshConnectedReads<T>(action: () => Promise<T>): Promise<T> {
  return storage.exit(() => withConnectedReads(action));
}
export function currentReadScope() {
  return storage.getStore()?.id;
}
