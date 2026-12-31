import path from 'node:path';
import { readFile, mkdir, rm } from 'node:fs/promises';
import { z } from 'zod';
import { relativePath, type ProjectContext } from '../config.ts';
import { hash, atomicWrite, syncDirectory } from '../fs.ts';
import { assertSourceLease } from '../source-lease.ts';
import { safePath } from './formats.ts';
import { Fault } from '../result.ts';

export const journalEntry = z.strictObject({
  path: relativePath,
  before: z.string().nullable(),
  after: z.string().nullable(),
  preimage: z.string().nullable(),
  content: z.string().nullable(),
});
export type WriteEntry = z.infer<typeof journalEntry>;
export type Boundary = {
  signal?: AbortSignal | undefined;
  boundary?: ((phase: string, file: string) => Promise<void>) | undefined;
};
export async function bytes(ctx: ProjectContext, relative: string) {
  const file = await safePath(ctx.root, relative);
  try {
    return await readFile(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}
export async function currentHash(ctx: ProjectContext, file: string) {
  const current = await bytes(ctx, file);
  return current === null ? null : hash(current);
}
export async function durable(
  ctx: ProjectContext,
  relative: string,
  content: string | null,
  precondition?: () => Promise<void>,
) {
  await assertSourceLease(ctx);
  const file = await safePath(ctx.root, relative);
  if (content !== null) return atomicWrite(file, content, precondition);
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  await precondition?.();
  await assertSourceLease(ctx);
  await rm(file, { force: true });
  await syncDirectory(path.dirname(file));
}
export async function prepareEntry(
  ctx: ProjectContext,
  entry: Omit<WriteEntry, 'preimage'>,
  code = 'SOURCE_DRIFT',
): Promise<WriteEntry> {
  const preimage = await bytes(ctx, entry.path);
  if (
    (preimage ? hash(preimage) : null) !== entry.before ||
    (preimage && !Buffer.from(preimage.toString('utf8')).equals(preimage)) ||
    (entry.content === null ? null : hash(entry.content)) !== entry.after
  )
    throw new Fault(
      code,
      'Expected exact UTF-8 preimages before journal preparation: ' + entry.path,
      5,
      'conflict',
    );
  return { ...entry, preimage: preimage?.toString('utf8') ?? null };
}
/** Both generations of the journal use this byte-level state machine. Only recovery can accept a postimage. */
export async function writeEntry(
  ctx: ProjectContext,
  entry: WriteEntry,
  action: 'write' | 'restore' | 'resume',
  options: Boundary,
  recheck?: () => Promise<void>,
) {
  const restore = action === 'restore',
    recovery = action !== 'write',
    code = recovery ? 'RECOVERY_CONFLICT' : 'RECOVERY_REQUIRED';
  if (options.signal?.aborted)
    throw new Fault('RECOVERY_REQUIRED', 'Interrupted source commit. Preserve the journal.', 6, 'cancelled');
  await assertSourceLease(ctx);
  const actual = await currentHash(ctx, entry.path),
    expected = restore ? entry.before : entry.after,
    content = restore ? entry.preimage : entry.content;
  if (actual !== entry.before && (!recovery || actual !== entry.after))
    throw new Fault(code, 'Unknown preimage prevents writing ' + entry.path, 5);
  if ((content === null ? null : hash(content)) !== expected)
    throw new Fault('JOURNAL_CORRUPT', 'Journal bytes differ from their digest.', 5);
  if (recovery && actual === expected) return expected;
  await options.boundary?.(recovery ? 'before-recovery-write' : 'before-write', entry.path);
  const verify = async () => {
    if (options.signal?.aborted)
      throw new Fault('RECOVERY_REQUIRED', 'Cancelled before replacement.', 6, 'cancelled');
    await assertSourceLease(ctx);
    if ((await currentHash(ctx, entry.path)) !== actual)
      throw new Fault(code, 'Concurrent edit before writing ' + entry.path, 5);
  };
  await recheck?.();
  await verify();
  await durable(ctx, entry.path, content, verify);
  await options.boundary?.(recovery ? 'after-recovery-write' : 'after-write', entry.path);
  await assertSourceLease(ctx);
  if ((await currentHash(ctx, entry.path)) !== expected)
    throw new Fault(code, 'Postimage differs after writing ' + entry.path, 5);
  return expected;
}
