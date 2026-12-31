import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  checkSnapshot,
  privateCopy,
  snapshotSchema,
  syncPath
} from "./chunk-IQJ7F2EJ.mjs";
import {
  relativePath
} from "./chunk-GLADIMS7.mjs";
import {
  canonical,
  contained,
  hash,
  inventory
} from "./chunk-WNEH6APA.mjs";
import {
  Fault,
  external_exports
} from "./chunk-RSHOSTPD.mjs";

// packages/core/src/partial-import.ts
import path2 from "node:path";
import { cp, mkdir, rename, rm } from "node:fs/promises";

// packages/core/src/apexlang-equivalence.ts
import path from "node:path";
import { readFile } from "node:fs/promises";
var APEXLANG_EQUIVALENCE_POLICY = "apex262-selected-source-v2";
var APEXLANG_EQUIVALENCE_POLICIES = [
  "apex262-selected-source-v1",
  APEXLANG_EQUIVALENCE_POLICY
];
var formattingRule = "structural-whitespace-and-comments";
var defaultRule = "pageItem.selectList.layout.startNewRow:true-default";
var pageDefaultRule = "page.security.pageAccessProtection:argumentsMustHaveChecksum-default";
var regionDefaultRule = "region.layout.startNewRow:true-default";
var chartDefaultRule = "region.chart.type:bar-default";
var chartEscapeDefaultRule = "region.chart.security.escapeSpecialChars:true-default";
var validationLanguageRule = "validation.validation.language:plsql-default";
var validationDisplayRule = "validation.error.displayLocation:inlineWithFieldAndInNotification-default";
var cursorDefaultRule = "page.navigation.cursorFocus:doNotFocusCursor-default";
var valueRequiredDefaultRule = "pageItem.validation.valueRequired:false-default";
var displayOrderRule = "savedReport.displayColumn.sequence:relative-order";
var slotCaseRule = "layout.slot:enum-case";
var processPointDefaultRule = "process.execution.point:processing-default";
var lostUpdateDefaultRule = "region.form.edit.lostUpdateType:rowValues-default";
var reportLinkDefaultRule = "region.interactiveReport.link.linkColumn:exclude-default";
var reportPrintDefaultRule = "region.interactiveReport.page.borderWidth:0.5,borderColor:#666666-default";
var autocompleteDefaultRule = "page.security.formAutoComplete:false-default";
var paginationDefaultRule = "region.classicReport.pagination.type:nextAndPreviousLinks-default";
var cardsLayoutDefaultRule = "region.cards.componentAppearance.layout:grid-default";
var rowCountDefaultRule = "region.classicReport.reportLayout.numberOfRowsType:staticValue-default";
var calendarTimeDefaultRule = "region.calendar.settings.showTime:false-default";
var pickerTimeDefaultRule = "pageItem.datePicker.settings.showTime:false-default";
var hotDefaultRule = "button.appearance.hot:false-default";
var orderRule = "explicit-unique-region-and-chart-component-order";
var columnOrderRule = "explicit-unique-report-column-order";
var facetOrderRule = "explicit-unique-faceted-search-facet-order";
var memberOrderRule = "unique-property-and-group-order";
var quotedLiteralRule = "single-line-literal-quoting";
var invokeDefaultRule = "invokeApi.parameter.direction:in,dataType:varchar2,ignoreOutput:false-default";
var invokeCaseRule = "invokeApi.invoke.identifier-case";
var eventDefaultRule = "dynamicAction.when.items.event:change-default";
var componentOrderRule = "key-ordered-page-components";
var lovNullDefaultRule = "pageItem.selectList.lov.displayNullValue:true-default";
var buttonActionDefaultRule = "button.behavior.action:submitPage-default";
var assignedIdentifierRule = "process.advanced.executionMappingIdentifier:server-assigned";
var splitGroupRule = "same-name-sibling-groups-with-disjoint-members";
var plainScalarRule = "quoted-scalar-with-plain-form";
var SERVER_ASSIGNED = {
  column: [
    {
      member: "endUserAlias",
      pattern: /^[A-Z]{1,3}$/u,
      rule: "column.advanced.endUserAlias:server-assigned"
    }
  ],
  region: [
    {
      member: "savedReportMappingIdentifier",
      pattern: /^\d+$/u,
      rule: "region.advanced.savedReportMappingIdentifier:server-assigned"
    }
  ]
};
var singleLineLiteralRule = "single-line-fenced-literal-as-scalar";
var initFunctionRule = "componentAdvanced.initJavaScriptFunction:single-line-json-string";
var limit = 8 * 1024 * 1024;
function readStructure(source) {
  if (Buffer.byteLength(source) > limit) throw new Error("Source exceeds the comparison limit.");
  const lines = source.match(/[^\r\n]*(?:\r\n|\r|\n|$)/g)?.filter(Boolean) ?? [];
  const roots = [];
  const stack = [];
  const append = (node) => (stack.at(-1)?.children ?? roots).push(node);
  for (let index = 0; index < lines.length; index++) {
    const raw = lines[index];
    const line = raw.replace(/[\r\n]+$/, "");
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("//")) continue;
    if (trimmed.startsWith("/*")) {
      let comment = trimmed;
      while (!comment.includes("*/") && ++index < lines.length) comment += lines[index];
      const end = comment.indexOf("*/");
      if (end < 0 || comment.slice(end + 2).trim()) throw new Error("Unsupported comment boundary.");
      continue;
    }
    if (trimmed.startsWith("```")) {
      if (!/^```[A-Za-z0-9_-]*[ \t]*$/.test(trimmed)) throw new Error("Unsupported fenced literal.");
      let literal = line.replace(/^[ \t]*/, "") + raw.slice(line.length);
      let closed = false;
      while (++index < lines.length) {
        const next = lines[index];
        if (/^[ \t]*```[ \t]*(?:\r\n|\r|\n)?$/.test(next)) {
          literal += next.replace(/^[ \t]*/, "");
          closed = true;
          break;
        }
        literal += next;
      }
      if (!closed) throw new Error("Unclosed fenced literal.");
      const siblings = stack.at(-1)?.children ?? roots;
      const owner = siblings.at(-1);
      if (owner?.kind === "property" && owner.value === "" && owner.literal === void 0) {
        owner.literal = literal;
        owner.indent = /^[ \t]*/.exec(line)[0];
      } else append({ kind: "literal", value: literal });
      continue;
    }
    const property = /^[ \t]*([A-Za-z][\w]*):[ \t]*(.*)$/.exec(line);
    if (property) {
      const value = property[2];
      if (value.includes("```") || value.startsWith('"""') || value.startsWith("'''"))
        throw new Error("Unsupported inline or multiline literal.");
      if (value === "{") {
        const node = { kind: "map", name: property[1], key: "", children: [] };
        append(node);
        stack.push(node);
      } else if (value === "[") {
        const items = [];
        let closed = false;
        while (++index < lines.length) {
          const entry = lines[index].trim();
          if (entry === "]") {
            closed = true;
            break;
          }
          if (!entry || /[[\]{}()]$|^```/.test(entry)) throw new Error("Unsupported list entry.");
          items.push(entry);
        }
        if (!closed) throw new Error("Unclosed list.");
        append({ kind: "property", name: property[1], value: "[" + items.join("\n") + "]" });
      } else append({ kind: "property", name: property[1], value });
      continue;
    }
    const component = /^([A-Za-z][\w]*)(?:[ \t]+(.*?))?[ \t]*\([ \t]*$/.exec(trimmed);
    if (component) {
      const node = { kind: "component", name: component[1], key: component[2] ?? "", children: [] };
      append(node);
      stack.push(node);
      continue;
    }
    const group = /^([A-Za-z][\w]*)[ \t]*\{[ \t]*$/.exec(trimmed);
    if (group) {
      const node = { kind: "group", name: group[1], key: "", children: [] };
      append(node);
      stack.push(node);
      continue;
    }
    if (trimmed === ")" || trimmed === "}") {
      const node = stack.pop();
      if (!node || trimmed === ")" !== (node.kind === "component"))
        throw new Error("Unbalanced structural boundary.");
      continue;
    }
    throw new Error("Unsupported source form.");
  }
  if (stack.length) throw new Error("Unclosed structural boundary.");
  return roots;
}
function removeQualifiedDefault(nodes, parent) {
  return nodes.map((node) => {
    if (!("children" in node)) return node;
    let children = node.children;
    if (node.kind === "component" && node.name === "pageItem" && parent?.kind === "component" && parent.name === "page") {
      const types = children.filter((child) => child.kind === "property" && child.name === "type");
      const layouts = children.filter((child) => child.kind === "group" && child.name === "layout");
      if (types.length === 1 && types[0].kind === "property" && types[0].value === "selectList" && layouts.length === 1) {
        children = children.map((child) => {
          if (child.kind !== "group" || child.name !== "layout") return child;
          const rows = child.children.filter(
            (entry) => entry.kind === "property" && entry.name === "startNewRow"
          );
          const layouts2 = child.children.filter(
            (entry) => entry.kind === "property" && entry.name === "startNewLayout"
          );
          if (rows.length !== 1 || rows[0].kind !== "property" || rows[0].value !== "true" || layouts2.length > 1 || layouts2.length === 1 && (layouts2[0].kind !== "property" || layouts2[0].value !== "false"))
            return child;
          return { ...child, children: child.children.filter((entry) => entry !== rows[0]) };
        });
      }
    }
    return { ...node, children: removeQualifiedDefault(children, node) };
  });
}
function normalizeExport(nodes, rules, parent) {
  const result = nodes.map((node) => {
    if (!("children" in node)) return node;
    let children = normalizeExport(node.children, rules, node);
    const property = (name) => children.filter((entry) => entry.kind === "property" && entry.name === name);
    const omit = (name, value, rule) => {
      const matches = property(name);
      if (matches.length === 1 && matches[0].kind === "property" && matches[0].value === value) {
        children = children.filter((entry) => entry !== matches[0]);
        rules.add(rule);
      }
    };
    if (node.kind === "group" && node.name === "security" && parent?.name === "page") {
      omit("pageAccessProtection", "argumentsMustHaveChecksum", pageDefaultRule);
      omit("formAutoComplete", "false", autocompleteDefaultRule);
    }
    if (node.kind === "component" && node.name === "savedReport") {
      const shown = children.filter((entry) => entry.kind === "component" && entry.name === "displayColumn");
      const sequenceOf = (entry) => {
        if (!("children" in entry)) return void 0;
        const value = entry.children.filter(
          (child) => child.kind === "property" && child.name === "sequence"
        );
        return value.length === 1 && value[0].kind === "property" && /^\d+$/u.test(value[0].value) ? Number(value[0].value) : void 0;
      };
      const sequences = shown.map(sequenceOf);
      const keys = shown.map((entry) => "key" in entry ? entry.key : "");
      if (shown.length > 1 && sequences.every((value) => value !== void 0) && new Set(sequences).size === sequences.length && new Set(keys).size === keys.length) {
        const rank = [...sequences].sort((a, b) => a - b);
        const ranked = shown.map(
          (entry, index2) => "children" in entry ? {
            ...entry,
            children: entry.children.map(
              (child) => child.kind === "property" && child.name === "sequence" ? { ...child, value: String(rank.indexOf(sequences[index2]) + 1) } : child
            )
          } : entry
        );
        const sorted = [...ranked].sort(
          (a, b) => ("key" in a ? a.key : "").localeCompare("key" in b ? b.key : "")
        );
        if (canonical(sorted) !== canonical(shown)) rules.add(displayOrderRule);
        let index = 0;
        children = children.map((entry) => shown.includes(entry) ? sorted[index++] : entry);
      }
    }
    if (node.kind === "group" && node.name === "layout")
      children = children.map((entry) => {
        if (entry.kind !== "property" || entry.name !== "slot" || !/^[A-Za-z]+$/u.test(entry.value))
          return entry;
        if (entry.value !== entry.value.toLowerCase() && entry.value === entry.value.toUpperCase()) {
          rules.add(slotCaseRule);
          return { ...entry, value: entry.value.toLowerCase() };
        }
        return entry;
      });
    const reportRegion = parent?.kind === "component" && parent.name === "region" && parent.children.some(
      (entry) => entry.kind === "property" && entry.name === "type" && entry.value === "interactiveReport"
    );
    if (node.kind === "group" && node.name === "link" && reportRegion)
      omit("linkColumn", "exclude", reportLinkDefaultRule);
    if (node.kind === "group" && node.name === "page" && reportRegion) {
      omit("borderWidth", "0.5", reportPrintDefaultRule);
      omit("borderColor", "#666666", reportPrintDefaultRule);
    }
    if (node.kind === "group" && node.name === "execution" && parent?.kind === "component" && parent.name === "process")
      omit("point", "processing", processPointDefaultRule);
    if (node.kind === "group" && node.name === "edit" && parent?.kind === "component" && parent.name === "region" && parent.children.some(
      (entry) => entry.kind === "property" && entry.name === "type" && entry.value === "form"
    ))
      omit("lostUpdateType", "rowValues", lostUpdateDefaultRule);
    if (node.kind === "group" && node.name === "validation" && parent?.kind === "component" && parent.name === "pageItem")
      omit("valueRequired", "false", valueRequiredDefaultRule);
    if (node.kind === "group" && node.name === "navigation" && parent?.name === "page")
      omit("cursorFocus", "doNotFocusCursor", cursorDefaultRule);
    if (node.kind === "group" && node.name === "pagination" && parent?.kind === "component" && parent.name === "region" && parent.children.some(
      (entry) => entry.kind === "property" && entry.name === "type" && entry.value === "classicReport"
    ))
      omit("type", "nextAndPreviousLinks", paginationDefaultRule);
    if (node.kind === "group" && node.name === "layout" && parent?.kind === "component" && parent.name === "region") {
      const starts = property("startNewLayout");
      if (!starts.length || starts.length === 1 && starts[0].kind === "property" && starts[0].value === "false")
        omit("startNewRow", "true", regionDefaultRule);
    }
    if (node.kind === "group" && node.name === "chart" && parent?.kind === "component" && parent.name === "region" && parent.children.some(
      (entry) => entry.kind === "property" && entry.name === "type" && entry.value === "chart"
    ))
      omit("type", "bar", chartDefaultRule);
    if (node.kind === "group" && parent?.kind === "component" && parent.name === "validation") {
      if (node.name === "validation" && children.some((entry) => entry.kind === "property" && entry.name.startsWith("plsql")))
        omit("language", "plsql", validationLanguageRule);
      if (node.name === "error")
        omit("displayLocation", "inlineWithFieldAndInNotification", validationDisplayRule);
    }
    if (node.kind === "group" && parent?.kind === "component") {
      const types = parent.children.filter((c) => c.kind === "property" && c.name === "type");
      const type = types.length === 1 && types[0].kind === "property" ? types[0].value : void 0;
      const single = (key, pattern) => {
        const values = property(key);
        return values.length === 1 && values[0].kind === "property" && pattern.test(values[0].value);
      };
      if (parent.name === "region" && type === "cards" && node.name === "componentAppearance" && single("gridColumns", /^[2-5]$/u))
        omit("layout", "grid", cardsLayoutDefaultRule);
      if (parent.name === "region" && type === "classicReport" && node.name === "reportLayout" && single("numberOfRows", /^[1-9]\d*$/u) && !property("item").length)
        omit("numberOfRowsType", "staticValue", rowCountDefaultRule);
      if (parent.name === "region" && type === "calendar" && node.name === "settings" && single("startDateColumn", /^[A-Za-z][A-Za-z0-9_$#]*$/u) && !property("timeFormat").length)
        omit("showTime", "false", calendarTimeDefaultRule);
      if (parent.name === "button" && node.name === "appearance" && single("buttonTemplate", /^@\/[A-Za-z0-9_-]+$/u))
        omit("hot", "false", hotDefaultRule);
    }
    const identities = node.children.filter((entry) => entry.kind !== "literal").map(
      (entry) => entry.kind + ":" + ("name" in entry ? entry.name : "") + ":" + ("key" in entry ? entry.key : "")
    );
    if (new Set(identities).size !== identities.length) throw new Error("Duplicate structural identity.");
    if (node.kind === "component" && node.name === "pageItem" && property("type").some((c) => c.kind === "property" && c.value === "datePicker")) {
      children = children.filter((group) => {
        if (group.kind !== "group" || group.name !== "settings" || group.children.length !== 1) return true;
        const only = group.children[0];
        if (only.kind !== "property" || only.name !== "showTime" || only.value !== "false") return true;
        rules.add(pickerTimeDefaultRule);
        return false;
      });
    }
    if (node.kind === "component" && node.name === "region" && property("type").some((entry) => entry.kind === "property" && entry.value === "chart")) {
      children = children.filter((entry) => {
        if (entry.kind !== "group" || entry.name !== "security" || entry.children.length !== 1) return true;
        const only = entry.children[0];
        if (only.kind !== "property" || only.name !== "escapeSpecialChars" || only.value !== "true")
          return true;
        rules.add(chartEscapeDefaultRule);
        return false;
      });
    }
    const facetedSearch = node.kind === "component" && node.name === "region" && parent?.kind === "component" && parent.name === "page" && property("type").some((entry) => entry.kind === "property" && entry.value === "facetedSearch") && children.every(
      (entry) => entry.kind !== "component" || entry.name === "facet" && /^[A-Z][A-Z0-9_]*$/.test(entry.key) && entry.children.some(
        (child) => child.kind === "property" && child.name === "type" && (child.value === "search" || child.value === "checkboxGroup")
      )
    );
    const sortable = children.filter(
      (entry) => entry.kind === "component" && (facetedSearch || node.name === "page" && entry.name === "region" || node.name === "region" && node.children.some(
        (child) => child.kind === "property" && child.name === "type" && child.value === "chart"
      ) && ["axis", "series"].includes(entry.name) || node.name === "region" && node.children.some(
        (child) => child.kind === "property" && child.name === "type" && (child.value === "classicReport" || child.value === "interactiveReport")
      ) && entry.name === "column")
    );
    if (sortable.length > 1) {
      const sequence = (entry) => {
        if (!("children" in entry)) return void 0;
        if (entry.name === "axis") return entry.key === "x" || entry.key === "y" ? entry.key : void 0;
        const group = entry.children.find(
          (child) => child.kind === "group" && child.name === (entry.name === "series" ? "execution" : "layout")
        );
        const value = group && "children" in group ? group.children.find((child) => child.kind === "property" && child.name === "sequence") : void 0;
        const numeric = facetedSearch ? /^[1-9]\d{0,14}$/ : /^\d+$/;
        return value?.kind === "property" && numeric.test(value.value) ? entry.name + ":" + value.value : void 0;
      };
      const sequences = sortable.map(sequence);
      if (sequences.every(Boolean) && new Set(sequences).size === sequences.length) {
        const sorted = [...sortable].sort(
          (left, right) => ("name" in left ? left.name : "").localeCompare("name" in right ? right.name : "") || ("key" in left ? left.key : "").localeCompare("key" in right ? right.key : "")
        );
        let index = 0;
        children = children.map((entry) => sortable.includes(entry) ? sorted[index++] : entry);
        if (facetedSearch) {
          if (sorted.some((entry, i) => entry !== sortable[i])) rules.add(facetOrderRule);
        } else {
          rules.add(
            sortable.some((entry) => "name" in entry && entry.name === "column") ? columnOrderRule : orderRule
          );
        }
      }
    }
    return { ...node, children };
  });
  return result.filter(
    (node) => !("children" in node && !node.children.length && node.kind === "group" && (parent?.name === "page" && ["security", "navigation"].includes(node.name) || parent?.name === "region" && ["chart", "layout", "pagination", "link", "page"].includes(node.name) || parent?.name === "pageItem" && node.name === "validation"))
  );
}
var identifier = /^[A-Za-z][A-Za-z0-9_$#]*$/;
function normalizeForms(nodes, rules, parent) {
  const result = [];
  for (const node of nodes) {
    if (node.kind === "property") {
      if (node.literal !== void 0) {
        const lines = node.literal.split(/\r\n|\r|\n/);
        const content = lines.length === 4 && lines[3] === "" ? lines[1] : void 0;
        if (content !== void 0 && content.startsWith(node.indent ?? "") && lines[2] === "```") {
          result.push({
            kind: "property",
            name: node.name,
            value: JSON.stringify(content.slice((node.indent ?? "").length))
          });
          rules.add(quotedLiteralRule);
          continue;
        }
        result.push(node);
        continue;
      }
      if (/^".*"$/.test(node.value)) {
        try {
          const decoded = JSON.parse(node.value);
          if (typeof decoded === "string" && JSON.stringify(decoded) !== node.value) {
            result.push({ ...node, value: JSON.stringify(decoded) });
            continue;
          }
        } catch {
        }
      }
      if (parent?.kind === "group" && parent.name === "invoke" && ["package", "procedureOrFunction"].includes(node.name) && identifier.test(node.value)) {
        if (node.value !== node.value.toUpperCase()) rules.add(invokeCaseRule);
        result.push({ ...node, value: node.value.toUpperCase() });
        continue;
      }
      result.push(node);
      continue;
    }
    if (!("children" in node)) {
      result.push(node);
      continue;
    }
    let children = normalizeForms(node.children, rules, node);
    const scalar = (name) => {
      const matches = children.filter((entry) => entry.kind === "property" && entry.name === name);
      return matches.length === 1 && matches[0].kind === "property" ? matches[0] : void 0;
    };
    if (node.kind === "group" && node.name === "parameter" && parent?.kind === "component" && parent.name === "parameter") {
      for (const [name, value] of [
        ["direction", "in"],
        ["dataType", "varchar2"],
        ["ignoreOutput", "false"]
      ]) {
        const entry = scalar(name);
        if (entry?.kind === "property" && entry.value === value) {
          children = children.filter((child) => child !== entry);
          rules.add(invokeDefaultRule);
        }
      }
      if (!children.length) {
        rules.add(invokeDefaultRule);
        continue;
      }
    }
    if (node.kind === "group" && node.name === "when" && parent?.kind === "component" && parent.name === "dynamicAction") {
      const event = scalar("event"), selection = scalar("selectionType");
      if (event?.kind === "property" && event.value === "change" && selection?.kind === "property" && selection.value === "items") {
        children = children.filter((child) => child !== event);
        rules.add(eventDefaultRule);
      }
    }
    if (node.kind === "group" && node.name === "lov" && parent?.kind === "component" && parent.name === "pageItem" && parent.children.some(
      (entry) => entry.kind === "property" && entry.name === "type" && entry.value === "selectList"
    )) {
      const entry = scalar("displayNullValue");
      if (entry?.kind === "property" && entry.value === "true") {
        children = children.filter((child) => child !== entry);
        rules.add(lovNullDefaultRule);
      }
    }
    if (node.kind === "group" && node.name === "behavior" && parent?.kind === "component" && parent.name === "button") {
      const entry = scalar("action");
      if (entry?.kind === "property" && entry.value === "submitPage") {
        children = children.filter((child) => child !== entry);
        rules.add(buttonActionDefaultRule);
        if (!children.length) continue;
      }
    }
    result.push({ ...node, children });
  }
  return result;
}
function dropAssignedIdentifiers(expected, actual, rules) {
  const group = (node, name) => node && "children" in node ? node.children.filter((child) => child.kind === "group" && child.name === name) : [];
  const identifier2 = (process) => group(process, "advanced").flatMap(
    (advanced) => "children" in advanced ? advanced.children.filter(
      (child) => child.kind === "property" && child.name === "executionMappingIdentifier"
    ) : []
  );
  return actual.map((page) => {
    if (!("children" in page) || page.kind !== "component" || page.name !== "page") return page;
    const reviewedPages = expected.filter(
      (node) => "children" in node && node.kind === "component" && node.name === "page" && node.key === page.key
    );
    if (reviewedPages.length !== 1) return page;
    const reviewedPage = reviewedPages[0];
    return {
      ...page,
      children: page.children.map((process) => {
        if (!("children" in process) || process.kind !== "component" || process.name !== "process")
          return process;
        const reviewed = reviewedPage.children.filter(
          (node) => "children" in node && node.kind === "component" && node.name === "process" && node.key === process.key
        );
        const assigned = identifier2(process);
        if (reviewed.length !== 1 || identifier2(reviewed[0]).length || assigned.length !== 1 || assigned[0].kind !== "property" || !/^\d+$/.test(assigned[0].value))
          return process;
        rules.add(assignedIdentifierRule);
        return {
          ...process,
          children: process.children.map(
            (child) => "children" in child && child.kind === "group" && child.name === "advanced" ? { ...child, children: child.children.filter((entry) => entry !== assigned[0]) } : child
          ).filter(
            (child) => !("children" in child && child.kind === "group" && child.name === "advanced" && !child.children.length)
          )
        };
      })
    };
  });
}
var sequencedComponents = {
  page: {
    region: ["layout", "sequence"],
    pageItem: ["layout", "sequence"],
    button: ["layout", "sequence"],
    dynamicAction: ["execution", "sequence"],
    validation: ["execution", "sequence"],
    process: ["execution", "sequence"],
    computation: ["execution", "sequence"],
    branch: ["execution", "sequence"]
  },
  process: { parameter: ["advanced", "displaySequence"] },
  dynamicAction: { action: ["execution", "sequence"] }
};
var componentKey = (node) => ("name" in node ? node.name : "") + ":" + ("key" in node ? node.key : "");
function orderComponents(nodes, rules) {
  return nodes.map((node) => {
    if (!("children" in node)) return node;
    let children = orderComponents(node.children, rules);
    const allowed = node.kind === "component" ? sequencedComponents[node.name] : void 0;
    const components = children.filter((child) => child.kind === "component");
    if (allowed && components.length > 1) {
      const qualified = components.every((child) => {
        if (child.kind !== "component" || !allowed[child.name]) return false;
        const [groupName, propertyName] = allowed[child.name];
        const group = child.children.find((entry) => entry.kind === "group" && entry.name === groupName);
        return !!group && "children" in group && group.children.some(
          (entry) => entry.kind === "property" && entry.name === propertyName && /^\d+$/.test(entry.value)
        );
      });
      const keys = components.map(componentKey);
      if (qualified && new Set(keys).size === keys.length) {
        const sorted = [...components].sort(
          (left, right) => componentKey(left).localeCompare(componentKey(right))
        );
        if (sorted.some((child, index2) => child !== components[index2])) rules.add(componentOrderRule);
        let index = 0;
        children = children.map((child) => child.kind === "component" ? sorted[index++] : child);
      }
    }
    return { ...node, children };
  });
}
function orderMembers(nodes, rules) {
  return nodes.map((node) => {
    if (!("children" in node)) return node;
    let children = orderMembers(node.children, rules);
    if (!children.some((child) => child.kind === "literal")) {
      const members = children.filter((child) => child.kind !== "component");
      const names = members.map((child) => child.kind + ":" + ("name" in child ? child.name : ""));
      if (new Set(names).size === names.length) {
        const sorted = [...members].sort(
          (left, right) => (left.kind + ":" + ("name" in left ? left.name : "")).localeCompare(
            right.kind + ":" + ("name" in right ? right.name : "")
          )
        );
        if (sorted.some((child, index) => child !== members[index])) rules.add(memberOrderRule);
        children = [...sorted, ...children.filter((child) => child.kind === "component")];
      }
    }
    return { ...node, children };
  });
}
function mergeSplitGroups(nodes, rules) {
  return nodes.map((node) => {
    if (!("children" in node)) return node;
    const children = mergeSplitGroups(node.children, rules);
    const merged = [];
    const first = /* @__PURE__ */ new Map();
    for (const child of children) {
      if (child.kind !== "group") {
        merged.push(child);
        continue;
      }
      const earlier = first.get(child.name);
      const members = (group) => group.children.map((entry) => entry.kind + ":" + ("name" in entry ? entry.name : ""));
      if (earlier && !earlier.children.some((entry) => entry.kind === "literal") && !child.children.some((entry) => entry.kind === "literal") && !members(child).some((member) => members(earlier).includes(member))) {
        const combined = { ...earlier, children: [...earlier.children, ...child.children] };
        merged[merged.indexOf(earlier)] = combined;
        first.set(child.name, combined);
        rules.add(splitGroupRule);
        continue;
      }
      if (!earlier) first.set(child.name, child);
      merged.push(child);
    }
    return { ...node, children: merged };
  });
}
function inlineSingleLineLiterals(nodes, rules, group) {
  return nodes.map((node) => {
    const initializer = group === "componentAdvanced" && node.kind === "property" && node.name === "initJavaScriptFunction";
    if (initializer && node.literal === void 0 && node.value.startsWith('"')) {
      const code = JSON.parse(node.value);
      if (typeof code === "string" && /^function\s*\(/u.test(code) && !/[\r\n]/u.test(code)) {
        rules.add(initFunctionRule);
        return { ...node, value: code };
      }
    }
    if (node.kind === "property" && node.literal !== void 0) {
      const lines = node.literal.split(/\r\n|\r|\n/u);
      if (initializer && lines[0] !== "```javascript-browser")
        throw new Error("Unexpected JavaScript fence.");
      if (lines.at(-1) === "") lines.pop();
      const body = lines.slice(1, -1);
      const fenceIndent = node.indent ?? "";
      if (lines.length === 3 && /^```[ \t]*$/u.test(lines[2]) && body[0].startsWith(fenceIndent) && body[0].slice(fenceIndent.length).trim() !== "" && !/^[ \t]/u.test(body[0].slice(fenceIndent.length))) {
        rules.add(singleLineLiteralRule);
        return { kind: "property", name: node.name, value: body[0].slice(fenceIndent.length) };
      }
      return node;
    }
    if (!("children" in node)) return node;
    return {
      ...node,
      children: inlineSingleLineLiterals(node.children, rules, node.kind === "group" ? node.name : void 0)
    };
  });
}
function unquotePlainScalars(nodes, rules, parent) {
  return nodes.map((node) => {
    const identifierValued = parent?.name === "invoke" || /package|procedure|function|table|owner|schema|view/iu.test(node.kind === "property" ? node.name : "");
    if (node.kind === "property" && node.literal === void 0 && !identifierValued && /^".*"$/u.test(node.value)) {
      try {
        const decoded = JSON.parse(node.value);
        if (typeof decoded === "string" && decoded !== "" && decoded === decoded.trim() && !/[\r\n]/u.test(decoded) && !["true", "false", "{", "["].includes(decoded) && !/^["@\\[{]|^```|^\/\/|^\/\*/u.test(decoded)) {
          rules.add(plainScalarRule);
          return { ...node, value: decoded };
        }
      } catch {
      }
      return node;
    }
    if (!("children" in node)) return node;
    return { ...node, children: unquotePlainScalars(node.children, rules, node) };
  });
}
function dropServerAssigned(expected, actual, rules) {
  const twin = (siblings, node) => {
    const found = siblings.filter(
      (entry) => "children" in entry && entry.kind === node.kind && entry.name === node.name && entry.key === node.key
    );
    return found.length === 1 ? found[0] : void 0;
  };
  const walk = (reviewed, nodes) => nodes.map((node) => {
    if (!("children" in node)) return node;
    const match = twin(reviewed, node);
    if (!match) return node;
    let children = walk(match.children, node.children);
    const assigned = node.kind === "component" ? SERVER_ASSIGNED[node.name] : void 0;
    for (const entry of assigned ?? []) {
      const declared = match.children.some(
        (group) => "children" in group && group.kind === "group" && group.name === "advanced" && group.children.some((member) => member.kind === "property" && member.name === entry.member)
      );
      if (declared) continue;
      children = children.map((group) => {
        if (!("children" in group) || group.kind !== "group" || group.name !== "advanced") return group;
        const kept = group.children.filter(
          (member) => !(member.kind === "property" && member.name === entry.member && entry.pattern.test(member.value))
        );
        if (kept.length !== group.children.length) rules.add(entry.rule);
        return { ...group, children: kept };
      }).filter(
        (group) => !("children" in group && group.kind === "group" && group.name === "advanced" && !group.children.length)
      );
    }
    return { ...node, children };
  });
  return walk(expected, actual);
}
function compareApexlangSource(expected, actual) {
  if (expected === actual) return { equivalent: true, rules: [] };
  try {
    const shapeRules = /* @__PURE__ */ new Set();
    const shape = (nodes) => unquotePlainScalars(
      mergeSplitGroups(inlineSingleLineLiterals(nodes, shapeRules), shapeRules),
      shapeRules
    );
    const left = shape(readStructure(expected)), right = dropServerAssigned(left, shape(readStructure(actual)), shapeRules);
    if (canonical(left) === canonical(right))
      return { equivalent: true, rules: [formattingRule, ...shapeRules] };
    if (canonical(removeQualifiedDefault(left)) === canonical(removeQualifiedDefault(right)))
      return { equivalent: true, rules: [formattingRule, ...shapeRules, defaultRule] };
    const rules = new Set(shapeRules);
    if (canonical(left) !== canonical(removeQualifiedDefault(left)) || canonical(right) !== canonical(removeQualifiedDefault(right)))
      rules.add(defaultRule);
    if (canonical(normalizeExport(removeQualifiedDefault(left), rules)) === canonical(normalizeExport(removeQualifiedDefault(right), rules)))
      return { equivalent: true, rules: [formattingRule, ...rules] };
    const formRules = new Set(rules);
    const normalized = (nodes) => orderComponents(
      orderMembers(
        normalizeExport(normalizeForms(removeQualifiedDefault(nodes), formRules), formRules),
        formRules
      ),
      formRules
    );
    if (canonical(normalized(left)) === canonical(normalized(right)))
      return { equivalent: true, rules: [formattingRule, ...formRules] };
    const assignedRules = new Set(formRules);
    if (canonical(normalized(left)) === canonical(normalized(dropAssignedIdentifiers(left, right, assignedRules))))
      return { equivalent: true, rules: [formattingRule, ...assignedRules] };
    return {
      equivalent: false,
      rules: [],
      reason: "Source differs beyond the qualified formatting/default rules."
    };
  } catch (error) {
    return {
      equivalent: false,
      rules: [],
      reason: error instanceof Error ? error.message : "Source form is unsupported."
    };
  }
}
async function compareApplicationExports(expectedRoot, actualRoot, expectedFiles, actualFiles, allowedFiles) {
  const allowed = new Set(allowedFiles);
  const result = {
    equivalent: true,
    policy: APEXLANG_EQUIVALENCE_POLICY,
    normalizations: [],
    mismatchedFiles: [],
    mismatches: []
  };
  for (const file of [.../* @__PURE__ */ new Set([...Object.keys(expectedFiles), ...Object.keys(actualFiles)])].sort()) {
    if (expectedFiles[file] === actualFiles[file]) continue;
    let reason = "File bytes differ outside the selected APEXlang normalization scope.";
    if (expectedFiles[file] && actualFiles[file] && allowed.has(file) && path.posix.extname(file) === ".apx") {
      const [expected, actual] = await Promise.all([
        readFile(await contained(expectedRoot, file)),
        readFile(await contained(actualRoot, file))
      ]);
      if (hash(expected) !== expectedFiles[file] || hash(actual) !== actualFiles[file])
        reason = "Source changed during readback comparison.";
      else {
        const decoder = new TextDecoder("utf-8", { fatal: true });
        let comparison;
        try {
          comparison = compareApexlangSource(decoder.decode(expected), decoder.decode(actual));
        } catch {
          comparison = { equivalent: false, rules: [], reason: "Source is not valid UTF-8." };
        }
        if (comparison.equivalent) {
          result.normalizations.push({
            file,
            expectedSha256: expectedFiles[file],
            actualSha256: actualFiles[file],
            rules: comparison.rules
          });
          continue;
        }
        reason = comparison.reason ?? reason;
      }
    }
    result.equivalent = false;
    result.mismatchedFiles.push(file);
    result.mismatches.push({ file, reason });
  }
  return result;
}

