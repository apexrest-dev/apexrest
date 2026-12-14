import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { mkdir, lstat, readdir, rmdir, realpath } from 'node:fs/promises';
import type { ProjectContext } from './config.ts';
import { syncPath } from './sync.ts';
import { pageRoot } from './page-imports.ts';
import type { WarmImportServer, LoginIdentity } from './sqlcl-warm.ts';
import { closeSqlclReadScope, IDLE_MS, PROBE_AFTER_MS } from './sqlcl-session.ts';
import { currentReadScope, withConnectedReads } from './sqlcl-read-scope.ts';

type Factory = (directory: string) => Promise<WarmImportServer | undefined>;
interface Slot {
  server: WarmImportServer;
  device: number;
  inode: number;
}
interface Reservation {
  id: string;
  root: string;
  directories: string[];
  slots: Map<string, Slot>;
}
async function intact(directory: string, slot: Slot) {
  try {
    const info = await lstat(directory);
    return (
      info.isDirectory() &&
      (await realpath(directory)) === directory &&
      info.dev === slot.device &&
      info.ino === slot.inode &&
      !(await readdir(directory)).length
    );
  } catch {
    return false;
  }
}
async function dispose(run: Reservation) {
  await Promise.allSettled([...run.slots.values()].map(({ server }) => server.close()));
  // No recursive deletion. A consumed run can already own a real journal.
  for (const dir of run.directories) {
    for (let d = dir; d === run.root || d.startsWith(run.root + path.sep); d = path.dirname(d)) {
      try {
        // Never follow a replaced parent to clean an unrelated directory.
        if ((await realpath(d)) !== d) break;
        await rmdir(d);
      } catch {
        break;
      }
    }
  }
}

/** A broker can retain one resettable read scope and at most two OFFLINE
 * restricted compilers by default. Explicit wider jobs can prepare up to four.
 * A reserved UUID is never reused. Each server starts
 * in an empty private CWD and can take just one import after authorization. */
