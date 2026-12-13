import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  ApexLangDocument,
  authoringKey,
  composerProfiles,
  isObject,
  isRef,
  safePath,
  sourceUnit,
  str
} from "./chunk-O4QATOMY.mjs";
import {
  assertReadable,
  sourceMmdVersion
} from "./chunk-MR7A4SP3.mjs";
import {
  relativePath
} from "./chunk-7QJOGEEY.mjs";
import {
  canonical,
  contained,
  exists,
  hash
} from "./chunk-75ASIGH2.mjs";
import {
  external_exports
} from "./chunk-FUA5Z5NI.mjs";
import {
  Fault
} from "./chunk-4JGF2OWO.mjs";

// packages/core/src/edit/behavior-context.ts
import path2 from "node:path";
import { readFile as readFile2, readdir as readdir2 } from "node:fs/promises";

// packages/core/src/edit/page-file.ts
import path from "node:path";
import { readFile, readdir } from "node:fs/promises";
async function pageFile(ctx, page) {
  const app = await contained(ctx.root, ctx.config.application.sourceDir);
  const dir = path.join(app, "pages");
  const matches = [];
  for (const name of (await readdir(dir)).filter((file) => file.endsWith(".apx")).sort()) {
    const head = (await readFile(path.join(dir, name), "utf8")).slice(0, 4096);
    if (new RegExp(`^page\\s+${page}\\s*\\(`, "mu").test(head)) matches.push(path.join(dir, name));
  }
  if (matches.length !== 1)
    throw new Fault(
      matches.length ? "TARGET_AMBIGUOUS" : "TARGET_NOT_FOUND",
      matches.length ? `Several files declare page ${page}.` : `No page file declares page ${page}.`,
      matches.length ? 5 : 2
    );
  return matches[0];
}

// packages/core/src/edit/address.ts
var declaration = external_exports.strictObject({ kind: external_exports.string(), id: external_exports.string() });
var addressSchema = external_exports.strictObject({
  project: external_exports.string(),
  file: relativePath,
  page: external_exports.string().optional(),
  ancestors: external_exports.array(declaration),
  kind: external_exports.string(),
  id: external_exports.string()
});
var label = (node) => ({ kind: node.kind, id: node.key });
function address(project, file, node) {
  const ancestors = [];
  for (let parent = node.parent; parent; parent = parent.parent) ancestors.unshift(label(parent));
  const page = node.kind === "page" ? node.key : ancestors.find((p) => p.kind === "page")?.id;
  return { project, file, ...page ? { page } : {}, ancestors, ...label(node) };
}
function lookupAddress(doc, target) {
  let list = doc.roots;
  for (const part of target.ancestors)
    list = ApexLangDocument.one(list, part.kind, part.id, target.file).children;
  return ApexLangDocument.one(list, target.kind, target.id, target.file);
}
function componentAt(doc, line) {
  if (!Number.isSafeInteger(line) || line < 1 || line > doc.lines.length) return;
  let list = doc.roots, node;
  while (list.length) {
    const here = list.filter((c) => c.open < line && c.close >= line - 1);
    if (here.length !== 1) break;
    node = here[0];
    list = node.children;
  }
  return node;
}
function fragment(doc, node) {
  const start = doc.lines[node.open].offset, last = doc.lines[node.close], end = last.offset + last.text.length;
  const text = doc.source.slice(start, end);
  return { text, digest: hash(text), start, end, firstLine: node.open + 1, lastLine: node.close + 1 };
}
function descendants(nodes) {
  return nodes.flatMap((n) => [n, ...descendants(n.children)]);
}

