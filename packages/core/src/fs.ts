import { mkdir, open, readFile, readdir, realpath, rename, lstat, rm, link } from 'node:fs/promises';
import { AsyncLocalStorage } from 'node:async_hooks';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import { hostname } from 'node:os';
import { createHash, randomUUID } from 'node:crypto';
import { Fault } from './result.ts';
export const hash = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
export async function hashFile(file: string) {
  const digest = createHash('sha256');
  for await (const chunk of createReadStream(file)) digest.update(chunk);
  return digest.digest('hex');
}
/**
 * Canonical JSON for persisted deployment digests (target, plan, backup, sync
 * and production-trust identities) with locale-collated key order. Composer uses
 * its own code-point-ordered canonical() in composer/formats.ts; the two digest
 * domains are never cross-compared, and changing either would invalidate
 * persisted digests, including administrator-maintained production marks.
 */
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object')
    return (
      '{' +
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => JSON.stringify(k) + ':' + canonical(v))
        .join(',') +
      '}'
    );
  return JSON.stringify(value);
}
const writeGuard = new AsyncLocalStorage<() => Promise<void>>();
export function guardWrites<T>(guard: () => Promise<void>, body: () => Promise<T>) {
  return writeGuard.run(guard, body);
}
export async function atomicWrite(
  file: string,
  value: string | Buffer | AsyncIterable<Uint8Array>,
  precondition?: () => Promise<void>,
) {
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const temporary = file + '.' + randomUUID() + '.tmp';
  const handle = await open(temporary, 'wx', 0o600);
  try {
    try {
      if (typeof value === 'string' || Buffer.isBuffer(value)) await handle.writeFile(value);
      else for await (const chunk of value) await handle.writeFile(chunk);
      await handle.sync();
    } finally {
      await handle.close();
    }
    await precondition?.();
    await writeGuard.getStore()?.();
    await rename(temporary, file);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
  await syncDirectory(path.dirname(file));
}
/** Persist a renamed or linked directory entry. Windows cannot fsync directories; that is best effort. */
export async function syncDirectory(directory: string) {
  let handle;
  try {
    handle = await open(directory, 'r');
    await handle.sync();
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (
      process.platform === 'win32' ||
      ['EPERM', 'EISDIR', 'EINVAL', 'ENOTSUP', 'EBADF'].includes(code ?? '')
    )
      return;
    throw error;
  } finally {
    await handle?.close();
  }
}
export const writeJson = (file: string, value: unknown) =>
  atomicWrite(file, JSON.stringify(value, null, 2) + '\n');
export async function readJson(file: string): Promise<unknown> {
  return JSON.parse(await readFile(file, 'utf8'));
}
export async function exists(file: string) {
  try {
    await lstat(file);
    return true;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw e;
  }
}
export async function contained(root: string, candidate: string): Promise<string> {
  return (await containedPath(root, candidate)).target;
}
/** Like contained(), but the candidate must be a strict descendant: the root itself is rejected. */
export async function containedChild(root: string, candidate: string): Promise<string> {
  return (await containedPath(root, candidate, true)).target;
}
/** Return the same physical base used to check the target. A second root lookup can race a rename. */
export async function containedPath(root: string, candidate: string, child = false) {
  const base = await realpath(root),
    target = path.resolve(base, candidate);
  const rel = path.relative(base, target);
  if (rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel))
    throw new Fault('PATH_ESCAPE', 'Path escapes the permitted root.', 2);
  if (child && rel === '')
    throw new Fault('PATH_ESCAPE', 'Path must be inside, not equal to, the permitted root.', 2);
  let probe = target;
  while (!(await exists(probe))) probe = path.dirname(probe);
  const physical = await realpath(probe),
    physicalRel = path.relative(base, physical);
  if (physicalRel === '..' || physicalRel.startsWith('..' + path.sep) || path.isAbsolute(physicalRel))
    throw new Fault('SYMLINK_ESCAPE', 'Symlink escapes the permitted root.', 2);
  if (child && probe === target && physicalRel === '')
    throw new Fault('PATH_ESCAPE', 'Path must be inside, not equal to, the permitted root.', 2);
  return { base, target };
}
/**
 * Local preview state (seed SQL, REST mocks and the live preview.sqlite) under
 * an application source root. It is never application source: inventories and
 * recursive source copies skip it, so a running preview cannot change source
 * digests or reach validation stages, bundles, snapshots or backups.
 */
