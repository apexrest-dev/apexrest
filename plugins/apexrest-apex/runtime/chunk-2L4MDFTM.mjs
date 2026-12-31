import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  scaffoldMapping
} from "./chunk-RG3GLVHK.mjs";
import {
  appearance,
  fence,
  group,
  indent,
  node,
  refreshAction,
  reportDataType
} from "./chunk-V7UDRSFE.mjs";
import {
  ApexLangDocument,
  readProperty,
  scalarText
} from "./chunk-ORCYZTID.mjs";
import {
  Fault
} from "./chunk-RSHOSTPD.mjs";

// packages/core/src/calendar-options.ts
var calendarTimeLabel = [
  "options.displayEventTime = true;",
  'options.eventTimeFormat = { hour: "2-digit", minute: "2-digit", hour12: false };',
  "const original = options.eventContent;",
  "options.eventContent = function(info) {",
  'if (info.view.type === "dayGridMonth" && info.timeText && !info.event.allDay) return true;',
  "return original ? original.call(this, info) : true;",
  "};"
].join(" ");
var withCalendarTime = `function(options) { ${calendarTimeLabel} return options; }`;

// packages/core/src/edit/bind-lov.ts
function sharedLovLines(id, settings) {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/u.test(id))
    throw new Fault("LOV_REFERENCE_UNSUPPORTED", "Shared LOV needs an unambiguous component ID.", 2);
  return ["type: sharedComponent", "lov: @" + id, ...settings].join("\n");
}
var LIST_ITEMS = /* @__PURE__ */ new Set([
  "selectList",
  "radioGroup",
  "popupLov",
  "checkboxGroup",
  "shuttle",
  "selectOne",
  "selectMany",
  "combobox",
  "listManager"
]);
var SOURCE = /* @__PURE__ */ new Set([
  "type",
  "lov",
  "staticValues",
  "sqlQuery",
  "plsqlFunctionBody",
  "javaScriptFunctionBody",
  "language",
  "location",
  "tableName",
  "tableOwner",
  "whereClause",
  "orderByClause",
  "displayColumn",
  "returnColumn",
  "remoteServer",
  "restSource"
]);
var SETTINGS = /* @__PURE__ */ new Set(["displayNullValue", "nullDisplayValue", "nullReturnValue", "displayExtraValues"]);
var bindLovDependencies = (operations) => operations.map((operation) => `lov:${operation.lov}`);
var refOf = (value) => value && typeof value === "object" && "ref" in value ? String(value.ref) : String(value ?? "").replace(/^@/u, "");
function groupLines(doc, owner, name) {
  const range = owner.groups.get(name);
  if (!range) return [];
  const lines = [];
  for (const [path, property] of owner.properties) {
    if (!path.startsWith(name + ".")) continue;
    const key = path.slice(name.length + 1);
    if (key.includes("."))
      throw new Fault(
        "TRANSFORM_UNSUPPORTED",
        `${owner.key} ${name}.${key} is nested; edit it in source.`,
        5
      );
    if (property.opaque && !SOURCE.has(key))
      throw new Fault(
        "TRANSFORM_UNSUPPORTED",
        `${owner.key} ${path} holds a multi-line value; edit it in source.`,
        5
      );
    lines.push({ key, text: doc.lines[property.line].text.trim() });
  }
  return lines;
}
function replaceGroup(doc, owner, name, text) {
  const existing = owner.groups.get(name);
  const body = text ? indent(text, owner.indent + 4).split("\n").join(doc.eol) + doc.eol : "";
  if (existing) {
    const open = doc.lines[existing.open];
    const close = doc.lines[existing.close];
    return { start: open.offset, end: close.offset + close.text.length + close.eol.length, content: body };
  }
  if (!body) return void 0;
  const before = doc.lines[owner.children[0]?.open ?? owner.close];
  return { start: before.offset, end: before.offset, content: body };
}
function planBindLov(snapshot, operations) {
  const { doc, node: page, parsed, release, related } = snapshot;
  if (release !== "26.2")
    throw new Fault(
      "OPERATION_UNSUPPORTED",
      "bindLov is qualified for 26.2 sources; edit 26.1 items in source.",
      2
    );
  const edits = [];
  const checks = [];
  const items = new Set(parsed.children.filter((c) => c.type === "pageItem").map((c) => c.id.toUpperCase()));
  const seen = /* @__PURE__ */ new Set();
  for (const operation of operations) {
    const item = ApexLangDocument.one(page.children, "pageItem", operation.item, `Page ${page.key}`);
    if (seen.has(item.key.toUpperCase()))
      throw new Fault("TRANSFORM_CONFLICT", `${item.key} is bound twice.`, 5);
    seen.add(item.key.toUpperCase());
    const type = String(item.properties.get("type")?.value ?? "");
    if (!LIST_ITEMS.has(type))
      throw new Fault(
        "OPERATION_UNSUPPORTED",
        `${item.key} is a ${type || "item without a type"}, not a list item.`,
        2
      );
    const lov = related.get(`lov:${operation.lov}`);
    if (!lov) throw new Fault("TARGET_NOT_FOUND", `No shared LOV ${operation.lov}.`, 2);
    if (operation.expectedLovDigest && operation.expectedLovDigest !== lov.digest)
      throw new Fault(
        "TRANSFORM_CONFLICT",
        `${lov.file} changed since it was read; read it again and retry.`,
        5,
        "conflict",
        {
          file: lov.file,
          currentDigest: lov.digest
        }
      );
    const id = lov.parsed.id;
    const kept = groupLines(doc, item, "lov").filter((line) => !SOURCE.has(line.key));
    const settings = new Map(kept.map((line) => [line.key, line.text]));
    if (operation.nullValue === false) {
      for (const key of ["displayNullValue", "nullDisplayValue", "nullReturnValue"]) settings.delete(key);
      settings.set("displayNullValue", "displayNullValue: false");
    } else if (operation.nullValue) {
      settings.set("displayNullValue", "displayNullValue: true");
      settings.set("nullDisplayValue", `nullDisplayValue: ${scalarText(operation.nullValue.display)}`);
      if (operation.nullValue.return !== void 0)
        settings.set("nullReturnValue", `nullReturnValue: ${scalarText(operation.nullValue.return)}`);
      else settings.delete("nullReturnValue");
    }
    if (operation.displayExtraValues !== void 0)
      settings.set("displayExtraValues", `displayExtraValues: ${operation.displayExtraValues}`);
    const ordered = [
      ...[...SETTINGS].filter((key) => settings.has(key)).map((key) => settings.get(key)),
      ...[...settings].filter(([key]) => !SETTINGS.has(key)).map(([, text]) => text)
    ];
    edits.push(replaceGroup(doc, item, "lov", group("lov", sharedLovLines(id, ordered))));
    if (operation.cascade !== void 0) {
      if (operation.cascade === null) {
        const removal = replaceGroup(doc, item, "cascadingLov", "");
        if (removal) edits.push(removal);
      } else {
        const parents = operation.cascade.parentItems.map((name) => name.toUpperCase());
        const submitted = (operation.cascade.itemsToSubmit ?? []).map((name) => name.toUpperCase());
        if (!parents.length) throw new Fault("INVALID_INPUT", "cascade needs parentItems.", 2);
        for (const name of [...parents, ...submitted]) {
          if (name === item.key.toUpperCase())
            throw new Fault("INVALID_INPUT", `${item.key} cannot cascade from itself.`, 2);
          if (!items.has(name))
            throw new Fault("TARGET_NOT_FOUND", `Page ${page.key} has no item ${name}.`, 2);
        }
        edits.push(
          replaceGroup(
            doc,
            item,
            "cascadingLov",
            group(
              "cascadingLov",
              [
                `parentItems: ${parents.join(",")}`,
                submitted.length ? `itemsToSubmit: ${submitted.join(",")}` : "",
                operation.cascade.parentRequired !== void 0 ? `parentRequired: ${operation.cascade.parentRequired}` : ""
              ].filter(Boolean).join("\n")
            )
          )
        );
      }
    }
    checks.push((after) => {
      const component = after.children.find(
        (c) => c.type === "pageItem" && c.id.toUpperCase() === item.key.toUpperCase()
      );
      if (!component || readProperty(component, "lov.type") !== "sharedComponent" || refOf(readProperty(component, "lov.lov")) !== id)
        throw new Fault("TRANSFORM_INVALID", `${item.key} LOV binding did not read back.`, 5);
    });
  }
  return {
    edits,
    verify: (after) => checks.forEach((check) => check(after)),
    targets: operations.map((operation) => `item:${operation.item.toUpperCase()}`)
  };
}