// packages/core/src/partial-import.ts
var pageDeliverySchema = external_exports.strictObject({
  version: external_exports.literal(1),
  strategy: external_exports.enum(["parallel", "batch"]),
  limit: external_exports.number().int().min(1).max(4),
  reason: external_exports.string().min(1).max(80),
  groups: external_exports.array(external_exports.array(relativePath).min(1).max(1e3)).min(1).max(4)
});
var pageProofSchema = external_exports.strictObject({
  method: external_exports.enum(["native-apexlang-pair", "native-sql-comparison"]),
  pairedSource: external_exports.string().regex(/^[a-f0-9]{64}$/u),
  layout: external_exports.string().regex(/^[a-f0-9]{64}$/u),
  native: external_exports.string().regex(/^[a-f0-9]{64}$/u),
  apexlang: external_exports.string().regex(/^[a-f0-9]{64}$/u),
  pages: external_exports.number().int().positive(),
  captions: external_exports.number().int().nonnegative(),
  gridReferences: external_exports.number().int().nonnegative()
});
var importSelectionSchema = external_exports.strictObject({
  requestedMode: external_exports.enum(["auto", "full", "files"]),
  resolvedMode: external_exports.enum(["full", "files"]),
  files: external_exports.array(relativePath),
  reasons: external_exports.array(external_exports.string()),
  dependencies: external_exports.array(relativePath),
  before: snapshotSchema.nullable(),
  effective: snapshotSchema.nullable(),
  capabilities: external_exports.record(external_exports.string(), external_exports.unknown()),
  pageDelivery: pageDeliverySchema.optional(),
  authorPlan: external_exports.string().regex(/^[a-f0-9]{64}$/u).optional(),
  readbackPolicy: external_exports.enum(APEXLANG_EQUIVALENCE_POLICIES).optional(),
  exportScope: external_exports.enum(["selected", "full"]).optional(),
  /** Why that observation was chosen and from which measurement (export-strategy.ts). */
  observation: external_exports.strictObject({
    strategy: external_exports.enum(["page-exports", "full-export-extraction"]),
    reason: external_exports.string(),
    provenance: external_exports.record(external_exports.string(), external_exports.unknown()),
    pageProof: pageProofSchema.optional()
  }).optional()
});
function importOptions(value = {}) {
  const mode = value.importMode ?? "auto";
  const pageConcurrency = value.pageConcurrency ?? 2;
  if (value.authorPlan !== void 0 && (!/^[a-f0-9]{64}$/u.test(value.authorPlan) || mode !== "auto"))
    throw new Fault(
      "INVALID_INPUT",
      "Use the exact author plan digest without overriding its file selection.",
      2
    );
  if (!Number.isInteger(pageConcurrency) || pageConcurrency < 1 || pageConcurrency > 4)
    throw new Fault("INVALID_INPUT", "Page concurrency must be an integer from 1 to 4.", 2);
  if ((value.files?.length ?? 0) > 1e3)
    throw new Fault("INVALID_INPUT", "Select at most 1000 files in one import.", 2);
  if (!["auto", "full", "files", "none"].includes(mode))
    throw new Fault("INVALID_INPUT", "Unknown import mode.", 2);
  if (mode === "files" !== !!value.files?.length)
    throw new Fault(
      "INVALID_INPUT",
      "files mode requires a nonempty file list; other modes do not accept files.",
      2
    );
  const files = (value.files ?? []).map((file) => {
    if (!relativePath.safeParse(file).success || /[\\*?\[\]]/.test(file) || /^[A-Za-z]:/.test(file) || file.startsWith("-") || path2.posix.normalize(file) !== file || file === ".")
      throw new Fault(
        "IMPORT_FILE_UNSAFE",
        "Use normalized application-relative file paths without globs.",
        2
      );
    return file;
  });
  if (new Set(files).size !== files.length)
    throw new Fault("IMPORT_FILE_UNSAFE", "Duplicate import files are not allowed.", 2);
  if (value.mixedFile !== void 0 && (!value.mixedFile || mode !== "files" || files.length !== 1))
    throw new Fault("INVALID_INPUT", "Mixed deployment requires exactly one explicit file.", 2);
  return {
    importMode: mode,
    pageConcurrency,
    files: files.sort(),
    ...value.mixedFile ? { mixedFile: value.mixedFile } : {},
    ...value.authorPlan ? { authorPlan: value.authorPlan } : {}
  };
}
function supportedFile(file) {
  return /^pages\/p\d{5}[-\w]*\.apx$/.test(file) || /^shared-components\/.+\.apx$/.test(file) && !/(?:^|\/)(?:themes?|templates?|plugins?|plug-ins?|static-files|files|authentications?|authorizations?)(?:[/.]|$)/i.test(
    file
  );
}
function scopedExportFile(file) {
  return /^pages\/p\d{5}[-\w]*\.apx$/.test(file);
}
function pickFiles(files, selected) {
  return Object.fromEntries(selected.filter((file) => files[file]).map((file) => [file, files[file]]));
}
async function overlaySelection(source, exported, files, destination) {
  await privateCopy(source, destination);
  const observed = await inventory(exported);
  for (const file of files) {
    const target = await contained(destination, file);
    if (!observed[file]) await rm(target, { force: true });
    else {
      await mkdir(path2.dirname(target), { recursive: true, mode: 448 });
      await cp(await contained(exported, file), target);
    }
  }
  return destination;
}
function changedFiles(before, after) {
  return [.../* @__PURE__ */ new Set([...Object.keys(before), ...Object.keys(after)])].filter((file) => before[file] !== after[file]).sort();
}
function selectImport(base, local, remote, options) {
  const requested = importOptions(options);
  const localChanges = changedFiles(base, local);
  const remoteChanges = changedFiles(base, remote);
  const selected = requested.importMode === "files" ? requested.files : localChanges;
  for (const file of selected)
    if (!Object.hasOwn(local, file) && requested.importMode === "files")
      throw new Fault("IMPORT_FILE_MISSING", `Selected file is missing: ${file}`, 2);
  const conflicts = localChanges.filter(
    (file) => remoteChanges.includes(file) && local[file] !== remote[file]
  );
  if (conflicts.length)
    throw new Fault(
      "IMPORT_CONFLICT",
      `Local and server changes overlap; reconcile before planning: ${conflicts.join(", ")}`,
      5,
      "blocked",
      { conflicts }
    );
  const reasons = [];
  if (selected.some((file) => !Object.hasOwn(local, file))) reasons.push("deleted-files-require-full-import");
  if (selected.some((file) => !supportedFile(file))) reasons.push("unsupported-component-files");
  const files = selected.filter((file) => local[file] !== remote[file]);
  if (!files.length) reasons.push("no-changed-files");
  const effective = { ...remote };
  for (const file of files) {
    if (local[file]) effective[file] = local[file];
    else delete effective[file];
  }
  return { files, reasons, remoteChanges, effective: Object.fromEntries(Object.entries(effective).sort()) };
}
async function persistSnapshot(ctx, source, directory) {
  const destination = await syncPath(ctx, directory);
  await mkdir(path2.dirname(destination), { recursive: true, mode: 448 });
  await privateCopy(source, destination);
  const files = await inventory(destination);
  return { directory, files, digest: hash(canonical(files)) };
}
async function stageSelection(ctx, before, localRoot, files, expected, directory) {
  const root = await syncPath(ctx, directory);
  await mkdir(path2.dirname(root), { recursive: true, mode: 448 });
  await privateCopy(await syncPath(ctx, before.directory), root);
  for (const file of files) {
    const destination = await contained(root, file);
    await mkdir(path2.dirname(destination), { recursive: true, mode: 448 });
    await cp(await contained(localRoot, file), destination);
  }
  const actual = await inventory(root);
  if (canonical(actual) !== canonical(expected))
    throw new Fault("SOURCE_DRIFT", "Source changed while preparing the selected import.", 5);
  return { directory, files: actual, digest: hash(canonical(actual)) };
}
async function rebaseAfterImport(ctx, runId, reviewedLocal, before, server, selected) {
  await checkSnapshot(ctx, server);
  const localRoot = await syncPath(ctx, ctx.config.application.sourceDir);
  if (canonical(await inventory(localRoot)) !== canonical(reviewedLocal))
    throw new Fault(
      "LOCAL_RECONCILIATION_REQUIRED",
      "Import confirmed; local files changed during execution. Reconcile them before another import.",
      5
    );
  const base = ".apexrest/deployments/" + runId;
  const replacement = await syncPath(ctx, base + "/rebased-source");
  const retained = await syncPath(ctx, base + "/local-before-rebase");
  await privateCopy(localRoot, replacement);
  const remoteOnly = changedFiles(before, server.files).filter(
    (file) => selected.includes(file) || reviewedLocal[file] === before[file]
  );
  for (const file of /* @__PURE__ */ new Set([...remoteOnly, ...selected])) {
    const destination = await contained(replacement, file);
    if (!server.files[file]) await rm(destination, { force: true });
    else {
      await mkdir(path2.dirname(destination), { recursive: true });
      await cp(await contained(await syncPath(ctx, server.directory), file), destination);
    }
  }
  if (canonical(await inventory(localRoot)) !== canonical(reviewedLocal))
    throw new Fault(
      "LOCAL_RECONCILIATION_REQUIRED",
      "Import confirmed; concurrent local edits prevented rebase.",
      5
    );
  await rename(localRoot, retained);
  if (canonical(await inventory(retained)) !== canonical(reviewedLocal)) {
    await rename(retained, localRoot);
    throw new Fault(
      "LOCAL_RECONCILIATION_REQUIRED",
      "Import confirmed; concurrent local edits were preserved.",
      5
    );
  }
  try {
    await rename(replacement, localRoot);
  } catch (error) {
    await rename(retained, localRoot);
    throw error;
  }
}

export {
  APEXLANG_EQUIVALENCE_POLICY,
  APEXLANG_EQUIVALENCE_POLICIES,
  readStructure,
  compareApplicationExports,
  pageProofSchema,
  importSelectionSchema,
  importOptions,
  supportedFile,
  scopedExportFile,
  pickFiles,
  overlaySelection,
  changedFiles,
  selectImport,
  persistSnapshot,
  stageSelection,
  rebaseAfterImport
};
