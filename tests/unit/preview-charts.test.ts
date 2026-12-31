import test from 'node:test';
import assert from 'node:assert/strict';
import { checkApplication, PreviewServer } from '../../packages/core/src/preview/server.ts';
import {
  formatTick,
  formatValue,
  niceScale,
} from '../../packages/core/src/preview/extensions/charts/format.ts';
import { initialDate } from '../../packages/core/src/preview/extensions/charts/calendar.ts';
import { CHARTS_CSS } from '../../packages/core/src/preview/extensions/charts/client.ts';
import { workspace } from '../fixtures/preview.ts';
import { loadApplication } from '../../packages/core/src/preview/apexlang.ts';
import { localGaps } from '../../packages/core/src/preview/gaps.ts';
import { previewCheck } from '../../packages/core/src/preview/service.ts';

const sql = (query: string) => `
            source {
                type: sqlQuery
                sqlQuery:
                    \`\`\`sql
                    ${query}
                    \`\`\`
            }`;

const chart = (id: string, sequence: number, body: string) => `
    region ${id} (
        name: ${id}
        type: chart
        layout {
            sequence: ${sequence}
            slot: body
        }
${body}
    )`;

const FILES: Record<string, string> = {
  '.apex-local/02-viz.sql': `create table sales (quarter varchar2(5), region varchar2(10), amount number, cost number);
insert into sales values ('Q1', 'North', 100, 60);
insert into sales values ('Q1', 'South', 80, 50);
insert into sales values ('Q2', 'North', 150, 70);
insert into sales values ('Q2', 'South', 90, 40);
create table events (id integer primary key, title varchar2(50), start_date date, end_date date, css varchar2(30));
insert into events (title, start_date, end_date, css) values ('Kickoff', '2026-03-03 09:00:00', '2026-03-03 10:00:00', 'apex-cal-green');
insert into events (title, start_date, end_date, css) values ('Offsite', '2026-03-10', '2026-03-11', null);
insert into events (title, start_date, end_date, css) values ('Retro', '2026-04-20', null, null);
create table offices (id integer primary key, city varchar2(30), lon number, lat number);
insert into offices (city, lon, lat) values ('Austin', -97.7, 30.3);
insert into offices (city, lon, lat) values ('Reading', -0.97, 51.45);
`,
  'pages/p00003-charts.apx': `page 3 (
    name: Charts
    alias: CHARTS
${chart(
  'stacked',
  10,
  `        chartAppearance {
            stack: true
        }
        series s (
            name: Sales
${sql('select quarter, region, amount from sales order by quarter')}
            columnMapping {
                label: QUARTER
                value: AMOUNT
                seriesName: REGION
            }
            label {
                show: true
            }
            link {
                type: redirectThisApp
                target: {
                    page: 1
                    items: {
                        P1_TITLE: &QUARTER.
                    }
                }
            }
        )
        axis y (
            name: y
            title: Revenue
            value {
                max: 300
            }
        )`,
)}
${chart(
  'donut',
  20,
  `        chart {
            type: donut
        }
        overview {
            show: true
        }
        series s (
            name: Regions
${sql('select region, sum(amount) amount from sales group by region')}
            columnMapping {
                label: REGION
                value: AMOUNT
            }
        )`,
)}
${chart(
  'trend',
  30,
  `        chart {
            type: line
        }
        series s (
            name: Amount
${sql('select quarter, sum(amount) amount from sales group by quarter order by 1')}
            columnMapping {
                label: QUARTER
                value: AMOUNT
            }
        )`,
)}
${chart(
  'meter',
  40,
  `        chart {
            type: statusMeterGauge
        }
        series s (
            name: Utilization
${sql('select region, sum(cost) cost, 200 mx from sales group by region')}
            columnMapping {
                label: REGION
                value: COST
                maxValue: MX
            }
        )`,
)}
${chart(
  'spread',
  50,
  `        chart {
            type: bubble
        }
        series s (
            name: Spread
${sql('select region, cost, amount, amount - cost profit from sales')}
            columnMapping {
                label: REGION
                x: COST
                y: AMOUNT
                z: PROFIT
            }
        )`,
)}
)
`,
  'pages/p00004-calendar.apx': `page 4 (
    name: Events
    alias: EVENTS
    region events (
        name: Events
        type: calendar
${sql('select id, title, start_date, end_date, css from events')}
        layout {
            sequence: 10
            slot: body
        }
        settings {
            displayColumn: TITLE
            startDateColumn: START_DATE
            endDateColumn: END_DATE
            pkColumn: ID
            cssClass: CSS
            additionalCalendarViews: list
            viewEditLink: {
                page: 1
                items: {
                    P1_TITLE: &ID.
                }
            }
        }
    )
)
`,
  'pages/p00005-map.apx': `page 5 (
    name: Offices
    alias: OFFICES
    region offices (
        name: Offices
        type: map
        layout {
            sequence: 10
            slot: body
        }
        layer cities (
            name: Cities
            layerType: points
            source {
                tableName: OFFICES
            }
            columnMapping {
                geometryColumnDataType: longitudeLatitude
                longitudeColumn: LON
                latitudeColumn: LAT
            }
            tooltip {
                column: CITY
            }
        )
    )
    region empty-map (
        name: Nowhere
        type: map
        layout {
            sequence: 20
            slot: body
        }
    )
    region sdo-map (
        name: Oracle geometry
        type: map
        source {
            location: localDatabase
            type: sqlQuery
            sqlQuery:
                \`\`\`sql
                select 'Berlin' title, '{"SDO_GTYPE":2001,"SDO_SRID":4326,"SDO_POINT":{"X":13.4,"Y":52.5,"Z":null},"SDO_ELEM_INFO":null,"SDO_ORDINATES":null}' geometry from dual
                union all
                select 'Area', '{"SDO_GTYPE":2003,"SDO_POINT":null,"SDO_ELEM_INFO":[1,1003,3],"SDO_ORDINATES":[10,50,12,52]}' from dual
                \`\`\`
        }
        layout {
            sequence: 30
            slot: body
        }
        layer places (
            name: Places
            source {
                location: regionSource
            }
            columnMapping {
                geometryColumn: GEOMETRY
            }
            tooltip {
                advancedFormatting: true
                htmlExpression: "&TITLE!HTML."
            }
        )
    )
)
`,
};