// packages/core/src/edit/behavior-context.ts
var digest = external_exports.string().regex(/^[0-9a-f]{64}$/u);
var kinds = [
  "process",
  "validation",
  "dynamicAction",
  "action",
  "branch",
  "region",
  "button",
  "pageItem"
];
var taskContextRequest = external_exports.strictObject({
  version: external_exports.literal(1),
  targets: external_exports.array(external_exports.union([external_exports.string().min(1).max(500), addressSchema])).max(30).default([]),
  kinds: external_exports.array(external_exports.enum(kinds)).max(8).default([]),
  operation: external_exports.enum([
    "inspect",
    "edit",
    "create",
    "process",
    "validation",
    "dynamicAction",
    "executionPoint",
    "region-refresh"
  ]).default("inspect"),
  expectedDigest: digest.optional(),
  contextDigest: digest.optional(),
  limit: external_exports.number().int().min(1).max(100).default(20),
  offset: external_exports.number().int().min(0).default(0),
  includeCode: external_exports.boolean().default(false),
  codeOffset: external_exports.number().int().min(0).default(0),
  codeLimit: external_exports.number().int().min(1).max(32e3).default(8e3)
});
var behavior = /* @__PURE__ */ new Set(["process", "validation", "dynamicAction", "action", "branch"]);
var shorthand = (kind, id) => (kind === "pageItem" ? "item" : kind) + ":" + id;
var codeKey = /(?:sqlQuery|plsqlCode|plsqlFunctionBody|jsCode|javascriptCode|functionBody|sqlExpression|javaScriptExpression|plsqlExpression|code|htmlCode|sqlStatement)$/iu;
var token = (v) => isRef(v) ? v.ref : typeof v === "string" ? v : String(v);
var eq = (a, b) => a.toUpperCase() === b.toUpperCase();
function describe(c) {
  const refs = [], code = {}, dynamic = /* @__PURE__ */ new Set();
  const add = (kind, id, path3) => {
    const target = shorthand(kind, id.replace(/^@\/?/u, ""));
    if (!refs.some((r) => r.target === target && r.reason === path3)) refs.push({ target, reason: path3 });
  };
  function visit(value, key) {
    if (Array.isArray(value)) {
      for (const v of value) visit(v, key);
      return;
    }
    if (isObject(value) && !isRef(value)) {
      for (const [k, v] of Object.entries(value)) visit(v, key ? key + "." + k : k);
      return;
    }
    const part = key.split(".").at(-1), literal = token(value);
    if (codeKey.test(part)) {
      code[key] = literal;
      dynamic.add(key);
      for (const m of literal.matchAll(/:(P[0-9]+_[A-Z0-9_$#]+)\b/giu))
        add("pageItem", m[1].toUpperCase(), key + " bind");
    } else if (["button", "whenButtonPressed", "affectedButton"].includes(part)) add("button", literal, key);
    else if (["region", "parentRegion", "formRegion", "filteredRegion", "masterRegion", "affectedRegion"].includes(
      part
    ))
      add("region", literal, key);
    else if (part === "authorizationScheme") add("scheme", literal, key);
    else if (part === "lov") add("lov", literal, key);
    else if (part === "page" && /^\d+$/u.test(literal)) add("page", literal, key);
    else if ([
      "item",
      "items",
      "associatedItem",
      "itemsToSubmit",
      "pageItemsToSubmit",
      "itemsToReturn",
      "pageItem",
      "affectedItems"
    ].includes(part)) {
      for (const name of literal.split(/[,:\s]+/u).filter(Boolean)) add("pageItem", name, key);
    } else if (isRef(value) && !value.global) dynamic.add(key);
  }
  visit(c.props, "");
  const text = (key) => str(c.props, key) || void 0;
  return {
    refs,
    code,
    unresolved: [...dynamic],
    type: text("type") ?? text("validation.type") ?? text("action") ?? text("behavior.type"),
    sequence: text("execution.sequence") ?? text("layout.sequence"),
    point: text("execution.point"),
    event: text("when.event"),
    condition: text("serverSideCondition.type"),
    authorizationScheme: text("security.authorizationScheme"),
    button: text("serverSideCondition.whenButtonPressed"),
    selection: text("when.selectionType") ?? text("affectedElements.selectionType")
  };
}
function localEntries(page, file, project, doc) {
  const result = [];
  function entry(c, ancestors) {
    const node = doc ? componentAt(doc, c.line) : void 0;
    const exact = node && node.kind === c.type && node.key === c.id && node.open === c.line - 1;
    const identity = exact ? address(project, file, node) : { project, file, page: page.id, kind: c.type, id: c.id, ancestors };
    const span = doc && exact ? fragment(doc, node) : void 0;
    const { code, ...meta } = describe(c);
    if (c.type === "action")
      meta.refs.push({ target: shorthand("dynamicAction", ancestors.at(-1).id), reason: "owning event" });
    const id = ancestors.length > 1 ? [...ancestors.slice(1).map((a) => a.id), c.id].map((x) => encodeURIComponent(x).replaceAll(".", "%2E")).join(".") : c.id;
    const summary = {
      target: shorthand(c.type, id),
      address: identity,
      line: c.line,
      ...span ? { range: { first: span.firstLine, last: span.lastLine, digest: span.digest } } : {},
      semanticDigest: hash(
        canonical({
          kind: c.type,
          id: c.id,
          props: c.props,
          children: c.children.map((child) => [child.type, child.id])
        })
      ),
      ...meta,
      codeProperties: Object.keys(code)
    };
    return { summary, code, component: c };
  }
  function visit(c, ancestors) {
    if (behavior.has(c.type) || ["pageItem", "region", "button"].includes(c.type))
      result.push(entry(c, ancestors));
    for (const child of c.children) visit(child, [...ancestors, { kind: c.type, id: c.id }]);
  }
  visit(page, []);
  return result;
}
function behaviorEntries(page, file, project, doc) {
  return localEntries(page, file, project, doc).filter((e) => behavior.has(e.component.type)).map((e) => e.summary);
}
function contextFilter(project, identity, short, q) {
  if (typeof q === "string") return eq(short, q) || eq(shorthand(identity.kind, identity.id), q);
  return q.project === project && canonical(q) === canonical(identity);
}
var fingerprint = (v) => hash(canonical(v));
function byOperation(c, operation) {
  if (operation === "executionPoint" || operation === "process") return c.type === "process";
  if (operation === "validation") return c.type === "validation";
  if (operation === "dynamicAction") return c.type === "dynamicAction" || c.type === "action";
  if (operation === "region-refresh")
    return c.type === "dynamicAction" && c.children.some((child) => child.type === "action" && str(child.props, "action") === "refresh") || c.type === "action" && str(c.props, "action") === "refresh";
  return true;
}
async function readPageUnit(ctx, page, profile) {
  assertReadable(ctx.root);
  if (!/^\d{1,5}$/u.test(page)) throw new Fault("INVALID_INPUT", "Expected a page number.", 2);
  const root = await safePath(ctx.root, ctx.config.application.sourceDir), file = await pageFile(ctx, String(Number(page)));
  const relative = path2.relative(root, file).split(path2.sep).join("/"), full = ctx.config.application.sourceDir + "/" + relative;
  const text = await readFile2(await safePath(root, relative), "utf8"), mmd = await sourceMmdVersion(root), key = authoringKey(
    ctx,
    profile ?? Object.keys(composerProfiles).find((id) => composerProfiles[id].mmd === mmd) ?? mmd ?? void 0
  );
  const unit = sourceUnit(root, relative, text, key);
  const match = unit.parsed.filter((c) => c.type === "page" && Number(c.id) === Number(page));
  if (match.length !== 1) throw new Fault("TARGET_AMBIGUOUS", "Expected a unique page declaration.", 5);
  assertReadable(ctx.root);
  return { unit, root, relative, full, text, key, page: match[0] };
}
async function targetedContext(ctx, page, input, profile) {
  const { unit, root, full, key, page: parsed } = await readPageUnit(ctx, page, profile);
  if (input.expectedDigest && input.expectedDigest !== unit.digest)
    throw new Fault("TRANSFORM_CONFLICT", "The page has changed.", 5);
  const all = localEntries(parsed, full, ctx.config.projectId, unit.document);
  const readSet = { [full]: unit.digest };
  for (const file of [
    "apexrest.json",
    ctx.config.toolchain.lockFile,
    ctx.config.application.sourceDir + "/.apex/apexlang.json"
  ]) {
    const p = await safePath(ctx.root, file);
    if (await exists(p)) readSet[file] = hash(await readFile2(p));
  }
  const candidates = /* @__PURE__ */ Object.create(null), missing = [], references = [], dependencies = [];
  const explicit = /* @__PURE__ */ new Set();
  for (const target of input.targets) {
    const matches = all.filter(
      ({ summary: s }) => contextFilter(ctx.config.projectId, s.address, s.target, target)
    );
    if (matches.length === 1) explicit.add(matches[0]);
    else if (!matches.length) missing.push(typeof target === "string" ? target : canonical(target));
    else
      candidates[typeof target === "string" ? target : canonical(target)] = matches.map(
        (m) => m.summary.address
      );
  }
  const requested = all.filter(
    (e) => (input.targets.length ? explicit.has(e) : byOperation(e.component, input.operation)) && (!input.kinds.length || input.kinds.some((kind) => e.component.type === kind))
  );
  if (input.includeCode && !input.targets.length)
    throw new Fault("INVALID_INPUT", "Request code by explicit component target.", 2);
  if ((input.offset || input.codeOffset) && !input.contextDigest)
    throw new Fault("CONTEXT_STALE", "Continuation requires contextDigest.", 5);
  const known = /* @__PURE__ */ new Set(), unresolved = new Set(missing);
  if (!unit.document) unresolved.add("structural ranges unavailable");
  const include = (ref) => {
    const marker = ref.target.toUpperCase();
    if (known.has(marker)) return;
    known.add(marker);
    references.push(ref);
  };
  for (const { summary: s } of requested) {
    for (const r of s.refs) include(r);
    for (const field of s.unresolved) unresolved.add(s.target + " " + field);
    if (s.address.kind === "dynamicAction") {
      for (const e of all)
        if (e.component.type === "action" && e.summary.address.ancestors.at(-1)?.id === s.address.id)
          include({ target: e.summary.target, reason: "event action" });
    }
  }
  const related = /* @__PURE__ */ new Map();
  async function external(kind, id) {
    const paths = [];
    if (kind === "lov") {
      const dir = await safePath(root, "shared-components/lovs");
      if (await exists(dir))
        for (const name of (await readdir2(dir)).filter((f) => f.endsWith(".apx")).sort())
          paths.push("shared-components/lovs/" + name);
      if (await exists(await safePath(root, "shared-components/lovs.apx")))
        paths.push("shared-components/lovs.apx");
    } else if (kind === "scheme") paths.push("shared-components/authorizations.apx");
    else if (kind === "page" && /^\d+$/u.test(id)) {
      const found = await pageFile(ctx, id);
      paths.push(path2.relative(root, found).split(path2.sep).join("/"));
    }
    const matches = [];
    for (const relative of paths) {
      const keyFile = ctx.config.application.sourceDir + "/" + relative, file = await safePath(root, relative);
      if (!await exists(file)) continue;
      const other = sourceUnit(root, relative, await readFile2(file, "utf8"), key, false);
      readSet[keyFile] = other.digest;
      for (const c of other.parsed)
        if (c.type === (kind === "scheme" ? "authorization" : kind) && (eq(c.id, id) || kind === "lov" && eq(str(c.props, "name"), id)))
          matches.push({ file: keyFile, digest: other.digest, id: c.id, kind });
    }
    return matches;
  }
  for (const ref of references) {
    const [kind, ...names] = ref.target.split(":"), name = names.join(":");
    if (["page", "lov", "scheme"].includes(kind)) {
      try {
        if (!related.has(ref.target)) related.set(ref.target, await external(kind, name));
        const matches = related.get(ref.target);
        if (matches.length === 1) dependencies.push({ ...ref, ...matches[0] });
        else unresolved.add(ref.target);
      } catch {
        unresolved.add(ref.target);
      }
    } else {
      const matches = all.filter((e) => eq(e.summary.target, ref.target));
      if (matches.length !== 1) {
        unresolved.add(ref.target);
        continue;
      }
      const dependency = matches[0];
      if (!requested.includes(dependency))
        dependencies.push({ ...dependency.summary, reason: ref.reason, file: full, digest: unit.digest });
      for (const r of dependency.summary.refs) include(r);
      for (const field of dependency.summary.unresolved) unresolved.add(ref.target + " " + field);
    }
  }
  for (const [name, digest2] of Object.entries(readSet))
    if (hash(await readFile2(await safePath(ctx.root, name))) !== digest2)
      throw new Fault("CONTEXT_STALE", "A context dependency changed during the read.", 5);
  assertReadable(ctx.root);
  const contextDigest = fingerprint({
    key,
    readSet,
    targets: input.targets,
    operation: input.operation,
    kinds: input.kinds,
    includeCode: input.includeCode,
    candidates,
    dependencies,
    unresolved: [...unresolved]
  });
  if (input.contextDigest && input.contextDigest !== contextDigest)
    throw new Fault("CONTEXT_STALE", "Context, profile or dependency changed.", 5);
  const count = requested.length + dependencies.length;
  if (input.offset > count) throw new Fault("INVALID_INPUT", "Offset exceeds context length.", 2);
  const listed = [
    ...requested.map((e) => ({ type: "target", entry: e })),
    ...dependencies.map((d) => ({ type: "dependency", entry: d }))
  ].slice(input.offset, input.offset + input.limit);
  let nextCodeOffset = null;
  if (input.includeCode && requested.length > 1)
    throw new Fault("INVALID_INPUT", "Request one unambiguous code target at a time.", 2);
  const targets = listed.flatMap((x) => {
    if (x.type !== "target") return [];
    if (!input.includeCode) return [x.entry.summary];
    const raw = JSON.stringify(x.entry.code);
    if (input.codeOffset > raw.length || /^[\uDC00-\uDFFF]/u.test(raw.slice(input.codeOffset)))
      throw new Fault("INVALID_INPUT", "Invalid code continuation.", 2);
    let end = Math.min(raw.length, input.codeOffset + input.codeLimit);
    if (end < raw.length && /[\uD800-\uDBFF]$/u.test(raw.slice(input.codeOffset, end)))
      end += input.codeLimit === 1 ? 1 : -1;
    if (end < raw.length) nextCodeOffset = end;
    return [
      {
        ...x.entry.summary,
        code: raw.slice(input.codeOffset, end),
        codeOffset: input.codeOffset,
        codeLength: raw.length
      }
    ];
  });
  const nextOffset = input.offset + listed.length < count ? input.offset + listed.length : null;
  return {
    version: 1,
    file: full,
    page: parsed.id,
    digest: unit.digest,
    contextDigest,
    readSet,
    targets,
    dependencies: listed.flatMap((x) => x.type === "dependency" ? [x.entry] : []),
    candidates,
    missing,
    unresolved: [...unresolved],
    requiresBroaderContext: !!(unresolved.size || Object.keys(candidates).length),
    count,
    targetCount: requested.length,
    offset: input.offset,
    nextOffset,
    nextCodeOffset,
    truncated: nextOffset !== null || nextCodeOffset !== null,
    observation: unit.observation
  };
}

export {
  pageFile,
  addressSchema,
  address,
  lookupAddress,
  componentAt,
  fragment,
  descendants,
  taskContextRequest,
  localEntries,
  behaviorEntries,
  contextFilter,
  readPageUnit,
  targetedContext
};
