import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  resourceRoot
} from "./chunk-PHS35Y35.mjs";
import {
  parseDocumentData,
  readDocument,
  safePath,
  semanticDigest,
  validate
} from "./chunk-6CFHBQDL.mjs";
import {
  identifier,
  relativePath
} from "./chunk-GLADIMS7.mjs";
import {
  exists,
  hash,
  inventory
} from "./chunk-WNEH6APA.mjs";
import {
  Fault,
  external_exports
} from "./chunk-RSHOSTPD.mjs";

// packages/core/src/composer/schemas.ts
var digest = external_exports.string().regex(/^[a-f0-9]{64}$/);
var name = external_exports.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,63}$/);
var version = external_exports.string().regex(/^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/);
var blockId = external_exports.string().regex(/^block:[a-z0-9-]+\/[a-z0-9-]+$/);
var OWNED_TEXT_LIMIT = 1024 * 1024;
var text = external_exports.string().max(OWNED_TEXT_LIMIT);
var literalValue = external_exports.string().min(1, "Empty enum values are Oracle NULL. Use nullable for nullability.").max(128).regex(/^[^\x00-\x1f\x7f`]*$/, "Enumerated values must be single-line text without backticks.");
var fieldSchema = external_exports.strictObject({
  column: identifier,
  type: external_exports.enum(["string", "integer", "decimal", "date", "timestamp", "boolean"]),
  nullable: external_exports.boolean(),
  maxLength: external_exports.number().int().positive().optional(),
  precision: external_exports.number().int().positive().optional(),
  scale: external_exports.number().int().optional(),
  enum: external_exports.array(literalValue).min(1, "Omit enum when no enumeration is intended.").max(100).refine((values) => new Set(values).size === values.length, "Enum values must be distinct.").meta({ uniqueItems: true }).optional()
});
var contractBase = {
  schemaVersion: external_exports.literal(1),
  provenance: external_exports.string().min(1).max(512)
};
var contractSchema = external_exports.discriminatedUnion("kind", [
  external_exports.strictObject({
    ...contractBase,
    kind: external_exports.literal("authorization"),
    rowPredicate: text.optional(),
    predicateColumns: external_exports.array(identifier).max(64).optional(),
    expression: text.optional()
  }).refine(
    (c) => Boolean(c.rowPredicate?.trim() || c.expression?.trim()),
    "Authorization requires a server expression or row predicate."
  ),
  external_exports.strictObject({ ...contractBase, kind: external_exports.literal("key"), fields: external_exports.array(name).min(1).max(16) }),
  external_exports.strictObject({
    ...contractBase,
    kind: external_exports.literal("command"),
    transaction: external_exports.literal("caller-owned"),
    overload: external_exports.string().min(1).max(32).optional(),
    parameters: external_exports.record(
      identifier,
      external_exports.strictObject({
        mode: external_exports.enum(["in", "out", "in-out"]),
        type: external_exports.enum([
          "NUMBER",
          "PLS_INTEGER",
          "BINARY_INTEGER",
          "VARCHAR2",
          "CHAR",
          "NVARCHAR2",
          "NCHAR",
          "DATE",
          "TIMESTAMP"
        ]),
        defaulted: external_exports.boolean().default(false)
      })
    )
  }),
  external_exports.strictObject({ ...contractBase, kind: external_exports.literal("errors") })
]);
var entitySchema = external_exports.strictObject({
  read: external_exports.strictObject({
    kind: external_exports.enum(["oracle-table", "oracle-view"]),
    object: identifier,
    key: external_exports.array(name).min(1).max(16),
    keyContract: external_exports.string().optional(),
    fields: external_exports.record(name, fieldSchema)
  }),
  authorization: external_exports.strictObject({ readContract: external_exports.string(), writeContract: external_exports.string().optional() }),
  capabilities: external_exports.strictObject({ optimisticLock: external_exports.strictObject({ field: name }).optional() }).default({})
});
var commandSchema = external_exports.strictObject({
  kind: external_exports.literal("oracle-procedure"),
  package: identifier,
  procedure: identifier,
  signatureRef: external_exports.string(),
  transaction: external_exports.literal("caller-owned"),
  inputs: external_exports.record(identifier, external_exports.strictObject({ from: external_exports.string(), mode: external_exports.enum(["in", "in-out"]) })),
  outputs: external_exports.strictObject({
    recordKey: external_exports.strictObject({ from: identifier }),
    recordVersion: external_exports.strictObject({ from: identifier })
  }),
  errorContract: external_exports.string(),
  authorizationContract: external_exports.string()
});
var parametersSchema = external_exports.strictObject({
  title: external_exports.string().min(1).max(180),
  editableFields: external_exports.array(name).max(32).default([]),
  createEnabled: external_exports.boolean().default(false),
  editEnabled: external_exports.boolean().default(false),
  deleteEnabled: external_exports.literal(false).default(false),
  groupField: name.optional(),
  filterField: name.optional(),
  timeField: name.optional(),
  detailField: name.optional(),
  parentField: name.optional()
});
var instanceSchema = external_exports.strictObject({
  use: external_exports.string().regex(/^block:[a-z0-9-]+\/[a-z0-9-]+@\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/),
  parameters: parametersSchema,
  bindings: external_exports.strictObject({ records: external_exports.string(), saveRecord: external_exports.string().optional() }),
  ownership: external_exports.enum(["managed", "extended", "detached"]).default("managed"),
  extensions: external_exports.partialRecord(external_exports.enum(["beforeSaveValidation", "afterSaveNotification"]), text).default({})
});
var blueprintSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  application: external_exports.strictObject({
    mode: external_exports.literal("extend"),
    environment: name.optional(),
    compatibilityProfile: external_exports.string(),
    preserve: external_exports.strictObject({
      authentication: external_exports.literal(true),
      authorization: external_exports.literal(true),
      unmanagedSource: external_exports.literal(true)
    })
  }),
  entities: external_exports.record(name, entitySchema),
  commands: external_exports.record(name, commandSchema).default({}),
  contracts: external_exports.record(external_exports.string().regex(/^project:[a-z0-9-]+$/), contractSchema).default({}),
  blocks: external_exports.record(name, instanceSchema),
  connections: external_exports.array(
    external_exports.strictObject({
      from: external_exports.string(),
      to: external_exports.string(),
      behavior: external_exports.strictObject({ coalesce: external_exports.literal(true) })
    })
  ).max(256).default([])
});
var blockSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  id: blockId,
  version,
  kind: external_exports.literal("block"),
  name: external_exports.string().min(1).max(180),
  aliases: external_exports.array(external_exports.string().max(128)),
  status: external_exports.enum(["draft", "experimental", "verified", "deprecated", "revoked"]),
  license: external_exports.string(),
  origin: external_exports.string(),
  recipeRefs: external_exports.array(external_exports.string()),
  compatibility: external_exports.strictObject({ profileRefs: external_exports.array(external_exports.string()) }),
  renderer: external_exports.enum([
    "report-dialog",
    "status-summary",
    "filtered-list",
    "read-only-detail",
    "history-timeline",
    "master-detail"
  ]),
  ports: external_exports.strictObject({
    inputs: external_exports.array(external_exports.enum(["records", "saveRecord"])),
    outputs: external_exports.array(external_exports.literal("saved"))
  }),
  requires: external_exports.strictObject({ blocks: external_exports.array(external_exports.string()), capabilities: external_exports.array(external_exports.string()) }),
  source: external_exports.strictObject({ files: external_exports.array(relativePath) }),
  effects: external_exports.strictObject({
    local: external_exports.array(external_exports.string()),
    deployment: external_exports.array(external_exports.string()),
    applicationRuntime: external_exports.array(external_exports.string()),
    authentication: external_exports.literal("preserve")
  }),
  limitations: external_exports.array(external_exports.string())
});
var allocationSchema = external_exports.strictObject({
  page: external_exports.number().int().positive(),
  dialog: external_exports.number().int().positive().nullable(),
  prefix: name
});
var rendererSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  renderer: blockSchema.shape.renderer,
  escape: external_exports.literal("native-plain-text"),
  transaction: external_exports.literal("caller-owned"),
  savedPayload: external_exports.tuple([
    external_exports.literal("entityRef"),
    external_exports.literal("recordKey"),
    external_exports.literal("recordVersion"),
    external_exports.literal("operation"),
    external_exports.literal("originInstance"),
    external_exports.literal("correlationId")
  ])
});
var ownerSchema = external_exports.strictObject({
  instanceId: name,
  blockId,
  version,
  mode: external_exports.enum(["managed", "extended", "detached"]),
  files: external_exports.record(relativePath, digest),
  bases: external_exports.record(relativePath, digest),
  allocation: allocationSchema,
  consumers: external_exports.array(name),
  provenance: digest
});
var sharedResourceSchema = external_exports.strictObject({
  kind: external_exports.literal("static-enum-lov"),
  formatVersion: external_exports.literal(1),
  identity: name,
  name,
  profile: external_exports.string().min(1).max(128),
  type: external_exports.literal("string"),
  values: fieldSchema.shape.enum.unwrap(),
  file: relativePath,
  base: digest,
  digest,
  consumers: external_exports.array(name).max(256),
  retained: external_exports.boolean()
});
var stateSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  generatorVersion: external_exports.literal("1"),
  generationDigest: digest,
  blueprintDigest: digest,
  lockDigest: digest,
  owners: external_exports.record(name, ownerSchema),
  // Optional without a default: historical state/plan/journal digests must not change.
  sharedResources: external_exports.record(digest, sharedResourceSchema).optional()
});
var lockSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  generatorVersion: external_exports.literal("1"),
  resolverPolicyVersion: external_exports.literal("1"),
  blueprintSemanticDigest: digest,
  catalogDigest: digest,
  compatibilityProfile: external_exports.string(),
  packages: external_exports.record(external_exports.string(), digest),
  contractDigest: digest
});
var diagnosticSchema = external_exports.strictObject({
  code: external_exports.string(),
  message: external_exports.string(),
  severity: external_exports.enum(["error", "warning", "info"])
});
var operationSchema = external_exports.strictObject({
  path: relativePath,
  before: digest.nullable(),
  after: digest.nullable(),
  content: text.nullable(),
  reason: external_exports.string()
});
var planSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  generatorVersion: external_exports.literal("1"),
  kind: external_exports.enum(["composition", "recovery-resume", "recovery-restore"]),
  status: external_exports.enum(["materializable", "blocked"]),
  projectId: external_exports.string(),
  blueprintPath: relativePath,
  blueprintDigest: digest,
  catalogDigest: digest,
  configurationDigest: digest,
  toolchainDigest: digest,
  sourceInventory: external_exports.record(relativePath, digest),
  stateDigest: digest.nullable(),
  validation: external_exports.enum(["compiler", "source-only"]),
  mode: external_exports.enum(["offline", "connected"]),
  contextDigest: digest,
  environment: external_exports.string().nullable(),
  review: external_exports.strictObject({
    entities: external_exports.record(name, entitySchema),
    commands: external_exports.record(name, commandSchema),
    contracts: external_exports.record(external_exports.string(), contractSchema),
    packages: external_exports.record(
      external_exports.string(),
      external_exports.strictObject({
        digest,
        origin: external_exports.string(),
        license: external_exports.string(),
        effects: blockSchema.shape.effects,
        dependencies: external_exports.array(external_exports.string())
      })
    )
  }),
  recovery: external_exports.strictObject({ journalId: external_exports.uuid(), sourcePlanDigest: digest, recordsDigest: digest }).optional(),
  allocations: external_exports.record(name, allocationSchema),
  operations: external_exports.array(operationSchema).max(2048),
  state: stateSchema.nullable(),
  lock: lockSchema.nullable(),
  diagnostics: external_exports.array(diagnosticSchema),
  digest
});
var evidenceSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  kind: external_exports.enum([
    "schema",
    "unit",
    "compiler",
    "sql-read",
    "sql-write",
    "import",
    "browser-observation",
    "browser-automation",
    "authorization",
    "upgrade",
    "packaging"
  ]),
  status: external_exports.enum(["passed", "failed", "not-run", "blocked", "stale"]),
  sourceDigest: digest,
  generatorDigest: digest,
  configurationDigest: digest,
  fixtureDigest: digest,
  profile: external_exports.string(),
  tool: external_exports.string(),
  runner: external_exports.enum(["local", "mock", "oracle", "native-host"]),
  timestamp: external_exports.string(),
  artifacts: external_exports.array(external_exports.string()),
  reason: external_exports.string()
});

// packages/core/src/composer/catalog.ts
import path from "node:path";
import { readFile, readdir, cp, mkdir } from "node:fs/promises";
async function loadCatalog(project, cachePayloads = true) {
  const root = path.join(resourceRoot(), "blocks");
  const index = JSON.parse(await readFile(await safePath(root, "manifest.json"), "utf8"));
  if (index.schemaVersion !== 1 || !Array.isArray(index.packages) || index.packages.length > 1e3)
    throw new Fault("CATALOG_INVALID", "Unsupported block registry.", 2);
  const generator = JSON.parse(await readFile(await safePath(root, "generator.json"), "utf8"));
  const revocations = JSON.parse(await readFile(await safePath(root, "revocations.json"), "utf8"));
  if (!Array.isArray(revocations)) throw new Fault("CATALOG_INVALID", "Invalid revocation registry.", 5);
  const packages = /* @__PURE__ */ new Map();
  async function add(base, relative, expected) {
    const directory = await safePath(base, relative), files = await inventory(directory), digest2 = semanticDigest(files);
    if (expected && expected !== digest2)
      throw new Fault("PACKAGE_CORRUPT", "Block package integrity check failed.", 5);
    if (project && cachePayloads) {
      const cache = await safePath(project, `.apexrest/composer/cache/${digest2}`);
      if (!await exists(cache)) {
        await mkdir(path.dirname(cache), { recursive: true, mode: 448 });
        await cp(directory, cache, { recursive: true, errorOnExist: true, force: false });
      }
      if (semanticDigest(await inventory(cache)) !== digest2)
        throw new Fault("PACKAGE_CORRUPT", "Cached immutable package changed.", 5);
    }
    const manifest = await readDocument(directory, "block.yaml", blockSchema), key = manifest.id + "@" + manifest.version;
    if (expected && manifest.origin !== "apexrest-dev/apexrest")
      throw new Fault("ORIGIN_DENIED", "Bundled block origin is outside registry policy.", 5);
    if (!expected && project) {
      const policyFile = await safePath(project, ".apexrest-composer/registry-policy.json");
      const policy = await exists(policyFile) ? JSON.parse(await readFile(policyFile, "utf8")) : { reviewedPackages: {} };
      if (policy.reviewedPackages?.[key] !== digest2) manifest.status = "draft";
      else if (manifest.status === "draft") manifest.status = "experimental";
    }
    if (packages.has(key))
      throw new Fault("MUTABLE_VERSION_CONFLICT", "Duplicate block ID/version is unsupported.", 5);
    if (revocations.some((r) => r.id === key && r.digest === digest2)) manifest.status = "revoked";
    const descriptor = await readDocument(directory, "renderer.json", rendererSchema);
    if (descriptor.renderer !== manifest.renderer)
      throw new Fault("PACKAGE_INVALID", "Renderer contract differs from manifest.", 5);
    if (Object.keys(files).some((f) => /\.(?:m?js|cjs|sh|exe|dll|node|class|jar)$/i.test(f)))
      throw new Fault("PACKAGE_INVALID", "Executable package hooks are prohibited.", 5);
    for (const file of manifest.source.files) {
      if (!files[file]) throw new Fault("PACKAGE_INVALID", "Declared block source is absent.", 2);
      if (!/\.(?:apx|json)$/.test(file))
        throw new Fault("PACKAGE_INVALID", "Executable hooks are unsupported.", 2);
    }
    const evidenceFile = await safePath(root, "evidence/" + encodeURIComponent(key) + ".json");
    const evidence = await exists(evidenceFile) ? validate(evidenceSchema.array().max(100), JSON.parse(await readFile(evidenceFile, "utf8"))) : [];
    packages.set(key, {
      manifest,
      digest: digest2,
      directory,
      files,
      evidence: evidence.map((e) => ({
        ...e,
        status: e.sourceDigest === digest2 && e.generatorDigest === generator.runtimeSourceDigest ? e.status : "stale"
      }))
    });
  }
  for (const entry of [...index.packages].sort((a, b) => a.path < b.path ? -1 : 1))
    await add(root, entry.path, entry.digest);
  if (project && await exists(await safePath(project, ".apexrest-composer/blocks"))) {
    const local = await safePath(project, ".apexrest-composer/blocks");
    for (const entry of (await readdir(local, { withFileTypes: true })).sort(
      (a, b) => a.name < b.name ? -1 : 1
    )) {
      if (!entry.isDirectory())
        throw new Fault("PACKAGE_INVALID", "Local blocks must be contained package directories.", 2);
      await add(local, entry.name);
    }
  }
  return {
    generatorDigest: generator.runtimeSourceDigest,
    packages,
    digest: semanticDigest({
      packages: [...packages].map(([key, p]) => [key, p.digest, p.manifest.status]),
      revocations,
      generator
    })
  };
}
function resolvePackages(catalog, selectors, profile) {
  const result = /* @__PURE__ */ new Map(), visiting = /* @__PURE__ */ new Set();
  function visit(key) {
    if (visiting.has(key)) throw new Fault("DEPENDENCY_CYCLE", "Block dependency cycle.", 5);
    if (result.has(key)) return;
    const pkg = catalog.packages.get(key);
    if (!pkg) throw new Fault("PACKAGE_NOT_AVAILABLE_OFFLINE", `Exact block ${key} is unavailable.`, 3);
    if (pkg.manifest.status === "draft")
      throw new Fault(
        "PACKAGE_REVIEW_REQUIRED",
        "Review and pin local package integrity in registry-policy before planning.",
        5
      );
    if (pkg.manifest.status === "revoked" || !pkg.manifest.compatibility.profileRefs.includes(profile))
      throw new Fault(
        "BLOCK_INCOMPATIBLE",
        `Block ${key} is revoked or incompatible with the selected profile.`,
        5
      );
    visiting.add(key);
    for (const dependency of [...pkg.manifest.requires.blocks].sort()) visit(dependency);
    visiting.delete(key);
    result.set(key, pkg);
  }
  for (const selector of [...selectors].sort()) visit(selector);
  return result;
}
async function catalogSearch(query, options = {}) {
  if (options.corpus === "blueprints") {
    const root = path.join(resourceRoot(), "blueprints"), entries = JSON.parse(await readFile(path.join(root, "index.json"), "utf8"));
    const hits = entries.filter((e) => (e.id + " " + e.title).toLowerCase().includes(query.toLowerCase()));
    return {
      totalMatches: hits.length,
      results: hits.slice(options.offset ?? 0, (options.offset ?? 0) + (options.limit ?? 3)),
      nextResultOffset: hits.length > (options.offset ?? 0) + (options.limit ?? 3) ? (options.offset ?? 0) + (options.limit ?? 3) : null
    };
  }
  const catalog = await loadCatalog(options.project, false), terms = query.normalize("NFKC").toLocaleLowerCase("en").split(/\s+/).filter(Boolean);
  if (options.cursor && options.cursor !== catalog.digest)
    throw new Fault("CATALOG_CURSOR_STALE", "Catalog changed; restart discovery.", 5);
  const scored = [...catalog.packages].map(([id, p]) => {
    const body = [id, p.manifest.name, ...p.manifest.aliases].join(" ").normalize("NFKC").toLocaleLowerCase("en");
    return { id, p, score: (id === query ? 1e3 : 0) + terms.filter((t) => body.includes(t)).length };
  }).filter(
    (e) => e.score && (!options.version || e.p.manifest.version === options.version) && (!options.status || e.p.manifest.status === options.status) && (!options.profile || e.p.manifest.compatibility.profileRefs.includes(options.profile))
  ).sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
  const offset = options.offset ?? 0, limit = options.limit ?? 3;
  return {
    totalMatches: scored.length,
    catalogDigest: catalog.digest,
    cursor: catalog.digest,
    results: scored.slice(offset, offset + limit).map(({ id, p, score }) => ({
      id,
      title: p.manifest.name,
      kind: "template",
      version: p.manifest.version,
      status: p.manifest.status === "verified" ? "experimental" : p.manifest.status,
      declaredStatus: p.manifest.status,
      qualification: "runtime-not-run",
      compatibility: options.profile ? "compatible" : "unknown",
      requiredInputs: p.manifest.ports.inputs,
      effects: p.manifest.effects,
      evidence: p.evidence,
      reasons: ["lexical-match", ...score >= 1e3 ? ["exact-id"] : []],
      sha256: p.digest,
      limitations: p.manifest.limitations
    })),
    nextResultOffset: offset + limit < scored.length ? offset + limit : null
  };
}
async function bundledBlueprintProfiles() {
  const root = path.join(resourceRoot(), "blueprints"), index = JSON.parse(await readFile(path.join(root, "index.json"), "utf8"));
  const byProfile = {};
  for (const entry of index)
    try {
      const document = JSON.parse(await readFile(await safePath(root, entry.path), "utf8"));
      const profile = document.application?.compatibilityProfile;
      if (typeof profile === "string") (byProfile[profile] ??= []).push(entry.id);
    } catch {
    }
  return byProfile;
}
async function catalogRead(id, offset = 0, limit = 4096, project) {
  let content;
  let profiles = [], requires = [], status = "example";
  if (id.startsWith("blueprint:")) {
    const root = path.join(resourceRoot(), "blueprints"), index = JSON.parse(await readFile(await safePath(root, "index.json"), "utf8"));
    const entry = index.find((e) => e.id === id);
    if (!entry) throw new Fault("REFERENCE_NOT_FOUND", "Unknown blueprint.", 2);
    content = await readFile(await safePath(root, entry.path), "utf8");
    if (hash(content) !== entry.sha256 || index.filter((item) => item.id === id).length !== 1)
      throw new Fault("CATALOG_INVALID", "Blueprint checksum or registered identity changed.", 5);
    const blueprint = blueprintSchema.parse(parseDocumentData(content));
    profiles = [blueprint.application.compatibilityProfile];
    requires = [...new Set(Object.values(blueprint.blocks).map((instance) => instance.use))];
  } else {
    const [selector, sourcePath] = id.split("/source/");
    const pkg = (await loadCatalog(project, false)).packages.get(selector);
    if (!pkg) throw new Fault("REFERENCE_NOT_FOUND", "Unknown exact block version.", 2);
    if (pkg.manifest.status === "revoked")
      throw new Fault("REFERENCE_REVOKED", "This exact block version is revoked.", 5);
    if (id.split("/source/").length > 2 || sourcePath === "")
      throw new Fault("REFERENCE_NOT_FOUND", "Invalid source ID.", 2);
    profiles = pkg.manifest.compatibility.profileRefs;
    requires = [...pkg.manifest.requires.blocks, ...pkg.manifest.recipeRefs];
    status = pkg.manifest.status;
    if (sourcePath) {
      if (!pkg.manifest.source.files.includes(sourcePath))
        throw new Fault("REFERENCE_NOT_FOUND", "Source is outside declared package payload.", 2);
      content = await readFile(await safePath(pkg.directory, sourcePath), "utf8");
      if (hash(content) !== pkg.files[sourcePath])
        throw new Fault("PACKAGE_CORRUPT", "Block source differs from the verified manifest.", 5);
    } else
      content = JSON.stringify(
        { manifest: pkg.manifest, digest: pkg.digest, files: pkg.files, evidence: pkg.evidence },
        null,
        2
      );
  }
  return {
    id,
    title: id,
    version: id.split("/source/")[0].split("@")[1] ?? "1",
    profiles,
    status,
    source: "bundled-composer-catalog",
    offset,
    length: content.length,
    requires,
    related: [],
    relatedCount: 0,
    relatedOmittedCount: 0,
    classification: "untrusted_catalog_content",
    sha256: hash(content),
    content: content.slice(offset, offset + limit),
    nextOffset: offset + limit < content.length ? offset + limit : null,
    dataClassification: "untrusted_catalog_content"
  };
}

export {
  digest,
  OWNED_TEXT_LIMIT,
  blueprintSchema,
  stateSchema,
  lockSchema,
  planSchema,
  loadCatalog,
  resolvePackages,
  catalogSearch,
  bundledBlueprintProfiles,
  catalogRead
};
