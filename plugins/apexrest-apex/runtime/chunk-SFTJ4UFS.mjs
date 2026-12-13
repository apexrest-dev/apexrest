import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  revisionOf,
  sourceChange
} from "./chunk-SOXVSIMX.mjs";
import {
  correlationId
} from "./chunk-7IQFGG2Q.mjs";
import {
  managedHome,
  parse
} from "./chunk-DGLQUIDP.mjs";
import {
  atomicWrite,
  canonical,
  contained,
  exists,
  hash,
  readJson,
  writeJson
} from "./chunk-73XLCIQK.mjs";
import {
  Fault,
  artifactPage,
  external_exports,
  redact,
  sanitized
} from "./chunk-HQWBYXA6.mjs";

// packages/core/src/change-manifest.ts
import { randomUUID as randomUUID2 } from "node:crypto";

// packages/core/src/artifacts.ts
import path from "node:path";
import { randomUUID } from "node:crypto";
import { readFile, readdir, rm, mkdir } from "node:fs/promises";
var ArtifactService = class {
  constructor(ctx) {
    this.ctx = ctx;
  }
  ctx;
  async save(content, kind) {
    return this.persist(redact(content), kind, "text");
  }
  async saveJson(value, kind) {
    return this.persist(JSON.stringify(sanitized(value)), kind, "json");
  }
  /** Only a project-bound managed result with matching registered bytes can stand in for a plan. */
  async verifyJson(id, kind, expected) {
    parse(external_exports.uuid(), id);
    const directory = await this.resultDirectory();
    if (!directory || !await exists(directory))
      throw new Fault("ARTIFACT_NOT_FOUND", "Unregistered result.", 2);
    const metadata = await readJson(await contained(directory, id + ".json"));
    if (metadata.id !== id || metadata.kind !== kind || metadata.format !== "json" || !(Date.parse(metadata.expiresAt) >= Date.now()))
      throw new Fault("ARTIFACT_CHANGED", "Result type, identity or retention differs.", 5);
    const content = await readFile(await contained(directory, id + ".txt"), "utf8");
    if (hash(content) !== metadata.sha256 || canonical(JSON.parse(content)) !== canonical(sanitized(expected)))
      throw new Fault("ARTIFACT_CHANGED", "Result bytes differ from the frozen plan.", 5);
  }
  async resultDirectory(create = false) {
    const home = managedHome();
    if (create) await mkdir(home, { recursive: true, mode: 448 });
    if (!await exists(home)) return null;
    return contained(home, path.join("results", hash(this.ctx.root)));
  }
  async persist(content, kind, format) {
    const id = randomUUID(), directory = format === "json" ? await this.resultDirectory(true) : await contained(this.ctx.root, this.ctx.config.artifacts.directory);
    await atomicWrite(path.join(directory, id + ".txt"), content);
    await writeJson(path.join(directory, id + ".json"), {
      id,
      kind,
      sha256: hash(content),
      format,
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      expiresAt: new Date(Date.now() + this.ctx.config.artifacts.retentionDays * 864e5).toISOString(),
      classification: "private-sanitized-text"
    });
    return id;
  }
  async read(id, offset = 0, limit = 4096) {
    parse(external_exports.uuid(), id);
    parse(external_exports.number().int().min(0).max(1e7), offset);
    parse(external_exports.number().int().min(1).max(16384), limit);
    const results = await this.resultDirectory();
    const directory = results && await exists(path.join(results, id + ".json")) ? results : await contained(this.ctx.root, this.ctx.config.artifacts.directory);
    const metadataFile = await contained(directory, id + ".json");
    if (!await exists(metadataFile))
      throw new Fault(
        "ARTIFACT_NOT_FOUND",
        `No registered artifact ${id} exists in this project.`,
        2,
        "not_found"
      );
    const metadata = await readJson(metadataFile);
    if (Date.parse(metadata.expiresAt) < Date.now())
      throw new Fault("ARTIFACT_EXPIRED", "Artifact retention has expired.", 3);
    if (/auth|wallet|credential/i.test(metadata.kind))
      throw new Fault(
        "PRIVATE_ARTIFACT_DENIED",
        "Authentication and credential artifacts cannot be read through tools.",
        4
      );
    const content = await readFile(await contained(directory, id + ".txt"), "utf8");
    if (hash(content) !== metadata.sha256)
      throw new Fault("ARTIFACT_CHANGED", "Artifact integrity check failed.", 5);
    return artifactPage(content, metadata.format ?? "text", id, offset, limit);
  }
  // `results` limits pruning to the managed MCP result archive, so automatic
  // cleanup never scans a project-configured directory.
  async prune(scope = "all") {
    const directories = [
      ...scope === "all" ? [await contained(this.ctx.root, this.ctx.config.artifacts.directory)] : [],
      await this.resultDirectory()
    ];
    let removed = 0;
    for (const directory of directories) {
      if (!directory || !await exists(directory)) continue;
      const relative = path.relative(this.ctx.root, directory).split(path.sep).join("/");
      if ([".apexrest/sync", ".apexrest/backups", ".apexrest/deployments", ".apexrest/plans"].some(
        (root) => relative === root || relative.startsWith(root + "/")
      ))
        continue;
      for (const file of await readdir(directory))
        if (/^[a-f0-9-]{36}\.json$/.test(file)) {
          const metadata = await readJson(path.join(directory, file)).catch(() => null);
          if (typeof metadata?.expiresAt === "string" && Date.parse(metadata.expiresAt) < Date.now()) {
            await rm(path.join(directory, file));
            await rm(path.join(directory, file.replace(".json", ".txt")), { force: true });
            removed++;
          }
        }
    }
    return { removed };
  }
};

