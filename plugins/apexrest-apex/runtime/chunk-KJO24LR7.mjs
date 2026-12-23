import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  enumLovSource,
  sharedEnumValuesSupported
} from "./chunk-NLVDIKDR.mjs";
import {
  editGroups
} from "./chunk-C5O6GZQJ.mjs";
import {
  guards,
  renderProcess,
  renderValidation
} from "./chunk-CPNZOC6X.mjs";
import {
  condition,
  declarationIdentity,
  processMappings,
  scaffoldSchema
} from "./chunk-4MXBFZ4T.mjs";
import {
  transformPage
} from "./chunk-IKYSRIAX.mjs";
import {
  fence,
  group,
  indent,
  node,
  refreshAction
} from "./chunk-4YVRZHAN.mjs";
import {
  fragment
} from "./chunk-ZB56NDBC.mjs";
import {
  COMPOSER_262_PROFILE
} from "./chunk-LM3OHVUB.mjs";
import {
  ApexLangDocument,
  appendChild,
  applyEdits,
  authoringKey,
  get,
  parseApexLang,
  sourceUnit,
  str
} from "./chunk-E5WYI4HS.mjs";
import {
  canonical,
  hash
} from "./chunk-GYCYDSSF.mjs";
import {
  Fault,
  external_exports
} from "./chunk-RSHOSTPD.mjs";

