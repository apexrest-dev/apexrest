// Public, synthetic tasks. Ground truth stays local and is never part of a Jev request.
import type { Component, Setting } from '../../packages/core/src/jev/catalog.ts';
import type { ScaffoldPage } from '../../packages/core/src/scaffold-spec.ts';

export interface Scenario {
  id: number;
  title: string;
  request: string;
  component: Component;
  settings: Record<string, Setting>;
  edit: string;
  updated: Record<string, Setting>;
  target: string;
}

export const cases: Scenario[] = [
  {
    id: 11,
    title: 'Regional revenue',
    request: 'Порівняй виручку філій за регіонами вертикальними стовпчиками.',
    component: 'chart',
    settings: { chartType: 'bar' },
    edit: 'Заміни стовпчики на суцільну кругову діаграму без отвору.',
    updated: { chartType: 'pie' },
    target: 'region:values',
  },
  {
    id: 12,
    title: 'Weekly orders',
    request: 'Plot the orders for each week as points connected by a single line.',
    component: 'chart',
    settings: { chartType: 'line' },
    edit: 'Use vertical bars instead of a line.',
    updated: { chartType: 'bar' },
    target: 'region:values',
  },
  {
    id: 13,
    title: 'Channel mix',
    request: 'Покажи частки каналів продажу як кільце з отвором у центрі.',
    component: 'chart',
    settings: { chartType: 'donut' },
    edit: 'Замість кільця покажи стовпчики за каналами.',
    updated: { chartType: 'bar' },
    target: 'region:values',
  },
  {
    id: 14,
    title: 'Inventory',
    request: 'Build a product gallery with three cards side by side in every row.',
    component: 'cards',
    settings: { gridColumns: 3 },
    edit: 'Fit two cards on each row for more space.',
    updated: { gridColumns: 2 },
    target: 'region:values',
  },
  {
    id: 15,
    title: 'Shipments',
    request:
      'Зроби просту статичну таблицю відправлень без пошуку й фільтрів. Показуй по 5 рядків на сторінці.',
    component: 'classicReport',
    settings: { rowsPerPage: 5 },
    edit: 'Зміни кількість рядків на сторінці на 10.',
    updated: { rowsPerPage: 10 },
    target: 'region:values',
  },
  {
    id: 16,
    title: 'Subscriptions',
    request:
      'Let me search, sort and filter a read-only table using the Actions menu. Show 10 records per page.',
    component: 'interactiveReport',
    settings: { rowsPerPage: 10 },
    edit: 'Reduce the page size to 5 records.',
    updated: { rowsPerPage: 5 },
    target: 'region:values',
  },
  {
    id: 17,
    title: 'Team schedule',
    request: 'Виведи зустрічі на місячному календарі з годинами та хвилинами початку.',
    component: 'calendar',
    settings: { showTime: true },
    edit: 'Приховай години, залиш тільки дати для подій на цілий день.',
    updated: { showTime: false },
    target: 'region:events',
  },
  {
    id: 18,
    title: 'Notes',
    request: 'Give me one multiline notes field six lines tall.',
    component: 'textarea',
    settings: { height: 6 },
    edit: 'Make it 10 lines high. Keep the existing width.',
    updated: { height: 10 },
    target: 'item:P18_NOTES',
  },
  {
    id: 19,
    title: 'Delivery',
    request: 'Мені потрібне поле вибору дати доставки, включно з часом до хвилин.',
    component: 'datePicker',
    settings: { showTime: true },
    edit: 'Залиш вибір дати без часу.',
    updated: { showTime: false },
    target: 'item:P19_DELIVERY',
  },
  {
    id: 20,
    title: 'Order summary',
    request: 'Make Continue a prominent primary action button.',
    component: 'button',
    settings: { hot: true },
    edit: 'Give Continue secondary styling with no emphasis.',
    updated: { hot: false },
    target: 'button:continue',
  },
];
const products = [
  'Notebook',
  'Pencil',
  'Camera',
  'Backpack',
  'Lamp',
  'Charger',
  'Folder',
  'Mug',
  'Mouse',
  'Desk',
  'Clock',
  'Stand',
];
const names = [
  ['North', 'East', 'South', 'West'],
  ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5', 'Week 6'],
  ['Direct', 'Retail', 'Online', 'Partners'],
  products.slice(0, 6),
  products,
  products,
];
const amounts = [35, 21, 56, 42, 37, 83, 22, 17, 28, 30, 46, 53];
export const views = ['chart', 'cards', 'classicReport', 'interactiveReport'] as const;
export function seedPage({ id, title: name }: Scenario): ScaffoldPage {
  if (id <= 16) {
    const labels = names[id - 11]!;
    const sql = labels
      .map((v, i) => `select '${v}' label, ${amounts[i]} amount from dual`)
      .join(' union all ');
    return {
      id,
      name,
      regions: [
        {
          id: 'values',
          name,
          type: 'classicReport',
          sql,
          columns: [
            {
              name: 'LABEL',
              heading: ['Region', 'Period', 'Channel', 'Product', 'Item', 'Plan'][id - 11]!,
              dataType: 'varchar2',
            },
            {
              name: 'AMOUNT',
              heading: ['Revenue', 'Orders', 'Sales', 'On hand', 'Units', 'Count'][id - 11]!,
              dataType: 'number',
            },
          ],
        },
      ],
    };
  }
  if (id === 17)
    return {
      id,
      name,
      regions: [
        {
          id: 'events',
          name,
          type: 'calendar',
          displayColumn: 'TITLE',
          startDateColumn: 'STARTED',
          sql: [
            "select 'Planning' title, trunc(sysdate,'MM') + 6 + 9/24 started from dual",
            "select 'Review', trunc(sysdate,'MM') + 14 + 14/24 from dual",
            "select 'Launch', trunc(sysdate,'MM') + 21 + 11/24 from dual",
          ].join(' union all '),
        },
      ],
    };
  const page: ScaffoldPage = { id, name, regions: [{ id: 'detail', name, type: 'staticContent' }] };
  if (id === 18)
    page.items = [
      {
        name: 'P18_NOTES',
        type: 'textarea',
        region: 'detail',
        label: 'Notes',
        defaultValue: 'Confirm quantities before sending.',
      },
    ];
  if (id === 19)
    page.items = [{ name: 'P19_DELIVERY', type: 'datePicker', region: 'detail', label: 'Delivery' }];
  if (id === 20)
    page.buttons = [{ id: 'continue', region: 'detail', label: 'Continue', target: { page: 11 } }];
  return page;
}

