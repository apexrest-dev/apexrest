import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  schemas
} from "./chunk-4BJCHHOL.mjs";
import {
  pageGroups
} from "./chunk-F7VXTPFS.mjs";
import {
  recipeProfile
} from "./chunk-D5GKZIIB.mjs";
import {
  freezeWrites,
  planWrites,
  sha
} from "./chunk-KDEB7BHF.mjs";
import {
  bytes,
  currentHash
} from "./chunk-H4XXGVXT.mjs";
import {
  exactProperties
} from "./chunk-PHS35Y35.mjs";
import {
  behaviorContext,
  behaviorSpec,
  pageInputs,
  renderChanges,
  usesLov
} from "./chunk-TJJKN4R4.mjs";
import {
  scaffoldSchema
} from "./chunk-RG3GLVHK.mjs";
import {
  ArtifactService
} from "./chunk-Q4KSO6XS.mjs";
import {
  address,
  addressSchema,
  componentAt,
  fragment,
  lookupAddress
} from "./chunk-VMZOCFVW.mjs";
import {
  COMPOSER_262_PROFILE,
  composerProfiles
} from "./chunk-ZDR6YJUN.mjs";
import {
  ApexLangDocument,
  applyEdits,
  assertReadable,
  removeProperty,
  setPropertyText
} from "./chunk-ORCYZTID.mjs";
import {
  revisionOf
} from "./chunk-U6H22PJL.mjs";
import {
  safePath
} from "./chunk-6CFHBQDL.mjs";
import {
  parse,
  relativePath
} from "./chunk-GLADIMS7.mjs";
import {
  canonical,
  hash,
  inventory
} from "./chunk-WNEH6APA.mjs";
import {
  DIAGNOSTIC_LIMIT,
  Fault,
  external_exports,
  sanitized
} from "./chunk-RSHOSTPD.mjs";

// packages/core/src/compiler-report.ts
import { readFile } from "node:fs/promises";

