import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  assertSourceLease
} from "./chunk-ORCYZTID.mjs";
import {
  safePath
} from "./chunk-6CFHBQDL.mjs";
import {
  relativePath
} from "./chunk-GLADIMS7.mjs";
import {
  atomicWrite,
  hash,
  syncDirectory
} from "./chunk-WNEH6APA.mjs";
import {
  Fault,
  external_exports
} from "./chunk-RSHOSTPD.mjs";

// packages/core/src/composer/journal-writes.ts
import path from "node:path";
import { readFile, mkdir, rm } from "node:fs/promises";
var journalEntry = external_exports.strictObject({
  path: relativePath,
  before: external_exports.string().nullable(),
  after: external_exports.string().nullable(),
  preimage: external_exports.string().nullable(),
  content: external_exports.string().nullable()
});
async function bytes(ctx, relative) {
  const file = await safePath(ctx.root, relative);
  try {
    return await readFile(file);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}
async function currentHash(ctx, file) {
  const current = await bytes(ctx, file);
  return current === null ? null : hash(current);
}
async function durable(ctx, relative, content, precondition) {
  await assertSourceLease(ctx);
  const file = await safePath(ctx.root, relative);
  if (content !== null) return atomicWrite(file, content, precondition);
  await mkdir(path.dirname(file), { recursive: true, mode: 448 });
  await precondition?.();
  await assertSourceLease(ctx);
  await rm(file, { force: true });
  await syncDirectory(path.dirname(file));
}
async function prepareEntry(ctx, entry, code = "SOURCE_DRIFT") {
  const preimage = await bytes(ctx, entry.path);
  if ((preimage ? hash(preimage) : null) !== entry.before || preimage && !Buffer.from(preimage.toString("utf8")).equals(preimage) || (entry.content === null ? null : hash(entry.content)) !== entry.after)
    throw new Fault(
      code,
      "Expected exact UTF-8 preimages before journal preparation: " + entry.path,
      5,
      "conflict"
    );
  return { ...entry, preimage: preimage?.toString("utf8") ?? null };
}
async function writeEntry(ctx, entry, action, options, recheck) {
  const restore = action === "restore", recovery = action !== "write", code = recovery ? "RECOVERY_CONFLICT" : "RECOVERY_REQUIRED";
  if (options.signal?.aborted)
    throw new Fault("RECOVERY_REQUIRED", "Interrupted source commit. Preserve the journal.", 6, "cancelled");
  await assertSourceLease(ctx);
  const actual = await currentHash(ctx, entry.path), expected = restore ? entry.before : entry.after, content = restore ? entry.preimage : entry.content;
  if (actual !== entry.before && (!recovery || actual !== entry.after))
    throw new Fault(code, "Unknown preimage prevents writing " + entry.path, 5);
  if ((content === null ? null : hash(content)) !== expected)
    throw new Fault("JOURNAL_CORRUPT", "Journal bytes differ from their digest.", 5);
  if (recovery && actual === expected) return expected;
  await options.boundary?.(recovery ? "before-recovery-write" : "before-write", entry.path);
  const verify = async () => {
    if (options.signal?.aborted)
      throw new Fault("RECOVERY_REQUIRED", "Cancelled before replacement.", 6, "cancelled");
    await assertSourceLease(ctx);
    if (await currentHash(ctx, entry.path) !== actual)
      throw new Fault(code, "Concurrent edit before writing " + entry.path, 5);
  };
  await recheck?.();
  await verify();
  await durable(ctx, entry.path, content, verify);
  await options.boundary?.(recovery ? "after-recovery-write" : "after-write", entry.path);
  await assertSourceLease(ctx);
  if (await currentHash(ctx, entry.path) !== expected)
    throw new Fault(code, "Postimage differs after writing " + entry.path, 5);
  return expected;
}

export {
  journalEntry,
  bytes,
  currentHash,
  durable,
  prepareEntry,
  writeEntry
};