test('chart value formatting and axis scales follow JET conventions', () => {
  assert.deepEqual(niceScale(0, 87), { min: 0, max: 100, step: 20 });
  assert.equal(formatTick(150_000, {}, 50_000), '150K');
  assert.equal(formatValue(1234.5, { format: 'currency', currency: 'USD', decimalPlaces: 0 }), '$1,235');
  assert.equal(formatValue(0.256, { format: 'percent', decimalPlaces: 0 }), '26%');
  assert.equal(formatValue(2_500_000, { scaling: 'auto' }), '2.5M');
  assert.equal(
    initialDate([{ title: 'x', start: '2026-03-03', allDay: true }], new Date(2026, 0, 15)),
    '2026-03-03',
  );
});

test('chart regions render SVG for stacked bars, donut, line, gauge and bubble', async (t) => {
  const { app, assets } = await workspace(t, FILES);
  const server = new PreviewServer({ sourceDir: app, assetsDir: assets, database: ':memory:' });
  await server.start();
  t.after(() => server.stop());
  const html = await (await fetch(`${server.url}/r/demo/charts`)).text();
  const region = (id: string) => {
    const start = html.indexOf(`id="${id}_jet"`);
    assert.ok(start > 0, `chart ${id} rendered`);
    return html.slice(start, html.indexOf('</svg>', start));
  };

  const stacked = region('stacked');
  assert.match(stacked, /data-chart-type="bar"/);
  assert.equal((stacked.match(/class="ajc-bar"/g) ?? []).length, 4);
  assert.match(stacked, /class="ajc-legend-item" data-series="North"/);
  assert.match(stacked, /class="ajc-axis-title"[^>]*>Revenue</);
  assert.match(stacked, />300</, 'axis max honored');
  assert.match(stacked, /href="\/r\/demo\/home\?p1_title=Q1"/);
  assert.match(stacked, /data-tip="Series\tNorth\nGroup\tQ1\nValue\t100"/);
  assert.match(stacked, /class="ajc-value"[^>]*>150</);

  const donut = region('donut');
  assert.equal((donut.match(/class="ajc-slice"/g) ?? []).length, 2);
  assert.match(donut, /class="ajc-center-value"[^>]*>420</);

  const trend = region('trend');
  assert.match(trend, /class="ajc-line" d="M[\d.]+ [\d.]+L/);
  const config = JSON.parse(/apexLocal\.init\((\{[\s\S]*?\})\);/u.exec(html)![1]!) as {
    regions: { id: string; kind: string }[];
  };
  assert.ok(
    config.regions.some((entry) => entry.id === 'trend' && entry.kind === 'chart'),
    'unfiltered charts support apex.region(...).refresh()',
  );

  const meter = region('meter');
  assert.match(meter, /class="ajc-gauge-track"/);
  assert.match(meter, /class="ajc-gauge-text"[^>]*>130</);

  const spread = region('spread');
  assert.equal((spread.match(/class="ajc-bubble"/g) ?? []).length, 4);

  // The browser asks for a redraw at its measured width.
  const redraw = await (
    await fetch(`${server.url}/r/demo/__apex/x/chart?page=3&region=stacked&width=900`)
  ).text();
  assert.match(redraw, /^<svg[^>]+viewBox="0 0 900 400"/);
  assert.equal((await fetch(`${server.url}/r/demo/__apex/x/chart?page=3&region=nope`)).status, 404);
});

test('chart Ajax refresh submits items from every series and retains them for width redraws', async (t) => {
  const { app, assets } = await workspace(t, {
    ...FILES,
    'pages/p00003-charts.apx': `page 3 (
    name: Charts
    alias: CHARTS
    pageItem P3_REGION (
        type: textField
        default {
            type: static
            staticValue: North
        }
    )
    pageItem P3_MIN_COST (
        type: numberField
    )
    pageItem P3_OTHER (
        type: textField
    )
${chart(
  'filtered',
  10,
  `        advanced {
            htmlDomId: filtered_chart
        }
        chart {
            type: bar
        }
        series amount (
            name: Amount
            source {
                type: sqlQuery
                pageItemsToSubmit: p3_region, P3_REGION
                sqlQuery: select quarter, region, amount from sales where region = :P3_REGION
            }
            columnMapping {
                label: QUARTER
                value: AMOUNT
                seriesName: REGION
            }
        )
        series cost (
            name: Cost
            source {
                type: sqlQuery
                pageItemsToSubmit: [
                    P3_REGION
                    P3_MIN_COST
                ]
                sqlQuery: select quarter, region, cost from sales where region = :P3_REGION and cost >= nvl(:P3_MIN_COST, 0)
            }
            columnMapping {
                label: QUARTER
                value: COST
                seriesName: REGION
            }
        )`,
)}
)
`,
  });
  const server = new PreviewServer({ sourceDir: app, assetsDir: assets, database: ':memory:' });
  await server.start();
  t.after(() => server.stop());
  const first = await fetch(`${server.url}/r/demo/charts`);
  const cookie = first.headers.get('set-cookie')!.split(';')[0]!;
  const html = await first.text();
  const config = JSON.parse(/apexLocal\.init\((\{[\s\S]*?\})\);/u.exec(html)![1]!) as {
    regionItems: Record<string, string[]>;
  };
  assert.deepEqual(config.regionItems.filtered_chart, ['P3_REGION', 'P3_MIN_COST']);
  assert.deepEqual(config.regionItems.filtered, config.regionItems.filtered_chart);
  assert.match(html, /data-series="North"/u);
  const refresh = await fetch(`${server.url}/r/demo/__apex/region?page=3&region=filtered_chart`, {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ items: { P3_REGION: 'South', P3_MIN_COST: '45', P3_OTHER: 'ignored' } }),
  });
  assert.equal(refresh.status, 200);
  const updated = await refresh.text();
  assert.match(updated, /data-series="South"/u);
  assert.doesNotMatch(updated, /data-series="North"/u);
  assert.equal((updated.match(/class="ajc-bar"/gu) ?? []).length, 3);
  assert.match(updated, /Value\t50/u);
  assert.doesNotMatch(updated, /Value\t40/u);
  const redraw = await fetch(`${server.url}/r/demo/__apex/x/chart?page=3&region=filtered&width=900`, {
    headers: { cookie },
  });
  assert.match(await redraw.text(), /data-series="South"/u, 'width redraw retains the selected series');
  const next = await fetch(
    `${server.url}/r/demo/__apex/x/chart?page=3&region=filtered&width=600&items=${encodeURIComponent(JSON.stringify({ P3_REGION: 'North', P3_MIN_COST: '0' }))}`,
    { headers: { cookie } },
  );
  assert.match(await next.text(), /data-series="North"/u, 'width redraw accepts declared series items');
  assert.doesNotMatch(
    await (await fetch(`${server.url}/r/demo/charts`, { headers: { cookie } })).text(),
    /value="ignored"/u,
    'refresh does not accept undeclared items',
  );
});

