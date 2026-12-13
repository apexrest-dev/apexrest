import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  lovContext
} from "./chunk-I53GJX2H.mjs";
import {
  scaffoldSchema,
  sharedLovLines
} from "./chunk-CI26APWP.mjs";
import {
  allocatePage,
  applicationManifest,
  bytes,
  currentHash,
  declarationIdentity,
  durable,
  journalEntry,
  prepareEntry,
  processMappings,
  scaffoldMapping,
  writeEntry
} from "./chunk-4YIFF5U6.mjs";
import {
  COMPOSER_262_PROFILE,
  committedView,
  composerProfiles,
  parseApexLang,
  safePath
} from "./chunk-ENSHKJHL.mjs";
import {
  revisionOf
} from "./chunk-Q7JTHMRV.mjs";
import {
  syncPath
} from "./chunk-KBPFW5BD.mjs";
import {
  assertReadable,
  assertSourceLease,
  sourceMmdVersion,
  withSourceWriter
} from "./chunk-MR7A4SP3.mjs";
import {
  relativePath
} from "./chunk-7QJOGEEY.mjs";
import {
  canonical,
  exists,
  hash,
  inventory,
  publishOnce,
  readJson
} from "./chunk-75ASIGH2.mjs";
import {
  external_exports
} from "./chunk-FUA5Z5NI.mjs";
import {
  Fault
} from "./chunk-4JGF2OWO.mjs";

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
    const actual = await currentHash(ctx, file);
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
        const relative = file.slice(pathFor(ctx, "").length);
        if (actual === null) delete expected[relative];
        else expected[relative] = actual;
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
async function writeLog(ctx, record) {
  await durable(ctx, active, JSON.stringify(record, null, 2) + "\n");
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
    await writeLog(ctx, record);
    const verify = async () => {
      await assertSourceLease(ctx);
      const persisted = await existing(ctx);
      if (!persisted || digest(persisted) !== digest(record))
        throw new Fault("LEASE_LOST", "Active journal changed.", 5);
      const { observed } = await inspect(ctx, plan, "either");
      if (digest(observed) !== digest(record.observed))
        throw new Fault("RECOVERY_CONFLICT", "Source changed after its previous checkpoint.", 5);
    };
    for (const entry of restore ? [...record.records].reverse() : record.records) {
      await verify();
      const post = await writeEntry(ctx, entry, record.action, options, verify);
      record.observed[entry.path] = post;
      record.completed.push(entry.path);
      await writeLog(ctx, record);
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

// packages/core/src/recipe-catalog.ts
import { readFile } from "node:fs/promises";
import path from "node:path";
var recipeVersion = "1.0.0";
var recipeFamilies = {
  "work-queue": ["interactiveReport", "form", "pageItem", "button", "process", "branch"],
  "map-report": ["map", "layer", "classicReport", "pageItem", "dynamicAction"],
  "master-detail": ["interactiveGrid", "process"],
  "editable-grid": ["interactiveGrid", "process"],
  "faceted-search": ["facetedSearch", "classicReport"],
  "event-calendar": ["calendar", "form", "pageItem", "process", "dynamicAction"],
  "report-form": ["interactiveReport", "form", "pageItem", "process"],
  "filtered-dashboard": ["cards", "chart", "pageItem", "dynamicAction"]
};
async function recipeProfile(ctx, strict = true) {
  assertReadable(ctx.root);
  const root = await syncPath(ctx, ctx.config.application.sourceDir);
  const mmd = await sourceMmdVersion(root);
  const release = ctx.config.toolchain.profile ?? (mmd?.startsWith("26.2.") ? "26.2" : "26.1");
  const profile = release === "26.2" ? COMPOSER_262_PROFILE : "profile:apex261-ut261-mmd3102";
  const pin = composerProfiles[profile];
  const lock = await readFile(await syncPath(ctx, ctx.config.toolchain.lockFile));
  const artifacts = JSON.parse(lock.toString("utf8")).artifacts;
  const builds = artifacts?.filter((item) => item.id === "sqlcl").map((item) => item.version) ?? [];
  if (strict && mmd !== pin.mmd || mmd?.startsWith("26.") && mmd !== pin.mmd || builds.some((v) => v !== pin.sqlcl))
    throw new Fault(
      "RECIPE_PROFILE_MISMATCH",
      "Project profile, compiler lock and Oracle MMD must agree.",
      5
    );
  return {
    profile,
    release,
    mmd,
    sqlcl: pin.sqlcl,
    lockDigest: hash(lock),
    configurationDigest: hash(canonical(ctx.config))
  };
}
function recipeDescriptor(id, profile, version = recipeVersion) {
  const families = recipeFamilies[id];
  if (!Object.hasOwn(recipeFamilies, id) || !families || version !== recipeVersion || !Object.hasOwn(composerProfiles, profile))
    throw new Fault("RECIPE_UNSUPPORTED", "Unknown recipe, version or compatibility profile.", 2);
  const descriptor = {
    id,
    version,
    profile,
    inputSchema: "resources/schemas/recipe.schema.json",
    componentFamilies: families,
    prerequisites: [
      "reviewed entity digests",
      "explicit authorization",
      "unoccupied or unchanged managed pages"
    ],
    limitations: ["source only", "requires separate Oracle validation and authorized import"],
    evidence: { repository: "fixture", compiler: "not-run-for-this-request", native: "unverified" }
  };
  return { ...descriptor, digest: hash(canonical(descriptor)) };
}
async function resolveScaffoldLovs(ctx, source) {
  const spec = structuredClone(source);
  const dependencies = [];
  const resources = /* @__PURE__ */ new Map();
  for (const page of spec.pages)
    for (const item of page.items ?? []) {
      const ref = item.lov;
      if (!ref || Array.isArray(ref) || !("shared" in ref)) continue;
      const fail = (reason) => new Fault("SHARED_LOV_UNSUPPORTED", item.name + ": " + reason, 5, "blocked", {
        item: item.name,
        lov: ref.shared
      });
      if (item.type !== "selectList" || item.primaryKey || item.dataType === "date" || item.dataType === "timestamp")
        throw fail("Expected a writable non-key string or number select list.");
      if (item.required && ref.nullable || ref.nullDisplay && !(ref.nullable ?? !item.required))
        throw fail("Null display settings contradict the field contract.");
      const { profile, release } = await recipeProfile(ctx);
      if (release !== "26.2") throw fail("Shared list bindings require the pinned 26.2 profile.");
      if (ref.returnType && item.dataType && ref.returnType !== item.dataType)
        throw fail("Shared return type differs from the form source.");
      let resource = resources.get(ref.shared);
      if (!resource) {
        try {
          resource = await lovContext(ctx, ref.shared);
        } catch (error) {
          if (error instanceof Fault)
            throw new Fault(error.code, item.name + ": " + error.message, error.exitCode, error.status, {
              ...error.details,
              item: item.name
            });
          throw error;
        }
        resources.set(ref.shared, resource);
      }
      const { lov, file, digest: digest2 } = resource;
      if (ref.digest && ref.digest !== digest2)
        throw new Fault("SOURCE_DRIFT", item.name + ": reviewed shared LOV changed.", 5);
      if (hash(await readFile(await syncPath(ctx, file))) !== digest2)
        throw fail("Shared LOV preimage changed.");
      sharedLovLines(lov.id, []);
      if (lov.location === "staticValues") {
        const entries = lov.entries ?? [];
        if (!entries.length || entries.some(
          (e) => !e.display || !e.return || (item.dataType ?? ref.returnType) === "number" && !/^[+-]?\d+(?:\.\d+)?$/u.test(e.return)
        ) || new Set(entries.map((e) => e.return)).size !== entries.length)
          throw fail("Expected distinct typed returns and display values.");
      } else if (!lov.query || !lov.display || !lov.return || lov.type !== "sqlQuery" || lov.location !== "localDatabase")
        throw fail("Expected a static or mapped local SQL LOV.");
      ref.shared = lov.id;
      ref.digest = digest2;
      dependencies.push({
        item: item.name,
        type: "selectList",
        id: lov.id,
        file,
        digest: digest2,
        semanticDigest: hash(canonical(lov)),
        owner: "existing-reference",
        profile,
        consumers: [item.name],
        qualification: "source-checked"
      });
    }
  for (const dep of dependencies)
    dep.consumers = dependencies.filter((other) => other.id === dep.id).map((other) => other.item).sort();
  return { spec, dependencies };
}
async function checkReadSet(ctx, files) {
  for (const [file, expected] of Object.entries(files))
    if (hash(await readFile(await syncPath(ctx, file))) !== expected)
      throw new Fault("SOURCE_DRIFT", "Reviewed dependency changed: " + file, 5, "conflict");
}
async function planRecipeAllocations(ctx, spec) {
  assertReadable(ctx.root);
  const root = await syncPath(ctx, ctx.config.application.sourceDir);
  const before = await inventory(root);
  const stateFile = await syncPath(ctx, ".apexrest/scaffold.json");
  const ownership = await exists(stateFile) ? await readJson(stateFile) : { files: {} };
  const used = /* @__PURE__ */ new Set(), managed = /* @__PURE__ */ new Map(), aliases = /* @__PURE__ */ new Map();
  const occupied = /* @__PURE__ */ new Map(), existing2 = /* @__PURE__ */ new Map();
  const files = Object.keys(before).filter((f) => f.startsWith("pages/") && f.endsWith(".apx"));
  for (const file of files) {
    const text = await readFile(await syncPath(ctx, path.join(root, file)), "utf8");
    for (const node of parseApexLang(text, file)) {
      if (node.type !== "page") continue;
      const number = Number(node.id);
      if (used.has(number) || managed.has(number))
        throw new Fault("ALLOCATION_CONFLICT", "Duplicate page " + number + ".", 5);
      if (ownership.files[file] === before[file]) managed.set(number, file);
      else used.add(number);
      if (typeof node.props.alias === "string") aliases.set(node.props.alias.toLowerCase(), number);
    }
    if (text.includes("executionMappingIdentifier"))
      for (const [id, mapping] of processMappings(text)) {
        const owner = file + "#" + id;
        if (occupied.has(mapping))
          throw new Fault("ALLOCATION_CONFLICT", "Duplicate process execution mapping " + mapping, 5);
        occupied.set(mapping, owner);
        existing2.set(owner, mapping);
      }
  }
  const entries = [];
  const seen = /* @__PURE__ */ new Set();
  for (const page of spec.pages) {
    allocatePage(used, page.id);
    let alias = page.alias?.toLowerCase() ?? (page.name.toLowerCase().replace(/[^a-z0-9]+/gu, "-").replace(/^-|-$/gu, "") || "page");
    const base = alias;
    for (let attempt = 0; alias === "page" || aliases.has(alias) && aliases.get(alias) !== page.id; attempt++) {
      if (page.alias) throw new Fault("ALLOCATION_CONFLICT", "Occupied page alias " + alias, 5);
      alias = base + "-" + page.id + (attempt ? "-" + attempt : "");
    }
    aliases.set(alias, page.id);
    const name = managed.get(page.id) ?? "pages/p" + String(page.id).padStart(5, "0") + "-" + alias + ".apx";
    const add = (kind, id, chain = [], slot) => {
      const entry = declarationIdentity(ctx.config.projectId, name, page.id, chain, kind, id);
      if (seen.has(entry.identity))
        throw new Fault("ALLOCATION_CONFLICT", "Repeated " + kind + " " + id + " on " + page.id, 5);
      seen.add(entry.identity);
      const owner = name + "#" + id;
      const mapping = slot === void 0 ? void 0 : existing2.get(owner) ?? scaffoldMapping(page.id, slot);
      if (mapping) {
        if (occupied.has(mapping) && occupied.get(mapping) !== owner)
          throw new Fault("ALLOCATION_CONFLICT", "Execution mapping " + mapping + " is already occupied.", 5);
        occupied.set(mapping, owner);
      }
      entries.push({ ...entry, ...mapping ? { executionMappingIdentifier: mapping } : {} });
    };
    add("page", String(page.id));
    let forms = 0, editable = 0, grid = 0;
    page.regions.forEach((region, i) => {
      const id = region.id ?? "r" + (i + 1);
      add("region", id);
      if (region.type === "map") {
        add("dynamicAction", "select-" + id);
        for (const layer of region.layers) add("layer", layer.id, ["region:" + id]);
      }
      if (region.type === "interactiveGrid" && region.savedReportMappingIdentifier)
        entries.at(-1).savedReportMappingIdentifier = region.savedReportMappingIdentifier;
      if ("columns" in region)
        for (const col of region.columns ?? []) add("column", col.name, ["region:" + id]);
      if ("refreshOnDialogClose" in region && region.refreshOnDialogClose)
        add("dynamicAction", "dialog-closed-" + id);
      if (region.type === "form") {
        add("process", "initialize-" + id, [], 100 + forms++);
        if (region.edit) {
          add("region", id + "-buttons");
          for (const op of region.edit.operations)
            add("button", { add: "create", update: "save", delete: "delete" }[op] + "-" + id);
          if (page.mode === "modalDialog") {
            add("button", "cancel-" + id);
            add("dynamicAction", "cancel-" + id);
          }
          add("process", "process-" + id, [], 200 + editable);
          if (page.mode === "modalDialog") add("process", "close-" + id, [], 300 + editable);
          editable++;
        }
      }
      if (region.type === "interactiveGrid" && region.edit) add("process", "save-" + id, [], 400 + grid++);
    });
    page.refreshes?.forEach((_, i) => add("dynamicAction", "refresh-" + (i + 1)));
    for (const item of page.items ?? []) add("pageItem", item.name);
    for (const button of page.buttons ?? []) add("button", button.id);
    page.processes?.forEach((process, i) => add("process", process.id, [], i));
  }
  return { sourceDigest: hash(canonical(before)), ownershipDigest: hash(canonical(ownership)), entries };
}

export {
  sha,
  planWrites,
  projected,
  freezeWrites,
  readAuthorPlan,
  inspect,
  commitWrites,
  recoveryRequest,
  recoverWrites,
  recipeProfile,
  recipeDescriptor,
  resolveScaffoldLovs,
  checkReadSet,
  planRecipeAllocations
};
