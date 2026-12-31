import { Fault } from '../result.ts';

// Public labels and closed scaffold controls. No project names, data sources, page text or code.
const regions = {
  chart: 'A plot for trends, comparisons or proportions. Includes axes, bars, lines, pie and ring charts.',
  cards: 'Repeated visual tiles or record cards with a title and body, often in a grid.',
  interactiveReport: 'Read-only data table with a search field, advanced filters or Actions toolbar.',
  classicReport:
    'A plain table without a search field or Actions toolbar. May have sortable headings, row counts and a Next page link.',
  interactiveGrid: 'Spreadsheet-like data grid for editing multiple rows in place.',
  calendar: 'Events on a month, week or day schedule.',
  facetedSearch: 'A panel of facets narrowing a results region, often with checkbox counts.',
  map: 'Geographic markers or areas on a map.',
  form: 'A record detail form with fields for one row, not a single input.',
  staticContent: 'A static message or article without data rows.',
  tree: 'Expandable hierarchy of nodes.',
};
const items = {
  selectList: 'A dropdown for choosing a single option.',
  datePicker: 'A date or date and time entry control with a calendar popup.',
  numberField: 'A single numeric input.',
  textField: 'A single-line text input.',
  textarea: 'A multiline free-text field for notes.',
  displayOnly: 'An item displaying one value without input.',
  switch: 'A binary on/off toggle.',
  checkboxGroup: 'One or more selections from checkboxes.',
  radioGroup: 'One selection from visible radio buttons.',
};
export const components = { ...regions, ...items, button: 'A standalone command button for an action.' };
export type Component = keyof typeof components;
export const componentKeys = Object.keys(components) as Component[];

export function contractId(component: Component) {
  const name = component.replace(/[A-Z]/gu, (c) => '-' + c.toLowerCase());
  const kind = Object.hasOwn(regions, component) ? 'region' : 'page-item';
  return (
    'oracle:26.2:inventory/app/page/' +
    (component === 'button' ? 'button/button' : `${kind}/plugin-variants/${name}/${name}`)
  );
}

export function asComponent(value: string): Component {
  const key = componentKeys.find((k) => k === value || contractId(k) === value);
  if (!key)
    throw new Fault('INVALID_INPUT', 'Choose a supported Jev UI component or its 26.2 contract ID.', 2);
  return key;
}

export type Choice = Record<string, string>;
export type Setting = string | boolean | number;
export type Adjustment =
  { operation: 'add' | 'subtract'; amount: number } | { operation: 'double' | 'halve' };