export function targetFor(c: Scenario, editing = false) {
  return {
    page: c.id,
    target: c.target,
    request: editing ? c.edit : c.request,
    ...(!editing && c.id <= 16 ? { allow: views } : {}),
  };
}

export function grade(settings: Record<string, Setting>, actual?: unknown) {
  if (!actual || typeof actual !== 'object' || Object.keys(actual).length !== Object.keys(settings).length)
    return false;
  return Object.entries(settings).every(([key, v]) => (actual as Record<string, unknown>)[key] === v);
}

// Give the offline baseline the correct implementation without charging for human/LLM repairs.
// The 3.1 scaffold lacks five kinds of display overrides. The equal-output control uses the
// current renderer for BOTH arms, with the same independent expected display settings.
export function expectedPage(c: Scenario, legacy = false, editing = false): ScaffoldPage {
  const page = seedPage(c);
  const first = page.regions[0]!;
  const settings = editing ? c.updated : c.settings;
  if (c.component === 'chart' && first.type === 'classicReport') {
    page.regions[0] = {
      id: 'values',
      name: c.title,
      type: 'chart',
      chartType: settings.chartType as 'bar' | 'line' | 'donut' | 'pie',
      series: [
        { name: first.columns[1]!.heading, sql: first.sql, labelColumn: 'LABEL', valueColumn: 'AMOUNT' },
      ],
    };
  } else if (c.component === 'cards' && first.type === 'classicReport') {
    page.regions[0] = {
      id: 'values',
      name: c.title,
      type: 'cards',
      sql: first.sql,
      titleColumn: 'LABEL',
      bodyColumn: 'AMOUNT',
      ...(!legacy ? settings : {}),
    };
  } else if (
    (c.component === 'classicReport' || c.component === 'interactiveReport') &&
    first.type === 'classicReport'
  ) {
    first.type = c.component;
    if (!legacy) Object.assign(first, settings);
  } else if (c.component === 'calendar') Object.assign(first, settings);
  else if (c.component === 'button' && !legacy) Object.assign(page.buttons![0]!, settings);
  else if (c.component === 'datePicker' || (c.component === 'textarea' && !legacy))
    Object.assign(page.items![0]!, settings);
  return page;
}