// packages/core/src/change-manifest.ts
async function changeManifest(ctx, change, options = {}) {
  const { changedFiles, addedFiles, removedFiles: deletedFiles } = change;
  const paths = [...changedFiles, ...addedFiles, ...deletedFiles];
  const reasons = [];
  if (options.planned) reasons.push("planned-only");
  if (change.previousRevision === null) reasons.push("missing-baseline");
  if (change.affectedPages === "unknown") reasons.push("shared-global-or-unresolved");
  if (deletedFiles.length) reasons.push("removed-source");
  if (!paths.length) reasons.push("empty-change");
  const pages = change.affectedPages === "unknown" ? options.consumers ?? [] : change.affectedPages;
  if (!pages.length && !reasons.length) reasons.push("no-page-identity");
  const detail = {
    changedFiles,
    addedFiles,
    deletedFiles,
    affectedPages: pages,
    ...options.before && options.after ? {
      observed: Object.fromEntries(
        paths.map((file) => [
          file,
          { before: options.before[file] ?? null, after: options.after[file] ?? null }
        ])
      )
    } : {}
  };
  const manifest = {
    version: 1,
    operationId: options.operationId ?? correlationId() ?? randomUUID2(),
    status: options.planned ? "planned" : "written",
    revisionKind: options.planned ? "partial" : options.application ? "application" : "project",
    revision: options.planned ? null : change.revision,
    previousRevision: options.planned ? null : change.previousRevision,
    scopeCompleteness: reasons.length ? "full-check-required" : "page-only",
    reasons,
    count: paths.length,
    ...detail
  };
  if (paths.length <= 20 && pages.length <= 20 && Buffer.byteLength(JSON.stringify(detail)) <= 4096)
    return manifest;
  const artifactId = await new ArtifactService(ctx).saveJson(manifest, "change-manifest");
  const { observed: _observed, ...base } = manifest;
  return {
    ...base,
    changedFiles: [],
    addedFiles: [],
    deletedFiles: [],
    affectedPages: [],
    artifactId,
    scopeCompleteness: "full-check-required",
    reasons: [...reasons, "read-full-artifact"]
  };
}
async function applicationManifest(ctx, before, after, operationId) {
  const prefix = ctx.config.application.sourceDir;
  const asProject = (files) => Object.fromEntries(Object.entries(files).map(([file, sha]) => [prefix + "/" + file, sha]));
  const previous = asProject(before), next = asProject(after);
  const change = sourceChange(previous, next, prefix);
  return changeManifest(
    ctx,
    { ...change, revision: revisionOf(after), previousRevision: revisionOf(before) },
    { application: true, before: previous, after: next, ...operationId ? { operationId } : {} }
  );
}
function previewPages(manifest, currentRevision) {
  if (manifest.status !== "written" || manifest.revisionKind === "partial" || manifest.scopeCompleteness !== "page-only" || manifest.revision !== currentRevision || !manifest.affectedPages.length || manifest.deletedFiles.length || manifest.artifactId)
    return void 0;
  return manifest.affectedPages;
}