// packages/core/src/edit/behavior-create.ts
import path from "node:path";
var page = scaffoldSchema.shape.pages.element;
var process = page.shape.processes.unwrap().element;
var validation = page.shape.validations.unwrap().element;
var id = process.shape.id;
var seq = process.shape.sequence.unwrap();
var guard = { id, sequence: seq, authorizationScheme: id, condition };
var trigger = external_exports.discriminatedUnion("event", [
  external_exports.strictObject({ event: external_exports.literal("click"), button: id }),
  external_exports.strictObject({
    event: external_exports.literal("change"),
    items: external_exports.array(validation.shape.item.unwrap()).min(1).max(16)
  }),
  external_exports.strictObject({ event: external_exports.literal("apexafterclosedialog"), region: id })
]);
var step = external_exports.discriminatedUnion("action", [
  external_exports.strictObject({ action: external_exports.literal("refresh"), id, sequence: seq, region: id }),
  external_exports.strictObject({ action: external_exports.literal("executeJsCode"), id, sequence: seq, javascript: process.shape.plsql })
]);
var behaviorSpec = external_exports.discriminatedUnion("kind", [
  process.omit({ buildOption: true }).extend({
    ...guard,
    kind: external_exports.literal("process"),
    point: process.shape.point.unwrap(),
    executionMappingIdentifier: external_exports.string().regex(/^[1-9]\d{0,37}$/u)
  }),
  validation.omit({ buildOption: true }).extend({ ...guard, kind: external_exports.literal("validation"), item: validation.shape.item.unwrap() }),
  external_exports.strictObject({
    ...guard,
    kind: external_exports.literal("dynamicAction"),
    when: trigger,
    actions: external_exports.array(step).min(1).max(16)
  })
]);
var fail = (why) => {
  throw new Fault("BEHAVIOR_CONFLICT", why, 5, "conflict");
};
var match = (a, b) => a.toUpperCase() === b.toUpperCase();
function render(input) {
  if (input.kind === "process") return renderProcess(input, input.executionMappingIdentifier);
  if (input.kind === "validation") return renderValidation(input, input.sequence);
  const trigger2 = input.when;
  const selector = trigger2.event === "click" ? "button\nbutton: @" + trigger2.button : trigger2.event === "change" ? "items\nitems: " + trigger2.items.join(",") : "region\nregion: @" + trigger2.region;
  return node("dynamicAction", input.id, [
    "name: " + JSON.stringify(input.id),
    group("execution", "sequence: " + input.sequence),
    group("when", "event: " + trigger2.event + "\nselectionType: " + selector),
    ...guards(input),
    ...[...input.actions].sort((a, b) => a.sequence - b.sequence).map(
      (action) => action.action === "refresh" ? refreshAction(action.id, action.region, action.sequence) : node("action", action.id, [
        "action: executeJsCode",
        group("settings", "jsCode:" + fence("javascript-browser", action.javascript)),
        group("execution", "sequence: " + action.sequence + "\nfireOnInit: false")
      ])
    )
  ]);
}
function localReferences(page2, input, profile) {
  const used = [];
  const requireOne = (kind, id2) => {
    const matches = page2.children.filter((c) => c.type === kind && match(c.id, id2));
    if (matches.length !== 1) fail("Expected one " + kind + " " + id2 + " on page " + page2.id + ".");
    used.push(kind + ":" + id2);
    return matches[0];
  };
  if ("item" in input.condition) requireOne("pageItem", input.condition.item);
  if (input.kind === "dynamicAction") {
    if (input.when.event === "click") requireOne("button", input.when.button);
    if (input.when.event === "apexafterclosedialog") requireOne("region", input.when.region);
    if (input.when.event === "change") {
      if (new Set(input.when.items).size !== input.when.items.length) fail("Duplicate trigger item.");
      for (const name of input.when.items) requireOne("pageItem", name);
    }
    if (new Set(input.actions.map((a) => a.id.toUpperCase())).size !== input.actions.length || new Set(input.actions.map((a) => a.sequence)).size !== input.actions.length)
      fail("Nested action IDs and sequences must be distinct.");
    for (const action of input.actions)
      if (action.action === "refresh") {
        const region = requireOne("region", action.region);
        if (![
          "classicReport",
          "interactiveReport",
          "interactiveGrid",
          "cards",
          "chart",
          "map",
          "calendar"
        ].includes(str(region.props, "type")))
          fail("Expected a supported refresh target: " + action.region);
        if (input.when.event === "change") {
          const submits = str(region.props, "source.pageItemsToSubmit").split(/[,:\s]+/u);
          for (const item of input.when.items)
            if (str(region.props, "source.sqlQuery").toUpperCase().includes(":" + item) && !submits.includes(item))
              fail("The refresh source must submit " + item);
        }
      }
  } else {
    if (input.button) {
      if (input.kind === "process" && !["processing", "afterSubmit"].includes(input.point))
        fail("Submit buttons require a submit processing point.");
      const button = requireOne("button", input.button);
      const nativeDefault = profile === COMPOSER_262_PROFILE && get(button.props, "behavior.action") === void 0 && get(button.props, "behavior.target") === void 0 && ["insert", "update", "delete"].includes(str(button.props, "behavior.databaseAction"));
      if (!nativeDefault && str(button.props, "behavior.action") !== "submitPage")
        fail("The requested button must submit the page.");
    }
    if (input.kind === "validation") requireOne("pageItem", input.item);
  }
  for (const code of [
    input.kind === "dynamicAction" ? "" : input.plsql,
    input.condition.type === "expression" ? input.condition.plsqlExpression : ""
  ])
    for (const m of code.matchAll(/:(P\d+_[A-Z0-9_$#]+)\b/giu)) requireOne("pageItem", m[1]);
  return [...new Set(used)];
}
var authorizationFile = (name) => /^shared-components\/authorizations(?:\.apx|\/[^/]+\.apx)$/u.test(name);
function behaviorContext(ctx, profile) {
  const prefix = ctx.config.application.sourceDir + "/";
  return { prefix, root: path.join(ctx.root, prefix), key: authoringKey(ctx, profile), profile };
}
async function planBehavior({ prefix, root, key, profile }, file, pageId, input, source, read) {
  const text = await read(file), unit = sourceUnit(root, file.slice(prefix.length), text, key, true, source[file.slice(prefix.length)]), doc = unit.document;
  if (!doc) throw new Fault("TRANSFORM_UNSUPPORTED", "The page has no unambiguous lossless address.", 5);
  const parent = ApexLangDocument.one(doc.roots, "page", String(pageId), file);
  const page2 = unit.parsed.find((c) => c.type === "page" && c.id === String(pageId)) ?? fail("Page declaration differs from " + pageId);
  const authFiles = Object.keys(source).filter(authorizationFile);
  const authorizations = [];
  for (const relative of authFiles) {
    const auth = sourceUnit(root, relative, await read(prefix + relative), key, false);
    for (const c of auth.parsed)
      if (c.type === "authorization" && match(c.id, input.authorizationScheme)) authorizations.push(relative);
  }
  if (authorizations.length !== 1)
    fail("Expected exactly one declared authorization scheme " + input.authorizationScheme + ".");
  const references = ["scheme:" + input.authorizationScheme, ...localReferences(page2, input, profile)];
  const existing = parent.children.filter((n) => n.kind === input.kind && match(n.key, input.id));
  if (existing.length > 1) fail("Duplicate component " + input.id);
  for (const other of page2.children.filter((c) => c.type === input.kind && !match(c.id, input.id))) {
    if (input.kind === "process" && (str(other.props, "execution.point") || "afterSubmit") !== input.point)
      continue;
    if (Number(str(other.props, "execution.sequence")) === input.sequence)
      fail("Execution sequence collides with " + other.id + ".");
  }
  if (input.kind === "process") {
    const seen = /* @__PURE__ */ new Set();
    for (const relative of Object.keys(source).filter((f) => /^pages\/[^/]+\.apx$/u.test(f))) {
      const bytes = await read(prefix + relative);
      if (!bytes.includes("executionMappingIdentifier")) continue;
      const pageView = sourceUnit(root, relative, bytes, key, true, source[relative]);
      if (!pageView.document)
        throw new Fault("ALLOCATION_CONFLICT", "Review mapping scope in " + relative, 5);
      for (const [name, value] of processMappings(bytes, pageView.document)) {
        if (seen.has(value) || value === input.executionMappingIdentifier && (prefix + relative !== file || !match(name, input.id)))
          fail("Execution mapping is already occupied: " + value);
        seen.add(value);
      }
    }
  }
  const block = indent(render(input), parent.indent + 4).replaceAll("\n", doc.eol);
  if (existing.length && fragment(doc, existing[0]).text !== block.trimEnd())
    fail("A different component already uses " + input.id + ". Retain manual changes.");
  const result = existing.length ? text : applyEdits(text, [appendChild(doc, parent, block)]);
  const next = parseApexLang(result, file).find((c) => c.type === "page" && c.id === page2.id);
  if (next?.children.filter((c) => c.type === input.kind && c.id === input.id).length !== 1)
    fail("Generated component did not round-trip.");
  return {
    result,
    targets: [
      input.kind + ":" + input.id,
      ...input.kind === "dynamicAction" ? input.actions.map((a) => "action:" + input.id + "." + a.id) : []
    ],
    references,
    unchanged: !!existing.length,
    warnings: [
      "Code and dynamic dependencies require review. Verify actual execution and authorization separately."
    ]
  };
}

// packages/core/src/page-transforms.ts
function pageInputs(source, prefix) {
  const findPage = (n) => {
    const matches = Object.keys(source).filter(
      (f) => /^pages\/p\d+[^/]*\.apx$/u.test(f) && Number(/^pages\/p(\d+)/u.exec(f)?.[1]) === n
    );
    if (matches.length !== 1)
      throw new Fault(
        matches.length ? "TARGET_AMBIGUOUS" : "TARGET_NOT_FOUND",
        "Expected one page file for " + n,
        5
      );
    return prefix + matches[0];
  };
  const lovFiles = Object.keys(source).filter((f) => /^shared-components\/lovs\/[^/]+\.apx$/u.test(f)).map((f) => prefix + f);
  const authorizationFiles = Object.keys(source).filter(authorizationFile).map((file) => prefix + file);
  return { findPage, lovFiles, authorizationFiles };
}
function usesLov(op) {
  return op.op === "staticLov" || op.op === "bind" || op.op === "edit" && op.operation.op === "bindLov";
}
async function renderChanges({ project, prefix, source, order, behavior }, load) {
  const readSet = {};
  const virtual = /* @__PURE__ */ new Map(), writes = {}, claims = /* @__PURE__ */ new Set(), handles = /* @__PURE__ */ new Map();
  const allocations = [];
  const operationResults = [];
  const read = async (file) => {
    if (virtual.has(file)) return virtual.get(file);
    const text = await load(file);
    if (hash(text) !== source[file.slice(prefix.length)])
      throw new Fault("SOURCE_DRIFT", "Input changed for " + file, 5);
    virtual.set(file, text);
    readSet[file] = hash(text);
    return text;
  };
  const { findPage, lovFiles } = pageInputs(source, prefix);
  const lovs = [];
  if (order.some(usesLov)) {
    for (const file of lovFiles) {
      const text = await read(file);
      const parsed = parseApexLang(text, file).filter((c) => c.type === "lov");
      if (parsed.length > 1)
        throw new Fault("LAYOUT_UNSUPPORTED", "Shared LOV needs a single declaration: " + file, 5);
      if (parsed[0]) lovs.push({ parsed: parsed[0], file, digest: hash(text) });
    }
  }
  const matchesLov = (key) => lovs.filter(
    ({ parsed: c }) => [c.id, c.props.name].some((v) => String(v ?? "").toUpperCase() === key.toUpperCase())
  );
  const claim = (key) => {
    const identity = key.toUpperCase();
    if (claims.has(identity))
      throw new Fault("TRANSFORM_CONFLICT", "Conflicting writes to " + key, 5, "conflict");
    claims.add(identity);
  };
  const allocate = (operation, file, page2, kind, key) => {
    const identity = declarationIdentity(project, file, page2, [], kind, key);
    claim(identity.identity);
    allocations.push({ operation, allocation: identity });
    handles.set(operation, key);
  };
  for (const op of order) {
    if (op.op === "staticLov") {
      const file = prefix + "shared-components/lovs/" + op.identity + ".apx";
      if (!sharedEnumValuesSupported(op.values) || op.values.some((v) => !v.trim()))
        throw new Fault("ENUM_LOV_LITERAL_UNSUPPORTED", "Use distinct ordered literal text values.", 2);
      if (matchesLov(op.identity).length || matchesLov(op.name).length || Object.hasOwn(source, file.slice(prefix.length)))
        throw new Fault("TARGET_EXISTS", "Existing LOV identity cannot be adopted.", 5);
      for (const name of /* @__PURE__ */ new Set([op.identity.toUpperCase(), op.name])) claim("lov:" + name);
      allocate(op.id, file, null, "lov", op.identity);
      readSet[file] = null;
    } else {
      const file = findPage(op.page);
      if (op.expectedDigest && source[file.slice(prefix.length)] !== op.expectedDigest)
        throw new Fault("SOURCE_DRIFT", "Page " + op.page + " differs from its reviewed digest.", 5);
      if (op.op === "behavior") allocate(op.id, file, op.page, op.spec.kind, op.spec.id);
      if (op.op === "item") allocate(op.id, file, op.page, "pageItem", op.item.name);
      if (op.op === "region") {
        if (!op.region.id || op.region.type === "form" || op.region.type === "interactiveGrid" && op.region.edit || "refreshOnDialogClose" in op.region && op.region.refreshOnDialogClose)
          throw new Fault(
            "OPERATION_UNSUPPORTED",
            "New regions need an explicit ID and no implicit processes or dialog actions.",
            2
          );
        allocate(op.id, file, op.page, "region", op.region.id);
      }
    }
  }
  const resolve = (ref) => typeof ref === "string" ? ref : handles.get(ref.handle);
  const pendingBindings = /* @__PURE__ */ new Set();
  for (const op of order) {
    if (op.op === "staticLov") {
      const file2 = prefix + "shared-components/lovs/" + op.identity + ".apx";
      const text = enumLovSource({ identity: op.identity, name: op.name, values: op.values });
      const parsed = parseApexLang(text, file2)[0];
      if (parsed.id !== op.identity || parsed.children.length !== op.values.length)
        throw new Fault("TRANSFORM_INVALID", "LOV did not read back.", 5);
      virtual.set(file2, text);
      writes[file2] = text;
      lovs.push({ file: file2, parsed, digest: hash(text) });
      operationResults.push({ id: op.id, file: file2, targets: ["lov:" + op.identity], warnings: [] });
      continue;
    }
    const file = findPage(op.page), sourceText = await read(file), related = /* @__PURE__ */ new Map();
    if (op.op === "behavior") {
      if (!behavior) throw new Fault("WORKER_SCOPE_INVALID", "Behavior needs a pinned authoring context.", 5);
      const { result, ...facts } = await planBehavior(behavior, file, op.page, op.spec, source, read);
      virtual.set(file, result);
      writes[file] = result;
      operationResults.push({ id: op.id, file, ...facts });
      continue;
    }
    let operation;
    if (op.op === "region") operation = { op: "insert", components: { regions: [op.region] } };
    else if (op.op === "item") {
      if (op.item.type === "selectList" && !op.item.lov) pendingBindings.add(file + "#" + op.item.name);
      if (op.item.lov && op.item.type !== "selectList" || op.item.primaryKey || op.item.sourceColumn)
        throw new Fault(
          "OPERATION_UNSUPPORTED",
          "Use a supported filter item. Form mappings require a reviewed form.",
          2
        );
      operation = { op: "insert", components: { items: [{ ...op.item, region: resolve(op.item.region) }] } };
    } else if (op.op === "refresh") {
      const spec = { items: op.items.map(resolve), regions: op.regions.map(resolve) };
      claim(file + "#refresh:" + canonical(spec));
      operation = { op: "insert", components: { refreshes: [spec] } };
    } else if (op.op === "bind")
      operation = {
        op: "bindLov",
        item: resolve(op.item),
        lov: resolve(op.lov),
        expectedLovDigest: op.expectedLovDigest,
        nullValue: op.nullValue,
        displayExtraValues: op.displayExtraValues
      };
    else {
      if (op.operation.op === "insert")
        throw new Fault("OPERATION_UNSUPPORTED", "Use the typed item, region and refresh operations.", 2);
      operation = op.operation;
    }
    if (operation.op === "bindLov") {
      claim(file + "#item:" + operation.item + ":lov");
      const matches = matchesLov(operation.lov);
      if (matches.length !== 1)
        throw new Fault(
          matches.length ? "TARGET_AMBIGUOUS" : "TARGET_NOT_FOUND",
          "Expected exactly one LOV " + operation.lov,
          5
        );
      related.set("lov:" + operation.lov, matches[0]);
      pendingBindings.delete(file + "#" + operation.item.toUpperCase());
    } else if (operation.op === "addDialogAction") {
      const n = operation.target.page, modal = findPage(n), text = await read(modal);
      const parsed = parseApexLang(text, modal).filter((c) => c.type === "page" && Number(c.id) === n);
      if (parsed.length !== 1) throw new Fault("TARGET_AMBIGUOUS", "Expected exactly one dialog page.", 5);
      related.set("page:" + n, { file: modal, digest: hash(text), parsed: parsed[0] });
    } else if (operation.op === "set") claim(file + "#" + operation.target + ":" + operation.property);
    const transformed = transformPage(sourceText, String(op.page), editGroups([operation]), "26.2", related);
    if (op.op === "edit" && operation.op !== "set" && operation.op !== "bindLov")
      for (const target of transformed.targets) claim(file + "#" + target + ":" + operation.op);
    if (op.op === "refresh") {
      const actionId = transformed.targets.find((t) => t.startsWith("dynamicAction:")).slice("dynamicAction:".length);
      allocate(op.id, file, op.page, "dynamicAction", actionId);
    }
    virtual.set(file, transformed.result);
    writes[file] = transformed.result;
    operationResults.push({ id: op.id, file, targets: transformed.targets, warnings: transformed.warnings });
  }
  if (pendingBindings.size)
    throw new Fault("CHANGESET_REFERENCE", "Unbound list item: " + [...pendingBindings].join(", "), 2);
  return { writes, readSet, allocations, operationResults, handles: Object.fromEntries(handles) };
}

export {
  behaviorSpec,
  behaviorContext,
  pageInputs,
  usesLov,
  renderChanges
};
