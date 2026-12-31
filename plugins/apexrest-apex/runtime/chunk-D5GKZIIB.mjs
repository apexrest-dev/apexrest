import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  lovContext
} from "./chunk-Z2EGVJK3.mjs";
import {
  releaseFromMmd
} from "./chunk-PRW46OIX.mjs";
import {
  sharedLovLines
} from "./chunk-2L4MDFTM.mjs";
import {
  allocatePage,
  declarationIdentity,
  processMappings,
  scaffoldMapping
} from "./chunk-RG3GLVHK.mjs";
import {
  COMPOSER_262_PROFILE,
  composerProfiles
} from "./chunk-ZDR6YJUN.mjs";
import {
  assertReadable,
  parseApexLang
} from "./chunk-ORCYZTID.mjs";
import {
  sourceMmdVersion
} from "./chunk-6CFHBQDL.mjs";
import {
  syncPath
} from "./chunk-IQJ7F2EJ.mjs";
import {
  canonical,
  exists,
  hash,
  inventory,
  readJson
} from "./chunk-WNEH6APA.mjs";
import {
  Fault
} from "./chunk-RSHOSTPD.mjs";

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
  const release = ctx.config.toolchain.profile ?? releaseFromMmd(mmd);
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
      const { lov, file, digest } = resource;
      if (ref.digest && ref.digest !== digest)
        throw new Fault("SOURCE_DRIFT", item.name + ": reviewed shared LOV changed.", 5);
      if (hash(await readFile(await syncPath(ctx, file))) !== digest)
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
      ref.digest = digest;
      dependencies.push({
        item: item.name,
        type: "selectList",
        id: lov.id,
        file,
        digest,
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
  const occupied = /* @__PURE__ */ new Map(), existing = /* @__PURE__ */ new Map();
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
        existing.set(owner, mapping);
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
      const mapping = slot === void 0 ? void 0 : existing.get(owner) ?? scaffoldMapping(page.id, slot);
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
  recipeProfile,
  recipeDescriptor,
  resolveScaffoldLovs,
  checkReadSet,
  planRecipeAllocations
};