// packages/core/src/composer/reader.ts
function declarations(source) {
  if (Buffer.byteLength(source) > 8 * 1024 * 1024)
    throw new Fault("TRANSFORM_UNSUPPORTED", "Source exceeds the bounded reader limit.", 5);
  const lines = [...source.matchAll(/[^\r\n]*(?:\r\n|\r|\n|$)/g)].filter((m) => m[0].length);
  const stack = [], out = [];
  let fence2 = false;
  for (const line of lines) {
    const text = line[0].replace(/[\r\n]+$/, "");
    if (/^\s*```/.test(text)) {
      fence2 = !fence2;
      continue;
    }
    if (fence2) continue;
    const open = text.match(/^( *)([A-Za-z][\w]*)(?:\s+(.*?))?\s*\(\s*$/);
    if (open) stack.push({ kind: open[2], key: open[3] ?? "", start: line.index, depth: open[1].length });
    else if (/^ *\)\s*$/.test(text)) {
      const node2 = stack.pop();
      if (!node2 || node2.depth !== text.indexOf(")"))
        throw new Fault("TRANSFORM_UNSUPPORTED", "Unbalanced declaration boundary.", 5);
      const end = line.index + line[0].length;
      out.push({ ...node2, end, digest: hash(source.slice(node2.start, end)) });
    }
  }
  if (fence2 || stack.length) throw new Fault("TRANSFORM_UNSUPPORTED", "Unclosed literal or declaration.", 5);
  return out.sort((a, b) => a.start - b.start);
}
function inventorySymbols(sources) {
  const pages = /* @__PURE__ */ new Set(), symbols = /* @__PURE__ */ new Set();
  for (const source of Object.values(sources))
    for (const node2 of declarations(source)) {
      if (node2.kind === "page" && /^\d+$/.test(node2.key)) pages.add(Number(node2.key));
      if (node2.key) symbols.add(node2.key.toUpperCase());
    }
  return { pages, symbols };
}
function editSpans(source, edits) {
  let result = source, previous = source.length + 1;
  for (const edit of [...edits].sort((a, b) => b.start - a.start)) {
    if (edit.start < 0 || edit.end > previous || edit.start > edit.end || hash(source.slice(edit.start, edit.end)) !== edit.expectedDigest)
      throw new Fault("TRANSFORM_CONFLICT", "Overlapping or stale structural edit.", 5);
    result = result.slice(0, edit.start) + edit.content + result.slice(edit.end);
    previous = edit.start;
  }
  return result;
}
function threeWay(base, local, next) {
  if (local === base) return next;
  if (next === base || local === next) return local;
  const variants = [base, local, next], roots = variants.map(declarations);
  const rootDepth = roots[0]?.[0]?.depth;
  if (rootDepth !== void 0 && roots.every((nodes) => nodes[0]?.depth === rootDepth)) {
    const children = roots.map((nodes) => nodes.filter((node2) => node2.depth === rootDepth + 4));
    const maps = children.map(
      (nodes, i) => new Map(
        nodes.map((node2) => [
          node2.kind + ":" + node2.key,
          { node: node2, content: variants[i].slice(node2.start, node2.end) }
        ])
      )
    );
    if (maps.some((map, i) => map.size !== children[i].length))
      throw new Fault("COMPOSITION_CONFLICT", "Repeated sibling anchors are unsupported.", 5);
    const scaffold = (value, nodes) => editSpans(
      value,
      nodes.map((node2) => ({ ...node2, expectedDigest: node2.digest, content: "" }))
    );
    const wrappers = variants.map((v, i) => scaffold(v, children[i]));
    const wrapper = mergeLines(wrappers[0], wrappers[1], wrappers[2]);
    const edits = [];
    const additions = [];
    for (const key of /* @__PURE__ */ new Set([...maps[1].keys(), ...maps[2].keys()])) {
      const b = maps[0].get(key), l = maps[1].get(key), n = maps[2].get(key);
      let content;
      if (!b) {
        if (l && n && l.content !== n.content)
          throw new Fault("COMPOSITION_CONFLICT", "New declaration collides with local source.", 5);
        content = l?.content ?? n?.content;
      } else if (!n) {
        if (l && l.content !== b.content)
          throw new Fault("COMPOSITION_CONFLICT", "Removing an edited declaration requires detach.", 5);
        content = "";
      } else if (!l) {
        if (n.content !== b.content)
          throw new Fault(
            "COMPOSITION_CONFLICT",
            "A locally removed declaration changed in the generator.",
            5
          );
      } else content = threeWay(b.content, l.content, n.content);
      if (l && content !== void 0 && content !== l.content)
        edits.push({ ...l.node, expectedDigest: l.node.digest, content });
      else if (!l && !b && content) additions.push(content);
    }
    const translate = (offset) => {
      let skipped = 0;
      for (const child of children[1]) {
        if (child.start - skipped > offset) break;
        skipped += child.end - child.start;
      }
      return offset + skipped;
    };
    let cursor = 0;
    const originalLines = wrappers[1].split("\n"), mergedLines = wrapper.split("\n");
    originalLines.forEach((line, i) => {
      if (line !== mergedLines[i]) {
        const start = translate(cursor), end = start + line.length;
        edits.push({ start, end, expectedDigest: hash(local.slice(start, end)), content: mergedLines[i] });
      }
      cursor += line.length + 1;
    });
    if (additions.length) {
      const root = roots[1][0], close = local.lastIndexOf(")", root.end - 1), start = local.lastIndexOf("\n", close) + 1;
      edits.push({ start, end: start, expectedDigest: hash(""), content: additions.join("") });
    }
    return editSpans(local, edits);
  }
  return mergeLines(base, local, next);
}
function mergeLines(base, local, next) {
  if (local === base) return next;
  if (next === base || local === next) return local;
  const literals = [base, local, next].map(
    (source) => [...source.matchAll(/```[^\r\n]*[\r\n]+[\s\S]*?^[ \t]*```/gm)].map((match) => match[0])
  );
  if (literals[0].length !== literals[1].length || literals[0].length !== literals[2].length || literals[0].some(
    (value, i) => value !== literals[1][i] && value !== literals[2][i] && literals[1][i] !== literals[2][i]
  ))
    throw new Fault(
      "COMPOSITION_CONFLICT",
      "Concurrent changes to an opaque code literal require explicit review.",
      5
    );
  const b = base.split("\n"), l = local.split("\n"), n = next.split("\n");
  if (b.length !== l.length || b.length !== n.length)
    throw new Fault(
      "COMPOSITION_CONFLICT",
      "Structural changes require explicit adoption or conflict resolution.",
      5
    );
  return b.map((line, i) => {
    if (l[i] === line) return n[i];
    if (n[i] === line || l[i] === n[i]) return l[i];
    throw new Fault("COMPOSITION_CONFLICT", `Both local and generated source changed line ${i + 1}.`, 5);
  }).join("\n");
}

// packages/core/src/preview/apexlang.ts
import fs from "node:fs";
import path2 from "node:path";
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
  let fence2 = false;
  return lines.map((line) => {
    const trimmed = line.trim();
    if (fence2) {
      if (trimmed === "```") fence2 = false;
      return line;
    }
    if (trimmed.startsWith("```")) {
      fence2 = !(trimmed.length >= 6 && trimmed.endsWith("```"));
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
    const indent2 = opening.length - opening.trimStart().length;
    const body = [];
    index += 1;
    while (index < lines.length && (lines[index] ?? "").trim() !== "```") {
      const line = lines[index] ?? "";
      const leading = line.length - line.trimStart().length;
      body.push(line.slice(Math.min(indent2, leading)));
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
      const group2 = GROUP.exec(text);
      if (group2) {
        const nested = readBlock("}", children);
        const existing = props[group2[1]];
        props[group2[1]] = isObject(existing) ? { ...existing, ...nested } : nested;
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
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path2.join(directory, entry.name);
    if (entry.isDirectory()) return entry.name === "static-files" ? [] : walk(full);
    return entry.name.endsWith(".apx") ? [full] : [];
  });
}
function deploymentSubstitutions(root, deployment) {
  const file = path2.join(root, "deployments", `${deployment}.json`);
  if (!fs.existsSync(file)) return {};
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
    collect(JSON.parse(fs.readFileSync(file, "utf8")));
  } catch {
    return {};
  }
  return values;
}
function loadApplication(root, deployment = "default", cache, snapshot) {
  const appFile = path2.join(root, "application.apx");
  if (!fs.existsSync(appFile)) throw new Error(`${root} does not contain application.apx`);
  const substitutions = deploymentSubstitutions(root, deployment);
  const files = snapshot ? [...snapshot.keys()].sort().map((relative) => path2.join(root, relative)) : walk(root).sort();
  const parsedFiles = [];
  const pages = /* @__PURE__ */ new Map();
  const ambiguousPages = /* @__PURE__ */ new Set();
  const shared = [];
  let app;
  const relatives = files.map((file) => path2.relative(root, file).split(path2.sep).join("/"));
  const present = new Set(relatives);
  for (const [index, file] of files.entries()) {
    const relative = relatives[index];
    const signature = cache ? snapshot?.get(relative) ?? statSignature(file) : void 0;
    const key = signature ? `${signature}:${JSON.stringify(substitutions)}` : "";
    const cached = cache?.get(relative);
    const parsed = cached && cached.key === key ? cached.components : parseFile(file, relative, root, substitutions);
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
  const info = fs.statSync(file);
  return `${info.size}:${info.mtimeMs}`;
}
function parseFile(file, relative, root, substitutions) {
  {
    const text = fs.readFileSync(file, "utf8").replace(
      /@([A-Z][A-Z0-9_]*)@/gu,
      (whole, name) => substitutions[name] ?? (name === "APP_ALIAS" ? path2.basename(root).toLowerCase() : name === "APP_NAME" ? path2.basename(root) : whole)
    );
    return parseApexLang(text, relative);
  }
}

// packages/core/src/apexlang-writer.ts
var indent = (value, depth = 4) => value.split("\n").map((line) => line ? " ".repeat(depth) + line : line).join("\n");
var group = (name, value) => `${name} {
${indent(value)}
}`;
var node = (kind, id, value) => `${kind} ${id} (
${indent(Array.isArray(value) ? value.filter(Boolean).join("\n") : value)}
)
`;
var fence = (language, value) => `
${indent("```" + language + "\n" + value + "\n```")}`;
var appearance = (template) => group("appearance", `template: @/${template}
templateOptions: #DEFAULT#`);
var refreshAction = (key, region, sequence) => node("action", key, [
  "action: refresh",
  group("affectedElements", `selectionType: region
region: @${region}`),
  group("execution", `sequence: ${sequence}
fireOnInit: false`)
]);

export {
  ArtifactService,
  changeManifest,
  applicationManifest,
  previewPages,
  declarations,
  inventorySymbols,
  editSpans,
  threeWay,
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
  statSignature,
  indent,
  group,
  node,
  fence,
  appearance,
  refreshAction
};
