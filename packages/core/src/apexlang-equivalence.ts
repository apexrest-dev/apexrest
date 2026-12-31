import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { canonical, contained, hash } from './fs.ts';

/**
 * v2 adds the named Oracle 26.2 export forms observed after native imports on 2026-11-25 (split
 * groups, one-line fenced literals, plain quoted scalars, server-assigned report aliases and mapping
 * ids, saved-report display order, slot case, interactive report/process/form defaults). Plans bound
 * to v1 are verified with the same rules; every rule a file needed is recorded with its hashes.
 */
export const APEXLANG_EQUIVALENCE_POLICY = 'apex262-selected-source-v2';
export const APEXLANG_EQUIVALENCE_POLICIES = [
  'apex262-selected-source-v1',
  APEXLANG_EQUIVALENCE_POLICY,
] as const;
const formattingRule = 'structural-whitespace-and-comments';
const defaultRule = 'pageItem.selectList.layout.startNewRow:true-default';
const pageDefaultRule = 'page.security.pageAccessProtection:argumentsMustHaveChecksum-default';
const regionDefaultRule = 'region.layout.startNewRow:true-default';
const chartDefaultRule = 'region.chart.type:bar-default';
const chartEscapeDefaultRule = 'region.chart.security.escapeSpecialChars:true-default';
const validationLanguageRule = 'validation.validation.language:plsql-default';
const validationDisplayRule = 'validation.error.displayLocation:inlineWithFieldAndInNotification-default';
const cursorDefaultRule = 'page.navigation.cursorFocus:doNotFocusCursor-default';
const valueRequiredDefaultRule = 'pageItem.validation.valueRequired:false-default';
const displayOrderRule = 'savedReport.displayColumn.sequence:relative-order';
const slotCaseRule = 'layout.slot:enum-case';
const processPointDefaultRule = 'process.execution.point:processing-default';
const lostUpdateDefaultRule = 'region.form.edit.lostUpdateType:rowValues-default';
const reportLinkDefaultRule = 'region.interactiveReport.link.linkColumn:exclude-default';
const reportPrintDefaultRule = 'region.interactiveReport.page.borderWidth:0.5,borderColor:#666666-default';
const autocompleteDefaultRule = 'page.security.formAutoComplete:false-default';
const paginationDefaultRule = 'region.classicReport.pagination.type:nextAndPreviousLinks-default';
const cardsLayoutDefaultRule = 'region.cards.componentAppearance.layout:grid-default';
const rowCountDefaultRule = 'region.classicReport.reportLayout.numberOfRowsType:staticValue-default';
const calendarTimeDefaultRule = 'region.calendar.settings.showTime:false-default';
const pickerTimeDefaultRule = 'pageItem.datePicker.settings.showTime:false-default';
const hotDefaultRule = 'button.appearance.hot:false-default';
const orderRule = 'explicit-unique-region-and-chart-component-order';
const columnOrderRule = 'explicit-unique-report-column-order';
const facetOrderRule = 'explicit-unique-faceted-search-facet-order';
const memberOrderRule = 'unique-property-and-group-order';
const quotedLiteralRule = 'single-line-literal-quoting';
const invokeDefaultRule = 'invokeApi.parameter.direction:in,dataType:varchar2,ignoreOutput:false-default';
const invokeCaseRule = 'invokeApi.invoke.identifier-case';
const eventDefaultRule = 'dynamicAction.when.items.event:change-default';
const componentOrderRule = 'key-ordered-page-components';
const lovNullDefaultRule = 'pageItem.selectList.lov.displayNullValue:true-default';
const buttonActionDefaultRule = 'button.behavior.action:submitPage-default';
const assignedIdentifierRule = 'process.advanced.executionMappingIdentifier:server-assigned';
const splitGroupRule = 'same-name-sibling-groups-with-disjoint-members';
const plainScalarRule = 'quoted-scalar-with-plain-form';
/** Server-assigned `advanced` members by component, accepted only where the reviewed source has none. */
const SERVER_ASSIGNED: Record<string, { member: string; pattern: RegExp; rule: string }[]> = {
  column: [
    {
      member: 'endUserAlias',
      pattern: /^[A-Z]{1,3}$/u,
      rule: 'column.advanced.endUserAlias:server-assigned',
    },
  ],
  region: [
    {
      member: 'savedReportMappingIdentifier',
      pattern: /^\d+$/u,
      rule: 'region.advanced.savedReportMappingIdentifier:server-assigned',
    },
  ],
};
const singleLineLiteralRule = 'single-line-fenced-literal-as-scalar';
const initFunctionRule = 'componentAdvanced.initJavaScriptFunction:single-line-json-string';
const limit = 8 * 1024 * 1024;

export type ApexlangNode = Node;
type Node =
  | { kind: 'property'; name: string; value: string; literal?: string; indent?: string }
  | { kind: 'literal'; value: string }
  | { kind: 'component' | 'group' | 'map'; name: string; key: string; children: Node[] };

/**
 * This is a deliberately incomplete reader, not a replacement Oracle compiler.
 * Scalar values (including unquoted strings) and fenced code retain their exact
 * bytes. Unknown forms fail closed. The vendor lexer treats an entire property
 * line as a value, so // and /* inside those values must never become comments.
 */