export class PageSession {
  readonly reader = randomUUID();
  qualified?: { target: string; workspace: string; alias: string };
  private primed = false;
  private continuous = false;
  // A short single-batch request should not force the next parallel request
  // to cold-start. Keep only the widths observed in a recent apply. The
  // session (and any provisional demand) is discarded on failed work.
  private readonly widths = new Map<number, number>();
  private standbyWidth(initial: number) {
    const now = performance.now();
    let width = initial;
    for (const [size, at] of this.widths) {
      if (now - at > PROBE_AFTER_MS) this.widths.delete(size);
      else width = Math.max(width, size);
    }
    return width;
  }
  // A pair of new compiler JVMs takes CPU away from the import in progress.
  // Start after success for interactive work. An immediate follow-up predicts
  // a burst, where that would put cold startup on the next critical path.
  resume(idleMs: number) {
    if (idleMs > PROBE_AFTER_MS) {
      this.continuous = false;
      this.widths.clear();
    } else if (idleMs < 2_000) this.continuous = true;
  }
  async connectReader(name: string, expected?: LoginIdentity) {
    this.primed = false;
    const run = this.next;
    if (!run) return;
    // Audit every CWD before any early login. A changed reserve is optional.
    // Drop its UUID now so apply would have to use a new staging root.
    for (const [directory, slot] of run.slots) if (!(await intact(directory, slot))) return this.drop();
    // Slots beyond the default stay offline until apply has the approved
    // partition. Linked pages can reduce the actual number of groups.
    for (const directory of run.directories.slice(0, 2))
      run.slots.get(directory)?.server.connectForApply(name, expected);
  }
  private next: Reservation | undefined;
  private refill: (() => Promise<Reservation>) | undefined;
  private replacement: Promise<Reservation | undefined> | undefined;
  get runId() {
    return this.next?.id;
  }
  /** A sync can load the offline compilers while the full export runs.
   * Only a qualified sync that touched neither writer can keep this UUID. */
  async prime(ctx: ProjectContext, factory: Factory) {
    await this.prepare(ctx, 2, factory);
    this.refill = undefined;
    this.primed = true;
  }
  async prepare(ctx: ProjectContext, count: number, factory: Factory) {
    this.primed = false;
    const limit = Math.min(count, 4);
    const initial = Math.min(limit, 2);
    const fill = async (run: Reservation, size: number) => {
      for (let index = run.directories.length; index < size; index++) {
        const directory = await syncPath(
          ctx,
          path.join(pageRoot(run.root, index), ctx.config.application.sourceDir),
        );
        await mkdir(path.dirname(directory), { recursive: true, mode: 0o700 });
        // Even when expanding a previous reserve, never launch in a pre-existing CWD.
        await mkdir(directory, { mode: 0o700 });
        run.directories.push(directory);
        const info = await lstat(directory);
        if (
          !info.isDirectory() ||
          (await realpath(directory)) !== directory ||
          (await readdir(directory)).length
        )
          throw new Error('Untrusted page staging directory');
        const server = await factory(directory);
        if (server) run.slots.set(directory, { server, device: info.dev, inode: info.ino });
      }
    };
    const allocate = async (size: number) => {
      const id = randomUUID();
      const root = await syncPath(ctx, '.apexrest/deployments/' + id);
      await mkdir(path.dirname(root), { recursive: true, mode: 0o700 });
      await mkdir(root, { mode: 0o700 });
      if ((await realpath(root)) !== root) throw new Error('Untrusted page staging root');
      const run: Reservation = { id, root, directories: [], slots: new Map() };
      try {
        await fill(run, size);
        return run;
      } catch (error) {
        await dispose(run);
        throw error;
      }
    };
    try {
      this.refill = () => allocate(this.standbyWidth(initial));
      if (!this.next) this.next = await allocate(initial);
      else {
        // A sync or previous job may have requested a different concurrency.
        // Never start an unnecessary login when the new job requests one.
        for (const directory of this.next.directories.slice(limit)) {
          const slot = this.next.slots.get(directory);
          this.next.slots.delete(directory);
          await slot?.server.close();
        }
        await fill(this.next, this.qualified ? limit : initial);
      }
    } catch {
      // Preparation is optional. No import has been submitted.
      await this.drop();
    }
  }
  async take(id: string, directory: string) {
    this.primed = false;
    if (!this.next || id !== this.next.id) return;
    const slot = this.next.slots.get(directory);
    if (!slot || !(await intact(directory, slot))) return;
    this.next.slots.delete(directory);
    return slot.server;
  }
  /** Once the writers have left the reserve, prepare the next empty
   * directories and offline JVMs alongside the current operation. No login,
   * sharing of working directories, or promotion before success. */
  startReplacement(runId: string, writers = 0) {
    if (!this.qualified || !this.refill || this.replacement || this.next?.id !== runId) return false;
    // Use the effective, approved partition, never the requested upper bound.
    if (Number.isInteger(writers) && writers > 1 && writers <= 4) this.widths.set(writers, performance.now());
    if (!this.continuous || this.next.slots.size) return false;
    this.replacement = this.refill().catch(() => undefined);
    this.refill = undefined;
    return true;
  }
  private async drop() {
    const current = this.next;
    this.next = undefined;
    if (current) await dispose(current);
  }
  async advance() {
    if (this.primed) {
      this.primed = false;
      return !!this.qualified && !!this.next?.slots.size;
    }
    await this.drop();
    const refill = this.refill;
    this.refill = undefined;
    this.next = this.replacement ? await this.replacement : await refill?.();
    this.replacement = undefined;
    return !!this.next?.slots.size;
  }
  async close() {
    this.primed = false;
    this.widths.clear();
    await closeSqlclReadScope(this.reader);
    await this.drop();
    const pending = await this.replacement;
    this.replacement = undefined;
    if (pending) await dispose(pending);
    this.refill = undefined;
  }
}

const pools = new AsyncLocalStorage<BrokerPages>();
const active = new AsyncLocalStorage<PageSession>();
export const brokerPages = () => pools.getStore();
export function currentPageSession() {
  const session = active.getStore();
  return session?.reader === currentReadScope() ? session : undefined;
}

export class BrokerPages {
  private idle: { key: string; session: PageSession; timer: NodeJS.Timeout; released: number } | undefined;
  run<T>(job: () => Promise<T>) {
    return pools.run(this, job);
  }
  private detach() {
    const idle = this.idle;
    this.idle = undefined;
    if (idle) clearTimeout(idle.timer);
    return idle;
  }
  async close() {
    const idle = this.detach();
    if (idle) await idle.session.close();
  }
  async use<T>(key: string, job: () => Promise<T>) {
    const idle = this.detach();
    if (idle && idle.key !== key) await idle.session.close();
    const session = idle?.key === key ? idle.session : new PageSession();
    if (idle?.key === key) session.resume(performance.now() - idle.released);
    const previousQualification = session.qualified;
    let retain = false;
    try {
      const result = await active.run(session, () => withConnectedReads(job, session.reader));
      // Only a confirmed job may promote a fresh offline reserve.
      // A stale qualification from the preceding job is insufficient.
      if (
        session.qualified &&
        session.qualified !== previousQualification &&
        (await session.advance().catch(() => false))
      ) {
        const replaced = this.detach();
        const timer = setTimeout(() => {
          if (this.idle?.session === session) void this.close();
        }, IDLE_MS);
        timer.unref();
        this.idle = { key, session, timer, released: performance.now() };
        retain = true;
        await replaced?.session.close();
      }
      return result;
    } finally {
      if (!retain) await session.close();
    }
  }
}