export const PREVIEW_STATE_DIR = '.apex-local';
/** cp() filter that leaves the root-level preview state directory behind. */
export const withoutPreviewState = (root: string) => (source: string) => {
  const rel = path.relative(root, source);
  return rel !== PREVIEW_STATE_DIR && !rel.startsWith(PREVIEW_STATE_DIR + path.sep);
};
/** Bound independent filesystem work and join every worker before returning control to a writer.
 * The output order is the input order, regardless of filesystem scheduling. */
export async function parallelFiles<T, R>(
  inputs: readonly T[],
  processFile: (input: T) => Promise<R>,
): Promise<R[]> {
  const output = new Array<R>(inputs.length);
  let next = 0;
  const workers = await Promise.allSettled(
    Array.from({ length: Math.min(8, inputs.length) }, async () => {
      while (next < inputs.length) {
        const i = next++;
        output[i] = await processFile(inputs[i]!);
      }
    }),
  );
  for (const worker of workers) if (worker.status === 'rejected') throw worker.reason;
  return output;
}
export async function inventory(root: string): Promise<Record<string, string>> {
  return scanInventory(root);
}
/** Retain a small, operation-local set of the exact APEXlang bytes used for hashing.
 * The regular manifest path never allocates a source cache. Never trust a timestamp. */
export async function apexSnapshot(root: string) {
  let remaining = 8 * 1024 * 1024;
  const text = new Map<string, string>();
  const hashes = await scanInventory(root, (file, bytes) => {
    if (file.endsWith('.apx') && remaining >= bytes.length && text.size < 2048) {
      remaining -= bytes.length;
      text.set(file, bytes.toString('utf8'));
    }
  });
  return {
    root,
    hashes,
    async read(file: string) {
      const saved = text.get(file);
      if (saved !== undefined) return saved;
      const fresh = await readFile(await contained(root, file));
      if (hash(fresh) !== hashes[file])
        throw new Fault('SOURCE_DRIFT', 'Source changed during local preparation.', 5);
      return fresh.toString('utf8');
    },
  };
}
async function scanInventory(root: string, onFile?: (file: string, bytes: Buffer) => void) {
  const out: Record<string, string> = {};
  const files: string[] = [];
  let dirs = [root];
  while (dirs.length) {
    const level = dirs;
    dirs = [];
    await parallelFiles(level, async (dir) => {
      for (const entry of await readdir(dir, { withFileTypes: true })) {
        const file = path.join(dir, entry.name);
        if (entry.isSymbolicLink())
          throw new Fault('SYMLINK_NOT_ALLOWED', 'Source and bundle inventories reject symlinks.', 2);
        if (dir === root && entry.name === PREVIEW_STATE_DIR && entry.isDirectory()) continue;
        if (entry.isDirectory()) dirs.push(file);
        else if (entry.isFile()) files.push(file);
        else throw new Fault('SPECIAL_FILE_NOT_ALLOWED', 'Source inventories accept regular files only.', 2);
      }
    });
  }
  // Bound open files and streaming buffers across the entire tree. Always read fresh bytes:
  // these digests guard plans/backups, so an mtime-based cache would hide source changes.
  await parallelFiles(files, async (file) => {
    const info = await lstat(file);
    if (info.isSymbolicLink())
      throw new Fault('SYMLINK_NOT_ALLOWED', 'Source and bundle inventories reject symlinks.', 2);
    if (!info.isFile())
      throw new Fault('SPECIAL_FILE_NOT_ALLOWED', 'Source inventories accept regular files only.', 2);
    const relative = path.relative(root, file).split(path.sep).join('/');
    if (info.size <= 1024 * 1024) {
      const bytes = await readFile(file);
      out[relative] = hash(bytes);
      onFile?.(relative, bytes);
    } else out[relative] = await hashFile(file);
  });
  return Object.fromEntries(Object.entries(out).sort());
}
/** Publish a content-addressed file without replacing a competing writer's bytes.
 * Callers verify the winner. The fallback keeps atomic rename on filesystems without links. */