test('calendar regions feed FullCalendar from SQL and maps draw offline', async (t) => {
  const { app, assets } = await workspace(t, FILES);
  const server = new PreviewServer({ sourceDir: app, assetsDir: assets, database: ':memory:' });
  await server.start();
  t.after(() => server.stop());

  const page = await (await fetch(`${server.url}/r/demo/events`)).text();
  const config = JSON.parse(
    /data-calendar="([^"]+)"/.exec(page)![1]!.replaceAll('&quot;', '"').replaceAll('&#x27;', "'"),
  ) as { initialDate: string; list: boolean; navigation: boolean; count: number };
  assert.equal(config.list, true);
  assert.equal(config.navigation, false);
  assert.equal(config.count, 3);
  assert.match(config.initialDate, /^2026-0[34]/);

  const feed = (await (
    await fetch(
      `${server.url}/r/demo/__apex/x/calendar?page=4&region=events&start=2026-03-01T00:00:00&end=2026-04-01T00:00:00`,
    )
  ).json()) as {
    title: string;
    start: string;
    end?: string;
    allDay: boolean;
    className?: string;
    url?: string;
  }[];
  assert.deepEqual(
    feed.map((event) => [event.title, event.start, event.end, event.allDay]),
    [
      ['Kickoff', '2026-03-03T09:00:00', '2026-03-03T10:00:00', false],
      ['Offsite', '2026-03-10', '2026-03-12', true],
    ],
  );
  assert.equal(feed[0]!.className, 'apex-cal-green');
  assert.equal(feed[0]!.url, '/r/demo/home?p1_title=1');

  const map = await (await fetch(`${server.url}/r/demo/offices`)).text();
  assert.match(map, /Offline map preview/);
  // Two longitude/latitude points and one SDO_GEOMETRY point; the SDO rectangle is a shape.
  assert.equal((map.match(/class="apex-local-map-point"/g) ?? []).length, 3);
  assert.equal((map.match(/class="apex-local-map-shape"/g) ?? []).length, 1);
  assert.match(map, /data-tip="Cities\tAustin"/);
  assert.match(map, /data-tip="Places\tBerlin"/);
  assert.doesNotMatch(map, /TITLE!HTML/);
  assert.match(map, /No mappable rows \(the map has no layers\)/);

  const result = checkApplication({ sourceDir: app, assetsDir: assets });
  assert.deepEqual(
    result.pages.filter((entry) => entry.error),
    [],
  );
  assert.ok(
    result.diagnostics.some((entry) =>
      /Chart donut \(donut\) is drawn by the local SVG renderer/.test(entry.message),
    ),
  );
  assert.ok(result.diagnostics.some((entry) => /overview\.show not simulated/.test(entry.message)));
  assert.ok(result.diagnostics.some((entry) => /Map offices is drawn offline/.test(entry.message)));
});