// packages/core/src/scaffold-renderer.ts
var q = (v) => JSON.stringify(v);
var g = group;
var n = (kind, id, value) => node(kind, id, value);
var invalid = (message) => {
  throw new Fault("INVALID_INPUT", message, 2);
};
var ref = (value) => "@" + value;
function condition(value, button) {
  const parts = button ? [`whenButtonPressed: ${ref(button)}`] : [];
  for (const [key, field] of Object.entries(value.condition ?? {}))
    parts.push(`${key}: ${key === "type" ? field : q(field)}`);
  if (value.condition?.type === "expression") parts.push("language: plsql");
  return parts.length ? g("serverSideCondition", parts.join("\n")) : "";
}
function guards(value, button, securityExtra = "") {
  const security = [
    value.authorizationScheme ? `authorizationScheme: ${ref(value.authorizationScheme)}` : "",
    securityExtra
  ].filter(Boolean).join("\n");
  return [
    condition(value, button),
    security ? g("security", security) : "",
    value.buildOption ? g("config", `buildOption: ${ref(value.buildOption)}`) : ""
  ].filter(Boolean);
}
function target(value) {
  return g(
    "target:",
    [
      `page: ${value.page}`,
      value.items ? g(
        "items:",
        Object.entries(value.items).map(([key, val]) => `${key}: ${q(val)}`).join("\n")
      ) : "",
      value.clearCache?.length ? `clearCache: ${value.clearCache.join(",")}` : ""
    ].filter(Boolean).join("\n")
  );
}
function query(value, location = true) {
  return g(
    "source",
    [
      location ? "location: localDatabase" : "",
      "type: sqlQuery",
      value.itemsToSubmit?.length ? `pageItemsToSubmit: ${value.itemsToSubmit.join(",")}` : "",
      `sqlQuery:${fence("sql", value.sql)}`
    ].filter(Boolean).join("\n")
  );
}
var reportAlias = (index) => {
  let alias = "";
  for (let num = index + 1; num; num = Math.floor((num - 1) / 26))
    alias = String.fromCharCode(65 + (num - 1) % 26) + alias;
  return alias;
};
function editGroup(edit) {
  if (!edit) return g("edit", "enabled: false");
  return g(
    "edit",
    [
      "enabled: true",
      `allowedOperations: [
${indent(edit.operations.join("\n"))}
]`,
      `lostUpdateType: ${edit.rowVersionColumn ? "rowVersionColumn" : "rowValues"}`,
      edit.rowVersionColumn ? `rowVersionColumn: ${edit.rowVersionColumn}` : ""
    ].filter(Boolean).join("\n")
  );
}
var tableSource = (table) => g("source", `location: localDatabase
tableName: ${table}`);
var regionId = (page, region) => region.id ?? `r${page.regions.indexOf(region) + 1}`;
function renderRegion(region, index, release = "26.2", slot = "body") {
  const chart = region.type === "chart" || region.type === "barChart";
  const parts = [
    `name: ${q(region.name)}`,
    `type: ${chart ? "chart" : region.type}`,
    g("layout", `sequence: ${(index + 1) * 10}
slot: ${slot}`),
    appearance(
      region.type === "cards" ? "cards-container" : ["interactiveReport", "classicReport", "interactiveGrid"].includes(region.type) ? "interactive-report" : region.type === "facetedSearch" ? "blank-with-attributes" : "standard"
    ),
    ...guards(region, void 0, chart ? "escapeSpecialChars: true" : "")
  ];
  if ("sql" in region && region.sql) parts.push(query({ ...region, sql: region.sql }));
  if (region.type === "staticContent" && region.html)
    parts.push(g("source", `htmlCode:${fence("html", region.html)}`));
  if (region.type === "form") {
    if (region.table) parts.push(tableSource(region.table));
    parts.push(editGroup(region.edit));
  }
  if (region.type === "interactiveGrid") {
    parts.push(tableSource(region.table), editGroup(region.edit));
    if (region.savedReportMappingIdentifier)
      parts.push(g("advanced", "savedReportMappingIdentifier: " + region.savedReportMappingIdentifier));
    if (region.edit?.authorizationScheme)
      parts.push(
        g(
          "editAuthorization",
          region.edit.operations.map((op) => op + ": " + ref(region.edit.authorizationScheme)).join("\n")
        )
      );
    const controls = [
      "searchCol",
      "searchField",
      "actionsMenu",
      "resetButton",
      ...region.edit ? ["saveButton"] : []
    ];
    parts.push(g("toolbar", `controls: [
${indent(controls.join("\n"))}
]`));
    if (region.master) parts.push(g("masterDetail", `masterRegion: ${ref(region.master)}`));
    region.columns.forEach(
      (column, i) => parts.push(
        n("column", column.name, [
          `type: ${column.hidden ? "hidden" : column.editor ?? "textField"}`,
          !column.hidden && (column.required || column.maxLength) ? g(
            "validation",
            [
              column.required ? "valueRequired: true" : "",
              column.maxLength ? "maxLength: " + column.maxLength : ""
            ].filter(Boolean).join("\n")
          ) : "",
          column.hidden ? "" : g("heading", `heading: ${q(column.heading ?? column.name)}`),
          g("layout", `sequence: ${(i + 1) * 10}`),
          g(
            "source",
            [
              `databaseColumn: ${column.name}`,
              `dataType: ${column.dataType}`,
              column.primaryKey ? "primaryKey: true" : "",
              column.queryOnly || column.primaryKey ? "queryOnly: true" : ""
            ].filter(Boolean).join("\n")
          ),
          column.masterColumn ? g("masterDetail", `masterColumn: ${ref(column.masterColumn)}`) : "",
          // The first visible column labels the row for assistive technology.
          column === region.columns.find((entry) => !entry.hidden) ? g("accessibility", "valueIdentifiesRow: true") : ""
        ])
      )
    );
    const shown = region.columns.filter((column) => !column.hidden);
    parts.push(
      n("savedReport", "1", [
        "visibility: primary",
        g("view", "default: grid"),
        ...shown.map(
          (column, i) => n("displayColumn", "", [
            `column: ${ref(column.name)}`,
            g("layout", `sequence: ${(i + 1) * 10}`)
          ]).replace("displayColumn  (", "displayColumn (")
        )
      ])
    );
  }
  if (region.type === "facetedSearch") {
    parts.push(g("source", `filteredRegion: ${ref(region.filteredRegion)}`));
    region.facets.forEach(
      (facet, i) => parts.push(
        n("facet", facet.item, [
          `type: ${facet.type}`,
          g("label", `label: ${q(facet.label)}`),
          g("layout", `sequence: ${(i + 1) * 10}`),
          facet.type === "search" ? "" : g("lov", "type: distinctValues"),
          g(
            "source",
            facet.type === "search" ? `dbColumns: ${facet.columns.join(",")}` : `databaseColumn: ${facet.columns[0]}`
          )
        ])
      )
    );
  }
  if (region.type === "map") {
    if (release !== "26.2") invalid("Map generation requires APEX 26.2.");
    parts.push(g("map", "height: " + (region.mapHeight ?? 420)));
    for (const [i, layer] of region.layers.entries()) {
      const geo = layer.geometry;
      const mapping = geo.kind === "coordinates" ? [
        "geometryColumnDataType: longitudeLatitude",
        "longitudeColumn: " + geo.longitude,
        "latitudeColumn: " + geo.latitude
      ] : ["geometryColumnDataType: sdoGeometry", "geometryColumn: " + geo.field];
      const escaped = (field) => "&" + field + "!HTML.";
      parts.push(
        n("layer", layer.id, [
          "name: " + q(layer.name),
          "layerType: " + (geo.kind === "spatial" && geo.shape === "polygon" ? "polygons" : "points"),
          g("layout", "sequence: " + (i + 1) * 10),
          ...guards(layer),
          query(layer),
          g("columnMapping", [...mapping, "primaryKeyColumn: " + layer.keyColumn].join("\n")),
          g("tooltip", "advancedFormatting: true\nhtmlExpression: " + q(escaped(layer.titleColumn))),
          layer.popup.length ? g(
            "infoWindow",
            "advancedFormatting: true\nhtmlExpression: " + q([layer.titleColumn, ...layer.popup].map(escaped).join("<br>"))
          ) : "",
          g("messages", 'whenNoDataFound: "No locations to display."')
        ])
      );
    }
  }
  if (region.type === "calendar") {
    const showTime = release === "26.2" && region.showTime;
    const options = [
      region.initialDate ? `options.initialDate = ${q(region.initialDate)};` : "",
      showTime ? calendarTimeLabel : ""
    ].filter(Boolean).join(" ");
    if (options)
      parts.push(
        g(
          "componentAdvanced",
          `initJavaScriptFunction:${fence("javascript-browser", `function(options) { ${options} return options; }`)}`
        )
      );
    parts.push(
      g(
        "settings",
        [
          `displayColumn: ${region.displayColumn}`,
          `startDateColumn: ${region.startDateColumn}`,
          region.endDateColumn ? `endDateColumn: ${region.endDateColumn}` : "",
          region.keyColumn ? `pkColumn: ${region.keyColumn}` : "",
          `showTime: ${region.showTime ?? false}`,
          showTime ? "timeFormat: 24Hour\ncalendarViewsAndNavigation: [\n    month\n    week\n    day\n    list\n    navigation\n]" : "",
          region.link ? target(region.link).replace(/^target:/, "viewEditLink:") : ""
        ].filter(Boolean).join("\n")
      )
    );
  }
  if (region.type === "cards") {
    if (region.gridColumns !== void 0)
      parts.push(g("componentAppearance", "layout: grid\ngridColumns: " + region.gridColumns));
    parts.push(g("title", `column: ${region.titleColumn}`), g("body", `column: ${region.bodyColumn}`));
    if (region.keyColumn) parts.push(g("card", `primaryKeyColumn1: ${region.keyColumn}`));
    if (region.link)
      parts.push(
        n("action", "open", [
          "type: fullCard",
          g("layout", "sequence: 10"),
          g("behavior", "type: redirectThisApp\n" + target(region.link))
        ])
      );
  }
  if (chart) {
    const kind = region.type === "barChart" ? "bar" : region.chartType;
    parts.push(g("chart", `type: ${kind}`));
    if (kind !== "pie" && kind !== "donut")
      for (const [axis, title] of [
        ["x", region.xTitle],
        ["y", region.yTitle]
      ])
        parts.push(n("axis", axis, [`name: ${axis}`, title ? `title: ${q(title)}` : ""]));
    const series = region.type === "barChart" ? [{ ...region, id: "values" }] : region.series;
    series.forEach(
      (entry, ordinal) => parts.push(
        n("series", entry.id ?? `s${ordinal + 1}`, [
          `name: ${q(entry.name)}`,
          g("execution", `sequence: ${(ordinal + 1) * 10}`),
          query(entry, false),
          g("columnMapping", `label: ${entry.labelColumn}
value: ${entry.valueColumn}`),
          "link" in entry && entry.link ? g("link", "type: redirectThisApp\n" + target(entry.link)) : ""
        ])
      )
    );
  }
  if (region.type === "interactiveReport" || region.type === "classicReport") {
    if (region.type === "classicReport" && region.rowsPerPage !== void 0)
      parts.push(g("reportLayout", "numberOfRowsType: staticValue\nnumberOfRows: " + region.rowsPerPage));
    if (region.type === "classicReport")
      parts.push(g("componentAppearance", "template: @/standard\ntemplateOptions: #DEFAULT#"));
    else
      parts.push(
        g("pagination", "type: rowRangesXToYOfZ"),
        g("link", region.link ? "linkColumn: customTarget\n" + target(region.link) : "linkColumn: exclude")
      );
    parts.push(
      g(
        "messages",
        `whenNoDataFound: ${q(region.emptyMessage ?? "No rows found. Clear filters or add source data.")}`
      )
    );
    region.columns.forEach((column, i) => {
      const body = [
        region.type === "classicReport" ? `${column.link ? "type: link\n" : ""}reportColumnQueryId: ${i + 1}
derivedColumn: N` : `type: ${column.link ? "link" : "plainText"}`,
        g("heading", `heading: ${q(column.heading)}`),
        g("layout", `sequence: ${(i + 1) * 10}`)
      ];
      if (region.type === "interactiveReport")
        body.push(
          g("source", `dataType: ${reportDataType(release, column.dataType)}`),
          g("advanced", `endUserAlias: ${reportAlias(i)}`)
        );
      if (i === 0) body.push(g("accessibility", "valueIdentifiesRow: true"));
      if (column.formatMask) body.push(g("appearance", `formatMask: ${q(column.formatMask)}`));
      if (column.link)
        body.push(
          g("link", `linkText: ${q(column.linkText ?? "#" + column.name + "#")}
${target(column.link)}`)
        );
      parts.push(n("column", column.name, body));
    });
    if (region.type === "interactiveReport")
      parts.push(
        n("savedReport", "1001", [
          "visibility: primaryDefault",
          g("view", "rowsPerPage: " + (region.rowsPerPage ?? 25)),
          ...region.columns.map((c, i) => n("displayColumn", c.name, [`sequence: ${i + 1}`]))
        ])
      );
  }
  return indent(n("region", region.id ?? `r${index + 1}`, parts));
}
function renderProcess(value, mapping, shared = false) {
  return n(shared ? "appProcess" : "process", value.id, [
    `name: ${q(value.id)}`,
    "type: executeCode",
    shared ? "" : g("advanced", `executionMappingIdentifier: ${mapping}`),
    g("source", `plsqlCode:${fence("plsql", value.plsql)}`),
    g(
      "execution",
      `sequence: ${value.sequence ?? 10}
point: ${value.point ?? (shared ? "beforeHeader" : "afterSubmit")}`
    ),
    ...guards(value, shared ? void 0 : value.button),
    value.successMessage && !shared ? g("successMessage", `successMessage: ${q(value.successMessage)}`) : ""
  ]);
}
function renderValidation(validation, sequence) {
  return n("validation", validation.id, [
    `name: ${q(validation.id)}`,
    g("execution", `sequence: ${sequence}`),
    g(
      "validation",
      `type: functionBodyReturningBoolean
plsqlFunctionBody:${fence("plsql", validation.plsql)}`
    ),
    g(
      "error",
      `errorMessage: ${q(validation.errorMessage)}${validation.item ? "\nassociatedItem: " + ref(validation.item) : ""}`
    ),
    ...guards(validation, validation.button)
  ]);
}
function formControls(page) {
  return page.regions.flatMap((region) => {
    if (region.type !== "form" || !region.edit) return [];
    const form = regionId(page, region);
    const keys = (page.items ?? []).filter((item) => item.region === form && item.primaryKey && item.sourceColumn).map((item) => item.name);
    return [{ form, region, keys, key: keys[0], buttons: `${form}-buttons` }];
  });
}
var modal = (page) => page.mode === "modalDialog";
function renderPageBody(page, release, options = {}) {
  const slot = modal(page) ? "contentBody" : "body";
  const actionGuard = (component) => {
    const scheme = component?.authorizationScheme ?? page.authorizationScheme;
    return release === "26.2" && scheme ? [g("security", "authorizationScheme: " + ref(scheme))] : [];
  };
  const parts = options.regions === false ? [] : page.regions.map((region, index) => renderRegion(region, index, release, slot));
  const controls = formControls(page);
  controls.forEach(
    (control, i) => parts.push(
      indent(
        n("region", control.buttons, [
          `name: ${q(control.region.name + " buttons")}`,
          "type: staticContent",
          g(
            "layout",
            `sequence: ${(page.regions.length + i + 1) * 10}
slot: ${modal(page) ? "dialogFooter" : "body"}`
          ),
          appearance("buttons-container")
        ])
      )
    )
  );
  page.items?.forEach((item, i) => {
    const hidden = item.type === "hidden";
    const fields = [
      `type: ${item.type}`,
      item.type === "datePicker" && item.showTime !== void 0 ? g("settings", "showTime: " + item.showTime) : "",
      hidden ? "" : g("label", `label: ${q(item.label ?? item.name)}`),
      g("layout", `sequence: ${(i + 1) * 10}
region: ${ref(item.region)}
slot: regionBody`),
      hidden ? "" : g(
        "appearance",
        [
          // Universal Theme's floating labels stretch the control to fill the row.
          // The native above-label template respects an explicit character width.
          `template: @/${item.required ? "required" : "optional"}-${item.width === void 0 ? "floating" : "above"}
templateOptions: #DEFAULT#`,
          item.formatMask ? "formatMask: " + q(item.formatMask) : "",
          item.height === void 0 ? "" : "height: " + item.height,
          item.width === void 0 ? "" : "width: " + item.width
        ].filter(Boolean).join("\n")
      ),
      hidden || item.type === "displayOnly" ? "" : g(
        "validation",
        `valueRequired: ${item.required ?? false}` + (item.maxLength ? "\nmaxLength: " + item.maxLength : "")
      ),
      ...guards(item, void 0, hidden ? "sessionStateProtection: checksumRequiredSessionLevel" : "")
    ];
    if (item.defaultValue !== void 0)
      fields.push(g("default", `type: static
staticValue: ${q(item.defaultValue)}`));
    if (item.lov)
      fields.push(
        g(
          "lov",
          Array.isArray(item.lov) ? `type: staticValues
staticValues: ${q("STATIC:" + item.lov.map((option) => `${option.label};${option.value}`).join(","))}
displayNullValue: true
nullDisplayValue: - Select -` : "shared" in item.lov ? sharedLovLines(item.lov.shared, [
            "displayNullValue: " + (item.lov.nullable ?? !item.required),
            ...item.lov.nullDisplay ? ["nullDisplayValue: " + scalarText(item.lov.nullDisplay)] : [],
            ...item.lov.displayExtraValues !== void 0 ? ["displayExtraValues: " + item.lov.displayExtraValues] : []
          ]) : `type: sqlQuery
sqlQuery:${fence("sql", item.lov.sql)}
displayNullValue: true
nullDisplayValue: - Select -`
        )
      );
    if (item.sourceColumn) {
      const form = page.regions.find((region) => regionId(page, region) === item.region);
      const edit = form?.type === "form" ? form.edit : void 0;
      const queryOnly = !edit || item.primaryKey || item.type === "displayOnly" || item.sourceColumn === edit.rowVersionColumn;
      fields.push(
        g(
          "source",
          `formRegion: ${ref(item.region)}
column: ${item.sourceColumn}
dataType: ${item.dataType ?? "varchar2"}${queryOnly ? "\nqueryOnly: true" : ""}${item.primaryKey ? "\nprimaryKey: true" : ""}`
        )
      );
    }
    parts.push(indent(n("pageItem", item.name, fields)));
  });
  page.buttons?.forEach(
    (button, i) => parts.push(
      indent(
        n("button", button.id, [
          `buttonName: ${button.id.replaceAll("-", "_").toUpperCase()}`,
          `label: ${q(button.label)}`,
          g(
            "layout",
            `sequence: ${(i + 1) * 10}
region: ${ref(button.region)}
slot: ${release === "26.1" ? "next" : "NEXT"}`
          ),
          g(
            "appearance",
            "buttonTemplate: @/text\ntemplateOptions: #DEFAULT#" + (button.hot === void 0 ? "" : "\nhot: " + button.hot)
          ),
          g(
            "behavior",
            (button.target ? "action: redirectThisApp\n" + target(button.target) : "action: submitPage") + (button.confirmation ? "\nrequiresConfirmation: true" : "")
          ),
          button.confirmation ? g(
            "confirmation",
            `message: ${q(button.confirmation.message)}${button.confirmation.style ? "\nstyle: " + button.confirmation.style : ""}`
          ) : "",
          ...guards(button)
        ])
      )
    )
  );
  controls.forEach((control) => {
    const ops = control.region.edit.operations;
    const buttons = [];
    if (modal(page))
      buttons.push([
        `cancel-${control.form}`,
        "CANCEL",
        "Cancel",
        g("behavior", "action: definedByDynamicAction"),
        "",
        "close"
      ]);
    const keyCondition = (type) => control.keys.length > 1 ? condition({
      condition: {
        type: "expression",
        plsqlExpression: control.keys.map((key) => ":" + key + (type === "itemIsNull" ? " is null" : " is not null")).join(" and ")
      }
    }) : control.key ? g("serverSideCondition", `type: ${type}
item: ${control.key}`) : "";
    if (ops.includes("delete"))
      buttons.push([
        `delete-${control.form}`,
        "DELETE",
        "Delete",
        g(
          "behavior",
          "action: submitPage\ndatabaseAction: delete\nrequiresConfirmation: true\nexecuteValidations: false"
        ) + "\n" + g("confirmation", 'message: "Delete this row?"\nstyle: danger'),
        keyCondition("itemIsNotNull"),
        "delete"
      ]);
    if (ops.includes("update"))
      buttons.push([
        `save-${control.form}`,
        "SAVE",
        "Apply Changes",
        g("behavior", "action: submitPage\ndatabaseAction: update"),
        keyCondition("itemIsNotNull"),
        "next"
      ]);
    if (ops.includes("add"))
      buttons.push([
        `create-${control.form}`,
        "CREATE",
        "Create",
        g("behavior", "action: submitPage\ndatabaseAction: insert"),
        keyCondition("itemIsNull"),
        "next"
      ]);
    buttons.forEach(
      ([id, name, label, behavior, condition2, slot2], i) => parts.push(
        indent(
          n("button", id, [
            `buttonName: ${name}`,
            `label: ${q(label)}`,
            g(
              "layout",
              `sequence: ${(i + 1) * 10}
region: ${ref(control.buttons)}
slot: ${release === "26.1" ? slot2 : slot2 === "next" ? "NEXT" : slot2 === "close" ? "CLOSE" : "DELETE"}`
            ),
            g(
              "appearance",
              `buttonTemplate: @/text${name === "SAVE" || name === "CREATE" ? "\nhot: true" : ""}
templateOptions: #DEFAULT#`
            ),
            behavior,
            condition2,
            name !== "CANCEL" && control.region.edit?.authorizationScheme ? g("security", "authorizationScheme: " + ref(control.region.edit.authorizationScheme)) : ""
          ])
        )
      )
    );
    if (modal(page))
      parts.push(
        indent(
          n("dynamicAction", `cancel-${control.form}`, [
            "name: Cancel dialog",
            ...actionGuard(),
            g("execution", "sequence: 10"),
            g("when", `event: click
selectionType: button
button: ${ref(`cancel-${control.form}`)}`),
            // Without fireOnInit: false the cancel runs when the dialog loads and closes it at once.
            n("action", "cancel-dialog", [
              "action: cancelDialog",
              g("execution", "sequence: 10\nfireOnInit: false")
            ])
          ])
        )
      );
  });
  const mapping = (id, i) => options.mappings?.get(id) ?? scaffoldMapping(page.id, i);
  page.processes?.forEach(
    (process, i) => parts.push(
      indent(
        renderProcess({ ...process, sequence: process.sequence ?? (i + 1) * 10 }, mapping(process.id, i))
      )
    )
  );
  page.regions.filter((region) => region.type === "form").forEach(
    (region, i) => parts.push(
      indent(
        n("process", `initialize-${region.id ?? "r" + (page.regions.indexOf(region) + 1)}`, [
          "name: Initialize form",
          "type: formInitialization",
          `formRegion: ${ref(region.id ?? "r" + (page.regions.indexOf(region) + 1))}`,
          g(
            "advanced",
            `executionMappingIdentifier: ${mapping("initialize-" + regionId(page, region), 100 + i)}`
          ),
          g("execution", `sequence: 10
point: beforeHeader`)
        ])
      )
    )
  );
  controls.forEach((control, i) => {
    const requests = control.region.edit.operations.map((op) => ({ add: "CREATE", update: "SAVE", delete: "DELETE" })[op]).join(",");
    parts.push(
      indent(
        n("process", `process-${control.form}`, [
          `name: ${q("Process form " + control.region.name)}`,
          "type: formAutoRowProcessing",
          control.region.edit?.authorizationScheme ? g("security", "authorizationScheme: " + ref(control.region.edit.authorizationScheme)) : "",
          `formRegion: ${ref(control.form)}`,
          g("advanced", `executionMappingIdentifier: ${mapping("process-" + control.form, 200 + i)}`),
          g("execution", "sequence: 10\npoint: processing"),
          g("serverSideCondition", `type: requestIsContainedInValue
value: ${requests}`)
        ])
      )
    );
    if (modal(page))
      parts.push(
        indent(
          n("process", `close-${control.form}`, [
            "name: Close dialog",
            "type: closeDialog",
            g("advanced", `executionMappingIdentifier: ${mapping("close-" + control.form, 300 + i)}`),
            g("execution", "sequence: 50\npoint: processing"),
            g("serverSideCondition", `type: requestIsContainedInValue
value: ${requests}`)
          ])
        )
      );
  });
  page.regions.filter((region) => region.type === "interactiveGrid" && region.edit).forEach(
    (region, i) => parts.push(
      indent(
        n("process", `save-${regionId(page, region)}`, [
          `name: ${q("Save " + region.name)}`,
          "type: interactiveGridAutoRowProcessing",
          region.type === "interactiveGrid" && region.edit?.authorizationScheme ? g("security", "authorizationScheme: " + ref(region.edit.authorizationScheme)) : "",
          `editableRegion: ${ref(regionId(page, region))}`,
          g(
            "advanced",
            `executionMappingIdentifier: ${mapping("save-" + regionId(page, region), 400 + i)}`
          ),
          g("execution", `sequence: ${(i + 1) * 10}
point: processing`)
        ])
      )
    )
  );
  page.regions.filter((region) => "refreshOnDialogClose" in region && region.refreshOnDialogClose).forEach((region, i) => {
    const id = regionId(page, region);
    parts.push(
      indent(
        n("dynamicAction", `dialog-closed-${id}`, [
          `name: ${q("Refresh " + region.name + " after dialog")}`,
          ...actionGuard(region),
          g("execution", `sequence: ${(page.refreshes?.length ?? 0) * 10 + (i + 1) * 10}`),
          g("when", `event: apexafterclosedialog
selectionType: region
region: ${ref(id)}`),
          refreshAction("refresh", id, 10)
        ])
      )
    );
  });
  page.validations?.forEach(
    (validation, i) => parts.push(indent(renderValidation(validation, (i + 1) * 10)))
  );
  page.branches?.forEach(
    (branch, i) => parts.push(
      indent(
        n("branch", branch.id, [
          `name: ${q(branch.id)}`,
          g("behavior", "type: pageOrUrl\n" + target(branch.target)),
          g("execution", `point: afterProcessing
sequence: ${(i + 1) * 10}`),
          ...guards(branch, branch.button)
        ])
      )
    )
  );
  for (const [i, map] of page.regions.filter((r) => r.type === "map").entries()) {
    const id = regionId(page, map);
    const script = "if (this.data && this.data.id != null) { apex.item(" + q(map.selectionItem) + ").setValue(String(this.data.id)); }";
    parts.push(
      indent(
        n("dynamicAction", "select-" + id, [
          'name: "Select map record"',
          ...actionGuard(map),
          g("execution", "sequence: " + (800 + i * 10)),
          g("when", "event: region/map/spatialmapobjectclick\nselectionType: region\nregion: " + ref(id)),
          n("action", "select-record", [
            "action: executeJsCode",
            g("settings", "jsCode:" + fence("javascript-browser", script)),
            g("execution", "sequence: 10\nfireOnInit: false")
          ])
        ])
      )
    );
  }
  page.refreshes?.forEach(
    (refresh, i) => parts.push(
      indent(
        n("dynamicAction", `refresh-${i + 1}`, [
          `name: Refresh dependent regions ${i + 1}`,
          ...actionGuard(),
          g("execution", `sequence: ${(i + 1) * 10}`),
          g("when", `event: change
selectionType: items
items: ${refresh.items.join(",")}`),
          ...refresh.regions.map(
            (region, ordinal) => refreshAction(`refresh-${ordinal + 1}`, region, (ordinal + 1) * 10)
          )
        ])
      )
    )
  );
  return parts.join("\n");
}
function validateSpec(spec) {
  const unique = (values, label) => {
    if (new Set(values).size !== values.length) invalid(`${label} must be unique.`);
  };
  unique(
    spec.pages.map((page) => String(page.id)),
    "Page IDs"
  );
  const checkTarget = (target2) => {
    if (target2 && Object.keys(target2.items ?? {}).some((name) => !name.startsWith(`P${target2.page}_`)))
      invalid("Target item names must belong to the target page.");
  };
  unique(
    (spec.applicationProcesses ?? []).map((process) => process.id),
    "Application process IDs"
  );
  for (const page of spec.pages) {
    for (const item of page.items ?? []) {
      if (item.height !== void 0 && item.type !== "textarea") invalid("Height requires a textarea.");
      if (item.width !== void 0 && !["textField", "numberField", "textarea"].includes(item.type))
        invalid("Width requires a text field, number field or textarea.");
    }
    const regions = page.regions.map((region, i) => region.id ?? `r${i + 1}`), items = page.items?.map((item) => item.name) ?? [], buttons = page.buttons?.map((button) => button.id) ?? [];
    unique(regions, "Region IDs");
    unique(items, "Item names");
    unique(buttons, "Button IDs");
    unique(
      buttons.map((id) => id.replaceAll("-", "_").toUpperCase()),
      "Button request names"
    );
    for (const list of [page.processes, page.validations, page.branches])
      unique(
        (list ?? []).map((value) => value.id),
        "Component IDs"
      );
    const requireRegion = (id) => {
      if (!regions.includes(id)) invalid(`Unknown page ${page.id} region ${id}.`);
    };
    const requireItem = (name) => {
      if (!items.includes(name)) invalid(`Unknown page ${page.id} item ${name}.`);
    };
    page.items?.forEach((item) => {
      if (!item.name.startsWith(`P${page.id}_`)) invalid(`Item ${item.name} must belong to page ${page.id}.`);
      requireRegion(item.region);
      if (item.type === "selectList" && !item.lov) invalid("Select list items require a LOV.");
      if (item.lov && item.type !== "selectList") invalid("Only select lists accept a LOV.");
      if (Array.isArray(item.lov) && item.lov.some((option) => /[,;]/.test(option.label + option.value)))
        invalid("Static LOV labels/values cannot contain comma or semicolon; use a SQL LOV.");
      if (item.sourceColumn && page.regions[regions.indexOf(item.region)]?.type !== "form")
        invalid("sourceColumn requires a native form region.");
      if (!item.sourceColumn && (item.primaryKey !== void 0 || item.dataType !== void 0))
        invalid("Form dataType/primaryKey require sourceColumn.");
      if (item.required && ["hidden", "displayOnly"].includes(item.type))
        invalid("Hidden/display-only items cannot require editable input.");
      if (item.type === "hidden" && item.formatMask)
        invalid("Hidden items cannot have a display format mask.");
    });
    page.buttons?.forEach((button) => {
      requireRegion(button.region);
      if (button.action === "redirectToPage" && !button.target) invalid("Redirect buttons require target.");
      if (button.action === "submitPage" && button.target) invalid("Submit buttons cannot have a target.");
      checkTarget(button.target);
    });
    for (const value of [...page.processes ?? [], ...page.validations ?? [], ...page.branches ?? []])
      if (value.button && !buttons.includes(value.button))
        invalid(`Unknown page ${page.id} button ${value.button}.`);
    page.validations?.forEach((validation) => {
      if (validation.item) requireItem(validation.item);
    });
    page.branches?.forEach((branch) => checkTarget(branch.target));
    page.refreshes?.forEach((refresh) => {
      refresh.items.forEach(requireItem);
      refresh.regions.forEach(requireRegion);
      for (const id of refresh.regions) {
        const region = page.regions[regions.indexOf(id)];
        const sources = region.type === "chart" ? region.series : "sql" in region && region.sql ? [region] : [];
        if (!sources.length || sources.some((source) => refresh.items.some((item) => !source.itemsToSubmit?.includes(item))))
          invalid(`Refresh region ${id} must submit every triggering item on every query/series.`);
      }
    });
    for (const region of page.regions) {
      if ("link" in region) checkTarget(region.link);
      if (region.type === "interactiveReport" || region.type === "classicReport")
        region.columns.forEach((column) => {
          checkTarget(column.link);
          if (column.linkText !== void 0 && !column.link) invalid("Column linkText requires a link.");
        });
      if (region.type === "classicReport" && region.link)
        invalid("Classic report links belong to individual columns.");
      if (region.type === "chart") region.series.forEach((series) => checkTarget(series.link));
      if ("columns" in region)
        unique(
          region.columns.map((column) => column.name),
          "Report columns"
        );
      if (region.type === "chart")
        unique(
          region.series.map((series, i) => series.id ?? `s${i + 1}`),
          "Series IDs"
        );
      for (const source of region.type === "chart" ? region.series : "sql" in region && region.sql ? [region] : [])
        source.itemsToSubmit?.forEach(requireItem);
      if (region.type === "cards" && region.link && !region.keyColumn)
        invalid("Linked cards require a keyColumn.");
      if (region.type === "map") {
        unique(
          region.layers.map((l) => l.id),
          "Map layers"
        );
        if (!items.includes(region.selectionItem) || !page.items?.some(
          (i) => i.name === region.selectionItem && i.type === "textField" && !i.sourceColumn
        ))
          invalid("A map needs an unbound scalar selection item.");
      }
      if (region.type === "calendar" && region.link && !region.keyColumn)
        invalid("Linked calendars require a keyColumn.");
      const where = `Page ${page.id} region ${regionId(page, region)}`;
      if ((region.type === "form" || region.type === "interactiveGrid") && region.edit) {
        if (!region.authorizationScheme && !page.authorizationScheme && !region.edit.authorizationScheme)
          invalid(`${where} edits data: give it (or its page) an authorizationScheme.`);
        if (new Set(region.edit.operations).size !== region.edit.operations.length)
          invalid(`${where} lists an edit operation twice.`);
      }
      if (region.type === "form") {
        if (!!region.sql === !!region.table) invalid(`${where} needs exactly one of sql or table.`);
        if (region.edit && !region.table) invalid(`${where} edits data and needs a table.`);
        if (region.edit) {
          const id = regionId(page, region);
          const own = (page.items ?? []).filter((item) => item.region === id && item.sourceColumn);
          const parts = own.filter((item) => item.primaryKey).map((item) => item.sourceColumn);
          if (region.edit.keyColumns ? JSON.stringify(parts) !== JSON.stringify(region.edit.keyColumns) || region.edit.operations.includes("add") : parts.length !== 1)
            invalid(`${where} edits data and needs exactly one primaryKey item.`);
          if (region.edit.rowVersionColumn && !own.some((item) => item.sourceColumn === region.edit.rowVersionColumn))
            invalid(`${where} rowVersionColumn needs an item with that sourceColumn.`);
        }
      }
      if (region.type === "interactiveGrid") {
        const names = region.columns.map((column) => column.name);
        unique(names, "Grid columns");
        if (region.edit) {
          const parts = region.columns.filter((column) => column.primaryKey).map((column) => column.name);
          if (region.edit.keyColumns ? JSON.stringify(parts) !== JSON.stringify(region.edit.keyColumns) || region.edit.operations.includes("add") : parts.length !== 1)
            invalid(`${where} edits data and needs exactly one primaryKey column.`);
          if (region.edit.rowVersionColumn && !names.includes(region.edit.rowVersionColumn))
            invalid(`${where} rowVersionColumn must be one of its columns.`);
        }
        const joins = region.columns.filter((column) => column.masterColumn);
        if (region.master) {
          const master = page.regions.find((other) => regionId(page, other) === region.master);
          if (!master || master === region || master.type !== "interactiveGrid")
            invalid(`${where} master must be another interactive grid on page ${page.id}.`);
          if (!joins.length) invalid(`${where} is a detail grid and needs a column with masterColumn.`);
          for (const column of joins)
            if (master?.type === "interactiveGrid" && !master.columns.some((entry) => entry.name === column.masterColumn))
              invalid(
                `${where} column ${column.name} joins to unknown master column ${column.masterColumn}.`
              );
        } else if (joins.length) invalid(`${where} uses masterColumn without a master grid.`);
      }
      if (region.type === "facetedSearch") {
        const filtered = page.regions.find((other) => regionId(page, other) === region.filteredRegion);
        if (!filtered || !["classicReport", "cards"].includes(filtered.type))
          invalid(`${where} must filter a classic report or cards region on page ${page.id}.`);
        if (filtered?.type === "classicReport") {
          const reportColumns = new Set(filtered.columns.map((column) => column.name));
          for (const facet of region.facets)
            for (const column of facet.columns)
              if (!reportColumns.has(column))
                invalid(
                  `${where} facet ${facet.item} uses ${column}, which ${filtered.name} does not select.`
                );
        }
        for (const facet of region.facets) {
          if (!facet.item.startsWith(`P${page.id}_`))
            invalid(`Facet ${facet.item} must belong to page ${page.id}.`);
          if (items.includes(facet.item)) invalid(`Facet ${facet.item} duplicates a page item.`);
          if (facet.type !== "search" && facet.columns.length !== 1)
            invalid(`Facet ${facet.item} (${facet.type}) filters exactly one column.`);
        }
      }
    }
    const generated = formControls(page);
    for (const control of generated) {
      if (regions.includes(control.buttons))
        invalid(`Region id ${control.buttons} is reserved for form buttons.`);
      for (const prefix of ["cancel", "delete", "save", "create"])
        if (buttons.includes(`${prefix}-${control.form}`))
          invalid(`Button id ${prefix}-${control.form} is generated for form ${control.form}.`);
      if (buttons.length)
        unique(
          [
            ...buttons.map((id) => id.replaceAll("-", "_").toUpperCase()),
            "CREATE",
            "SAVE",
            "DELETE",
            "CANCEL"
          ],
          "Button request names"
        );
    }
    if (generated.length > 1) invalid(`Page ${page.id} has more than one editable form.`);
    unique(
      [
        ...items,
        ...page.regions.flatMap(
          (region) => region.type === "facetedSearch" ? region.facets.map((f) => f.item) : []
        )
      ],
      "Item and facet names"
    );
  }
}
function pageGuards(page) {
  return guards(page, void 0, "pageAccessProtection: argumentsMustHaveChecksum").map(indent).join("\n");
}

export {
  withCalendarTime,
  sharedLovLines,
  bindLovDependencies,
  planBindLov,
  guards,
  renderRegion,
  renderProcess,
  renderValidation,
  renderPageBody,
  validateSpec,
  pageGuards
};
