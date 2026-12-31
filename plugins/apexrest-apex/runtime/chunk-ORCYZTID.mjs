import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  canonical,
  contained,
  guardWrites,
  hash,
  withLock
} from "./chunk-WNEH6APA.mjs";
import {
  Fault
} from "./chunk-RSHOSTPD.mjs";

// packages/core/src/source-lease.ts
import { AsyncLocalStorage } from "node:async_hooks";
import path from "node:path";
import { existsSync, readFileSync, realpathSync } from "node:fs";
var lock = ".apexrest/composer/ownership.lock";
var journals = { composer: ".apexrest/composer/journal.json", author: ".apexrest/authoring/journal.json" };
var local = new AsyncLocalStorage();
function checkJournals(root, except) {
  for (const [kind, file] of Object.entries(journals)) {
    if (kind === except) continue;
    const full = path.resolve(root, file);
    if (!existsSync(full)) continue;
    let completed = false;
    try {
      const entry = JSON.parse(readFileSync(full, "utf8"));
      completed = entry.phase === "completed" && entry.schemaVersion === 1 && typeof entry.id === "string" && Array.isArray(entry.records) && (kind === "composer" || entry.completed?.length === entry.records.length);
    } catch {
    }
    if (!completed)
      throw new Fault(
        "RECOVERY_REQUIRED",
        "An incomplete " + kind + " journal blocks the source revision. Inspect " + file + " and explicitly resume or restore.",
        5,
        "blocked",
        { journal: file }
      );
  }
}
function assertReadable(root) {
  if (local.getStore()?.root === root) return;
  checkJournals(root);
  if (existsSync(path.resolve(root, lock)))
    throw new Fault(
      "LOCKED",
      "A project source writer is active. Retry after its checkpoint.",
      5,
      "conflict"
    );
}
function assertReadableApplication(directory) {
  const physical = existsSync(directory) ? realpathSync.native(directory) : path.resolve(directory);
  let dir = physical;
  for (; ; ) {
    const config = path.join(dir, "apexrest.json");
    if (existsSync(config)) {
      let mapped;
      try {
        mapped = JSON.parse(readFileSync(config, "utf8")).application?.sourceDir;
      } catch {
      }
      if (mapped) {
        const candidate = path.resolve(dir, mapped);
        if (candidate === physical || existsSync(candidate) && realpathSync.native(candidate) === physical)
          assertReadable(dir);
      }
      return;
    }
    const parent = path.dirname(dir);
    if (parent === dir) return;
    dir = parent;
  }
}
async function assertSourceLease(ctx) {
  const lease = local.getStore();
  if (lease?.root !== ctx.root)
    throw new Fault("LEASE_LOST", "Source write needs project ownership.", 5, "conflict");
  await lease.assert();
}
async function withSourceWriter(ctx, body, recovery) {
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

// packages/core/src/edit/apexlang-edit.ts
import { createHash } from "node:crypto";

// packages/core/src/preview/authoring-view.ts
import path3 from "node:path";

// packages/core/src/preview/source-index.ts
import fs from "node:fs";
import path2 from "node:path";
function apxSignatures(root) {
  const out = /* @__PURE__ */ new Map();
  const visit = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (entry.name.startsWith(".") || entry.name === "static-files") continue;
      const full = path2.join(directory, entry.name);
      if (entry.isDirectory()) visit(full);
      else if (entry.name.endsWith(".apx")) {
        const info = fs.statSync(full);
        out.set(
          path2.relative(root, full).split(path2.sep).join("/"),
          `${info.size}:${info.mtimeMs}:${hash(fs.readFileSync(full))}`
        );
      }
    }
  };
  visit(root);
  return out;
}
function changedFiles(before, after) {
  const files = /* @__PURE__ */ new Set();
  for (const [file, signature] of after) if (before.get(file) !== signature) files.add(file);
  for (const file of before.keys()) if (!after.has(file)) files.add(file);
  return [...files].sort();
}
function refsOf(value, into) {
  if (value === void 0) return;
  if (isRef(value)) into.add(value.ref.toLowerCase());
  else if (Array.isArray(value)) for (const entry of value) refsOf(entry, into);
  else if (isObject(value)) for (const entry of Object.values(value)) refsOf(entry, into);
}
function componentRefs(component, into) {
  refsOf(component.props, into);
  for (const child of component.children) componentRefs(child, into);
  return into;
}
function ids(component, into) {
  into.add(component.id.toLowerCase());
  for (const child of component.children) ids(child, into);
  return into;
}
function affectedPages(files, applications) {
  const pages = /* @__PURE__ */ new Set();
  for (const file of files) {
    let known = false;
    for (const app of applications) {
      if (!app) continue;
      for (const [id, page] of app.pages)
        if (page.file === file) {
          known = true;
          if (id === "0") return "all";
          pages.add(id);
        }
      const defined = app.shared.filter((component) => component.file === file);
      if (app.app.file === file || defined.some((component) => component.type === "theme")) return "all";
      if (!defined.length) continue;
      known = true;
      const names = /* @__PURE__ */ new Set();
      for (const component of defined) ids(component, names);
      for (const [id, page] of app.pages) {
        const refs = componentRefs(page, /* @__PURE__ */ new Set());
        if ([...names].some((name) => refs.has(name))) {
          if (id === "0") return "all";
          pages.add(id);
        }
      }
    }
    if (!known) return "all";
  }
  return [...pages].sort((a, b) => Number(a) - Number(b));
}
var REPLACEABLE_REGIONS = /* @__PURE__ */ new Set(["staticContent", "classicReport", "interactiveReport", "cards"]);
var shape = (component) => JSON.stringify(component, (key, value) => key === "line" || key === "file" ? void 0 : value);
function replaceableRegions(before, after, domId) {
  if (!before || !after) return void 0;
  const strip = (page) => ({ ...page, children: [] });
  if (shape(strip(before)) !== shape(strip(after))) return void 0;
  if (before.children.length !== after.children.length) return void 0;
  const changed = [];
  for (let index = 0; index < after.children.length; index++) {
    const old = before.children[index];
    const next = after.children[index];
    if (old.type !== next.type || old.id !== next.id) return void 0;
    if (shape(old) === shape(next)) continue;
    if (next.type !== "region" || !REPLACEABLE_REGIONS.has(String(next.props.type ?? ""))) return void 0;
    changed.push(next);
  }
  if (!changed.length) return void 0;
  for (const region of changed)
    for (const child of after.children)
      if (child.type === "region" && JSON.stringify(child.props.layout ?? {}).includes(`"ref":"${region.id}"`))
        return void 0;
  return changed.map(domId);
}