test('chart ink follows the theme: unchanged in light styles, theme text tokens in dark styles', () => {
  // Muted text, axes, grid lines and gauge tracks derive from one token resolved by color-scheme
  // (Vita - Dark declares color-scheme: dark) instead of a fixed near-black.
  assert.match(
    CHARTS_CSS,
    /--ajc-ink:light-dark\(#161513,var\(--ut-component-text-default-color,var\(--ut-body-text-color,#fff\)\)\)/,
  );
  const rules = CHARTS_CSS.slice(0, CHARTS_CSS.indexOf('.apex-local-calendar{'));
  assert.doesNotMatch(rules, /rgba\(22,21,19,/);
  // Light output is preserved: 70% of #161513 over transparent is the former rgba(22,21,19,.7).
  assert.match(
    rules,
    /\.ajc-svg \.ajc-tick,\.ajc-svg \.ajc-legend-text\{fill:color-mix\(in srgb,var\(--ajc-ink\) 70%,transparent\)\}/,
  );
  assert.match(rules, /\.ajc-gauge-track\{fill:color-mix\(in srgb,var\(--ajc-ink\) 8%,transparent\)\}/);
  assert.match(rules, /\.ajc-svg text\{[^}]*fill:var\(--ut-body-text-color,#161513\)\}/);
});

test('chart initialization JavaScript is reported as not applied: warning, visible note and notAppliedLocally', async (t) => {
  const page = `page 85 (
    name: Trend JS
    alias: TREND-JS
${chart(
  'trendjs',
  10,
  `        chart {
            type: line
        }
        componentAdvanced {
            initJavaScriptFunction:
                \`\`\`javascript-browser
                function (options) { options.xAxis = { tickLabel: { converter: null } }; return options; }
                \`\`\`
        }
        series s (
            name: Amount
${sql('select quarter, sum(amount) amount from sales group by quarter order by 1')}
            columnMapping {
                label: QUARTER
                value: AMOUNT
            }
        )`,
)}
${chart(
  'trendadv',
  20,
  `        chart {
            type: line
        }
        advanced {
            initJavaScriptFunction:
                \`\`\`javascript-browser
                function (options) { return options; }
                \`\`\`
        }
        series s (
            name: Amount
${sql('select quarter, sum(amount) amount from sales group by quarter order by 1')}
            columnMapping {
                label: QUARTER
                value: AMOUNT
            }
        )`,
)}
)
`;
  const { app, assets } = await workspace(t, { ...FILES, 'pages/p00085-trend-js.apx': page });

  const gaps = localGaps(loadApplication(app));
  assert.deepEqual(
    gaps.map((gap) => [gap.pageId, gap.component, gap.property]),
    [
      ['85', 'region trendjs', 'componentAdvanced.initJavaScriptFunction'],
      ['85', 'region trendadv', 'advanced.initJavaScriptFunction'],
    ],
  );
  assert.match(gaps[0]!.message, /does not run in the local preview; check its effect/);

  const server = new PreviewServer({ sourceDir: app, assetsDir: assets, database: ':memory:' });
  await server.start();
  t.after(() => server.stop());
  const html = await (await fetch(`${server.url}/r/demo/trend-js`)).text();
  assert.equal(
    (
      html.match(
        /class="apex-local-note" role="note">Local preview: this chart's initialization JavaScript/g,
      ) ?? []
    ).length,
    2,
    'both the componentAdvanced and the advanced spelling show the note',
  );
  const plain = await (await fetch(`${server.url}/r/demo/charts`)).text();
  assert.doesNotMatch(plain, /class="apex-local-note"/, 'charts without init code carry no note');

  const checked = await previewCheck(app, { sourceDir: app, assetsDir: assets, pages: ['85'] });
  assert.ok(
    checked.diagnostics.some(
      (entry) =>
        entry.level === 'warning' &&
        /Chart trendadv: the initialization JavaScript function is not applied locally/.test(entry.message),
    ),
  );
  assert.deepEqual(
    checked.notAppliedLocally?.map((gap) => gap.property),
    ['componentAdvanced.initJavaScriptFunction', 'advanced.initJavaScriptFunction'],
  );
});
