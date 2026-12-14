import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  scaffoldSchema
} from "./chunk-TUEV5GFG.mjs";
import {
  applicationManifest
} from "./chunk-Y54VKGQZ.mjs";
import {
  revisionOf
} from "./chunk-MT47VMY7.mjs";
import {
  assertReadable,
  assertSourceLease,
  committedView,
  safePath,
  withSourceWriter
} from "./chunk-J6OUCODR.mjs";
import {
  relativePath
} from "./chunk-PMB2KA5B.mjs";
import {
  atomicWrite,
  canonical,
  exists,
  hash,
  inventory,
  publishOnce,
  syncDirectory
} from "./chunk-GYCYDSSF.mjs";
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
  return await exists(file) ? await readFile(file) : null;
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

// packages/core/src/source-journal.ts
import { randomUUID } from "node:crypto";
var sha = external_exports.string().regex(/^[a-f0-9]{64}$/u);
var reads = external_exports.record(relativePath, sha.nullable());
var origin = external_exports.enum(["changeSet", "module", "repair", "workers", "scaffold"]);
var shape = external_exports.strictObject({
  version: external_exports.literal(1),
  kind: origin,
  project: external_exports.string(),
  root: sha,
  configuration: sha,
  profile: external_exports.string(),
  source: external_exports.record(relativePath, sha),
  readSet: reads,
  records: external_exports.array(journalEntry).max(256),
  details: external_exports.record(external_exports.string(), external_exports.unknown()),
  emission: scaffoldSchema.optional()
});
var active = ".apexrest/authoring/journal.json";
var frozen = (digest2) => ".apexrest/authoring/plans/" + sha.parse(digest2) + ".json";
var log = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  id: external_exports.uuid(),
  phase: external_exports.enum(["prepared", "writing", "completed", "recovery-required"]),
  planDigest: sha,
  action: external_exports.enum(["write", "resume", "restore"]),
  records: external_exports.array(journalEntry).max(256),
  completed: external_exports.array(relativePath),
  observed: reads,
  revision: sha.nullable()
});
var digest = (a) => hash(canonical(a));
var pathFor = (ctx, file) => ctx.config.application.sourceDir + "/" + file;
function assertScope(ctx, plan) {
  if (plan.project !== ctx.config.projectId || plan.root !== hash(ctx.root) || plan.configuration !== digest(ctx.config))
    throw new Fault("SOURCE_DRIFT", "Plan belongs to another project configuration.", 5, "conflict");
  const paths = /* @__PURE__ */ new Set();
  for (const entry of plan.records) {
    const file = entry.path, within = file.startsWith(pathFor(ctx, "")), app = within ? file.slice(pathFor(ctx, "").length) : "";
    const module = ["module", "scaffold", "workers"].includes(plan.kind);
    const local = module && (file === ".apexrest/scaffold.json" || /^\.apexrest\/modules\/[a-z][a-z0-9-]{0,62}\.json$/u.test(file));
    const allowed = within && app.endsWith(".apx") && (module || /^pages\/[^/]+\.apx$/u.test(app) || /^shared-components\/lovs\/[^/]+\.apx$/u.test(app));
    if (!local && !allowed || file.includes("\\") || file.split("/").some((s) => ["", ".", "..", ".apex", ".apex-local"].includes(s)) || paths.has(file) || entry.before !== (entry.preimage === null ? null : hash(entry.preimage)) || entry.after !== (entry.content === null ? null : hash(entry.content)) || entry.before !== plan.readSet[file] || within && (plan.source[app] ?? null) !== entry.before)
      throw new Fault("AUTHOR_SCOPE_INVALID", "Invalid planned identity or bytes: " + file, 5);
    paths.add(file);
  }
}
async function planWrites(ctx, options) {
  assertReadable(ctx.root);
  const { kind, profile, source, details } = options;
  const readSet = { ...options.readSet };
  const records = [];
  for (const file of Object.keys(options.writes).sort(
    (a, b) => Number(a.startsWith(".apexrest/")) - Number(b.startsWith(".apexrest/")) || a.localeCompare(b)
  )) {
    const content = options.writes[file], after = content === null ? null : hash(content);
    const before = file.startsWith(pathFor(ctx, "")) ? source[file.slice(pathFor(ctx, "").length)] ?? null : readSet[file];
    if (before === void 0 || Object.hasOwn(readSet, file) && before !== readSet[file])
      throw new Fault("SOURCE_DRIFT", "Missing or inconsistent preimage for " + file, 5);
    readSet[file] = before;
    if (before !== after) records.push(await prepareEntry(ctx, { path: file, before, after, content }));
  }
  const plan = shape.parse(
    JSON.parse(
      JSON.stringify({
        version: 1,
        kind,
        profile,
        source,
        project: ctx.config.projectId,
        root: hash(ctx.root),
        configuration: digest(ctx.config),
        readSet,
        records,
        details,
        ...options.emission ? { emission: options.emission } : {}
      })
    )
  );
  assertScope(ctx, plan);
  if (Buffer.byteLength(JSON.stringify(plan)) > 16 * 1024 * 1024)
    throw new Fault(
      "AUTHOR_PLAN_LIMIT",
      "Split the operation into smaller independently reviewable changes.",
      2
    );
  await inspect(ctx, plan, "before");
  assertReadable(ctx.root);
  return plan;
}
function projected(ctx, plan) {
  const next = { ...plan.source };
  for (const entry of plan.records) {
    if (!entry.path.startsWith(pathFor(ctx, ""))) continue;
    const file = entry.path.slice(pathFor(ctx, "").length);
    if (entry.after === null) delete next[file];
    else next[file] = entry.after;
  }
  return next;
}
async function freezeWrites(ctx, plan) {
  assertScope(ctx, plan);
  const planDigest = digest(plan), planFile = frozen(planDigest);
  const file = await safePath(ctx.root, planFile);
  await publishOnce(file, JSON.stringify(plan, null, 2) + "\n");
  const stored = await bytes(ctx, planFile);
  try {
    if (!stored || digest(JSON.parse(stored.toString("utf8"))) !== planDigest) throw Error("Different plan");
  } catch {
    throw new Fault("PLAN_TAMPERED", "Stored authoring plan changed.", 5);
  }
  const diff = plan.records.map(({ path: path2, before, after, preimage, content }) => ({
    file: path2,
    before,
    after,
    removed: preimage,
    added: content
  }));
  const manifest = await applicationManifest(ctx, plan.source, projected(ctx, plan), planDigest, true);
  return {
    kind: plan.kind,
    planFile,
    planDigest,
    profile: plan.profile,
    sourceRevision: revisionOf(plan.source),
    plannedRevision: revisionOf(projected(ctx, plan)),
    manifest: { ...manifest, readSet: plan.readSet },
    noOp: !plan.records.length,
    writeSet: plan.records.map(({ path: path2, before, after }) => ({ path: path2, before, after })),
    details: plan.details,
    diff
  };
}
async function readAuthorPlan(ctx, expected) {
  const raw = await bytes(ctx, frozen(expected));
  if (!raw) throw new Fault("PLAN_NOT_FOUND", "Review and freeze the authoring plan first.", 5);
  let plan;
  try {
    plan = shape.parse(JSON.parse(raw.toString("utf8")));
  } catch {
    throw new Fault("PLAN_TAMPERED", "Invalid frozen authoring plan.", 5);
  }
  if (digest(plan) !== expected)
    throw new Fault("PLAN_TAMPERED", "Frozen authoring bytes differ from the reviewed digest.", 5);
  assertScope(ctx, plan);
  return plan;
}
async function inspect(ctx, plan, expect) {
  const current = await inventory(await safePath(ctx.root, ctx.config.application.sourceDir));
  const expected = { ...plan.source }, observed = {}, entries = new Map(plan.records.map((e) => [e.path, e]));
  for (const [file, before] of Object.entries(plan.readSet)) {
    const entry = entries.get(file);
    const relative = file.startsWith(pathFor(ctx, "")) ? file.slice(pathFor(ctx, "").length) : "";
    const actual = relative && Object.hasOwn(current, relative) ? current[relative] : await currentHash(ctx, file);
    if (!entry ? actual !== before : expect === "either" ? actual !== before && actual !== entry.after : actual !== entry[expect])
      throw new Fault(
        expect === "before" ? "SOURCE_DRIFT" : "RECOVERY_CONFLICT",
        "Changed or unknown bytes at " + file,
        5,
        "conflict",
        { file }
      );
    if (entry) {
      observed[file] = actual;
      if (file.startsWith(pathFor(ctx, ""))) {
        const relative2 = file.slice(pathFor(ctx, "").length);
        if (actual === null) delete expected[relative2];
        else expected[relative2] = actual;
      }
    }
  }
  if (digest(current) !== digest(expected))
    throw new Fault(
      expect === "before" ? "SOURCE_DRIFT" : "RECOVERY_CONFLICT",
      "Application inventory differs from the frozen source snapshot.",
      5,
      "conflict"
    );
  return { observed, revision: revisionOf(current) };
}
async function existing(ctx) {
  const raw = await bytes(ctx, active);
  if (!raw) return null;
  try {
    const record = log.parse(JSON.parse(raw.toString("utf8")));
    const names = new Set(record.records.map((e) => e.path));
    if (record.completed.some((p) => !names.has(p)) || new Set(record.completed).size !== record.completed.length || record.phase === "completed" && (!record.revision || record.completed.length !== record.records.length))
      throw new Error();
    return record;
  } catch {
    throw new Fault("JOURNAL_CORRUPT", "Authoring journal needs manual inspection.", 5);
  }
}
function pageScope(ctx, plan) {
  const prefix = pathFor(ctx, "");
  const records = plan.records.filter((r) => r.path.startsWith(prefix));
  if (!records.length || records.some(
    (r) => !r.before || !r.after || !/^pages\/p\d{5}[-\w]*\.apx$/u.test(r.path.slice(prefix.length))
  ))
    return;
  return records.map((r) => r.path.slice(prefix.length)).sort();
}
async function committedPages(ctx, digest2) {
  const record = await existing(ctx);
  if (!record || record.phase !== "completed" || record.action === "restore" || record.planDigest !== digest2)
    throw new Fault("AUTHOR_REVISION_CHANGED", "Expected the last completed author plan on this project.", 5);
  const plan = await readAuthorPlan(ctx, digest2), files = pageScope(ctx, plan);
  if (!files)
    throw new Fault(
      "AUTHOR_SCOPE_INVALID",
      "A page delivery requires changes to existing page files only.",
      5
    );
  const state = await inspect(ctx, plan, "after").catch((error) => {
    if (error instanceof Fault && error.code === "RECOVERY_CONFLICT")
      throw new Fault(
        "SOURCE_DRIFT",
        "Sources changed since the author commit. Review a new page change set.",
        5,
        "conflict"
      );
    throw error;
  });
  if (state.revision !== record.revision)
    throw new Fault("AUTHOR_REVISION_CHANGED", "The completed author revision changed.", 5);
  return { files, source: plan.source, revision: state.revision };
}
async function currentAuthorPlan(ctx, files) {
  const record = await existing(ctx);
  if (!record || record.phase !== "completed" || record.action === "restore" || record.revision !== revisionOf(files))
    return;
  const plan = await readAuthorPlan(ctx, record.planDigest);
  if (canonical(projected(ctx, plan)) !== canonical(files))
    throw new Fault("SOURCE_DRIFT", "Completed authoring revision differs from its plan.", 5);
  return plan;
}
async function writeLog(ctx, record) {
  const serialized = JSON.stringify(record, null, 2) + "\n";
  await durable(ctx, active, serialized);
  return hash(serialized);
}
async function result(ctx, record, plan, reused = false) {
  const restore = record.action === "restore";
  const after = projected(ctx, plan);
  const manifest = await applicationManifest(
    ctx,
    restore ? after : plan.source,
    restore ? plan.source : after,
    record.id
  );
  if (!reused) committedView(ctx, manifest, plan.records, restore);
  return {
    status: restore ? "restored" : plan.records.length ? "materialized" : "no-op",
    journalId: record.id,
    journal: active,
    planDigest: record.planDigest,
    reused,
    revision: record.revision,
    changedFiles: record.completed,
    ...!restore && pageScope(ctx, plan) ? { ship: { authorPlan: record.planDigest } } : {},
    observed: record.observed,
    manifest: { ...manifest, readSet: plan.readSet },
    databaseEffects: [],
    compiler: "not-run",
    preview: "not-run"
  };
}
async function execute(ctx, plan, record, options) {
  const restore = record.action === "restore";
  await writeLog(ctx, record);
  try {
    await options.boundary?.("prepared", active);
    record.phase = "writing";
    let checkpoint = await writeLog(ctx, record);
    const verify = async () => {
      await assertSourceLease(ctx);
      const persisted = await bytes(ctx, active);
      if (!persisted || hash(persisted) !== checkpoint)
        throw new Fault("LEASE_LOST", "Active journal changed.", 5);
      const { observed } = await inspect(ctx, plan, "either");
      if (digest(observed) !== digest(record.observed))
        throw new Fault("RECOVERY_CONFLICT", "Source changed after its previous checkpoint.", 5);
    };
    for (const entry of restore ? [...record.records].reverse() : record.records) {
      if (options.boundary || record.action !== "write") await verify();
      const post = await writeEntry(ctx, entry, record.action, options, verify);
      record.observed[entry.path] = post;
      record.completed.push(entry.path);
      checkpoint = await writeLog(ctx, record);
      await options.boundary?.("checkpoint", entry.path);
    }
    await options.boundary?.("before-complete", active);
    await verify();
    record.revision = (await inspect(ctx, plan, restore ? "before" : "after")).revision;
    record.phase = "completed";
    await writeLog(ctx, record);
  } catch (error) {
    const current = await existing(ctx).catch(() => null);
    if (current?.id === record.id && current.phase !== "completed" && current.planDigest === record.planDigest && digest(current.records) === digest(plan.records))
      await writeLog(ctx, { ...current, phase: "recovery-required" }).catch(() => {
      });
    throw new Fault(
      "RECOVERY_REQUIRED",
      "Inspect the interrupted authoring journal before an explicit resume or restore.",
      options.signal?.aborted ? 6 : 5,
      options.signal?.aborted ? "cancelled" : "blocked",
      {
        journal: active,
        journalId: record.id,
        planDigest: record.planDigest,
        cause: error instanceof Fault ? error.code : "INTERRUPTED"
      }
    );
  }
  return result(ctx, record, plan);
}
function commitWrites(ctx, expected, options = {}) {
  return withSourceWriter(ctx, async () => {
    const plan = await readAuthorPlan(ctx, expected), previous = await existing(ctx);
    if (previous?.phase === "completed" && previous.planDigest === expected && previous.action !== "restore") {
      await inspect(ctx, plan, "after");
      return result(ctx, previous, plan, true);
    }
    if ((plan.kind === "repair" || plan.kind === "workers") && !options.verify)
      throw new Fault("REPAIR_PROOF_INVALID", "Recheck the compiler identity before commit.", 5);
    await options.verify?.(plan);
    const { observed } = await inspect(ctx, plan, "before");
    if (options.signal?.aborted)
      throw new Fault("CANCELLED", "Cancelled before journal preparation.", 6, "cancelled");
    if (previous)
      await durable(
        ctx,
        ".apexrest/authoring/journals/" + previous.id + ".json",
        JSON.stringify(previous, null, 2) + "\n"
      );
    return execute(
      ctx,
      plan,
      {
        schemaVersion: 1,
        id: randomUUID(),
        phase: "prepared",
        planDigest: expected,
        records: plan.records,
        action: "write",
        completed: [],
        observed,
        revision: null
      },
      options
    );
  });
}
var recoveryRequest = external_exports.strictObject({
  version: external_exports.literal(1),
  kind: external_exports.literal("recover"),
  journalId: external_exports.uuid(),
  planDigest: sha,
  action: external_exports.enum(["resume", "restore"]),
  expectedRecoveryDigest: sha.optional()
});
function recoverWrites(ctx, input, options = {}) {
  return withSourceWriter(
    ctx,
    async () => {
      const record = await existing(ctx), plan = await readAuthorPlan(ctx, input.planDigest);
      if (!record || record.planDigest !== input.planDigest || record.id !== input.journalId || digest(record.records) !== digest(plan.records))
        throw new Fault("RECOVERY_CONFLICT", "Recovery does not identify this frozen journal.", 5);
      if (record.phase === "completed") {
        if (record.action !== input.action)
          throw new Fault("RECOVERY_NOT_REQUIRED", "This operation has already completed.", 5);
        await inspect(ctx, plan, input.action === "restore" ? "before" : "after");
        return result(ctx, record, plan, true);
      }
      const { observed, revision } = await inspect(ctx, plan, "either");
      const review = {
        journalId: record.id,
        planDigest: record.planDigest,
        action: input.action,
        observed,
        revision,
        remaining: record.records.filter((e) => observed[e.path] !== e[input.action === "resume" ? "after" : "before"]).map((e) => e.path)
      };
      const recoveryDigest = digest(review);
      if (!input.expectedRecoveryDigest) return { ...review, recoveryDigest, status: "planned" };
      if (input.expectedRecoveryDigest !== recoveryDigest)
        throw new Fault("RECOVERY_CONFLICT", "Recovery projection changed since review.", 5);
      return execute(
        ctx,
        plan,
        { ...record, phase: "prepared", action: input.action, observed, completed: [], revision: null },
        options
      );
    },
    "author"
  );
}

export {
  journalEntry,
  bytes,
  currentHash,
  durable,
  prepareEntry,
  writeEntry,
  sha,
  planWrites,
  projected,
  freezeWrites,
  readAuthorPlan,
  inspect,
  committedPages,
  currentAuthorPlan,
  commitWrites,
  recoveryRequest,
  recoverWrites
};