// packages/core/src/preview/authoring-view.ts
var views = /* @__PURE__ */ new Map();
var enabled = () => !/^(?:0|false|off)$/iu.test(process.env.APEXREST_AUTHORING_INDEX ?? "");
var scope = (ctx) => path3.resolve(ctx.root, ctx.config.application.sourceDir);
var authoringKey = (ctx, profile) => hash(canonical({ parser: 1, profile, config: ctx.config }));
function keep(view, file, entry) {
  if (entry.bytes > 8 * 1024 * 1024) return;
  drop(view, file);
  view.entries.set(file, entry);
  view.bytes += entry.bytes;
  while (view.entries.size > 512 || view.bytes > 32 * 1024 * 1024)
    drop(view, view.entries.keys().next().value);
}
function drop(view, file) {
  const current = view.entries.get(file);
  if (current) {
    view.entries.delete(file);
    view.bytes -= current.bytes;
  }
}
function clear(view, reason) {
  view.entries.clear();
  view.bytes = 0;
  view.reason = reason;
  view.invalidations++;
}
function invalidate(view, file, reason) {
  const old = view.entries.get(file);
  if (!file.startsWith("pages/") || /^pages\/p0+\D/u.test(file)) {
    if (!old || !file.startsWith("shared-components/") || old.parsed.some((c) => c.type === "theme")) {
      clear(view, reason);
      return;
    }
    const names = new Set(old.parsed.map((c) => c.id.toLowerCase()));
    for (const [key, entry] of view.entries)
      if ([...entry.refs].some((ref2) => names.has(ref2.replace(/^\//u, "")))) drop(view, key);
  }
  drop(view, file);
  view.reason = reason;
  view.invalidations++;
}
function sourceUnit(root, file, source, profile, structural = true, expected) {
  const key = path3.resolve(root), digest = hash(source), on = enabled();
  if (!on) views.delete(key);
  const speculative = !!expected && digest !== expected;
  let view = speculative ? void 0 : views.get(key);
  if (!view) {
    view = { entries: /* @__PURE__ */ new Map(), reason: "cold", bytes: 0, builds: 0, hits: 0, updates: 0, invalidations: 0 };
    if (on && !speculative) {
      if (views.size >= 8) views.delete(views.keys().next().value);
      views.set(key, view);
    }
  }
  if (profile) {
    if (view.profile && view.profile !== profile) clear(view, "profile-or-configuration");
    view.profile = profile;
  }
  let entry = view.entries.get(file);
  if (entry && entry.digest !== digest) {
    invalidate(view, file, "external-bytes");
    entry = void 0;
  }
  const hit = !!entry;
  if (!entry) {
    const parsed = parseApexLang(source, file), refs = /* @__PURE__ */ new Set();
    for (const item of parsed) componentRefs(item, refs);
    entry = { parsed, digest, bytes: Buffer.byteLength(source), refs };
    view.builds++;
    if (on) keep(view, file, entry);
  } else view.hits++;
  if (structural && entry.document === void 0) {
    try {
      entry.document = new ApexLangDocument(source);
    } catch {
      entry.document = null;
    }
  }
  return {
    digest,
    parsed: entry.parsed,
    document: entry.document,
    refs: entry.refs,
    observation: {
      confidence: "file-bytes-only",
      path: on ? hit ? "warm" : "rebuild" : "disabled",
      reason: view.reason,
      builds: view.builds,
      hits: view.hits,
      updates: view.updates,
      invalidations: view.invalidations
    }
  };
}
function committedView(ctx, manifest, entries, restore = false) {
  const root = scope(ctx), view = views.get(root);
  if (!view || manifest.status !== "written") return;
  if (!enabled()) {
    views.delete(root);
    return;
  }
  const prefix = ctx.config.application.sourceDir + "/";
  try {
    const paths = [...manifest.changedFiles, ...manifest.addedFiles, ...manifest.deletedFiles];
    if (paths.length !== manifest.count || manifest.artifactId || manifest.deletedFiles.length || manifest.addedFiles.length) {
      clear(view, "add-delete-rename-or-incomplete");
      return;
    }
    for (const entry of entries) {
      if (!entry.path.startsWith(prefix) || !entry.path.endsWith(".apx")) continue;
      const file = entry.path.slice(prefix.length), prior = restore ? entry.content : entry.preimage, next = restore ? entry.preimage : entry.content;
      if (prior === next) continue;
      const observed = manifest.observed?.[entry.path];
      if (prior === null || next === null || observed?.before !== hash(prior) || observed.after !== hash(next)) {
        clear(view, "unverified-delta");
        return;
      }
      const old = view.entries.get(file);
      if (old && old.digest !== observed.before) {
        clear(view, "missed-events");
        return;
      }
      invalidate(view, file, "committed-delta");
      sourceUnit(root, file, next, view.profile);
      view.updates++;
    }
    for (const file of paths)
      if (file.startsWith(prefix) && !entries.some((e) => e.path === file)) clear(view, "unobserved-change");
  } catch {
    clear(view, "unsupported-committed-source");
  }
}

// packages/core/src/preview/apexlang.ts
import fs2 from "node:fs";
import path4 from "node:path";
var ApexLangError = class extends Error {
  file;
  line;
  constructor(message, file, line) {
    super(`${file}:${line}: ${message}`);
    this.file = file;
    this.line = line;
  }
};
var PROPERTY = /^("(?:[^"\\]|\\.)*"|[A-Za-z0-9_$.#-]+)\s*:(?:\s+(.*))?$/u;
var GROUP = /^([A-Za-z][\w-]*)\s*\{$/u;
var COMPONENT = /^([A-Za-z][\w]*)(?:\s+(.+?))?\s*\($/u;
function isRef(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value) && typeof value.ref === "string" && Object.keys(value).length === 2 && "global" in value;
}
function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value) && !isRef(value);
}
function unquote(raw) {
  if (raw.startsWith('"') && raw.endsWith('"') && raw.length >= 2) {
    try {
      return JSON.parse(raw);
    } catch {
      return raw.slice(1, -1);
    }
  }
  return raw;
}
function scalar(raw) {
  const text = raw.trim();
  if (text === "true") return true;
  if (text === "false") return false;
  if (text.startsWith('"') && text.endsWith('"') && text.length >= 2) return unquote(text);
  if (text.length >= 2 && text.startsWith("\\") && text.endsWith("\\")) return text.slice(1, -1);
  if (/^@\S+$/u.test(text) && !text.endsWith("@")) {
    return text.startsWith("@/") ? { ref: text.slice(2), global: true } : { ref: text.slice(1), global: false };
  }
  return text;
}
function inlineArray(text) {
  const body = text.slice(1, -1).trim();
  if (!body) return [];
  const values = [];
  for (const match of body.matchAll(/"(?:[^"\\]|\\.)*"|\S+/gu)) values.push(scalar(match[0]));
  return values;
}
function stripComments(lines) {
  let block = false;
  let fence = false;
  return lines.map((line) => {
    const trimmed = line.trim();
    if (fence) {
      if (trimmed === "```") fence = false;
      return line;
    }
    if (trimmed.startsWith("```")) {
      fence = !(trimmed.length >= 6 && trimmed.endsWith("```"));
      return line;
    }
    if (block) {
      const end = line.indexOf("*/");
      if (end === -1) return "";
      block = false;
      return line.slice(end + 2);
    }
    if (trimmed.startsWith("//")) return "";
    if (trimmed.startsWith("/*")) {
      const end = line.indexOf("*/", line.indexOf("/*") + 2);
      if (end === -1) {
        block = true;
        return "";
      }
      return line.slice(0, line.indexOf("/*")) + line.slice(end + 2);
    }
    return line;
  });
}
function parseApexLang(source, file = "<memory>") {
  const lines = stripComments(source.replace(/\r\n?/gu, "\n").split("\n"));
  let index = 0;
  const fail = (message) => {
    throw new ApexLangError(message, file, index + 1);
  };
  const readFence = () => {
    const opening = lines[index] ?? "";
    const indent = opening.length - opening.trimStart().length;
    const body = [];
    index += 1;
    while (index < lines.length && (lines[index] ?? "").trim() !== "```") {
      const line = lines[index] ?? "";
      const leading = line.length - line.trimStart().length;
      body.push(line.slice(Math.min(indent, leading)));
      index += 1;
    }
    if (index >= lines.length) fail("unterminated ``` block");
    index += 1;
    return body.join("\n");
  };
  const readValue = (raw) => {
    const text = (raw ?? "").trim();
    if (text === "") {
      const next = (lines[index] ?? "").trim();
      if (next.startsWith("```")) return readFence();
      return "";
    }
    if (text === "{") return readBlock("}");
    if (text === "[") return readArray();
    if (text.startsWith("[") && text.endsWith("]")) return inlineArray(text);
    if (text.startsWith("```") && text.endsWith("```") && text.length >= 6) return text.slice(3, -3);
    return scalar(text);
  };
  const readArray = () => {
    const values = [];
    while (index < lines.length) {
      const text = (lines[index] ?? "").trim();
      index += 1;
      if (!text) continue;
      if (text === "]") return values;
      if (text === "{") values.push(readBlock("}"));
      else if (text.startsWith("```")) {
        index -= 1;
        values.push(readFence());
      } else values.push(scalar(text));
    }
    return fail("unterminated array");
  };
  function readBlock(close, children) {
    const props = {};
    while (index < lines.length) {
      const text = (lines[index] ?? "").trim();
      const lineNumber = index + 1;
      index += 1;
      if (!text) continue;
      if (text === close) return props;
      const property = PROPERTY.exec(text);
      if (property) {
        props[unquote(property[1])] = readValue(property[2]);
        continue;
      }
      const group = GROUP.exec(text);
      if (group) {
        const nested = readBlock("}", children);
        const existing = props[group[1]];
        props[group[1]] = isObject(existing) ? { ...existing, ...nested } : nested;
        continue;
      }
      const component = COMPONENT.exec(text);
      if (component && children) {
        children.push(readComponent(component[1], component[2] ?? "", lineNumber));
        continue;
      }
      index -= 1;
      fail(`unexpected line: ${text.slice(0, 120)}`);
    }
    if (close === "") return props;
    return fail(`missing closing "${close}"`);
  }
  function readComponent(type, rawId, line) {
    const children = [];
    const props = readBlock(")", children);
    return { type, id: unquote(rawId.trim()), props, children, file, line };
  }
  const components = [];
  while (index < lines.length) {
    const text = (lines[index] ?? "").trim();
    const lineNumber = index + 1;
    index += 1;
    if (!text) continue;
    const component = COMPONENT.exec(text);
    if (!component) {
      index -= 1;
      fail(`expected a component declaration, found: ${text.slice(0, 120)}`);
    }
    components.push(readComponent(component[1], component[2] ?? "", lineNumber));
  }
  return components;
}
function get(props, dotted) {
  let value = props;
  for (const part of dotted.split(".")) {
    if (!isObject(value)) return void 0;
    value = value[part];
  }
  return value;
}
function str(props, dotted, fallback = "") {
  const value = get(props, dotted);
  if (typeof value === "string") return value;
  if (typeof value === "boolean") return String(value);
  if (isRef(value)) return value.ref;
  return fallback;
}
function num(props, dotted, fallback) {
  const value = Number(str(props, dotted, ""));
  return str(props, dotted, "") !== "" && Number.isFinite(value) ? value : fallback;
}
function bool(props, dotted, fallback) {
  const value = get(props, dotted);
  return typeof value === "boolean" ? value : fallback;
}
function ref(props, dotted) {
  const value = get(props, dotted);
  if (isRef(value)) return value.ref;
  return typeof value === "string" && value ? value : void 0;
}
function list(props, dotted) {
  const value = get(props, dotted);
  if (Array.isArray(value)) return value;
  return value === void 0 || value === "" ? [] : [value];
}
function walk(directory) {
  if (!fs2.existsSync(directory)) return [];
  return fs2.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path4.join(directory, entry.name);
    if (entry.isDirectory()) return entry.name === "static-files" ? [] : walk(full);
    return entry.name.endsWith(".apx") ? [full] : [];
  });
}
function deploymentSubstitutions(root, deployment) {
  const file = path4.join(root, "deployments", `${deployment}.json`);
  if (!fs2.existsSync(file)) return {};
  const values = {};
  const collect = (value) => {
    if (!value || typeof value !== "object") return;
    for (const [key, nested] of Object.entries(value)) {
      if (typeof nested === "string" || typeof nested === "number")
        values[key.toUpperCase()] = String(nested);
      else collect(nested);
    }
  };
  try {
    collect(JSON.parse(fs2.readFileSync(file, "utf8")));
  } catch {
    return {};
  }
  return values;
}
function loadApplication(root, deployment = "default", cache, snapshot) {
  assertReadableApplication(root);
  const appFile = path4.join(root, "application.apx");
  if (!fs2.existsSync(appFile)) throw new Error(`${root} does not contain application.apx`);
  const substitutions = deploymentSubstitutions(root, deployment);
  const files = snapshot ? [...snapshot.keys()].sort().map((relative) => path4.join(root, relative)) : walk(root).sort();
  const parsedFiles = [];
  const pages = /* @__PURE__ */ new Map();
  const ambiguousPages = /* @__PURE__ */ new Set();
  const shared = [];
  let app;
  const relatives = files.map((file) => path4.relative(root, file).split(path4.sep).join("/"));
  const present = new Set(relatives);
  for (const [index, file] of files.entries()) {
    const relative = relatives[index];
    const raw = fs2.readFileSync(file, "utf8");
    const signature = cache ? hash(raw) : void 0;
    const key = signature ? `${signature}:${JSON.stringify(substitutions)}` : "";
    const cached = cache?.get(relative);
    const parsed = cached && cached.key === key ? cached.components : parseFile(raw, relative, root, substitutions);
    if (cache && cached?.components !== parsed) {
      cache.set(relative, { key, components: parsed });
      parsedFiles.push(relative);
    }
    for (const component of parsed) {
      if (component.type === "app") app = component;
      else if (component.type === "page") {
        if (pages.has(component.id)) ambiguousPages.add(component.id);
        pages.set(component.id, component);
      } else shared.push(component);
    }
  }
  if (cache) {
    for (const relative of [...cache.keys()]) if (!present.has(relative)) cache.delete(relative);
  }
  if (!app) throw new Error(`${appFile} does not declare an app component`);
  for (const child of app.children)
    if (child.type === "page") {
      if (pages.has(child.id)) ambiguousPages.add(child.id);
      else pages.set(child.id, child);
    }
  assertReadableApplication(root);
  return {
    root,
    app,
    pages,
    shared,
    substitutions,
    files,
    ...ambiguousPages.size ? { ambiguousPages: [...ambiguousPages] } : {},
    ...cache ? { parsedFiles } : {}
  };
}
function statSignature(file) {
  const info = fs2.statSync(file);
  return `${info.size}:${info.mtimeMs}:${hash(fs2.readFileSync(file))}`;
}
function parseFile(raw, relative, root, substitutions) {
  {
    const text = raw.replace(
      /@([A-Z][A-Z0-9_]*)@/gu,
      (whole, name) => substitutions[name] ?? (name === "APP_ALIAS" ? path4.basename(root).toLowerCase() : name === "APP_NAME" ? path4.basename(root) : whole)
    );
    return text === raw ? structuredClone(sourceUnit(root, relative, raw, void 0, false).parsed) : parseApexLang(text, relative);
  }
}

