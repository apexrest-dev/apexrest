import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  revisionOf,
  sourceChange
} from "./chunk-MT47VMY7.mjs";
import {
  correlationId
} from "./chunk-X2WCE2OT.mjs";
import {
  managedHome,
  parse
} from "./chunk-PMB2KA5B.mjs";
import {
  atomicWrite,
  canonical,
  contained,
  exists,
  hash,
  readJson,
  writeJson
} from "./chunk-GYCYDSSF.mjs";
import {
  Fault,
  artifactPage,
  external_exports,
  redact,
  sanitized
} from "./chunk-RSHOSTPD.mjs";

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
  async loadVerifiedJson(id, kind) {
    parse(external_exports.uuid(), id);
    const directory = await this.resultDirectory();
    if (!directory || !await exists(directory))
      throw new Fault("ARTIFACT_NOT_FOUND", "Unregistered result.", 2);
    const metadata = await readJson(await contained(directory, id + ".json"));
    if (metadata.id !== id || metadata.kind !== kind || metadata.format !== "json" || !(Date.parse(metadata.expiresAt) >= Date.now()))
      throw new Fault("ARTIFACT_CHANGED", "Result type, identity or retention differs.", 5);
    const content = await readFile(await contained(directory, id + ".txt"), "utf8");
    if (hash(content) !== metadata.sha256)
      throw new Fault("ARTIFACT_CHANGED", "Registered result bytes have changed.", 5);
    return JSON.parse(content);
  }
  async verifyJson(id, kind, expected) {
    if (canonical(await this.loadVerifiedJson(id, kind)) !== canonical(sanitized(expected)))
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
import { randomUUID as randomUUID2 } from "node:crypto";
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
  const artifactId = await new ArtifactService(ctx).saveJson(manifest, "change-manifest").catch(() => void 0);
  const { observed: _observed, ...base } = manifest;
  return {
    ...base,
    changedFiles: [],
    addedFiles: [],
    deletedFiles: [],
    affectedPages: [],
    ...artifactId ? { artifactId } : {},
    scopeCompleteness: "full-check-required",
    reasons: [...reasons, artifactId ? "read-full-artifact" : "manifest-artifact-unavailable"]
  };
}
async function applicationManifest(ctx, before, after, operationId, planned = false) {
  const prefix = ctx.config.application.sourceDir;
  const asProject = (files) => Object.fromEntries(Object.entries(files).map(([file, sha]) => [prefix + "/" + file, sha]));
  const previous = asProject(before), next = asProject(after);
  const change = sourceChange(previous, next, prefix);
  return changeManifest(
    ctx,
    { ...change, revision: revisionOf(after), previousRevision: revisionOf(before) },
    { application: true, planned, before: previous, after: next, ...operationId ? { operationId } : {} }
  );
}
function previewPages(manifest, currentRevision) {
  if (manifest.status !== "written" || manifest.revisionKind === "partial" || manifest.scopeCompleteness !== "page-only" || manifest.revision !== currentRevision || !manifest.affectedPages.length || manifest.deletedFiles.length || manifest.artifactId)
    return void 0;
  return manifest.affectedPages;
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
function reportDataType(release, type) {
  if (release === "26.1")
    return { varchar2: "STRING", number: "NUMBER", date: "DATE", timestamp: "TIMESTAMP" }[type];
  return type === "timestamp" ? "date" : type;
}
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
  indent,
  group,
  node,
  fence,
  appearance,
  reportDataType,
  refreshAction
};