type Parameter = {
  property: string;
  ask: string;
  observe?: string;
  numeric?: { unit: string; min: number; max: number };
  options: Choice;
  value: (choice: string) => Setting;
};
function numberOptions(
  property: string,
  ask: string,
  values: number[],
  unit: string,
  min: number,
  max: number,
): Parameter {
  return {
    property,
    ask,
    numeric: { unit, min, max },
    options: Object.fromEntries(values.map((n) => ['n' + n, `${n} ${unit}`])),
    value: (key) => Number(key.slice(1)),
  };
}
const integerWords = [
  ['one', 'один', 'одна', 'одну', 'одне'],
  ['two', 'два', 'дві'],
  ['three', 'три'],
  ['four', 'чотири'],
  ['five', "п'ять", 'п’ять'],
  ['six', 'шість'],
  ['seven', 'сім'],
  ['eight', 'вісім'],
  ['nine', "дев'ять", 'дев’ять'],
  ['ten', 'десять'],
];
function integers(request: string) {
  const literals = request.match(/(?<![\d.,-])\b[1-9]\d{0,2}\b(?![.,]\d)/gu) ?? [];
  return [...new Set(literals.map(Number))].slice(0, 8);
}
function amountsIn(input: string) {
  const words = new Set(input.match(/[\p{L}'’]+/gu));
  const amounts = new Set(integers(input));
  integerWords.forEach((variants, i) => {
    if (variants.some((s) => words.has(s))) amounts.add(i + 1);
  });
  return [...amounts].slice(0, 8);
}
/** The provider can choose an operation without seeing any local values. In
 * particular a screenshot never supplies the starting size for arithmetic. */
export function adjustmentsFor(parameter: Parameter, request?: string) {
  const options = new Map<string, { label: string; change: Adjustment }>();
  if (!parameter.numeric || !request) return options;
  const input = request.toLowerCase();
  const dimension =
    parameter.property === 'height' ? 'line count' : parameter.property === 'width' ? 'width' : undefined;
  if (/\b(?:double|twice|halve|half)\b|[ву]двічі|подво|половин|вдвое|у два рази|в два рази/u.test(input)) {
    options.set('double', {
      label: 'Double the ' + (dimension ?? 'existing value') + ' (multiply it by two).',
      change: { operation: 'double' },
    });
    options.set('halve', {
      label: 'Halve the ' + (dimension ?? 'existing value') + ' (divide it by two).',
      change: { operation: 'halve' },
    });
  }
  if (
    !/\b(?:add|subtract|remove|more|fewer|less|wider|narrower|taller|shorter|increase|reduce|decrease|extend|shrink)\b|дода[тй]|приб[еі]р|збільш|зменш|більше|менше|ширш|вужч|вищ[ае]|нижч/u.test(
      input,
    )
  )
    return options;
  for (const amount of amountsIn(input).slice(0, 4)) {
    if (amount > parameter.numeric.max - parameter.numeric.min) continue;
    options.set('add' + amount, {
      label: 'Increase the ' + (dimension ?? 'current value') + ' by ' + amount + '.',
      change: { operation: 'add', amount },
    });
    options.set('subtract' + amount, {
      label: 'Decrease the ' + (dimension ?? 'current value') + ' by ' + amount + '.',
      change: { operation: 'subtract', amount },
    });
  }
  return options;
}

export function adjustedValue(component: Component, property: string, previous: unknown, change: Adjustment) {
  const range = parameters[component]?.find((p) => p.property === property)?.numeric;
  if (
    !range ||
    typeof previous !== 'number' ||
    !Number.isInteger(previous) ||
    previous < range.min ||
    previous > range.max
  )
    return undefined;
  const next =
    change.operation === 'add'
      ? previous + change.amount
      : change.operation === 'subtract'
        ? previous - change.amount
        : change.operation === 'double'
          ? previous * 2
          : previous / 2;
  return Number.isInteger(next) && next >= range.min && next <= range.max ? next : undefined;
}

/** Allow an exact requested integer in addition to the presets. Jev still chooses from a closed
 * list. Do not copy raw user fragments into the generated source or the visual evidence options. */
export function optionsFor(
  parameter: Parameter,
  request?: string,
  relative = adjustmentsFor(parameter, request),
): Choice {
  if (!parameter.numeric || !request) return parameter.options;
  const { min, max, unit } = parameter.numeric;
  const choices: Choice = {};
  for (const n of relative.size ? amountsIn(request.toLowerCase()) : integers(request)) {
    if (n >= min && n <= max) choices['n' + n] = n + ' ' + unit;
  }
  // Avoid splitting a relative instruction between the operation and a plausible
  // total inferred from pixels. Still allow explicit totals for other dimensions.
  if (relative.size) return choices;
  // Even when the old number appears in the screenshot, a new explicit count is the only
  // eligible override for a one-dimensional setting. The separate keep option is always present.
  return Object.keys(choices).length && !['height', 'width'].includes(parameter.property)
    ? choices
    : { ...parameter.options, ...choices };
}
const time: Parameter = {
  property: 'showTime',
  ask: 'Does the requested date or schedule include hours and minutes, or only a date?',
  observe:
    'Inspect the date field or event calendar. A tiny clock over a calendar icon, time selectors or event hours indicate time support. A plain calendar icon or an all-day schedule without times indicates date only.',
  options: { timed: 'Show clock times as well as dates.', dateOnly: 'Dates only or all-day events.' },
  value: (key) => key === 'timed',
};
const width = numberOptions(
  'width',
  'Width of the input in characters.',
  [10, 20, 30, 40, 60, 80],
  'characters wide',
  5,
  120,
);
const rows = numberOptions(
  'rowsPerPage',
  'How many records to display on each page? This is not a column count.',
  [5, 10, 15, 20, 25, 50, 100],
  'rows per page',
  1,
  100,
);
export const parameters: Partial<Record<Component, Parameter[]>> = {
  chart: [
    {
      property: 'chartType',
      ask: 'Choose the requested or most appropriate chart shape.',
      options: {
        bar: 'Bars or columns comparing distinct categories',
        line: 'A line connecting successive points over time',
        pie: 'Full disk divided into slices',
        donut: 'Ring, donut with a central hole',
      },
      value: (k) => k,
    },
  ],
  cards: [
    numberOptions(
      'gridColumns',
      'How many cards side by side in one row on desktop?',
      [2, 3, 4, 5],
      'columns',
      2,
      5,
    ),
  ],
  interactiveReport: [rows],
  classicReport: [rows],
  calendar: [time],
  datePicker: [time],
  textarea: [
    numberOptions(
      'height',
      'Number of visible lines for this multiline input.',
      [3, 4, 5, 6, 8, 10, 12, 15, 20],
      'lines tall',
      2,
      20,
    ),
    width,
  ],
  numberField: [width],
  textField: [width],
  button: [
    {
      property: 'hot',
      ask: 'Should this be a prominent primary button or an ordinary secondary action?',
      observe:
        'Does the action button have a strong accent fill (primary) or neutral gray, plain or outline styling (secondary)? Ignore the label.',
      options: { primary: 'Emphasized, primary or hot button', secondary: 'Plain or secondary button' },
      value: (k) => k === 'primary',
    },
  ],
  map: [
    numberOptions(
      'mapHeight',
      'Height of the map in pixels.',
      [300, 420, 500, 600, 720],
      'pixels tall',
      200,
      900,
    ),
  ],
  facetedSearch: [
    {
      property: 'facetType',
      ask: 'How should the categorical facet narrow the results?',
      options: {
        checkboxGroup: 'Allow multiple selected filter values',
        radioGroup: 'Allow exactly one selected filter value',
      },
      value: (k) => k,
    },
  ],
};
export function controlsFor(keys: Component[]) {
  return new Map(keys.flatMap((k) => (parameters[k] ?? []).map((p) => [p.property, p] as const)));
}

export const issueActions = {
  keep: 'Keep the current layout. No clear visual defect.',
  crowded: 'Reduce the number of columns or visible rows. Keep readable labels and spacing.',
  clipped: 'Give truncated fields and labels more width or height. Check the narrow viewport again.',
  empty: 'Check the source data and filters before changing the component.',
  contrast: 'Increase text contrast against the background and recheck focus visibility.',
  error: 'Resolve the visible runtime error before making a visual adjustment.',
};
export const issues: Choice = {
  keep: 'No obvious visual issue. Whitespace alone is not a defect.',
  crowded: 'Content is crowded or overlaps.',
  clipped: 'Text, controls or labels are cut off.',
  empty:
    'A report or collection explicitly shows a no-results message. An empty field or a single button is normal.',
  contrast: 'Essential text has weak contrast or is hard to read.',
  error: 'A runtime error or failure is visible.',
};