export async function publishOnce(file: string, content: string) {
  const stage = file + '.' + randomUUID() + '.prepared';
  await atomicWrite(stage, content);
  try {
    try {
      await link(stage, file);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === 'EEXIST') return;
      if (!['EPERM', 'ENOTSUP', 'ENOSYS', 'EXDEV', 'EOPNOTSUPP'].includes(code ?? '')) throw error;
      for (let attempt = 0; ; attempt++) {
        try {
          await withLock(file + '.lock', async (assertHeld) => {
            if (!(await exists(file))) {
              await assertHeld();
              await rename(stage, file);
            }
          });
          break;
        } catch (failure) {
          if (!(failure instanceof Fault) || failure.code !== 'LOCKED' || attempt >= 25) throw failure;
          if (await exists(file)) return;
          await new Promise((resolve) => setTimeout(resolve, 10));
        }
      }
    }
    await syncDirectory(path.dirname(file));
  } finally {
    await rm(stage, { force: true });
  }
}
/** Locks without complete owner records are never silently reclaimed. */
export const LOCK_CORRUPT_AFTER_MS = 30000;
async function createLock(file: string, owner: string) {
  // Publish a fully written owner record with link(): other runners see either
  // no lock or a complete one, never an empty file from an interrupted write.
  const temporary = file + '.' + randomUUID() + '.owner';
  const handle = await open(temporary, 'wx', 0o600);
  try {
    try {
      await handle.writeFile(owner);
      await handle.sync();
    } finally {
      await handle.close();
    }
    try {
      await link(temporary, file);
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === 'EEXIST') throw error;
      if (!['EPERM', 'ENOTSUP', 'ENOSYS', 'EXDEV', 'EOPNOTSUPP'].includes(code ?? '')) throw error;
    }
    // File systems without hard links keep exclusive creation.
    const fallback = await open(file, 'wx', 0o600);
    try {
      await fallback.writeFile(owner);
      await fallback.sync();
    } finally {
      await fallback.close();
    }
  } finally {
    await rm(temporary, { force: true });
  }
}
export async function withLock<T>(
  file: string,
  action: (assertHeld: () => Promise<void>) => Promise<T>,
): Promise<T> {
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const recovery = file + '.recovery';
  if (await exists(recovery))
    throw new Fault(
      'LOCKED',
      'Lock recovery is in progress; inspect a stale recovery gate before retry.',
      5,
      'conflict',
    );
  if (await exists(file)) {
    let owner: { pid: number; hostname?: string } | undefined;
    try {
      owner = (await readJson(file)) as typeof owner;
    } catch {
      /* Incomplete ownership stays blocked. */
    }
    if (!owner || typeof owner !== 'object' || !Number.isInteger(owner.pid)) {
      let age = 0;
      try {
        age = Date.now() - (await lstat(file)).mtimeMs;
      } catch {
        /* Released concurrently; exclusive creation below decides. */
      }
      if (age > LOCK_CORRUPT_AFTER_MS)
        throw new Fault(
          'LOCK_CORRUPT',
          `Lock file ${file} has no readable owner (an interrupted earlier process left it). Confirm no apexrest operation is running on any host, then delete that file and retry.`,
          5,
          'conflict',
        );
    }
    if (owner && owner.hostname === hostname() && Number.isInteger(owner.pid) && owner.pid > 0) {
      let dead = false;
      try {
        process.kill(owner.pid, 0);
      } catch (error) {
        dead = (error as NodeJS.ErrnoException).code === 'ESRCH';
      }
      if (dead) {
        try {
          await mkdir(recovery, { mode: 0o700 });
        } catch {
          throw new Fault('LOCKED', 'Another runner owns lock recovery.', 5, 'conflict');
        }
        try {
          const current = (await readJson(file)) as { pid: number; hostname: string };
          if (current.pid === owner.pid && current.hostname === owner.hostname) await rm(file);
        } finally {
          await rm(recovery, { recursive: true, force: true });
        }
      }
    }
  }
  const ownerBytes = JSON.stringify({
    pid: process.pid,
    hostname: hostname(),
    nonce: randomUUID(),
    createdAt: new Date().toISOString(),
  });
  try {
    await createLock(file, ownerBytes);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'EEXIST')
      throw new Fault(
        'LOCKED',
        'Another operation holds the lock. Inspect its owner before recovery.',
        5,
        'conflict',
      );
    throw e;
  }
  const held = async () =>
    !(await exists(recovery)) && (await readFile(file, 'utf8').catch(() => undefined)) === ownerBytes;
  const assertHeld = async () => {
    if (!(await held()))
      throw new Fault('LEASE_LOST', 'Writer ownership changed. Reconcile before retrying.', 5, 'conflict');
  };
  try {
    await assertHeld();
    return await action(assertHeld);
  } finally {
    if (await held()) await rm(file, { force: true });
  }
}