export function readStructure(source: string): Node[] {
  if (Buffer.byteLength(source) > limit) throw new Error('Source exceeds the comparison limit.');
  const lines = source.match(/[^\r\n]*(?:\r\n|\r|\n|$)/g)?.filter(Boolean) ?? [];
  const roots: Node[] = [];
  const stack: Array<Extract<Node, { children: Node[] }>> = [];
  const append = (node: Node) => (stack.at(-1)?.children ?? roots).push(node);
  for (let index = 0; index < lines.length; index++) {
    const raw = lines[index]!;
    const line = raw.replace(/[\r\n]+$/, '');
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('//')) continue;
    if (trimmed.startsWith('/*')) {
      let comment = trimmed;
      while (!comment.includes('*/') && ++index < lines.length) comment += lines[index]!;
      const end = comment.indexOf('*/');
      if (end < 0 || comment.slice(end + 2).trim()) throw new Error('Unsupported comment boundary.');
      continue;
    }
    if (trimmed.startsWith('```')) {
      if (!/^```[A-Za-z0-9_-]*[ \t]*$/.test(trimmed)) throw new Error('Unsupported fenced literal.');
      // Preserve the complete code payload, including its line endings and indentation.
      let literal = line.replace(/^[ \t]*/, '') + raw.slice(line.length);
      let closed = false;
      while (++index < lines.length) {
        const next = lines[index]!;
        if (/^[ \t]*```[ \t]*(?:\r\n|\r|\n)?$/.test(next)) {
          literal += next.replace(/^[ \t]*/, '');
          closed = true;
          break;
        }
        literal += next;
      }
      if (!closed) throw new Error('Unclosed fenced literal.');
      // A fenced payload belongs to the empty-valued property directly before it.
      const siblings = stack.at(-1)?.children ?? roots;
      const owner = siblings.at(-1);
      if (owner?.kind === 'property' && owner.value === '' && owner.literal === undefined) {
        owner.literal = literal;
        owner.indent = /^[ \t]*/.exec(line)![0];
      } else append({ kind: 'literal', value: literal });
      continue;
    }
    const property = /^[ \t]*([A-Za-z][\w]*):[ \t]*(.*)$/.exec(line);
    if (property) {
      const value = property[2]!;
      if (value.includes('```') || value.startsWith('"""') || value.startsWith("'''"))
        throw new Error('Unsupported inline or multiline literal.');
      if (value === '{') {
        const node = { kind: 'map' as const, name: property[1]!, key: '', children: [] };
        append(node);
        stack.push(node);
      } else if (value === '[') {
        // Scalar lists (templateOptions, items, pageItemsToSubmit) keep their item order.
        const items: string[] = [];
        let closed = false;
        while (++index < lines.length) {
          const entry = lines[index]!.trim();
          if (entry === ']') {
            closed = true;
            break;
          }
          if (!entry || /[[\]{}()]$|^```/.test(entry)) throw new Error('Unsupported list entry.');
          items.push(entry);
        }
        if (!closed) throw new Error('Unclosed list.');
        append({ kind: 'property', name: property[1]!, value: '[' + items.join('\n') + ']' });
      } else append({ kind: 'property', name: property[1]!, value });
      continue;
    }
    const component = /^([A-Za-z][\w]*)(?:[ \t]+(.*?))?[ \t]*\([ \t]*$/.exec(trimmed);
    if (component) {
      const node = { kind: 'component' as const, name: component[1]!, key: component[2] ?? '', children: [] };
      append(node);
      stack.push(node);
      continue;
    }
    const group = /^([A-Za-z][\w]*)[ \t]*\{[ \t]*$/.exec(trimmed);
    if (group) {
      const node = { kind: 'group' as const, name: group[1]!, key: '', children: [] };
      append(node);
      stack.push(node);
      continue;
    }
    if (trimmed === ')' || trimmed === '}') {
      const node = stack.pop();
      if (!node || (trimmed === ')') !== (node.kind === 'component'))
        throw new Error('Unbalanced structural boundary.');
      continue;
    }
    throw new Error('Unsupported source form.');
  }
  if (stack.length) throw new Error('Unclosed structural boundary.');
  return roots;
}

/**
 * Oracle 26.2 MMD 26.2.0+3479 componentTypes[5120].properties[105]:
 * default Y, only when the item is VISIBLE and layout.startNewLayout is N/absent.
 * The initial qualification covers native selectList; custom/other types remain
 * byte/structurally strict. Inventory source: oracle/skills commit
 * 03ee10d02273bc4002fd527089e7fbb5884f94c4, page-item.md layout.startNewRow.
 */
function removeQualifiedDefault(nodes: Node[], parent?: Extract<Node, { children: Node[] }>): Node[] {
  return nodes.map((node) => {
    if (!('children' in node)) return node;
    let children = node.children;
    if (
      node.kind === 'component' &&
      node.name === 'pageItem' &&
      parent?.kind === 'component' &&
      parent.name === 'page'
    ) {
      const types = children.filter((child) => child.kind === 'property' && child.name === 'type');
      const layouts = children.filter((child) => child.kind === 'group' && child.name === 'layout');
      if (
        types.length === 1 &&
        types[0]!.kind === 'property' &&
        types[0]!.value === 'selectList' &&
        layouts.length === 1
      ) {
        children = children.map((child) => {
          if (child.kind !== 'group' || child.name !== 'layout') return child;
          const rows = child.children.filter(
            (entry) => entry.kind === 'property' && entry.name === 'startNewRow',
          );
          const layouts = child.children.filter(
            (entry) => entry.kind === 'property' && entry.name === 'startNewLayout',
          );
          if (
            rows.length !== 1 ||
            rows[0]!.kind !== 'property' ||
            rows[0]!.value !== 'true' ||
            layouts.length > 1 ||
            (layouts.length === 1 && (layouts[0]!.kind !== 'property' || layouts[0]!.value !== 'false'))
          )
            return child;
          return { ...child, children: child.children.filter((entry) => entry !== rows[0]) };
        });
      }
    }
    return { ...node, children: removeQualifiedDefault(children, node) };
  });
}

/** Pinned Oracle 26.2 page/region/chart contracts; no code or nondefault value is rewritten. */
function normalizeExport(
  nodes: Node[],
  rules: Set<string>,
  parent?: Extract<Node, { children: Node[] }>,
): Node[] {
  const result = nodes.map((node) => {
    if (!('children' in node)) return node;
    let children = normalizeExport(node.children, rules, node);
    const property = (name: string) =>
      children.filter((entry) => entry.kind === 'property' && entry.name === name);
    const omit = (name: string, value: string, rule: string) => {
      const matches = property(name);
      if (matches.length === 1 && matches[0]!.kind === 'property' && matches[0]!.value === value) {
        children = children.filter((entry) => entry !== matches[0]);
        rules.add(rule);
      }
    };
    // Defaults pinned by the Oracle 26.2 reference (page.md: cursorFocus NO_FIRST_ITEM,
    // formAutoComplete OFF; region.md classic report pagination NEXT_PREVIOUS_LINKS)
    // and confirmed by native page exports that omit them.
    if (node.kind === 'group' && node.name === 'security' && parent?.name === 'page') {
      omit('pageAccessProtection', 'argumentsMustHaveChecksum', pageDefaultRule);
      omit('formAutoComplete', 'false', autocompleteDefaultRule);
    }
    // A saved report's shown columns: Oracle renumbers their sequences densely (1, 2, 3) and lists
    // them by key; only their relative order is the reviewed meaning (unique numeric sequences).
    if (node.kind === 'component' && node.name === 'savedReport') {
      const shown = children.filter((entry) => entry.kind === 'component' && entry.name === 'displayColumn');
      const sequenceOf = (entry: Node) => {
        if (!('children' in entry)) return undefined;
        const value = entry.children.filter(
          (child) => child.kind === 'property' && child.name === 'sequence',
        );
        return value.length === 1 && value[0]!.kind === 'property' && /^\d+$/u.test(value[0]!.value)
          ? Number(value[0]!.value)
          : undefined;
      };
      const sequences = shown.map(sequenceOf);
      const keys = shown.map((entry) => ('key' in entry ? entry.key : ''));
      if (
        shown.length > 1 &&
        sequences.every((value) => value !== undefined) &&
        new Set(sequences).size === sequences.length &&
        new Set(keys).size === keys.length
      ) {
        const rank = [...sequences].sort((a, b) => a! - b!);
        const ranked = shown.map((entry, index) =>
          'children' in entry
            ? {
                ...entry,
                children: entry.children.map((child) =>
                  child.kind === 'property' && child.name === 'sequence'
                    ? { ...child, value: String(rank.indexOf(sequences[index]!) + 1) }
                    : child,
                ),
              }
            : entry,
        );
        const sorted = [...ranked].sort((a, b) =>
          ('key' in a ? a.key : '').localeCompare('key' in b ? b.key : ''),
        );
        if (canonical(sorted) !== canonical(shown)) rules.add(displayOrderRule);
        let index = 0;
        children = children.map((entry) => (shown.includes(entry) ? sorted[index++]! : entry));
      }
    }
    // A slot is an enumeration identifier: the generator's NEXT and Oracle's export next are one slot.
    if (node.kind === 'group' && node.name === 'layout')
      children = children.map((entry) => {
        if (entry.kind !== 'property' || entry.name !== 'slot' || !/^[A-Za-z]+$/u.test(entry.value))
          return entry;
        if (entry.value !== entry.value.toLowerCase() && entry.value === entry.value.toUpperCase()) {
          rules.add(slotCaseRule);
          return { ...entry, value: entry.value.toLowerCase() };
        }
        return entry;
      });
    // Interactive report defaults Oracle omits (or adds to a new report): no row link, and the
    // print attributes' border (region.md link.linkColumn EXCLUDE; print border 0.5 #666666).
    const reportRegion =
      parent?.kind === 'component' &&
      parent.name === 'region' &&
      parent.children.some(
        (entry) => entry.kind === 'property' && entry.name === 'type' && entry.value === 'interactiveReport',
      );
    if (node.kind === 'group' && node.name === 'link' && reportRegion)
      omit('linkColumn', 'exclude', reportLinkDefaultRule);
    if (node.kind === 'group' && node.name === 'page' && reportRegion) {
      omit('borderWidth', '0.5', reportPrintDefaultRule);
      omit('borderColor', '#666666', reportPrintDefaultRule);
    }
    // A process runs at Processing unless set (process.md execution.point AFTER_SUBMIT); a form
    // region detects lost updates by row values unless set (region.md edit.lostUpdateType).
    if (
      node.kind === 'group' &&
      node.name === 'execution' &&
      parent?.kind === 'component' &&
      parent.name === 'process'
    )
      omit('point', 'processing', processPointDefaultRule);
    if (
      node.kind === 'group' &&
      node.name === 'edit' &&
      parent?.kind === 'component' &&
      parent.name === 'region' &&
      parent.children.some(
        (entry) => entry.kind === 'property' && entry.name === 'type' && entry.value === 'form',
      )
    )
      omit('lostUpdateType', 'rowValues', lostUpdateDefaultRule);
    // Value Required is off unless set (page-item.md validation.valueRequired, default N).
    if (
      node.kind === 'group' &&
      node.name === 'validation' &&
      parent?.kind === 'component' &&
      parent.name === 'pageItem'
    )
      omit('valueRequired', 'false', valueRequiredDefaultRule);
    if (node.kind === 'group' && node.name === 'navigation' && parent?.name === 'page')
      omit('cursorFocus', 'doNotFocusCursor', cursorDefaultRule);
    if (
      node.kind === 'group' &&
      node.name === 'pagination' &&
      parent?.kind === 'component' &&
      parent.name === 'region' &&
      parent.children.some(
        (entry) => entry.kind === 'property' && entry.name === 'type' && entry.value === 'classicReport',
      )
    )
      omit('type', 'nextAndPreviousLinks', paginationDefaultRule);
    if (
      node.kind === 'group' &&
      node.name === 'layout' &&
      parent?.kind === 'component' &&
      parent.name === 'region'
    ) {
      const starts = property('startNewLayout');
      if (
        !starts.length ||
        (starts.length === 1 && starts[0]!.kind === 'property' && starts[0]!.value === 'false')
      )
        omit('startNewRow', 'true', regionDefaultRule);
    }
    if (
      node.kind === 'group' &&
      node.name === 'chart' &&
      parent?.kind === 'component' &&
      parent.name === 'region' &&
      parent.children.some(
        (entry) => entry.kind === 'property' && entry.name === 'type' && entry.value === 'chart',
      )
    )
      omit('type', 'bar', chartDefaultRule);
    // Page validations (local DEV 26.2 readbacks, 2026-11-28): a PL/SQL validation omits its
    // default `language: plsql`, and the error group omits the default display location.
    if (node.kind === 'group' && parent?.kind === 'component' && parent.name === 'validation') {
      if (
        node.name === 'validation' &&
        children.some((entry) => entry.kind === 'property' && entry.name.startsWith('plsql'))
      )
        omit('language', 'plsql', validationLanguageRule);
      if (node.name === 'error')
        omit('displayLocation', 'inlineWithFieldAndInNotification', validationDisplayRule);
    }
    // Oracle 26.2.0 native readback omits GRID, STATIC and false in these specific groups.
    // The exported grid count and row count must remain explicit. APEX metadata reports
    // show_time=N on both native controls and BUTTON_IS_HOT=No on the plain action.
    if (node.kind === 'group' && parent?.kind === 'component') {
      const types = parent.children.filter((c) => c.kind === 'property' && c.name === 'type');
      const type = types.length === 1 && types[0]!.kind === 'property' ? types[0]!.value : undefined;
      const single = (key: string, pattern: RegExp) => {
        const values = property(key);
        return values.length === 1 && values[0]!.kind === 'property' && pattern.test(values[0]!.value);
      };
      if (
        parent.name === 'region' &&
        type === 'cards' &&
        node.name === 'componentAppearance' &&
        single('gridColumns', /^[2-5]$/u)
      )
        omit('layout', 'grid', cardsLayoutDefaultRule);
      if (
        parent.name === 'region' &&
        type === 'classicReport' &&
        node.name === 'reportLayout' &&
        single('numberOfRows', /^[1-9]\d*$/u) &&
        !property('item').length
      )
        omit('numberOfRowsType', 'staticValue', rowCountDefaultRule);
      if (
        parent.name === 'region' &&
        type === 'calendar' &&
        node.name === 'settings' &&
        single('startDateColumn', /^[A-Za-z][A-Za-z0-9_$#]*$/u) &&
        !property('timeFormat').length
      )
        omit('showTime', 'false', calendarTimeDefaultRule);
      if (
        parent.name === 'button' &&
        node.name === 'appearance' &&
        single('buttonTemplate', /^@\/[A-Za-z0-9_-]+$/u)
      )
        omit('hot', 'false', hotDefaultRule);
    }
    // Duplicate fields/keys are not an equivalence proof, even for an omitted default.
    const identities = node.children
      .filter((entry) => entry.kind !== 'literal')
      .map(
        (entry) =>
          entry.kind + ':' + ('name' in entry ? entry.name : '') + ':' + ('key' in entry ? entry.key : ''),
      );
    if (new Set(identities).size !== identities.length) throw new Error('Duplicate structural identity.');
    if (
      node.kind === 'component' &&
      node.name === 'pageItem' &&
      property('type').some((c) => c.kind === 'property' && c.value === 'datePicker')
    ) {
      children = children.filter((group) => {
        if (group.kind !== 'group' || group.name !== 'settings' || group.children.length !== 1) return true;
        const only = group.children[0]!;
        if (only.kind !== 'property' || only.name !== 'showTime' || only.value !== 'false') return true;
        rules.add(pickerTimeDefaultRule);
        return false;
      });
    }
    // Oracle 26.2 chart.md declares escapeSpecialChars=Y. The 26.2.1 export
    // omits the entire group when this is its only property, while the
    // dictionary reports ESCAPE_ON_HTTP_OUTPUT=Yes. Keep every other guard.
    if (
      node.kind === 'component' &&
      node.name === 'region' &&
      property('type').some((entry) => entry.kind === 'property' && entry.value === 'chart')
    ) {
      children = children.filter((entry) => {
        if (entry.kind !== 'group' || entry.name !== 'security' || entry.children.length !== 1) return true;
        const only = entry.children[0]!;
        if (only.kind !== 'property' || only.name !== 'escapeSpecialChars' || only.value !== 'true')
          return true;
        rules.add(chartEscapeDefaultRule);
        return false;
      });
    }
    // Oracle 26.2.1 can export search and checkbox facets by key. Both contracts
    // require layout.sequence. Preserve all values and reject mixed child families.
    const facetedSearch =
      node.kind === 'component' &&
      node.name === 'region' &&
      parent?.kind === 'component' &&
      parent.name === 'page' &&
      property('type').some((entry) => entry.kind === 'property' && entry.value === 'facetedSearch') &&
      children.every(
        (entry) =>
          entry.kind !== 'component' ||
          (entry.name === 'facet' &&
            /^[A-Z][A-Z0-9_]*$/.test(entry.key) &&
            entry.children.some(
              (child) =>
                child.kind === 'property' &&
                child.name === 'type' &&
                (child.value === 'search' || child.value === 'checkboxGroup'),
            )),
      );
    const sortable = children.filter(
      (entry) =>
        entry.kind === 'component' &&
        (facetedSearch ||
          (node.name === 'page' && entry.name === 'region') ||
          (node.name === 'region' &&
            node.children.some(
              (child) => child.kind === 'property' && child.name === 'type' && child.value === 'chart',
            ) &&
            ['axis', 'series'].includes(entry.name)) ||
          (node.name === 'region' &&
            node.children.some(
              (child) =>
                child.kind === 'property' &&
                child.name === 'type' &&
                (child.value === 'classicReport' || child.value === 'interactiveReport'),
            ) &&
            entry.name === 'column')),
    );
    if (sortable.length > 1) {
      const sequence = (entry: Node) => {
        if (!('children' in entry)) return undefined;
        if (entry.name === 'axis') return entry.key === 'x' || entry.key === 'y' ? entry.key : undefined;
        const group = entry.children.find(
          (child) =>
            child.kind === 'group' && child.name === (entry.name === 'series' ? 'execution' : 'layout'),
        );
        const value =
          group && 'children' in group
            ? group.children.find((child) => child.kind === 'property' && child.name === 'sequence')
            : undefined;
        // Noncanonical spellings such as 010 can alias another facet's sequence.
        const numeric = facetedSearch ? /^[1-9]\d{0,14}$/ : /^\d+$/;
        return value?.kind === 'property' && numeric.test(value.value)
          ? entry.name + ':' + value.value
          : undefined;
      };
      const sequences = sortable.map(sequence);
      if (sequences.every(Boolean) && new Set(sequences).size === sequences.length) {
        const sorted = [...sortable].sort(
          (left, right) =>
            ('name' in left ? left.name : '').localeCompare('name' in right ? right.name : '') ||
            ('key' in left ? left.key : '').localeCompare('key' in right ? right.key : ''),
        );
        let index = 0;
        children = children.map((entry) => (sortable.includes(entry) ? sorted[index++]! : entry));
        if (facetedSearch) {
          if (sorted.some((entry, i) => entry !== sortable[i])) rules.add(facetOrderRule);
        } else {
          rules.add(
            sortable.some((entry) => 'name' in entry && entry.name === 'column')
              ? columnOrderRule
              : orderRule,
          );
        }
      }
    }
    return { ...node, children };
  });
  return result.filter(
    (node) =>
      !(
        'children' in node &&
        !node.children.length &&
        node.kind === 'group' &&
        ((parent?.name === 'page' && ['security', 'navigation'].includes(node.name)) ||
          (parent?.name === 'region' &&
            ['chart', 'layout', 'pagination', 'link', 'page'].includes(node.name)) ||
          (parent?.name === 'pageItem' && node.name === 'validation'))
      ),
  );
}

const identifier = /^[A-Za-z][A-Za-z0-9_$#]*$/;

/**
 * Forms observed in real Oracle APEX 26.2.0 APEXlang exports of authored pages
 * (local DEV readbacks, 2026-10-15): single-line fenced code is exported as a
 * JSON-quoted scalar, invokeApi parameter defaults and empty parameter groups are
 * elided, invoke identifiers are upper-cased, and an items-selection dynamic
 * action omits its default change event. Exports of hand-written pages (local DEV
 * backups, 2026-11-15) also omit a select list's `lov.displayNullValue: true` and a
 * button's `behavior.action: submitPage`. Nothing else is rewritten.
 */
function normalizeForms(
  nodes: Node[],
  rules: Set<string>,
  parent?: Extract<Node, { children: Node[] }>,
): Node[] {
  const result: Node[] = [];
  for (const node of nodes) {
    if (node.kind === 'property') {
      if (node.literal !== undefined) {
        const lines = node.literal.split(/\r\n|\r|\n/);
        // [fence, content, fence, ''] — exactly one content line without a trailing fence on it.
        const content = lines.length === 4 && lines[3] === '' ? lines[1]! : undefined;
        if (content !== undefined && content.startsWith(node.indent ?? '') && lines[2] === '```') {
          result.push({
            kind: 'property',
            name: node.name,
            value: JSON.stringify(content.slice((node.indent ?? '').length)),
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
          if (typeof decoded === 'string' && JSON.stringify(decoded) !== node.value) {
            result.push({ ...node, value: JSON.stringify(decoded) });
            continue;
          }
        } catch {
          // Not JSON: keep the exact scalar.
        }
      }
      if (
        parent?.kind === 'group' &&
        parent.name === 'invoke' &&
        ['package', 'procedureOrFunction'].includes(node.name) &&
        identifier.test(node.value)
      ) {
        if (node.value !== node.value.toUpperCase()) rules.add(invokeCaseRule);
        result.push({ ...node, value: node.value.toUpperCase() });
        continue;
      }
      result.push(node);
      continue;
    }
    if (!('children' in node)) {
      result.push(node);
      continue;
    }
    let children = normalizeForms(node.children, rules, node);
    const scalar = (name: string) => {
      const matches = children.filter((entry) => entry.kind === 'property' && entry.name === name);
      return matches.length === 1 && matches[0]!.kind === 'property' ? matches[0]! : undefined;
    };
    if (
      node.kind === 'group' &&
      node.name === 'parameter' &&
      parent?.kind === 'component' &&
      parent.name === 'parameter'
    ) {
      for (const [name, value] of [
        ['direction', 'in'],
        ['dataType', 'varchar2'],
        ['ignoreOutput', 'false'],
      ] as const) {
        const entry = scalar(name);
        if (entry?.kind === 'property' && entry.value === value) {
          children = children.filter((child) => child !== entry);
          rules.add(invokeDefaultRule);
        }
      }
      if (!children.length) {
        rules.add(invokeDefaultRule);
        continue;
      }
    }
    if (
      node.kind === 'group' &&
      node.name === 'when' &&
      parent?.kind === 'component' &&
      parent.name === 'dynamicAction'
    ) {
      const event = scalar('event'),
        selection = scalar('selectionType');
      if (
        event?.kind === 'property' &&
        event.value === 'change' &&
        selection?.kind === 'property' &&
        selection.value === 'items'
      ) {
        children = children.filter((child) => child !== event);
        rules.add(eventDefaultRule);
      }
    }
    if (
      node.kind === 'group' &&
      node.name === 'lov' &&
      parent?.kind === 'component' &&
      parent.name === 'pageItem' &&
      parent.children.some(
        (entry) => entry.kind === 'property' && entry.name === 'type' && entry.value === 'selectList',
      )
    ) {
      const entry = scalar('displayNullValue');
      if (entry?.kind === 'property' && entry.value === 'true') {
        children = children.filter((child) => child !== entry);
        rules.add(lovNullDefaultRule);
      }
    }
    if (
      node.kind === 'group' &&
      node.name === 'behavior' &&
      parent?.kind === 'component' &&
      parent.name === 'button'
    ) {
      const entry = scalar('action');
      if (entry?.kind === 'property' && entry.value === 'submitPage') {
        children = children.filter((child) => child !== entry);
        rules.add(buttonActionDefaultRule);
        if (!children.length) continue;
      }
    }
    result.push({ ...node, children });
  }
  return result;
}

/**
 * Oracle assigns `advanced.executionMappingIdentifier` to a page process imported without one
 * and exports it (local DEV backups, 2026-11-15). Only that case is accepted: the identifier is
 * removed from an exported process when the reviewed process with the same key has none. An
 * identifier the reviewed source states must still match exactly.
 */
function dropAssignedIdentifiers(expected: Node[], actual: Node[], rules: Set<string>): Node[] {
  const group = (node: Node | undefined, name: string) =>
    node && 'children' in node
      ? node.children.filter((child) => child.kind === 'group' && child.name === name)
      : [];
  const identifier = (process: Node) =>
    group(process, 'advanced').flatMap((advanced) =>
      'children' in advanced
        ? advanced.children.filter(
            (child) => child.kind === 'property' && child.name === 'executionMappingIdentifier',
          )
        : [],
    );
  return actual.map((page) => {
    if (!('children' in page) || page.kind !== 'component' || page.name !== 'page') return page;
    const reviewedPages = expected.filter(
      (node) =>
        'children' in node && node.kind === 'component' && node.name === 'page' && node.key === page.key,
    );
    if (reviewedPages.length !== 1) return page;
    const reviewedPage = reviewedPages[0] as Extract<Node, { children: Node[] }>;
    return {
      ...page,
      children: page.children.map((process) => {
        if (!('children' in process) || process.kind !== 'component' || process.name !== 'process')
          return process;
        const reviewed = reviewedPage.children.filter(
          (node) =>
            'children' in node &&
            node.kind === 'component' &&
            node.name === 'process' &&
            node.key === process.key,
        );
        const assigned = identifier(process);
        if (
          reviewed.length !== 1 ||
          identifier(reviewed[0]!).length ||
          assigned.length !== 1 ||
          assigned[0]!.kind !== 'property' ||
          !/^\d+$/.test(assigned[0]!.value)
        )
          return process;
        rules.add(assignedIdentifierRule);
        return {
          ...process,
          children: process.children
            .map((child) =>
              'children' in child && child.kind === 'group' && child.name === 'advanced'
                ? { ...child, children: child.children.filter((entry) => entry !== assigned[0]) }
                : child,
            )
            .filter(
              (child) =>
                !(
                  'children' in child &&
                  child.kind === 'group' &&
                  child.name === 'advanced' &&
                  !child.children.length
                ),
            ),
        };
      }),
    };
  });
}

/**
 * Oracle 26.2 exports page items, buttons, dynamic actions, validations,
 * processes, process parameters and dynamic-action steps ordered by key. Their
 * runtime order comes from explicit sequence properties, so file order is
 * ignored only when every sibling has a unique key and an explicit sequence.
 */
const sequencedComponents: Record<string, Record<string, [string, string]>> = {
  page: {
    region: ['layout', 'sequence'],
    pageItem: ['layout', 'sequence'],
    button: ['layout', 'sequence'],
    dynamicAction: ['execution', 'sequence'],
    validation: ['execution', 'sequence'],
    process: ['execution', 'sequence'],
    computation: ['execution', 'sequence'],
    branch: ['execution', 'sequence'],
  },
  process: { parameter: ['advanced', 'displaySequence'] },
  dynamicAction: { action: ['execution', 'sequence'] },
};
const componentKey = (node: Node) =>
  ('name' in node ? node.name : '') + ':' + ('key' in node ? node.key : '');
function orderComponents(nodes: Node[], rules: Set<string>): Node[] {
  return nodes.map((node) => {
    if (!('children' in node)) return node;
    let children = orderComponents(node.children, rules);
    const allowed = node.kind === 'component' ? sequencedComponents[node.name] : undefined;
    const components = children.filter((child) => child.kind === 'component');
    if (allowed && components.length > 1) {
      const qualified = components.every((child) => {
        if (child.kind !== 'component' || !allowed[child.name]) return false;
        const [groupName, propertyName] = allowed[child.name]!;
        const group = child.children.find((entry) => entry.kind === 'group' && entry.name === groupName);
        return (
          !!group &&
          'children' in group &&
          group.children.some(
            (entry) => entry.kind === 'property' && entry.name === propertyName && /^\d+$/.test(entry.value),
          )
        );
      });
      const keys = components.map(componentKey);
      if (qualified && new Set(keys).size === keys.length) {
        const sorted = [...components].sort((left, right) =>
          componentKey(left).localeCompare(componentKey(right)),
        );
        if (sorted.some((child, index) => child !== components[index])) rules.add(componentOrderRule);
        let index = 0;
        children = children.map((child) => (child.kind === 'component' ? sorted[index++]! : child));
      }
    }
    return { ...node, children };
  });
}

/** Properties, groups and maps are keyed by unique name; only components keep sequence rules. */
function orderMembers(nodes: Node[], rules: Set<string>): Node[] {
  return nodes.map((node) => {
    if (!('children' in node)) return node;
    let children = orderMembers(node.children, rules);
    if (!children.some((child) => child.kind === 'literal')) {
      const members = children.filter((child) => child.kind !== 'component');
      const names = members.map((child) => child.kind + ':' + ('name' in child ? child.name : ''));
      if (new Set(names).size === names.length) {
        const sorted = [...members].sort((left, right) =>
          (left.kind + ':' + ('name' in left ? left.name : '')).localeCompare(
            right.kind + ':' + ('name' in right ? right.name : ''),
          ),
        );
        if (sorted.some((child, index) => child !== members[index])) rules.add(memberOrderRule);
        children = [...sorted, ...children.filter((child) => child.kind === 'component')];
      }
    }
    return { ...node, children };
  });
}

/**
 * Oracle's own export can split one group into same-name siblings (an interactive report's two
 * `advanced { }` groups). Siblings merge into the first one only when their members are disjoint,
 * so a duplicate property still fails the identity check.
 */
function mergeSplitGroups(nodes: Node[], rules: Set<string>): Node[] {
  return nodes.map((node) => {
    if (!('children' in node)) return node;
    const children = mergeSplitGroups(node.children, rules);
    const merged: Node[] = [];
    const first = new Map<string, Extract<Node, { children: Node[] }>>();
    for (const child of children) {
      if (child.kind !== 'group') {
        merged.push(child);
        continue;
      }
      const earlier = first.get(child.name);
      const members = (group: Extract<Node, { children: Node[] }>) =>
        group.children.map((entry) => entry.kind + ':' + ('name' in entry ? entry.name : ''));
      if (
        earlier &&
        !earlier.children.some((entry) => entry.kind === 'literal') &&
        !child.children.some((entry) => entry.kind === 'literal') &&
        !members(child).some((member) => members(earlier).includes(member))
      ) {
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

/**
 * Oracle exports a one-line query or code as a scalar (`sqlQuery: select ...`); a fenced literal
 * whose payload is exactly one line is that scalar. Multi-line payloads keep their exact bytes.
 */
function inlineSingleLineLiterals(nodes: Node[], rules: Set<string>, group?: string): Node[] {
  return nodes.map((node) => {
    // This property contains JavaScript, even though its name ends in
    // "Function". Oracle can export a one-line body as a JSON string.
    // Decode the exported scalar only, never a quote inside a fenced body.
    const initializer =
      group === 'componentAdvanced' && node.kind === 'property' && node.name === 'initJavaScriptFunction';
    if (initializer && node.literal === undefined && node.value.startsWith('"')) {
      const code: unknown = JSON.parse(node.value);
      if (typeof code === 'string' && /^function\s*\(/u.test(code) && !/[\r\n]/u.test(code)) {
        rules.add(initFunctionRule);
        return { ...node, value: code };
      }
    }
    if (node.kind === 'property' && node.literal !== undefined) {
      const lines = node.literal.split(/\r\n|\r|\n/u);
      if (initializer && lines[0] !== '```javascript-browser')
        throw new Error('Unexpected JavaScript fence.');
      if (lines.at(-1) === '') lines.pop();
      // The opening and closing fences enclose exactly one payload line.
      const body = lines.slice(1, -1);
      // Only the fence's own indentation is layout; every other byte of the payload is kept.
      const fenceIndent = node.indent ?? '';
      if (
        lines.length === 3 &&
        /^```[ \t]*$/u.test(lines[2]!) &&
        body[0]!.startsWith(fenceIndent) &&
        body[0]!.slice(fenceIndent.length).trim() !== '' &&
        !/^[ \t]/u.test(body[0]!.slice(fenceIndent.length))
      ) {
        rules.add(singleLineLiteralRule);
        return { kind: 'property', name: node.name, value: body[0]!.slice(fenceIndent.length) };
      }
      return node;
    }
    if (!('children' in node)) return node;
    return {
      ...node,
      children: inlineSingleLineLiterals(node.children, rules, node.kind === 'group' ? node.name : undefined),
    };
  });
}

/**
 * A quoted scalar whose text could be written without quotes (`"Customers"`, `"#ID#"`) is that
 * unquoted scalar, which is how Oracle exports it. Values that need quotes (leading spaces, true,
 * false, @references, brackets, fences, comments) keep their exact form.
 */
function unquotePlainScalars(
  nodes: Node[],
  rules: Set<string>,
  parent?: Extract<Node, { children: Node[] }>,
): Node[] {
  return nodes.map((node) => {
    // Quotes make a database object name case-sensitive: never unquote one.
    const identifierValued =
      parent?.name === 'invoke' ||
      /package|procedure|function|table|owner|schema|view/iu.test(node.kind === 'property' ? node.name : '');
    if (
      node.kind === 'property' &&
      node.literal === undefined &&
      !identifierValued &&
      /^".*"$/u.test(node.value)
    ) {
      try {
        const decoded = JSON.parse(node.value) as unknown;
        if (
          typeof decoded === 'string' &&
          decoded !== '' &&
          decoded === decoded.trim() &&
          !/[\r\n]/u.test(decoded) &&
          !['true', 'false', '{', '['].includes(decoded) &&
          !/^["@\\[{]|^```|^\/\/|^\/\*/u.test(decoded)
        ) {
          rules.add(plainScalarRule);
          return { ...node, value: decoded };
        }
      } catch {
        // Not a JSON string: keep the exact scalar.
      }
      return node;
    }
    if (!('children' in node)) return node;
    return { ...node, children: unquotePlainScalars(node.children, rules, node) };
  });
}

/**
 * Drops server-assigned `advanced` members (SERVER_ASSIGNED) from the actual export where the
 * matching reviewed component (same path of kind, name and key) declares no such member.
 */
function dropServerAssigned(expected: Node[], actual: Node[], rules: Set<string>): Node[] {
  const twin = (siblings: Node[], node: Extract<Node, { children: Node[] }>) => {
    const found = siblings.filter(
      (entry) =>
        'children' in entry && entry.kind === node.kind && entry.name === node.name && entry.key === node.key,
    );
    return found.length === 1 ? (found[0] as Extract<Node, { children: Node[] }>) : undefined;
  };
  const walk = (reviewed: Node[], nodes: Node[]): Node[] =>
    nodes.map((node) => {
      if (!('children' in node)) return node;
      const match = twin(reviewed, node);
      if (!match) return node;
      let children = walk(match.children, node.children);
      const assigned = node.kind === 'component' ? SERVER_ASSIGNED[node.name] : undefined;
      for (const entry of assigned ?? []) {
        const declared = match.children.some(
          (group) =>
            'children' in group &&
            group.kind === 'group' &&
            group.name === 'advanced' &&
            group.children.some((member) => member.kind === 'property' && member.name === entry.member),
        );
        if (declared) continue;
        children = children
          .map((group) => {
            if (!('children' in group) || group.kind !== 'group' || group.name !== 'advanced') return group;
            const kept = group.children.filter(
              (member) =>
                !(
                  member.kind === 'property' &&
                  member.name === entry.member &&
                  entry.pattern.test(member.value)
                ),
            );
            if (kept.length !== group.children.length) rules.add(entry.rule);
            return { ...group, children: kept };
          })
          .filter(
            (group) =>
              !(
                'children' in group &&
                group.kind === 'group' &&
                group.name === 'advanced' &&
                !group.children.length
              ),
          );
      }
      return { ...node, children };
    });
  return walk(expected, actual);
}

export interface SourceEquivalence {
  equivalent: boolean;
  rules: string[];
  reason?: string;
}

export function compareApexlangSource(expected: string, actual: string): SourceEquivalence {
  if (expected === actual) return { equivalent: true, rules: [] };
  try {
    const shapeRules = new Set<string>();
    const shape = (nodes: Node[]) =>
      unquotePlainScalars(
        mergeSplitGroups(inlineSingleLineLiterals(nodes, shapeRules), shapeRules),
        shapeRules,
      );
    const left = shape(readStructure(expected)),
      right = dropServerAssigned(left, shape(readStructure(actual)), shapeRules);
    if (canonical(left) === canonical(right))
      return { equivalent: true, rules: [formattingRule, ...shapeRules] };
    if (canonical(removeQualifiedDefault(left)) === canonical(removeQualifiedDefault(right)))
      return { equivalent: true, rules: [formattingRule, ...shapeRules, defaultRule] };
    const rules = new Set<string>(shapeRules);
    if (
      canonical(left) !== canonical(removeQualifiedDefault(left)) ||
      canonical(right) !== canonical(removeQualifiedDefault(right))
    )
      rules.add(defaultRule);
    if (
      canonical(normalizeExport(removeQualifiedDefault(left), rules)) ===
      canonical(normalizeExport(removeQualifiedDefault(right), rules))
    )
      return { equivalent: true, rules: [formattingRule, ...rules] };
    const formRules = new Set(rules);
    const normalized = (nodes: Node[]) =>
      orderComponents(
        orderMembers(
          normalizeExport(normalizeForms(removeQualifiedDefault(nodes), formRules), formRules),
          formRules,
        ),
        formRules,
      );
    if (canonical(normalized(left)) === canonical(normalized(right)))
      return { equivalent: true, rules: [formattingRule, ...formRules] };
    const assignedRules = new Set(formRules);
    if (
      canonical(normalized(left)) ===
      canonical(normalized(dropAssignedIdentifiers(left, right, assignedRules)))
    )
      return { equivalent: true, rules: [formattingRule, ...assignedRules] };
    return {
      equivalent: false,
      rules: [],
      reason: 'Source differs beyond the qualified formatting/default rules.',
    };
  } catch (error) {
    return {
      equivalent: false,
      rules: [],
      reason: error instanceof Error ? error.message : 'Source form is unsupported.',
    };
  }
}

export interface ExportComparison {
  equivalent: boolean;
  policy: typeof APEXLANG_EQUIVALENCE_POLICY;
  normalizations: Array<{ file: string; expectedSha256: string; actualSha256: string; rules: string[] }>;
  mismatchedFiles: string[];
  mismatches: Array<{ file: string; reason: string }>;
}

/** Only explicitly selected .apx files may use the narrow equivalence policy. */
export async function compareApplicationExports(
  expectedRoot: string,
  actualRoot: string,
  expectedFiles: Record<string, string>,
  actualFiles: Record<string, string>,
  allowedFiles: readonly string[],
): Promise<ExportComparison> {
  const allowed = new Set(allowedFiles);
  const result: ExportComparison = {
    equivalent: true,
    policy: APEXLANG_EQUIVALENCE_POLICY,
    normalizations: [],
    mismatchedFiles: [],
    mismatches: [],
  };
  for (const file of [...new Set([...Object.keys(expectedFiles), ...Object.keys(actualFiles)])].sort()) {
    if (expectedFiles[file] === actualFiles[file]) continue;
    let reason = 'File bytes differ outside the selected APEXlang normalization scope.';
    if (
      expectedFiles[file] &&
      actualFiles[file] &&
      allowed.has(file) &&
      path.posix.extname(file) === '.apx'
    ) {
      const [expected, actual] = await Promise.all([
        readFile(await contained(expectedRoot, file)),
        readFile(await contained(actualRoot, file)),
      ]);
      if (hash(expected) !== expectedFiles[file] || hash(actual) !== actualFiles[file])
        reason = 'Source changed during readback comparison.';
      else {
        const decoder = new TextDecoder('utf-8', { fatal: true });
        let comparison: SourceEquivalence;
        try {
          comparison = compareApexlangSource(decoder.decode(expected), decoder.decode(actual));
        } catch {
          comparison = { equivalent: false, rules: [], reason: 'Source is not valid UTF-8.' };
        }
        if (comparison.equivalent) {
          result.normalizations.push({
            file,
            expectedSha256: expectedFiles[file]!,
            actualSha256: actualFiles[file]!,
            rules: comparison.rules,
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