// packages/core/src/compiler-rules.ts
var digest = external_exports.string().regex(/^[a-f0-9]{64}$/u);
var compilerBinding = external_exports.strictObject({
  project: external_exports.string(),
  directory: relativePath,
  profile: external_exports.string(),
  mmd: external_exports.string(),
  metadataDigest: digest,
  compiler: external_exports.string(),
  helpHash: digest,
  installation: digest,
  sourceRevision: digest
});
var ruleId = external_exports.enum(["move-property", "hidden-heading", "required-layout"]);
var raw = external_exports.strictObject({
  message: external_exports.string(),
  type: external_exports.string().optional(),
  code: external_exports.string().optional(),
  file: external_exports.string().optional(),
  severity: external_exports.enum(["error", "warning", "info"]).optional(),
  line: external_exports.number().int().optional(),
  column: external_exports.number().int().optional(),
  validValues: external_exports.array(external_exports.string()).optional(),
  hint: external_exports.string().optional()
});
var suggestionSchema = external_exports.strictObject({
  rule: ruleId,
  version: external_exports.literal(1),
  target: addressSchema,
  readSet: external_exports.record(relativePath, digest),
  fragmentDigest: digest,
  fileDigest: digest,
  args: external_exports.strictObject({
    from: external_exports.string().optional(),
    to: external_exports.string().optional(),
    value: external_exports.string().optional()
  }),
  reason: external_exports.string(),
  contractDigest: digest,
  ranges: external_exports.array(external_exports.strictObject({ start: external_exports.number().int(), end: external_exports.number().int() }))
});
var diagnosticSchema = external_exports.strictObject({
  version: external_exports.literal(1),
  id: digest,
  ruleVersion: external_exports.literal(1),
  binding: compilerBinding,
  category: external_exports.enum([
    "invalid-property",
    "required-property",
    "hidden-heading",
    "missing-mapping",
    "mapping-collision",
    "unsupported"
  ]),
  classification: external_exports.enum(["mechanical", "needs-value", "ambiguous", "unsupported"]),
  file: relativePath.optional(),
  fileDigest: digest.optional(),
  range: external_exports.strictObject({ line: external_exports.number(), column: external_exports.number().optional() }).optional(),
  component: addressSchema.optional(),
  original: raw,
  reason: external_exports.string(),
  choices: external_exports.array(external_exports.string()).optional(),
  missingInput: external_exports.string().optional(),
  suggestedEdits: external_exports.array(suggestionSchema)
});
var direct = (node, key) => node.properties.get(key)?.value;
var variant = (n) => direct(n, "type") ?? (n.kind === "action" ? direct(n, "action") : void 0);
var fieldNames = /* @__PURE__ */ new Set([
  "sequence",
  "slot",
  "template",
  "templateOptions",
  "pageTemplate",
  "cssClasses",
  "staticId",
  "parentEntry"
]);
function move({ doc, node, key, property, location }) {
  if (!fieldNames.has(property) || node.properties.has(key)) return;
  const matching = [...node.properties].filter(([p]) => p.split(".").at(-1) === property);
  if (matching.length !== 1) return;
  const [from, line] = matching[0];
  if (line.line !== location - 1 || line.opaque || line.value.includes("//") || line.value.includes("/*") || line.value.includes("*/"))
    return;
  const remove = removeProperty(doc, node, from);
  return {
    edits: [remove, setPropertyText(doc, node, key, line.value)],
    args: { from, to: key },
    reason: "Move the unchanged scalar into its only unconditional inventory group.",
    verify: (after) => !after.properties.has(from) && direct(after, key) === line.value
  };
}
function hidden({ doc, node, location }) {
  const group = node.groups.get("heading"), order = direct(node, "layout.sequence");
  if (!group || !order || node.kind !== "column" || variant(node) !== "hidden" || node.parent?.kind !== "region" || variant(node.parent) !== "classicReport" || location <= group.open || location > group.close + 1)
    return;
  const lines = doc.lines.slice(group.open + 1, group.close);
  if (!node.properties.has("heading.heading") || lines.some(
    (line, i) => line.text.trim() && (!/^ +(?:heading|alignment|headingAlignment):\s+\S/u.test(line.text) || /\/\/|\/\*|\*\//u.test(line.text) || ![...node.properties].some(
      ([name, p]) => name.startsWith("heading.") && !p.opaque && p.line === group.open + 1 + i
    ))
  ))
    return;
  const close = doc.lines[group.close];
  return {
    edits: [
      {
        start: doc.lines[group.open].offset,
        end: close.offset + close.text.length + close.eol.length,
        content: ""
      }
    ],
    args: { from: "heading" },
    reason: "A hidden classic report column cannot have a heading. Preserve layout.sequence.",
    verify: (after) => !after.groups.has("heading") && variant(after) === "hidden" && direct(after, "layout.sequence") === order
  };
}
function fill({ doc, node, key, value, location }) {
  if (key !== "layout.sequence" || value === void 0 || !/^[1-9]\d{0,4}$/u.test(value) || node.open + 1 !== location || [...node.properties.keys()].some((path) => path.split(".").at(-1) === "sequence"))
    return;
  if (node.parent?.children.some((other) => other.kind === node.kind && direct(other, key) === value)) return;
  return {
    edits: [setPropertyText(doc, node, key, value)],
    args: { to: key, value },
    reason: "Insert the explicitly reviewed layout sequence.",
    verify: (after) => direct(after, key) === value
  };
}
var compilerRules = {
  "move-property": {
    version: 1,
    profile: COMPOSER_262_PROFILE,
    category: "invalid-property",
    transform: move
  },
  "hidden-heading": {
    version: 1,
    profile: COMPOSER_262_PROFILE,
    category: "hidden-heading",
    transform: hidden
  },
  "required-layout": {
    version: 1,
    profile: COMPOSER_262_PROFILE,
    category: "required-property",
    transform: fill
  }
};
var fingerprint = (v) => hash(canonical(v));
function pinned(b) {
  const profile = composerProfiles[b.profile];
  return !!profile && profile.mmd === b.mmd && /\bBuild:? (\d+(?:\.\d+)+)\b/u.exec(b.compiler)?.[1] === profile.sqlcl;
}
function classify(d) {
  if (/executionMappingIdentifier/iu.test(d.message)) {
    return /executionMappingIdentifier:\s*null\b/iu.test(d.message) || d.type?.startsWith("MISSING_REQUIRED") ? "missing-mapping" : "mapping-collision";
  }
  if (d.type === "INVALID_PROPERTY") return "invalid-property";
  if (d.type?.startsWith("MISSING_REQUIRED")) return "required-property";
  return "unsupported";
}
async function inspectDiagnostic(binding, diagnostic, doc, value) {
  const { repair: _repair, ...info } = diagnostic;
  const original = raw.parse(info), id2 = fingerprint({ binding, ...original, hint: void 0, version: 1 });
  const fact = {
    version: 1,
    id: id2,
    binding,
    original,
    ruleVersion: 1,
    category: classify(original),
    classification: "unsupported",
    suggestedEdits: [],
    reason: "No supported mechanical rule for this diagnostic."
  };
  const result = { fact, edits: [] };
  if (original.line && original.line > 0)
    fact.range = {
      line: original.line,
      ...original.column !== void 0 ? { column: original.column } : {}
    };
  if (fact.category === "missing-mapping")
    fact.reason = "No verified allocator for arbitrary existing source. Review the missing page or application mapping.";
  if (fact.category === "mapping-collision")
    fact.reason = "Review non-null mappings and references. Existing identifiers must never be renumbered automatically.";
  if (!doc || !original.file || !relativePath.safeParse(original.file).success || !original.file.endsWith(".apx"))
    return result;
  fact.file = original.file;
  fact.fileDigest = hash(doc.source);
  try {
    const location = original.line ?? 0, node = componentAt(doc, location);
    if (!node) throw Error("No component");
    const target = address(binding.project, binding.directory + "/" + original.file, node);
    if (lookupAddress(doc, target) !== node) throw Error("Ambiguous component");
    fact.component = target;
    if (!pinned(binding) || binding.profile !== COMPOSER_262_PROFILE || original.severity === "warning" || !["invalid-property", "required-property"].includes(fact.category))
      return result;
    const required = fact.category === "required-property";
    const missing = /^Missing required parameter(?: \(\d+\))?: ([\w]+) - ([\w]+) \(/u.exec(original.message);
    const name = required ? missing?.[2] : /^Invalid property: ([A-Za-z]\w*)$/u.exec(original.message)?.[1];
    if (!name) return result;
    if (required) {
      fact.classification = "needs-value";
      fact.missingInput = (missing[1] === "identification" ? "" : missing[1] + ".") + name;
      fact.reason = "Supply the required value explicitly. Samples, SQL and business values are never defaults.";
    }
    const contract = await exactProperties(
      node.kind,
      variant(node),
      node.parent ? { kind: node.parent.kind, type: variant(node.parent) } : void 0
    );
    if (!contract) return result;
    const props = contract.properties.filter((p) => p.name === name);
    const keys = [...new Set(props.map((p) => p.group ? p.group + "." + p.name : p.name))];
    const special = !required && name === "heading" && variant(node) === "hidden" && node.kind === "column" && node.parent?.kind === "region" && variant(node.parent) === "classicReport" && contract.parentType === "classicReport";
    if (special) fact.category = "hidden-heading";
    if (!special && keys.length !== 1) {
      if (keys.length) {
        fact.classification = "ambiguous";
        fact.reason = "Choose a property path.";
        fact.choices = keys;
      }
      return result;
    }
    if (!special && props.length !== 1) return result;
    const key = special ? "heading" : keys[0];
    if (required) {
      if (props[0].values) fact.choices = props[0].values;
      if (!props[0].required || key !== fact.missingInput || value === void 0) return result;
    }
    if (!special && props[0]?.condition) {
      fact.reason = "Review the condition " + props[0].condition;
      return result;
    }
    const rule = special ? "hidden-heading" : required ? "required-layout" : "move-property", adapter = compilerRules[rule];
    if (adapter.profile !== binding.profile || adapter.category !== fact.category) return result;
    const plan = adapter.transform({
      doc,
      node,
      key,
      group: props[0]?.group ?? "",
      property: name,
      location,
      value
    });
    if (!plan) {
      fact.reason = "The exact position, source value or destination conflicts with the rule preconditions.";
      return result;
    }
    const after = new ApexLangDocument(applyEdits(doc.source, plan.edits));
    if (!plan.verify(lookupAddress(after, target))) throw Error("Postcondition failed");
    const proposal = suggestionSchema.parse({
      rule,
      version: adapter.version,
      target,
      readSet: {
        [target.file]: fact.fileDigest,
        [binding.directory + "/.apex/apexlang.json"]: binding.metadataDigest
      },
      fileDigest: fact.fileDigest,
      fragmentDigest: fragment(doc, node).digest,
      reason: plan.reason,
      args: plan.args,
      contractDigest: fingerprint(contract),
      ranges: plan.edits.map(({ start, end }) => ({ start, end }))
    });
    fact.classification = "mechanical";
    fact.reason = plan.reason;
    fact.suggestedEdits = [proposal];
    result.edits = plan.edits;
  } catch {
    fact.classification = "ambiguous";
    fact.reason = "Cannot determine a single safe component, contract or edit.";
  }
  return result;
}
async function planRepairEdit(binding, entry, doc, value) {
  const refuse = (status, reason) => ({
    status,
    reason,
    edits: []
  });
  if (!pinned(binding) || entry.fileDigest !== hash(doc.source) || canonical(binding) !== canonical(entry.binding))
    return refuse("stale", "Source or profile changed.");
  const { fact, edits } = await inspectDiagnostic(binding, entry.original, doc, value);
  if (entry.id !== fact.id || !value && canonical(fact) !== canonical(entry))
    return refuse("stale", "Rule, address or report changed.");
  const suggestion = fact.suggestedEdits[0];
  if (!suggestion)
    return refuse(
      fact.classification === "ambiguous" ? "ambiguous" : fact.classification === "needs-value" ? "not-applicable" : "unsupported",
      fact.reason
    );
  return { status: "planned", edits, suggestion, reason: suggestion.reason };
}

// packages/core/src/page-authoring.ts
import { Worker } from "node:worker_threads";
function changeEdges(operations) {
  const edges = [];
  const owners = new Map(operations.map((op) => [op.id, "page" in op ? op.page : null]));
  for (const op of operations) {
    if (!("page" in op)) continue;
    for (const key of op.after) {
      const from = owners.get(key);
      if (from && from !== op.page) edges.push([from, op.page]);
    }
    if (op.op === "edit" && op.operation.op === "addDialogAction")
      edges.push([op.page, op.operation.target.page]);
  }
  return edges;
}
function pageWork(order, limit) {
  const pages = [...new Set(order.flatMap((op) => "page" in op ? [op.page] : []))].sort((a, b) => a - b);
  const reason = pages.length < 2 ? "single-page" : limit === 1 ? "disabled" : order.some((op) => op.op === "staticLov" || op.op === "behavior" && op.spec.kind === "process") ? "shared-allocation" : void 0;
  const groups = pageGroups(pages, changeEdges(order), reason ? 1 : limit);
  return { pages, groups, reason: reason ?? (groups.length > 1 ? "independent-pages" : "linked-pages") };
}
function checkAuthorSignal(signal) {
  if (signal?.aborted)
    throw new Fault(
      signal.reason?.name === "TimeoutError" ? "WORKER_TIMEOUT" : "CANCELLED",
      "Page authoring stopped before publication.",
      6,
      "cancelled"
    );
}
async function renderPageGroups(input, groups, read, external) {
  const timeout = AbortSignal.timeout(12e4);
  const signal = external ? AbortSignal.any([external, timeout]) : timeout;
  const { findPage, lovFiles, authorizationFiles } = pageInputs(input.source, input.prefix);
  const contents = /* @__PURE__ */ new Map();
  const assignments = [];
  for (const pages of groups) {
    const order = input.order.filter((op) => "page" in op && pages.includes(op.page));
    const files = new Set(pages.map(findPage));
    for (const op of order)
      if (op.op === "edit" && op.operation.op === "addDialogAction")
        files.add(findPage(op.operation.target.page));
    if (order.some(usesLov)) for (const file of lovFiles) files.add(file);
    if (order.some((op) => op.op === "behavior")) for (const file of authorizationFiles) files.add(file);
    const assigned = {};
    for (const file of files) {
      checkAuthorSignal(signal);
      if (!contents.has(file)) contents.set(file, await read(file));
      assigned[file] = contents.get(file);
    }
    assignments.push({ inputs: { ...input, order }, contents: assigned });
  }
  const workers = [];
  let ready = 0;
  let cancel = () => {
  };
  try {
    checkAuthorSignal(signal);
    const abort = new Promise((_, reject) => {
      cancel = () => {
        try {
          checkAuthorSignal(signal);
        } catch (e) {
          reject(e);
        }
      };
      signal.addEventListener("abort", cancel, { once: true });
    });
    const jobs = assignments.map(
      (workerData) => new Promise((resolve, reject) => {
        const worker = new Worker(new URL("./page-author-worker.mjs", import.meta.url), {
          workerData,
          env: {},
          execArgv: []
        });
        workers.push(worker);
        worker.on("message", (message) => {
          if (message === "ready") {
            if (++ready === assignments.length) for (const w of workers) w.postMessage("render");
          } else if ("error" in message) {
            const e = message.error;
            reject(new Fault(e.code, e.message, e.exitCode, e.status, e.details));
          } else resolve(message);
        });
        worker.once(
          "error",
          () => reject(new Fault("WORKER_EXECUTION_FAILED", "Page renderer could not run.", 5))
        );
        worker.once(
          "exit",
          () => reject(new Fault("WORKER_EXECUTION_FAILED", "Page renderer exited before its response.", 5))
        );
      })
    );
    const replies = await Promise.race([Promise.all(jobs), abort]);
    checkAuthorSignal(signal);
    for (const [index, { result }] of replies.entries()) {
      const expected = groups[index].map(findPage).sort();
      if (canonical(Object.keys(result.writes).sort()) !== canonical(expected) || canonical(result.operationResults.map((o) => o.id)) !== canonical(assignments[index].inputs.order.map((o) => o.id)))
        throw new Fault("WORKER_SCOPE_INVALID", "Page outputs differ from their allocation.", 5);
    }
    const start = Math.min(...replies.map((r) => r.start));
    return {
      rendered: replies.map((r) => r.result),
      timings: replies.map(({ threadId, start: at, end }, i) => ({
        pages: groups[i],
        threadId,
        startedMs: at - start,
        elapsedMs: end - at
      }))
    };
  } finally {
    signal.removeEventListener("abort", cancel);
    await Promise.allSettled(workers.map((w) => w.terminate()));
  }
}

// packages/core/src/change-set.ts
var id = external_exports.string().regex(/^[a-z][a-z0-9-]{0,62}$/u);
var ref = (kind) => external_exports.union([external_exports.string().min(1).max(255), external_exports.strictObject({ handle: id, kind: external_exports.literal(kind) })]);
var common = { id, after: external_exports.array(id).max(32).default([]) };
var onPage = { ...common, page: external_exports.number().int().min(1).max(99999), expectedDigest: sha.optional() };
var page = scaffoldSchema.shape.pages.element;
var newItem = page.shape.items.unwrap().element;
var action = external_exports.discriminatedUnion("op", [
  external_exports.strictObject({ ...onPage, op: external_exports.literal("behavior"), spec: behaviorSpec }),
  external_exports.strictObject({
    ...common,
    op: external_exports.literal("staticLov"),
    identity: id,
    name: external_exports.string().regex(/^[A-Z][A-Z0-9_]{0,90}$/u),
    values: external_exports.array(external_exports.string().min(1).max(128)).min(1).max(100)
  }),
  external_exports.strictObject({ ...onPage, op: external_exports.literal("item"), item: newItem.extend({ region: ref("region") }) }),
  external_exports.strictObject({ ...onPage, op: external_exports.literal("region"), region: page.shape.regions.element }),
  external_exports.strictObject({
    ...onPage,
    op: external_exports.literal("bind"),
    item: ref("item"),
    lov: ref("lov"),
    expectedLovDigest: sha.optional(),
    displayExtraValues: external_exports.boolean().optional(),
    nullValue: external_exports.union([
      external_exports.literal(false),
      external_exports.strictObject({ display: external_exports.string().max(255), return: external_exports.string().max(255).optional() })
    ]).optional()
  }),
  external_exports.strictObject({
    ...onPage,
    op: external_exports.literal("refresh"),
    items: external_exports.array(ref("item")).min(1).max(30),
    regions: external_exports.array(ref("region")).min(1).max(30)
  }),
  external_exports.strictObject({
    ...onPage,
    op: external_exports.literal("edit"),
    operation: schemas["project.edit"].shape.operations.element
  })
]);
var changeSetRequest = external_exports.strictObject({
  version: external_exports.literal(1),
  kind: external_exports.literal("changeSet"),
  profile: external_exports.string(),
  sourceRevision: sha,
  operations: external_exports.array(action).min(1).max(50),
  pageConcurrency: external_exports.number().int().min(1).max(8).optional()
});
async function authorSnapshot(ctx) {
  assertReadable(ctx.root);
  const profile = await recipeProfile(ctx), source = await inventory(await safePath(ctx.root, ctx.config.application.sourceDir));
  const readSet = {
    "apexrest.json": await currentHash(ctx, "apexrest.json"),
    [ctx.config.toolchain.lockFile]: profile.lockDigest
  };
  assertReadable(ctx.root);
  return {
    profile: profile.profile,
    release: profile.release,
    sourceRevision: revisionOf(source),
    source,
    readSet
  };
}
function references(op) {
  switch (op.op) {
    case "bind":
      return [op.item, op.lov];
    case "refresh":
      return [...op.items, ...op.regions];
    case "item":
      return [op.item.region];
    default:
      return [];
  }
}
function ordered(ops) {
  const byId = new Map(ops.map((o) => [o.id, o]));
  if (byId.size !== ops.length) throw new Fault("CHANGESET_DUPLICATE", "Operation IDs must be unique.", 2);
  const order = [], visiting = /* @__PURE__ */ new Set(), done = /* @__PURE__ */ new Set();
  const visit = (key) => {
    if (done.has(key)) return;
    const op = byId.get(key);
    if (!op) throw new Fault("CHANGESET_REFERENCE", "Unknown operation " + key, 2);
    if (visiting.has(key)) throw new Fault("CHANGESET_CYCLE", "Cyclic dependency at " + key, 2);
    visiting.add(key);
    const deps = [...op.after];
    for (const arg of references(op)) {
      if (typeof arg === "string") continue;
      const target = byId.get(arg.handle);
      if (!target || target.op !== (arg.kind === "lov" ? "staticLov" : arg.kind) || "page" in target && "page" in op && target.page !== op.page)
        throw new Fault(
          "CHANGESET_REFERENCE",
          "Unresolved, wrong-kind or cross-page handle " + arg.handle,
          2
        );
      deps.push(arg.handle);
    }
    for (const dependency of [...new Set(deps)].sort()) visit(dependency);
    visiting.delete(key);
    done.add(key);
    order.push(op);
  };
  for (const key of [...byId.keys()].sort()) visit(key);
  return order;
}
async function buildChangeSet(ctx, request, signal) {
  checkAuthorSignal(signal);
  const started = performance.now();
  const snapshot = await authorSnapshot(ctx), { source, profile, readSet } = snapshot;
  if (snapshot.release !== "26.2" || request.profile !== profile)
    throw new Fault("RECIPE_PROFILE_MISMATCH", "This change set requires the pinned 26.2 source profile.", 5);
  if (request.sourceRevision !== snapshot.sourceRevision)
    throw new Fault("SOURCE_DRIFT", "The source revision has changed.", 5, "conflict");
  const order = ordered(request.operations), prefix = ctx.config.application.sourceDir + "/";
  const { pages, groups, reason } = pageWork(order, request.pageConcurrency ?? 4);
  const input = {
    project: ctx.config.projectId,
    prefix,
    source,
    order,
    ...order.some((op) => op.op === "behavior") ? { behavior: behaviorContext(ctx, profile) } : {}
  };
  const read = async (file) => {
    const original = await bytes(ctx, file);
    if (!original || hash(original) !== source[file.slice(prefix.length)] || !Buffer.from(original.toString("utf8")).equals(original))
      throw new Fault("SOURCE_DRIFT", "Expected the exact UTF-8 snapshot of " + file, 5);
    return original.toString("utf8");
  };
  const { rendered, timings } = groups.length > 1 ? await renderPageGroups(input, groups, read, signal) : { rendered: [await renderChanges(input, read)], timings: [] };
  checkAuthorSignal(signal);
  const writes = {}, handles = {};
  for (const part of rendered) {
    for (const [file, text] of Object.entries(part.writes)) {
      if (Object.hasOwn(writes, file))
        throw new Fault("TRANSFORM_CONFLICT", "More than one owner for " + file, 5);
      writes[file] = text;
    }
    Object.assign(readSet, part.readSet);
    Object.assign(handles, part.handles);
  }
  const positions = new Map(order.map((op, i) => [op.id, i + (op.op === "refresh" ? order.length : 0)]));
  const allocations = rendered.flatMap((p) => p.allocations).sort((a, b) => positions.get(a.operation) - positions.get(b.operation)).map((a) => a.allocation);
  const results = new Map(rendered.flatMap((p) => p.operationResults).map((r) => [r.id, r]));
  const plan = await planWrites(ctx, {
    kind: "changeSet",
    profile,
    source,
    readSet,
    writes,
    details: {
      operations: order,
      results: order.map((op) => results.get(op.id)),
      allocations,
      handles,
      affectedPages: pages,
      pageDependencies: changeEdges(order)
    }
  });
  return {
    plan,
    execution: {
      strategy: groups.length > 1 ? "worker-threads" : "coordinator",
      reason,
      groups,
      timings,
      elapsedMs: performance.now() - started
    }
  };
}
async function planChangeSet(ctx, request) {
  return (await buildChangeSet(ctx, { ...request, pageConcurrency: 1 })).plan;
}
async function changeSet(ctx, raw2, signal) {
  const { plan, execution } = await buildChangeSet(ctx, parse(changeSetRequest, raw2), signal);
  checkAuthorSignal(signal);
  return { ...await freezeWrites(ctx, plan), execution };
}

// packages/core/src/compiler-report.ts
var reportSchema = external_exports.strictObject({
  version: external_exports.literal(1),
  kind: external_exports.literal("compiler-report"),
  binding: compilerBinding,
  format: external_exports.enum(["sqlcl", "unknown"]),
  diagnostics: external_exports.array(diagnosticSchema),
  output: external_exports.string()
});
function bindCompiler(ctx, profile, compiled) {
  const parsed = compilerBinding.safeParse({
    ...compiled,
    project: ctx.config.projectId,
    directory: ctx.config.application.sourceDir,
    profile,
    mmd: composerProfiles[profile]?.mmd
  });
  if (!parsed.success || !pinned(parsed.data))
    throw new Fault(
      "REPAIR_PROFILE_MISMATCH",
      "A matching pinned compiler installation, metadata and source revision are required.",
      5
    );
  return parsed.data;
}
async function makeReport(root, source, binding, entries, output) {
  if (revisionOf(source) !== binding.sourceRevision || source[".apex/apexlang.json"] !== binding.metadataDigest)
    throw new Fault("SOURCE_DRIFT", "Compilation used other inputs.", 5);
  const cache = /* @__PURE__ */ new Map(), diagnostics = [];
  for (const original of entries.length ? entries : [{ message: output.slice(0, 4e3) || "Unknown compiler failure." }]) {
    const f = original.file;
    let doc;
    if (f && relativePath.safeParse(f).success && f.endsWith(".apx") && Object.hasOwn(source, f)) {
      if (!cache.has(f)) {
        const bytes2 = await readFile(await safePath(root, f));
        if (hash(bytes2) !== source[f]) throw new Fault("SOURCE_DRIFT", "Reported source changed.", 5);
        try {
          cache.set(
            f,
            new ApexLangDocument(new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes2))
          );
        } catch {
          cache.set(f, void 0);
        }
      }
      doc = cache.get(f);
    }
    const { fact } = await inspectDiagnostic(binding, original, doc);
    if (f && Object.hasOwn(source, f) && !doc) {
      fact.file = f;
      fact.fileDigest = source[f];
      fact.classification = "ambiguous";
      fact.reason = "Unsupported or ambiguous source structure.";
    }
    diagnostics.push(fact);
  }
  return reportSchema.parse({
    kind: "compiler-report",
    version: 1,
    binding,
    format: entries.some((e) => e.type || e.code) ? "sqlcl" : "unknown",
    diagnostics,
    output
  });
}
var fingerprint2 = (v) => hash(canonical(v));
async function storeReport(ctx, report) {
  const saved = sanitized(report);
  const artifact = await new ArtifactService(ctx).saveJson(saved, "compiler-report");
  return {
    compilerReport: artifact,
    reportDigest: fingerprint2(saved),
    diagnosticCount: report.diagnostics.length,
    diagnosticsTruncated: report.diagnostics.length > DIAGNOSTIC_LIMIT,
    compilerFormat: report.format,
    repairable: report.diagnostics.filter((d) => d.suggestedEdits.length > 0).length,
    reportRead: "artifacts read --id " + artifact
  };
}
async function loadReport(ctx, id2, digest2, binding) {
  const report = reportSchema.parse(await new ArtifactService(ctx).loadVerifiedJson(id2, "compiler-report"));
  if (fingerprint2(report) !== digest2 || canonical(report.binding) !== canonical(binding) || report.diagnostics.some((d) => canonical(d.binding) !== canonical(binding)))
    throw new Fault("REPAIR_REPORT_STALE", "Compiler report, project, source or toolchain changed.", 5);
  return report;
}
async function annotateCompilerFault(ctx, error) {
  const details = error.details ??= {}, entries = details.diagnostics ?? [];
  const output = String(details.output ?? error.message);
  error.details = {
    ...details,
    output,
    compilerFormat: entries.some((e) => e.type || e.code) ? "sqlcl" : "unknown",
    diagnosticCount: entries.length,
    diagnosticsTruncated: entries.length > DIAGNOSTIC_LIMIT
  };
  if (!details.compiledInputs) return;
  const snapshot = await authorSnapshot(ctx);
  const binding = bindCompiler(ctx, snapshot.profile, details.compiledInputs);
  const root = await safePath(ctx.root, binding.directory);
  const report = await makeReport(root, snapshot.source, binding, entries, output);
  if (revisionOf(await inventory(root)) !== binding.sourceRevision)
    throw new Fault("SOURCE_DRIFT", "Report is stale.", 5);
  error.details = {
    ...error.details,
    ...await storeReport(ctx, report),
    diagnostics: entries.map((d, i) => ({ ...d, repair: report.diagnostics[i] }))
  };
}

export {
  changeSetRequest,
  authorSnapshot,
  planChangeSet,
  changeSet,
  compilerBinding,
  ruleId,
  planRepairEdit,
  reportSchema,
  bindCompiler,
  makeReport,
  storeReport,
  loadReport,
  annotateCompilerFault
};