// packages/core/src/edit/apexlang-edit.ts
var MAX_BYTES = 8 * 1024 * 1024;
var COMPONENT2 = /^( *)([A-Za-z]\w*)(?:\s+(.+?))?\s*\(\s*$/u;
var GROUP2 = /^( *)([A-Za-z][\w-]*)\s*\{\s*$/u;
var PROPERTY2 = /^( *)("(?:[^"\\]|\\.)*"|[A-Za-z0-9_$.#-]+)\s*:(?:([ \t]+)(.*?))?\s*$/u;
var unsupported = (message) => new Fault("TRANSFORM_UNSUPPORTED", message, 5);
var unquote2 = (raw) => {
  if (!raw.startsWith('"')) return raw;
  try {
    return JSON.parse(raw);
  } catch {
    throw unsupported(`Invalid quoted identifier ${raw}`);
  }
};
var digestOf = (text) => createHash("sha256").update(text, "utf8").digest("hex");
var ApexLangDocument = class {
  constructor(source) {
    this.source = source;
    if (Buffer.byteLength(source) > MAX_BYTES) throw unsupported("Source exceeds the bounded editor limit.");
    this.lines = [...source.matchAll(/([^\r\n]*)(\r\n|\r|\n|$)/gu)].filter((match) => match[0].length).map((match) => ({ text: match[1], eol: match[2], offset: match.index }));
    this.eol = this.lines.find((line) => line.eol)?.eol ?? "\n";
    this.scan();
  }
  source;
  lines;
  roots = [];
  eol;
  scan() {
    const stack = [];
    const component = () => {
      for (let i = stack.length - 1; i >= 0; i--) {
        const frame = stack[i];
        if (frame.type === "component") return frame.node;
      }
      return void 0;
    };
    const groupPath = () => {
      const parts = [];
      for (let i = stack.length - 1; i >= 0; i--) {
        const frame = stack[i];
        if (frame.type === "component") break;
        if (frame.type === "group") parts.unshift(frame.path);
      }
      return parts.join(".");
    };
    let fence = false;
    let block = false;
    let pendingFence;
    let fenceOwner;
    for (let index = 0; index < this.lines.length; index++) {
      const line = this.lines[index];
      const text = line.text;
      const trimmed = text.trim();
      if (fence) {
        if (trimmed === "```") {
          fence = false;
          if (fenceOwner?.fence) fenceOwner.fence.close = index;
          fenceOwner = void 0;
        }
        continue;
      }
      if (block) {
        const end = text.indexOf("*/");
        if (end === -1) continue;
        if (text.slice(end + 2).trim()) throw unsupported("Content after a block comment is not supported.");
        block = false;
        continue;
      }
      if (!trimmed || trimmed.startsWith("//")) continue;
      if (trimmed.startsWith("/*")) {
        const end = text.indexOf("*/", text.indexOf("/*") + 2);
        if (end === -1) block = true;
        else if (text.slice(end + 2).trim())
          throw unsupported("Content after a block comment is not supported.");
        continue;
      }
      if (trimmed.startsWith("```")) {
        if (!pendingFence) throw unsupported(`Unexpected literal at line ${index + 1}.`);
        fence = !(trimmed.length >= 6 && trimmed.endsWith("```"));
        if (fence) {
          pendingFence.fence = { open: index, close: -1 };
          fenceOwner = pendingFence;
        }
        pendingFence = void 0;
        continue;
      }
      pendingFence = void 0;
      const top = stack.at(-1);
      if (top?.type === "value") {
        if (trimmed === top.close) stack.pop();
        else if (trimmed === "{" || /:\s*\{$/u.test(trimmed)) stack.push({ type: "value", close: "}" });
        else if (trimmed === "[" || /:\s*\[$/u.test(trimmed)) stack.push({ type: "value", close: "]" });
        continue;
      }
      if (trimmed === ")") {
        const frame = stack.pop();
        if (frame?.type !== "component") throw unsupported(`Unbalanced component at line ${index + 1}.`);
        frame.node.close = index;
        continue;
      }
      if (trimmed === "}") {
        const frame = stack.pop();
        if (frame?.type !== "group") throw unsupported(`Unbalanced group at line ${index + 1}.`);
        const owner = component();
        if (!owner) throw unsupported(`Group outside a component at line ${index + 1}.`);
        const parent = groupPath();
        const groupName = parent ? `${parent}.${frame.path}` : frame.path;
        if (owner.groups.has(groupName))
          throw unsupported(`Duplicate group ${groupName} at line ${index + 1}.`);
        owner.groups.set(groupName, {
          open: frame.start,
          close: index,
          indent: frame.indent
        });
        continue;
      }
      const open = COMPONENT2.exec(text);
      if (open) {
        const parent = component();
        if (stack.at(-1)?.type === "group")
          throw unsupported(`Component inside a group at line ${index + 1}.`);
        const node = {
          kind: open[2],
          key: unquote2((open[3] ?? "").trim()),
          indent: open[1].length,
          open: index,
          close: -1,
          parent,
          children: [],
          properties: /* @__PURE__ */ new Map(),
          groups: /* @__PURE__ */ new Map()
        };
        (parent ? parent.children : this.roots).push(node);
        stack.push({ type: "component", node });
        continue;
      }
      const group = GROUP2.exec(text);
      if (group) {
        if (!component()) throw unsupported(`Group outside a component at line ${index + 1}.`);
        stack.push({ type: "group", path: group[2], start: index, indent: group[1].length });
        continue;
      }
      const property = PROPERTY2.exec(text);
      if (property) {
        const owner = component();
        if (!owner) throw unsupported(`Property outside a component at line ${index + 1}.`);
        const key = unquote2(property[2]);
        const prefix = groupPath();
        const path5 = prefix ? `${prefix}.${key}` : key;
        const value = property[4] ?? "";
        const colon = text.indexOf(":", property[1].length + property[2].length);
        const valueStart = property[3] ? line.offset + colon + 1 + property[3].length : line.offset + colon + 1;
        const entry = {
          line: index,
          valueStart,
          valueEnd: valueStart + value.length,
          value,
          opaque: value === "" || value === "{" || value === "[" || value.startsWith("```")
        };
        if (owner.properties.has(path5)) throw unsupported(`Duplicate property ${path5} at line ${index + 1}.`);
        owner.properties.set(path5, entry);
        if (value === "") pendingFence = entry;
        else if (value === "{") stack.push({ type: "value", close: "}" });
        else if (value === "[") stack.push({ type: "value", close: "]" });
        continue;
      }
      throw unsupported(`Unsupported line ${index + 1}: ${trimmed.slice(0, 80)}`);
    }
    if (fence || block || stack.length) throw unsupported("Unclosed literal, comment, group or component.");
  }
  /** Finds exactly one component by kind and key among the given nodes (case-insensitive key). */
  static one(nodes, kind, key, where) {
    const found = nodes.filter((node) => node.kind === kind && node.key.toUpperCase() === key.toUpperCase());
    if (found.length === 1) return found[0];
    throw new Fault(
      found.length ? "TARGET_AMBIGUOUS" : "TARGET_NOT_FOUND",
      found.length ? `${where} has ${found.length} ${kind} components named ${key}.` : `${where} has no ${kind} ${key}.`,
      found.length ? 5 : 2
    );
  }
};
function scalarText(value) {
  if (/[\r\n]/u.test(value)) throw new Fault("INVALID_INPUT", "Values must be single-line text.", 2);
  if (value.length > 4e3) throw new Fault("INVALID_INPUT", "Values are limited to 4000 characters.", 2);
  const plain = value !== "" && value === value.trim() && !["true", "false", "{", "["].includes(value) && !/^["@\\[{]|^```|^\/\/|^\/\*/u.test(value);
  return plain ? value : JSON.stringify(value);
}
function setProperty(doc, node, path5, value) {
  return setPropertyText(doc, node, path5, scalarText(value));
}
function referenceText(id) {
  if (!/^[A-Za-z0-9][A-Za-z0-9_.$#-]{0,254}$/u.test(id))
    throw new Fault("INVALID_INPUT", `${id} is not a component id.`, 2);
  return "@" + id;
}
function setPropertyText(doc, node, path5, text) {
  const existing = node.properties.get(path5);
  if (existing) {
    if (existing.opaque) throw unsupported(`${path5} holds a multi-line value; edit it in source.`);
    return { start: existing.valueStart, end: existing.valueEnd, content: text };
  }
  const parts = path5.split(".");
  if (parts.length > 2) throw unsupported(`Nested property ${path5} is not supported.`);
  const indent = " ".repeat(node.indent + 4);
  const eol = doc.eol;
  if (parts.length === 2) {
    const group = node.groups.get(parts[0]);
    if (group) {
      const close = doc.lines[group.close];
      return {
        start: close.offset,
        end: close.offset,
        content: `${" ".repeat(group.indent + 4)}${parts[1]}: ${text}${eol}`
      };
    }
    const before = node.children[0]?.open ?? node.close;
    const anchor = doc.lines[before];
    return {
      start: anchor.offset,
      end: anchor.offset,
      content: `${indent}${parts[0]} {${eol}${indent}    ${parts[1]}: ${text}${eol}${indent}}${eol}`
    };
  }
  const after = node.properties.get("name")?.line ?? node.open;
  const line = doc.lines[after];
  const at = line.offset + line.text.length + line.eol.length;
  return { start: at, end: at, content: `${indent}${path5}: ${text}${eol}` };
}
function removeProperty(doc, node, path5) {
  const property = node.properties.get(path5);
  if (!property) return void 0;
  if (property.opaque) throw unsupported(`${path5} holds a multi-line value; edit it in source.`);
  const line = doc.lines[property.line];
  return { start: line.offset, end: line.offset + line.text.length + line.eol.length, content: "" };
}
function applyEdits(source, edits) {
  let result = source;
  let previous = source.length + 1;
  for (const edit of [...edits].sort((a, b) => b.start - a.start || b.end - a.end)) {
    if (edit.end > previous || edit.start > edit.end)
      throw new Fault("TRANSFORM_CONFLICT", "Two operations change the same property.", 5);
    result = result.slice(0, edit.start) + edit.content + result.slice(edit.end);
    previous = edit.start;
  }
  return result;
}
function setFencedText(doc, node, path5, text) {
  const property = node.properties.get(path5);
  if (/^\s*```/mu.test(text))
    throw new Fault("INVALID_INPUT", "The text cannot contain a ``` fence line.", 2);
  if (property && !property.fence && !property.opaque && property.value !== "") {
    const line = doc.lines[property.line];
    const indent2 = line.text.slice(0, line.text.length - line.text.trimStart().length);
    const inner = indent2 + "    ";
    const language = /plsql|code/iu.test(path5) ? "plsql" : "sql";
    const body2 = text.replace(/\r\n?/gu, "\n").replace(/\n+$/u, "").split("\n").map((entry) => entry ? inner + entry : "").join(doc.eol);
    const name = path5.split(".").at(-1);
    return {
      start: line.offset,
      end: line.offset + line.text.length + line.eol.length,
      content: `${indent2}${name}:${doc.eol}${inner}\`\`\`${language}${doc.eol}${body2}${doc.eol}${inner}\`\`\`${doc.eol}`
    };
  }
  if (!property?.fence || property.fence.close < 0)
    throw unsupported(`${path5} is not a fenced literal of ${node.kind} ${node.key}.`);
  const open = doc.lines[property.fence.open];
  const close = doc.lines[property.fence.close];
  const indent = open.text.slice(0, open.text.length - open.text.trimStart().length);
  const body = text.replace(/\r\n?/gu, "\n").replace(/\n+$/u, "").split("\n").map((line) => line ? indent + line : "").join(doc.eol);
  const start = open.offset + open.text.length + open.eol.length;
  return { start, end: close.offset, content: body + doc.eol };
}
function removeComponent(doc, node) {
  const open = doc.lines[node.open];
  const close = doc.lines[node.close];
  return { start: open.offset, end: close.offset + close.text.length + close.eol.length, content: "" };
}
function appendChild(doc, parent, text) {
  const close = doc.lines[parent.close];
  return { start: close.offset, end: close.offset, content: text };
}
function readProperty(component, path5) {
  let value = component.props;
  for (const part of path5.split(".")) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return void 0;
    value = value[part];
  }
  return value;
}

export {
  assertReadable,
  assertReadableApplication,
  assertSourceLease,
  withSourceWriter,
  digestOf,
  ApexLangDocument,
  scalarText,
  setProperty,
  referenceText,
  setPropertyText,
  removeProperty,
  applyEdits,
  setFencedText,
  removeComponent,
  appendChild,
  readProperty,
  apxSignatures,
  changedFiles,
  affectedPages,
  replaceableRegions,
  authoringKey,
  sourceUnit,
  committedView,
  isRef,
  isObject,
  parseApexLang,
  get,
  str,
  num,
  bool,
  ref,
  list,
  loadApplication,
  statSignature
};
