import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  freezeWrites,
  planWrites,
  recipeProfile,
  sha
} from "./chunk-VAOII3XR.mjs";
import {
  schemas
} from "./chunk-GY7DLUR2.mjs";
import {
  editGroups
} from "./chunk-KNM66QHM.mjs";
import {
  condition,
  guards,
  renderProcess,
  renderValidation,
  scaffoldSchema
} from "./chunk-CI26APWP.mjs";
import {
  transformPage
} from "./chunk-ZE56YJ6M.mjs";
import {
  address,
  addressSchema,
  componentAt,
  fragment,
  lookupAddress
} from "./chunk-CTPWFUZ5.mjs";
import {
  ArtifactService,
  bytes,
  currentHash,
  declarationIdentity,
  enumLovSource,
  fence,
  group,
  indent,
  node,
  processMappings,
  refreshAction,
  sharedEnumValuesSupported
} from "./chunk-4YIFF5U6.mjs";
import {
  ApexLangDocument,
  COMPOSER_262_PROFILE,
  appendChild,
  applyEdits,
  authoringKey,
  composerProfiles,
  get,
  parseApexLang,
  removeProperty,
  safePath,
  setPropertyText,
  sourceUnit,
  str
} from "./chunk-ENSHKJHL.mjs";
import {
  revisionOf
} from "./chunk-Q7JTHMRV.mjs";
import {
  exactProperties
} from "./chunk-KBPFW5BD.mjs";
import {
  assertReadable
} from "./chunk-MR7A4SP3.mjs";
import {
  parse,
  relativePath
} from "./chunk-7QJOGEEY.mjs";
import {
  canonical,
  hash,
  inventory
} from "./chunk-75ASIGH2.mjs";
import {
  external_exports
} from "./chunk-FUA5Z5NI.mjs";
import {
  DIAGNOSTIC_LIMIT,
  Fault,
  sanitized
} from "./chunk-4JGF2OWO.mjs";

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
var direct = (node2, key) => node2.properties.get(key)?.value;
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
function move({ doc, node: node2, key, property, location }) {
  if (!fieldNames.has(property) || node2.properties.has(key)) return;
  const matching = [...node2.properties].filter(([p]) => p.split(".").at(-1) === property);
  if (matching.length !== 1) return;
  const [from, line] = matching[0];
  if (line.line !== location - 1 || line.opaque || line.value.includes("//") || line.value.includes("/*") || line.value.includes("*/"))
    return;
  const remove = removeProperty(doc, node2, from);
  return {
    edits: [remove, setPropertyText(doc, node2, key, line.value)],
    args: { from, to: key },
    reason: "Move the unchanged scalar into its only unconditional inventory group.",
    verify: (after) => !after.properties.has(from) && direct(after, key) === line.value
  };
}
function hidden({ doc, node: node2, location }) {
  const group2 = node2.groups.get("heading"), order = direct(node2, "layout.sequence");
  if (!group2 || !order || node2.kind !== "column" || variant(node2) !== "hidden" || node2.parent?.kind !== "region" || variant(node2.parent) !== "classicReport" || location <= group2.open || location > group2.close + 1)
    return;
  const lines = doc.lines.slice(group2.open + 1, group2.close);
  if (!node2.properties.has("heading.heading") || lines.some(
    (line, i) => line.text.trim() && (!/^ +(?:heading|alignment|headingAlignment):\s+\S/u.test(line.text) || /\/\/|\/\*|\*\//u.test(line.text) || ![...node2.properties].some(
      ([name, p]) => name.startsWith("heading.") && !p.opaque && p.line === group2.open + 1 + i
    ))
  ))
    return;
  const close = doc.lines[group2.close];
  return {
    edits: [
      {
        start: doc.lines[group2.open].offset,
        end: close.offset + close.text.length + close.eol.length,
        content: ""
      }
    ],
    args: { from: "heading" },
    reason: "A hidden classic report column cannot have a heading. Preserve layout.sequence.",
    verify: (after) => !after.groups.has("heading") && variant(after) === "hidden" && direct(after, "layout.sequence") === order
  };
}
function fill({ doc, node: node2, key, value, location }) {
  if (key !== "layout.sequence" || value === void 0 || !/^[1-9]\d{0,4}$/u.test(value) || node2.open + 1 !== location || [...node2.properties.keys()].some((path2) => path2.split(".").at(-1) === "sequence"))
    return;
  if (node2.parent?.children.some((other) => other.kind === node2.kind && direct(other, key) === value)) return;
  return {
    edits: [setPropertyText(doc, node2, key, value)],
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
  const original = raw.parse(info), id3 = fingerprint({ binding, ...original, hint: void 0, version: 1 });
  const fact = {
    version: 1,
    id: id3,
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
    const location = original.line ?? 0, node2 = componentAt(doc, location);
    if (!node2) throw Error("No component");
    const target = address(binding.project, binding.directory + "/" + original.file, node2);
    if (lookupAddress(doc, target) !== node2) throw Error("Ambiguous component");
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
      node2.kind,
      variant(node2),
      node2.parent ? { kind: node2.parent.kind, type: variant(node2.parent) } : void 0
    );
    if (!contract) return result;
    const props = contract.properties.filter((p) => p.name === name);
    const keys = [...new Set(props.map((p) => p.group ? p.group + "." + p.name : p.name))];
    const special = !required && name === "heading" && variant(node2) === "hidden" && node2.kind === "column" && node2.parent?.kind === "region" && variant(node2.parent) === "classicReport" && contract.parentType === "classicReport";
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
      node: node2,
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
      fragmentDigest: fragment(doc, node2).digest,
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
      (action2) => action2.action === "refresh" ? refreshAction(action2.id, action2.region, action2.sequence) : node("action", action2.id, [
        "action: executeJsCode",
        group("settings", "jsCode:" + fence("javascript-browser", action2.javascript)),
        group("execution", "sequence: " + action2.sequence + "\nfireOnInit: false")
      ])
    )
  ]);
}
function localReferences(page3, input, profile) {
  const used = [];
  const requireOne = (kind, id3) => {
    const matches = page3.children.filter((c) => c.type === kind && match(c.id, id3));
    if (matches.length !== 1) fail("Expected one " + kind + " " + id3 + " on page " + page3.id + ".");
    used.push(kind + ":" + id3);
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
    for (const action2 of input.actions)
      if (action2.action === "refresh") {
        const region = requireOne("region", action2.region);
        if (![
          "classicReport",
          "interactiveReport",
          "interactiveGrid",
          "cards",
          "chart",
          "map",
          "calendar"
        ].includes(str(region.props, "type")))
          fail("Expected a supported refresh target: " + action2.region);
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
async function planBehavior(ctx, file, pageId, input, source, read, profile) {
  const prefix = ctx.config.application.sourceDir + "/", root = path.join(ctx.root, prefix), key = authoringKey(ctx, profile);
  const text = await read(file), unit = sourceUnit(root, file.slice(prefix.length), text, key, true, source[file.slice(prefix.length)]), doc = unit.document;
  if (!doc) throw new Fault("TRANSFORM_UNSUPPORTED", "The page has no unambiguous lossless address.", 5);
  const parent = ApexLangDocument.one(doc.roots, "page", String(pageId), file);
  const page3 = unit.parsed.find((c) => c.type === "page" && c.id === String(pageId)) ?? fail("Page declaration differs from " + pageId);
  const authFiles = Object.keys(source).filter(
    (name) => /^shared-components\/authorizations(?:\.apx|\/[^/]+\.apx)$/u.test(name)
  );
  const authorizations = [];
  for (const relative of authFiles) {
    const auth = sourceUnit(root, relative, await read(prefix + relative), key, false);
    for (const c of auth.parsed)
      if (c.type === "authorization" && match(c.id, input.authorizationScheme)) authorizations.push(relative);
  }
  if (authorizations.length !== 1)
    fail("Expected exactly one declared authorization scheme " + input.authorizationScheme + ".");
  const references2 = ["scheme:" + input.authorizationScheme, ...localReferences(page3, input, profile)];
  const existing = parent.children.filter((n) => n.kind === input.kind && match(n.key, input.id));
  if (existing.length > 1) fail("Duplicate component " + input.id);
  for (const other of page3.children.filter((c) => c.type === input.kind && !match(c.id, input.id))) {
    if (input.kind === "process" && (str(other.props, "execution.point") || "afterSubmit") !== input.point)
      continue;
    if (Number(str(other.props, "execution.sequence")) === input.sequence)
      fail("Execution sequence collides with " + other.id + ".");
  }
  if (input.kind === "process") {
    const seen = /* @__PURE__ */ new Set();
    for (const relative of Object.keys(source).filter((f) => /^pages\/[^/]+\.apx$/u.test(f))) {
      const bytes2 = await read(prefix + relative);
      if (!bytes2.includes("executionMappingIdentifier")) continue;
      const pageView = sourceUnit(root, relative, bytes2, key, true, source[relative]);
      if (!pageView.document)
        throw new Fault("ALLOCATION_CONFLICT", "Review mapping scope in " + relative, 5);
      for (const [name, value] of processMappings(bytes2, pageView.document)) {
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
  const next = parseApexLang(result, file).find((c) => c.type === "page" && c.id === page3.id);
  if (next?.children.filter((c) => c.type === input.kind && c.id === input.id).length !== 1)
    fail("Generated component did not round-trip.");
  return {
    result,
    targets: [
      input.kind + ":" + input.id,
      ...input.kind === "dynamicAction" ? input.actions.map((a) => "action:" + input.id + "." + a.id) : []
    ],
    references: references2,
    unchanged: !!existing.length,
    warnings: [
      "Code and dynamic dependencies require review. Verify actual execution and authorization separately."
    ]
  };
}

// packages/core/src/change-set.ts
var id2 = external_exports.string().regex(/^[a-z][a-z0-9-]{0,62}$/u);
var ref = (kind) => external_exports.union([external_exports.string().min(1).max(255), external_exports.strictObject({ handle: id2, kind: external_exports.literal(kind) })]);
var common = { id: id2, after: external_exports.array(id2).max(32).default([]) };
var onPage = { ...common, page: external_exports.number().int().min(1).max(99999), expectedDigest: sha.optional() };
var page2 = scaffoldSchema.shape.pages.element;
var newItem = page2.shape.items.unwrap().element;
var action = external_exports.discriminatedUnion("op", [
  external_exports.strictObject({ ...onPage, op: external_exports.literal("behavior"), spec: behaviorSpec }),
  external_exports.strictObject({
    ...common,
    op: external_exports.literal("staticLov"),
    identity: id2,
    name: external_exports.string().regex(/^[A-Z][A-Z0-9_]{0,90}$/u),
    values: external_exports.array(external_exports.string().min(1).max(128)).min(1).max(100)
  }),
  external_exports.strictObject({ ...onPage, op: external_exports.literal("item"), item: newItem.extend({ region: ref("region") }) }),
  external_exports.strictObject({ ...onPage, op: external_exports.literal("region"), region: page2.shape.regions.element }),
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
  operations: external_exports.array(action).min(1).max(50)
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
async function planChangeSet(ctx, request) {
  const snapshot = await authorSnapshot(ctx), { source, profile, readSet } = snapshot;
  if (snapshot.release !== "26.2" || request.profile !== profile)
    throw new Fault("RECIPE_PROFILE_MISMATCH", "This change set requires the pinned 26.2 source profile.", 5);
  if (request.sourceRevision !== snapshot.sourceRevision)
    throw new Fault("SOURCE_DRIFT", "The source revision has changed.", 5, "conflict");
  const order = ordered(request.operations), prefix = ctx.config.application.sourceDir + "/";
  const virtual = /* @__PURE__ */ new Map(), writes = {}, claims = /* @__PURE__ */ new Set(), handles = /* @__PURE__ */ new Map();
  const allocations = [];
  const operationResults = [];
  const read = async (file) => {
    if (virtual.has(file)) return virtual.get(file);
    const original = await bytes(ctx, file);
    if (!original || hash(original) !== source[file.slice(prefix.length)] || !Buffer.from(original.toString("utf8")).equals(original))
      throw new Fault("SOURCE_DRIFT", "Expected the exact UTF-8 snapshot of " + file, 5);
    virtual.set(file, original.toString("utf8"));
    readSet[file] = hash(original);
    return virtual.get(file);
  };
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
  const lovs = [];
  if (order.some(
    (op) => op.op === "staticLov" || op.op === "bind" || op.op === "edit" && op.operation.op === "bindLov"
  )) {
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
  const allocate = (operation, file, page3, kind, key) => {
    const identity = declarationIdentity(ctx.config.projectId, file, page3, [], kind, key);
    claim(identity.identity);
    allocations.push(identity);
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
  const resolve = (ref2) => typeof ref2 === "string" ? ref2 : handles.get(ref2.handle);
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
      const { result, ...facts } = await planBehavior(ctx, file, op.page, op.spec, source, read, profile);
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
  return planWrites(ctx, {
    kind: "changeSet",
    profile,
    source,
    readSet,
    writes,
    details: {
      operations: order,
      results: operationResults,
      allocations,
      handles: Object.fromEntries(handles),
      affectedPages: [...new Set(order.flatMap((o) => "page" in o ? [o.page] : []))].sort((a, b) => a - b)
    }
  });
}
async function changeSet(ctx, raw2) {
  return freezeWrites(ctx, await planChangeSet(ctx, parse(changeSetRequest, raw2)));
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
async function loadReport(ctx, id3, digest2, binding) {
  const report = reportSchema.parse(await new ArtifactService(ctx).loadVerifiedJson(id3, "compiler-report"));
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
