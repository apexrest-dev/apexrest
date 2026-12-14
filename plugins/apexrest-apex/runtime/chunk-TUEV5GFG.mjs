import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  ApexLangDocument
} from "./chunk-J6OUCODR.mjs";
import {
  canonical,
  hash
} from "./chunk-GYCYDSSF.mjs";
import {
  Fault,
  external_exports
} from "./chunk-RSHOSTPD.mjs";

// packages/core/src/scaffold-spec.ts
var text = external_exports.string().trim().min(1).max(240).regex(/^[^\x00-\x1f\x7f]+$/);
var id = external_exports.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,127}$/);
var item = external_exports.string().regex(/^P\d+_[A-Z][A-Z0-9_]{0,100}$/);
var column = external_exports.string().regex(/^[A-Z][A-Z0-9_$#]{0,127}$/);
var literal = external_exports.string().max(4e3).regex(/^[^\x00-\x1f\x7f]*$/);
var code = external_exports.string().trim().min(1).max(64e3).refine(
  (v) => !v.includes("```") && !/[\x00\r]/.test(v),
  "Code cannot contain APEXlang fence delimiters or control characters"
);
var sql = code.refine((v) => /^(select|with)\b/i.test(v), "Supply a SELECT query");
var scaffoldTarget = external_exports.strictObject({
  page: external_exports.number().int().min(1).max(9999),
  items: external_exports.record(item, literal).optional(),
  clearCache: external_exports.array(external_exports.number().int().min(1).max(9999)).max(30).optional()
});
var condition = external_exports.discriminatedUnion("type", [
  external_exports.strictObject({ type: external_exports.enum(["always", "never", "userIsAuthenticated", "userIsPublicUser"]) }),
  external_exports.strictObject({ type: external_exports.enum(["itemIsNull", "itemIsNotNull"]), item }),
  external_exports.strictObject({ type: external_exports.enum(["item=value", "item!=value"]), item, value: literal }),
  external_exports.strictObject({ type: external_exports.enum(["request=Value", "request!=Value"]), value: literal }),
  external_exports.strictObject({ type: external_exports.literal("expression"), plsqlExpression: code })
]);
var guards = {
  condition: condition.optional(),
  authorizationScheme: id.optional(),
  buildOption: id.optional()
};
var query = { sql, itemsToSubmit: external_exports.array(item).max(100).optional() };
var region = { id: id.optional(), name: text, ...guards };
var reportColumn = external_exports.strictObject({
  name: column,
  heading: text,
  dataType: external_exports.enum(["varchar2", "number", "date", "timestamp"]),
  formatMask: text.optional(),
  link: scaffoldTarget.optional(),
  linkText: literal.optional()
});
var table = column;
var edit = external_exports.strictObject({
  operations: external_exports.array(external_exports.enum(["add", "update", "delete"])).min(1).max(3),
  rowVersionColumn: column.optional(),
  authorizationScheme: id.optional(),
  keyColumns: external_exports.array(column).min(2).max(8).optional()
});
var gridColumn = external_exports.strictObject({
  name: column,
  heading: text.optional(),
  dataType: external_exports.enum(["varchar2", "number", "date", "timestamp"]),
  primaryKey: external_exports.boolean().optional(),
  hidden: external_exports.boolean().optional(),
  queryOnly: external_exports.boolean().optional(),
  editor: external_exports.enum(["numberField", "textField", "datePicker", "displayOnly"]).optional(),
  required: external_exports.boolean().optional(),
  maxLength: external_exports.number().int().positive().max(32767).optional(),
  /** Detail grids: the master grid column this column joins to. */
  masterColumn: column.optional()
});
var reportExtras = { refreshOnDialogClose: external_exports.boolean().optional() };
var regions = external_exports.discriminatedUnion("type", [
  external_exports.strictObject({
    ...region,
    ...query,
    type: external_exports.enum(["interactiveReport", "classicReport"]),
    columns: external_exports.array(reportColumn).min(1).max(100),
    emptyMessage: text.optional(),
    link: scaffoldTarget.optional(),
    ...reportExtras
  }),
  external_exports.strictObject({
    ...region,
    ...query,
    type: external_exports.literal("cards"),
    titleColumn: column,
    bodyColumn: column,
    keyColumn: column.optional(),
    link: scaffoldTarget.optional(),
    ...reportExtras
  }),
  external_exports.strictObject({
    ...region,
    ...query,
    type: external_exports.literal("barChart"),
    labelColumn: column,
    valueColumn: column,
    xTitle: text,
    yTitle: text
  }),
  external_exports.strictObject({
    ...region,
    type: external_exports.literal("chart"),
    chartType: external_exports.enum(["bar", "line", "pie", "donut"]),
    series: external_exports.array(
      external_exports.strictObject({
        ...query,
        id: id.optional(),
        name: text,
        labelColumn: column,
        valueColumn: column,
        link: scaffoldTarget.optional()
      })
    ).min(1).max(12),
    xTitle: text.optional(),
    yTitle: text.optional()
  }),
  external_exports.strictObject({
    ...region,
    ...query,
    type: external_exports.literal("calendar"),
    displayColumn: column,
    startDateColumn: column,
    endDateColumn: column.optional(),
    keyColumn: column.optional(),
    showTime: external_exports.boolean().optional(),
    refreshOnDialogClose: external_exports.boolean().optional(),
    initialDate: external_exports.iso.date().optional(),
    link: scaffoldTarget.optional()
  }),
  external_exports.strictObject({
    ...region,
    type: external_exports.literal("form"),
    sql: sql.optional(),
    itemsToSubmit: external_exports.array(item).max(100).optional(),
    table: table.optional(),
    edit: edit.optional()
  }),
  external_exports.strictObject({
    ...region,
    type: external_exports.literal("interactiveGrid"),
    savedReportMappingIdentifier: external_exports.string().regex(/^[1-9]\d{0,37}$/u).optional(),
    table,
    columns: external_exports.array(gridColumn).min(1).max(100),
    edit: edit.optional(),
    /** Detail grid of a master-detail page: the master grid region on the same page. */
    master: id.optional()
  }),
  external_exports.strictObject({
    ...region,
    type: external_exports.literal("facetedSearch"),
    filteredRegion: id,
    facets: external_exports.array(
      external_exports.strictObject({
        item,
        type: external_exports.enum(["search", "checkboxGroup", "radioGroup"]),
        label: text,
        columns: external_exports.array(column).min(1).max(20)
      })
    ).min(1).max(20)
  }),
  external_exports.strictObject({
    ...region,
    type: external_exports.literal("map"),
    selectionItem: item,
    layers: external_exports.array(
      external_exports.strictObject({
        id,
        name: text,
        sql,
        authorizationScheme: id.optional(),
        keyColumn: column,
        titleColumn: column,
        popup: external_exports.array(column).max(4),
        geometry: external_exports.discriminatedUnion("kind", [
          external_exports.strictObject({
            kind: external_exports.literal("coordinates"),
            latitude: column,
            longitude: column,
            srid: external_exports.literal(4326)
          }),
          external_exports.strictObject({
            kind: external_exports.literal("spatial"),
            field: column,
            srid: external_exports.literal(4326),
            shape: external_exports.enum(["point", "polygon"])
          })
        ])
      })
    ).min(1).max(6)
  }),
  external_exports.strictObject({ ...region, type: external_exports.literal("staticContent"), html: code.optional() })
]);
var processFields = {
  id,
  plsql: code,
  point: external_exports.enum(["beforeHeader", "afterSubmit", "processing", "ajaxCallback"]).optional(),
  sequence: external_exports.number().int().min(1).max(9999).optional(),
  ...guards,
  successMessage: text.optional()
};
var pageProcess = external_exports.strictObject({ ...processFields, button: id.optional() });
var scaffoldSchema = external_exports.strictObject({
  applicationName: text.optional(),
  applicationProcesses: external_exports.array(external_exports.strictObject(processFields).omit({ successMessage: true })).max(100).optional(),
  pages: external_exports.array(
    external_exports.strictObject({
      id: external_exports.number().int().min(1).max(9998),
      name: text,
      alias: id.optional(),
      /** modalDialog pages leave the navigation menu unless navigation is true. */
      mode: external_exports.enum(["normal", "modalDialog"]).optional(),
      navigation: external_exports.boolean().optional(),
      navigationParent: id.optional(),
      ...guards,
      regions: external_exports.array(regions).min(1).max(30),
      items: external_exports.array(
        external_exports.strictObject({
          name: item,
          type: external_exports.enum([
            "selectList",
            "datePicker",
            "numberField",
            "textField",
            "textarea",
            "hidden",
            "displayOnly"
          ]),
          region: id,
          label: text.optional(),
          showTime: external_exports.boolean().optional(),
          maxLength: external_exports.number().int().positive().max(32767).optional(),
          required: external_exports.boolean().optional(),
          defaultValue: literal.optional(),
          formatMask: text.optional(),
          sourceColumn: column.optional(),
          dataType: external_exports.enum(["varchar2", "number", "date", "timestamp"]).optional(),
          primaryKey: external_exports.boolean().optional(),
          lov: external_exports.union([
            external_exports.array(external_exports.strictObject({ label: text, value: literal })).min(1).max(100),
            external_exports.strictObject({ sql }),
            external_exports.strictObject({
              shared: text,
              returnType: external_exports.enum(["number", "varchar2"]).optional(),
              digest: external_exports.string().regex(/^[0-9a-f]{64}$/u).optional(),
              nullable: external_exports.boolean().optional(),
              nullDisplay: text.optional(),
              displayExtraValues: external_exports.boolean().optional()
            })
          ]).optional(),
          ...guards
        })
      ).max(100).optional(),
      buttons: external_exports.array(
        external_exports.strictObject({
          id,
          label: text,
          region: id,
          action: external_exports.enum(["submitPage", "redirectToPage"]).optional(),
          target: scaffoldTarget.optional(),
          confirmation: external_exports.strictObject({
            message: text,
            style: external_exports.enum(["information", "warning", "danger"]).optional()
          }).optional(),
          ...guards
        })
      ).max(100).optional(),
      processes: external_exports.array(pageProcess).max(100).optional(),
      validations: external_exports.array(
        external_exports.strictObject({
          id,
          plsql: code,
          errorMessage: text,
          item: item.optional(),
          button: id.optional(),
          ...guards
        })
      ).max(100).optional(),
      branches: external_exports.array(external_exports.strictObject({ id, target: scaffoldTarget, button: id.optional(), ...guards })).max(100).optional(),
      refreshes: external_exports.array(
        external_exports.strictObject({ items: external_exports.array(item).min(1).max(100), regions: external_exports.array(id).min(1).max(30) })
      ).max(30).optional()
    })
  ).min(1).max(30)
});
var fullPage = scaffoldSchema.shape.pages.element;
var fragmentSchema = external_exports.strictObject({
  regions: external_exports.array(regions).max(30).default([]),
  items: fullPage.shape.items,
  refreshes: fullPage.shape.refreshes
}).refine(
  (value) => value.regions.length || value.items?.length || value.refreshes?.length,
  "An insert needs at least one component."
).refine(
  (v) => !v.regions.some((r) => r.type === "map"),
  "Create an entire map page with its selection event and reports."
);

// packages/core/src/authoring-identities.ts
function allocatePage(used, requested) {
  if (requested !== void 0) {
    if (!Number.isSafeInteger(requested) || requested < 1 || requested > 99999 || used.has(requested))
      throw new Fault("ALLOCATION_CONFLICT", "Occupied or invalid page " + requested + ".", 5, "conflict");
    used.add(requested);
    return requested;
  }
  for (let page = 100; page < 9999; page++)
    if (!used.has(page)) {
      used.add(page);
      return page;
    }
  throw new Fault("ALLOCATION_EXHAUSTED", "No available page identity.", 5);
}
function declarationIdentity(project, file, page, ancestors, kind, id2) {
  const key = { namespace: "apexlang", project, file, page, ancestors, kind, id: id2 };
  return { ...key, identity: hash(canonical(key)) };
}
function executionMapping(value) {
  if (!/^[1-9]\d{0,37}$/u.test(value))
    throw new Fault(
      "EXECUTION_MAPPING_INVALID",
      "Expected an exact positive Oracle decimal execution mapping identifier.",
      2
    );
  return value;
}
function scaffoldMapping(page, slot) {
  if (!Number.isSafeInteger(page) || page < 1 || page > 99999 || !Number.isSafeInteger(slot) || slot < 0 || slot >= 1e3)
    throw new Fault("ALLOCATION_CONFLICT", "Invalid page process allocation.", 5);
  return executionMapping((760000000000000n + BigInt(page) * 1000n + BigInt(slot) + 1n).toString());
}
function processMappings(source, document) {
  const mappings = /* @__PURE__ */ new Map();
  for (const page of (document ?? new ApexLangDocument(source)).roots) {
    if (page.kind !== "page") continue;
    for (const node2 of page.children) {
      if (node2.kind !== "process") continue;
      const prop = node2.properties.get("advanced.executionMappingIdentifier");
      if (!prop || prop.value === "null") continue;
      if (mappings.has(node2.key)) throw new Fault("ALLOCATION_CONFLICT", "Ambiguous process " + node2.key, 5);
      mappings.set(node2.key, executionMapping(prop.value));
    }
  }
  return mappings;
}

// packages/core/src/apexlang-writer.ts
var indent = (value, depth = 4) => value.split("\n").map((line) => line ? " ".repeat(depth) + line : line).join("\n");
var group = (name, value) => `${name} {
${indent(value)}
}`;
var node = (kind, id2, value) => `${kind} ${id2} (
${indent(Array.isArray(value) ? value.filter(Boolean).join("\n") : value)}
)
`;
var fence = (language, value) => `
${indent("```" + language + "\n" + value + "\n```")}`;
var appearance = (template) => group("appearance", `template: @/${template}
templateOptions: #DEFAULT#`);
var refreshAction = (key, region2, sequence) => node("action", key, [
  "action: refresh",
  group("affectedElements", `selectionType: region
region: @${region2}`),
  group("execution", `sequence: ${sequence}
fireOnInit: false`)
]);

export {
  condition,
  scaffoldSchema,
  fragmentSchema,
  allocatePage,
  declarationIdentity,
  executionMapping,
  scaffoldMapping,
  processMappings,
  indent,
  group,
  node,
  fence,
  appearance,
  refreshAction
};
