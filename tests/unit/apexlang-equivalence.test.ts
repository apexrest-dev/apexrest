import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import {
  compareApexlangSource,
  compareApplicationExports,
} from '../../packages/core/src/apexlang-equivalence.ts';
import { inventory } from '../../packages/core/src/fs.ts';

test('26.2 UI defaults require the exact native component, setting and retained values', () => {
  const examples = [
    [
      'region',
      'cards',
      'componentAppearance',
      'gridColumns: 2',
      'layout: grid',
      'layout: float',
      'gridColumns: 3',
    ],
    [
      'region',
      'classicReport',
      'reportLayout',
      'numberOfRows: 10',
      'numberOfRowsType: staticValue',
      'numberOfRowsType: itemValue',
      'numberOfRows: 5',
    ],
    [
      'region',
      'calendar',
      'settings',
      'startDateColumn: STARTED',
      'showTime: false',
      'showTime: true',
      'startDateColumn: ENDED',
    ],
    ['pageItem', 'datePicker', 'settings', '', 'showTime: false', 'showTime: true', 'timeFormat: 24Hour'],
    [
      'button',
      '',
      'appearance',
      'buttonTemplate: @/text',
      'hot: false',
      'hot: true',
      'buttonTemplate: @/icon',
    ],
  ] as const;
  for (const [kind, type, group, retained, setting, different, change] of examples) {
    const make = (key: string, field: string, keep: string = retained) => {
      const body = [keep, field].filter(Boolean).join('\n');
      return [
        'page 1 (',
        key + ' control (',
        type ? 'type: ' + type : 'buttonName: CONTINUE',
        ...(body ? [group + ' {', body, '}'] : []),
        ')',
        ')',
        '',
      ].join('\n');
    };
    const actual = make(kind, '');
    const expected = make(kind, setting);
    const result = compareApexlangSource(expected, actual);
    assert.equal(result.equivalent, true, setting);
    assert(result.rules.some((rule) => rule.includes(group + '.' + setting.split(':')[0] + ':')));
    assert.equal(compareApexlangSource(make(kind, different), actual).equivalent, false);
    assert.equal(compareApexlangSource(expected, make(kind, '', change)).equivalent, false);
    assert.equal(compareApexlangSource(make(kind, setting + '\n' + setting), actual).equivalent, false);
    assert.equal(compareApexlangSource(make('unrelated', setting), make('unrelated', '')).equivalent, false);
    if (type)
      assert.equal(
        compareApexlangSource(expected.replace(type, 'other'), actual.replace(type, 'other')).equivalent,
        false,
      );
  }
});

const item = (layout: string, type = 'selectList') => `page 1 (
    title: Exact title
    pageItem P1_QUALIFICATION (
        type: ${type}
        layout {
            sequence: 10
${layout}
            columnSpan: 6
        }
    )
)
`;

test('qualified page-item default omission and structural whitespace match with explicit evidence', () => {
  const expected = item('            startNewRow: true');
  const actual = item('').replace('    pageItem', '\n    pageItem');
  const result = compareApexlangSource(expected, actual);
  assert.equal(result.equivalent, true);
  assert.ok(result.rules.includes('pageItem.selectList.layout.startNewRow:true-default'));
  assert.equal(compareApexlangSource(expected, expected).rules.length, 0);
  assert.equal(compareApexlangSource(item(''), item('').replace('    title:', '\ttitle:')).equivalent, true);
  assert.equal(
    compareApexlangSource(item(''), '// structural comment\n/* structural\ncomment */\n' + item(''))
      .equivalent,
    true,
  );
});

test('default rule is restricted by component, native type and startNewLayout conditions', () => {
  for (const [left, right] of [
    [item('            startNewRow: false'), item('')],
    [
      item('            startNewLayout: true\n            startNewRow: true'),
      item('            startNewLayout: true'),
    ],
    [item('            startNewRow: true', 'hidden'), item('', 'hidden')],
    [item('            startNewRow: true', 'customPlugin'), item('', 'customPlugin')],
    [
      item('            startNewRow: true').replace('pageItem', 'button'),
      item('').replace('pageItem', 'button'),
    ],
    [
      item('            startNewRow: true\n            startNewRow: false'),
      item('            startNewRow: false'),
    ],
    [
      item('            startNewRow: true').replace('layout {', 'appearance {'),
      item('').replace('layout {', 'appearance {'),
    ],
  ])
    assert.equal(compareApexlangSource(left!, right!).equivalent, false, left);
  assert.equal(
    compareApexlangSource(
      item('            startNewLayout: false\n            startNewRow: true'),
      item('            startNewLayout: false'),
    ).equivalent,
    true,
  );
});

test('scalar values, quoted values, HTML and comment-like text are never whitespace normalized', () => {
  for (const [left, right] of [
    ['Exact title', 'Exact  title'],
    ['"Exact title"', '"Exact  title"'],
    ['Text // literal comment', 'Text'],
    ['Text /* literal comment */', 'Text'],
    ['<p>Exact title</p>', '<p>Exact  title</p>'],
    ['Exact title ', 'Exact title'],
  ])
    assert.equal(
      compareApexlangSource(item('').replace('Exact title', left!), item('').replace('Exact title', right!))
        .equivalent,
      false,
    );
  assert.equal(
    compareApexlangSource(item(''), item('').replace('P1_QUALIFICATION', 'P1_OTHER')).equivalent,
    false,
  );
});

test('fenced SQL and code payloads retain whitespace, comments and apparent APEXlang declarations', () => {
  const code =
    "page 1 (\n source {\n sqlQuery:\n  ```sql\n  select 'two  spaces' as value -- keep\n  /* keep this */\n  ```\n }\n)\n";
  assert.equal(compareApexlangSource(code, '\n' + code).equivalent, true);
  assert.equal(compareApexlangSource(code, code.replace('two  spaces', 'two spaces')).equivalent, false);
  assert.equal(compareApexlangSource(code, code.replace('-- keep', '-- changed')).equivalent, false);
  assert.equal(compareApexlangSource(code, code.replace('  select ', ' select ')).equivalent, false);
  const apparentCode =
    'page 1 (\n source {\n htmlCode:\n ```\n' + item('            startNewRow: true') + ' ```\n }\n)\n';
  assert.equal(
    compareApexlangSource(apparentCode, apparentCode.replace('            startNewRow: true', '')).equivalent,
    false,
  );
  assert.equal(compareApexlangSource(code, code.replace('  ```\n', '')).equivalent, false);
});

test('unknown and malformed forms fail closed instead of receiving default normalization', () => {
  for (const source of [
    item('') + 'unknown!\n',
    item('').replace(')\n', '}\n'),
    'value: """\n' + item('') + '"""\n',
  ])
    assert.equal(compareApexlangSource(source, '\n' + source).equivalent, false);
});

test('application comparison normalizes selected APEXlang only and records exact before/after hashes', async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), 'apexrest-equivalence-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const expected = path.join(root, 'expected'),
    actual = path.join(root, 'actual');
  await mkdir(path.join(expected, 'pages'), { recursive: true });
  await mkdir(path.join(actual, 'pages'), { recursive: true });
  const file = 'pages/p00001-home.apx';
  await writeFile(path.join(expected, file), item('            startNewRow: true'));
  await writeFile(path.join(actual, file), item(''));
  const before = await inventory(expected),
    after = await inventory(actual);
  const result = await compareApplicationExports(expected, actual, before, after, [file]);
  assert.equal(result.equivalent, true);
  assert.deepEqual(result.mismatchedFiles, []);
  assert.deepEqual(result.normalizations[0], {
    file,
    expectedSha256: before[file],
    actualSha256: after[file],
    rules: ['structural-whitespace-and-comments', 'pageItem.selectList.layout.startNewRow:true-default'],
  });
  assert.equal(
    (await compareApplicationExports(expected, actual, before, after, [])).equivalent,
    false,
    'unselected application files stay byte-exact',
  );
  for (const name of ['metadata.json', 'query.sql', 'static.txt']) {
    await writeFile(path.join(expected, name), item('            startNewRow: true'));
    await writeFile(path.join(actual, name), item(''));
  }
  const strict = await compareApplicationExports(
    expected,
    actual,
    await inventory(expected),
    await inventory(actual),
    [file, 'metadata.json', 'query.sql', 'static.txt'],
  );
  assert.equal(strict.equivalent, false);
  assert.deepEqual(strict.mismatchedFiles, ['metadata.json', 'query.sql', 'static.txt']);
  await writeFile(path.join(actual, file), item('').replace('Exact title', 'Unexpected title'));
  assert.equal(
    (await compareApplicationExports(expected, actual, before, after, [file])).equivalent,
    false,
    'stale inventory hashes cannot hide concurrent file changes',
  );
});

// Native Oracle 26.2 page export uses target/items colon-map boundaries.
test('native target/items maps tolerate formatting but preserve every target and item scalar', () => {
  const page = `page 10 (
 button open (
 behavior {
 target: {
 page: 80
 items: {
 P80_ID: #ID#
 }
 clearCache: 80
 }
 }
 )
)
`;
  assert.equal(compareApexlangSource(page, page + '\n').equivalent, true);
  assert.equal(compareApexlangSource(page, page.replace('page: 80', 'page: 81')).equivalent, false);
  assert.equal(
    compareApexlangSource(page, page.replace('P80_ID: #ID#', 'P80_ID: #OTHER#')).equivalent,
    false,
  );
  assert.equal(compareApexlangSource(page, page.replace('items: {', 'items: invalid {')).equivalent, false);
});

const dashboard = (security: string, row: string, chart: string, reverse = false) => {
  const regions = [
    `region summary (\n type: cards\n layout {\n sequence: 10\n ${row}\n }\n )`,
    `region trend (\n type: chart\n layout {\n sequence: 20\n }\n ${chart}\n )`,
  ];
  return `page 50 (\n title: Dashboard\n ${security}\n ${(reverse ? regions.reverse() : regions).join('\n')}\n)\n`;
};
test('Oracle dashboard default elision and explicitly sequenced region order are equivalent', () => {
  const authored = dashboard(
    'security {\n pageAccessProtection: argumentsMustHaveChecksum\n }',
    'startNewRow: true',
    'chart {\n type: bar\n }',
  );
  const exported = dashboard('', '', '', true);
  assert.equal(compareApexlangSource(authored, exported).equivalent, true);
  for (const changed of [
    authored.replace('argumentsMustHaveChecksum', 'unrestricted'),
    authored.replace('startNewRow: true', 'startNewRow: false'),
    authored.replace('type: bar', 'type: pie'),
    authored.replace('sequence: 20', 'sequence: 21'),
    authored.replace('sequence: 20', 'sequence: 10'),
    authored.replace('region trend', 'region summary'),
  ])
    assert.equal(compareApexlangSource(changed, exported).equivalent, false);
});

test('a native chart export may elide its only default escape flag and place axes after series', () => {
  const axis = 'axis x (\n name: x\n title: Week\n )';
  const series =
    'series park (\n execution {\n sequence: 10\n }\n source {\n sqlQuery: select 184 trips from dual\n }\n )';
  const guard = 'security {\n escapeSpecialChars: true\n }';
  const chart = (props: string) => dashboard('', '', 'chart {\n type: line\n }\n ' + props);
  const authored = chart([guard, axis, series].join('\n'));
  const exported = chart([series, axis].join('\n'));
  const comparison = compareApexlangSource(authored, exported);
  assert.equal(comparison.equivalent, true);
  assert.ok(comparison.rules.includes('region.chart.security.escapeSpecialChars:true-default'));
  for (const changed of [
    authored.replace('escapeSpecialChars: true', 'escapeSpecialChars: false'),
    authored.replace('escapeSpecialChars: true', 'escapeSpecialChars: true\n authorizationScheme: @staff'),
    authored.replace('escapeSpecialChars: true', 'escapeSpecialChars: true\n escapeSpecialChars: false'),
    authored.replace('title: Week', 'title: Month'),
    authored.replace('select 184', 'select 185'),
    authored.replace('type: line', 'type: bar'),
    authored.replace('type: chart', 'type: chart\n type: cards'),
  ])
    assert.equal(compareApexlangSource(changed, exported).equivalent, false);
  for (const type of ['cards', 'interactiveReport', 'custom/chart'])
    assert.equal(
      compareApexlangSource(
        chart(guard).replace('type: chart', 'type: ' + type),
        chart('').replace('type: chart', 'type: ' + type),
      ).equivalent,
      false,
    );
});

test('calendar init JavaScript and its Oracle quoted export preserve every code byte', () => {
  const code = 'function(options) { options.initialDate = "2026-12-14"; return options; }';
  const calendar = (value: string) => `page 7 (
    region bookings (
        type: calendar
        componentAdvanced {
            initJavaScriptFunction:${value}
        }
    )
)
`;
  const source = calendar(
    '\n                ```javascript-browser\n                ' + code + '\n                ```',
  );
  const exported = calendar(' ' + JSON.stringify(code));
  const result = compareApexlangSource(source, exported);
  assert.equal(result.equivalent, true);
  assert.ok(result.rules.includes('componentAdvanced.initJavaScriptFunction:single-line-json-string'));
  for (const changed of [
    code.replace('14', '15'),
    code.replace('return', ' return'),
    code + ' ',
    code + '\n',
    code.replace('return options', 'return {}'),
    JSON.stringify(code),
  ])
    assert.equal(compareApexlangSource(source, calendar(' ' + JSON.stringify(changed))).equivalent, false);
  assert.equal(
    compareApexlangSource(source.replace('javascript-browser', 'sql'), exported).equivalent,
    false,
  );
  assert.equal(compareApexlangSource(source, exported.replace('2026', '2027')).equivalent, false);
  assert.equal(
    compareApexlangSource(
      source.replace('initJavaScriptFunction', 'functionName'),
      exported.replace('initJavaScriptFunction', 'functionName'),
    ).equivalent,
    false,
  );
});

// A 26.2.1 TEST export put the gallery checkbox group before the search facet.
// The two layout sequences and all facet properties survived the import.
const facetedSearch = (exported = false) => {
  const facets = [
    `facet P12_QUERY (
      type: search
      layout {
        sequence: 10
      }
      source {
        dbColumns: EXHIBIT_TITLE,GALLERY_NAME
      }
    )`,
    `facet P12_GALLERY (
      type: checkboxGroup
      layout {
        sequence: 20
      }
      lov {
        type: distinctValues
      }
      source {
        databaseColumn: GALLERY_NAME
      }
    )`,
  ];
  return `page 12 (
    region galleries (
      type: facetedSearch
      source {
        filteredRegion: @exhibits
      }
      ${(exported ? facets.reverse() : facets).join('\n')}
    )
  )`;
};

test('key-ordered search and checkbox facets preserve explicit display sequences and bindings', () => {
  const authored = facetedSearch();
  const exported = facetedSearch(true);
  const match = compareApexlangSource(authored, exported);
  assert.equal(match.equivalent, true);
  assert.ok(match.rules.includes('explicit-unique-faceted-search-facet-order'));
  for (const [from, to] of [
    ['sequence: 10', 'sequence: 15'],
    ['P12_GALLERY', 'P12_TOPIC'],
    ['databaseColumn: GALLERY_NAME', 'databaseColumn: TOPIC'],
    ['EXHIBIT_TITLE,GALLERY_NAME', 'GALLERY_NAME,EXHIBIT_TITLE'],
    ['@exhibits', '@elsewhere'],
    ['distinctValues', 'sharedComponent'],
    ['checkboxGroup', 'search'],
  ] as const)
    assert.equal(compareApexlangSource(authored, exported.replace(from, to)).equivalent, false, from);
});

test('ambiguous sequences, mixed children and other regions retain strict facet order', () => {
  for (const [from, to] of [
    ['sequence: 20', 'sequence: 10'],
    ['sequence: 20', 'sequence: 010'],
    ['sequence: 20', 'sequence: invalid'],
    ['sequence: 20', ''],
    ['sequence: 20', 'sequence: 20\nsequence: 30'],
    ['P12_GALLERY', 'P12_QUERY'],
    ['P12_GALLERY', ''],
    ['type: facetedSearch', 'type: smartFilters'],
    ['type: facetedSearch', 'type: cards'],
    ['facet P12_GALLERY', 'facetGroup P12_GALLERY'],
    ['type: checkboxGroup', 'type: customPlugin'],
    ['type: facetedSearch', 'type: facetedSearch\nfacetGroup P12_GROUP (\n)'],
  ] as const) {
    const authored = facetedSearch().replace(from, to);
    const exported = facetedSearch(true).replace(from, to);
    assert.equal(compareApexlangSource(authored, exported).equivalent, false, to);
  }
});

const report = (reverse = false) => {
  const columns = [
    `column TOTAL (\n reportColumnQueryId: 1\n layout {\n sequence: 10\n }\n )`,
    `column ACTIVE (\n reportColumnQueryId: 2\n layout {\n sequence: 20\n }\n )`,
  ];
  return `page 70 (\n region kpis (\n type: classicReport\n layout {\n sequence: 10\n }\n ${(reverse ? columns.reverse() : columns).join('\n')}\n )\n)\n`;
};
test('Oracle key-ordered report columns with explicit unique sequences are equivalent', () => {
  const authored = report();
  assert.equal(compareApexlangSource(authored, report(true)).equivalent, true);
  assert.ok(
    compareApexlangSource(authored, report(true)).rules.includes('explicit-unique-report-column-order'),
  );
  for (const changed of [
    authored.replace('sequence: 20', 'sequence: 10'),
    authored.replace('reportColumnQueryId: 2', 'reportColumnQueryId: 3'),
    authored.replace('column ACTIVE', 'column INACTIVE'),
  ])
    assert.equal(compareApexlangSource(changed, report(true)).equivalent, false);
});

test('report column order remains strict outside qualified classic and interactive reports and explicit unique sequences', () => {
  // Interactive report columns are key-ordered in Oracle APEX 26.2.0 exports too (local DEV import
  // of an added CREATED_AT column, 2026-11-25), so they share the classic report rule.
  const interactive = compareApexlangSource(
    report().replace('type: classicReport', 'type: interactiveReport'),
    report(true).replace('type: classicReport', 'type: interactiveReport'),
  );
  assert.equal(interactive.equivalent, true);
  assert.ok(interactive.rules.includes('explicit-unique-report-column-order'));
  for (const type of ['interactiveGrid', 'chart', 'customPlugin']) {
    const authored = report().replace('type: classicReport', `type: ${type}`);
    const exported = report(true).replace('type: classicReport', `type: ${type}`);
    assert.equal(compareApexlangSource(authored, exported).equivalent, false, type);
  }
  for (const [from, to] of [
    ['sequence: 20', 'sequence: 10'],
    ['sequence: 20', ''],
    ['sequence: 20', 'sequence: invalid'],
  ])
    assert.equal(
      compareApexlangSource(report().replace(from!, to!), report(true).replace(from!, to!)).equivalent,
      false,
    );
});

// Forms observed in Oracle APEX 26.2.0 page exports after authored imports (local DEV, 2026-10-15).
const drawer = (variant: {
  order?: 'authored' | 'exported';
  options?: string;
  html?: 'fenced' | 'quoted';
  defaults?: boolean;
  identifier?: string;
}) => {
  const html =
    variant.html === 'quoted'
      ? '        htmlExpression: "<span class=\\"t-Badge\\">#STATUS!HTML#</span>"\n'
      : '        htmlExpression:\n            ```html\n            <span class="t-Badge">#STATUS!HTML#</span>\n            ```\n';
  const parameter = (key: string, direction: string, type: string, seq: number, out = false) =>
    `        parameter ${key} (\n` +
    (variant.defaults === false && direction === 'in' && type === 'varchar2'
      ? ''
      : `            parameter {\n` +
        (variant.defaults === false && direction === 'in'
          ? ''
          : `                direction: ${direction}\n`) +
        (variant.defaults === false && type === 'varchar2' ? '' : `                dataType: ${type}\n`) +
        (out && variant.defaults !== false ? '                ignoreOutput: false\n' : '') +
        `            }\n`) +
    `            value {\n                type: item\n                item: P2_${key.toUpperCase()}\n            }\n` +
    `            advanced {\n                displaySequence: ${seq}\n            }\n        )\n`;
  const items = [
    `    pageItem P2_ID (\n        type: hidden\n        layout {\n            sequence: 10\n        }\n    )\n`,
    `    pageItem P2_NAME (\n        type: textField\n        layout {\n            sequence: 20\n        }\n    )\n`,
  ];
  const processes = [
    `    process save (\n        type: invokeApi\n        invoke {\n            package: ${variant.identifier ?? 'example_api'}\n            procedureOrFunction: save_row\n        }\n` +
      parameter('p_name', 'in', 'varchar2', 1) +
      parameter('p_id', 'out', 'number', 2, true) +
      `        execution {\n            sequence: 20\n        }\n    )\n`,
    `    process load (\n        type: executeCode\n        execution {\n            sequence: 10\n            point: beforeHeader\n        }\n    )\n`,
  ];
  const region =
    `    region rows (\n        type: staticContent\n        layout {\n            sequence: 10\n        }\n` +
    `        appearance {\n            templateOptions: [\n${variant.options ?? '                #DEFAULT#\n                t-Region--scrollBody\n'}            ]\n        }\n` +
    `        messages {\n            whenNoDataFound: None\n        }\n${html}    )\n`;
  const authored = variant.order !== 'exported';
  const regionText = authored
    ? region
    : region.replace(
        /        appearance \{[\s\S]*?\n        \}\n        messages \{[\s\S]*?\n        \}\n/,
        (block) => {
          const [appearance, messages] = block.split(/(?=        messages \{)/);
          return messages! + appearance!;
        },
      );
  const da =
    `    dynamicAction refresh (\n        execution {\n            sequence: 10\n        }\n        when {\n` +
    (authored || variant.defaults !== false ? '            event: change\n' : '') +
    `            selectionType: items\n            items: P2_NAME\n        }\n    )\n`;
  return (
    'page 2 (\n' +
    regionText +
    (authored ? items.join('') : [...items].reverse().join('')) +
    da +
    (authored ? processes.join('') : [...processes].reverse().join('')) +
    ')\n'
  );
};

test('Oracle 26.2 export forms: lists, member order, quoted literals, invokeApi defaults and key order', () => {
  const authored = drawer({});
  const exported = drawer({ order: 'exported', html: 'quoted', defaults: false, identifier: 'EXAMPLE_API' });
  const result = compareApexlangSource(authored, exported);
  assert.equal(result.equivalent, true, result.reason);
  for (const rule of [
    'unique-property-and-group-order',
    // A one-line fenced payload and its quoted export are both the plain scalar.
    'single-line-fenced-literal-as-scalar',
    'quoted-scalar-with-plain-form',
    'invokeApi.parameter.direction:in,dataType:varchar2,ignoreOutput:false-default',
    'invokeApi.invoke.identifier-case',
    'dynamicAction.when.items.event:change-default',
    'key-ordered-page-components',
  ])
    assert.ok(result.rules.includes(rule), rule);
});

test('new Oracle 26.2 rules never hide value, order or default changes', () => {
  const exported = drawer({ order: 'exported', html: 'quoted', defaults: false, identifier: 'EXAMPLE_API' });
  for (const changed of [
    drawer({ options: '                t-Region--scrollBody\n                #DEFAULT#\n' }),
    drawer({ options: '                #DEFAULT#\n' }),
    drawer({}).replace(
      '#STATUS!HTML#</span>\n            ```',
      '#STATUS!HTML#</span>\n            <br>\n            ```',
    ),
    drawer({}).replace('t-Badge">#STATUS', 't-Badge u-danger">#STATUS'),
    drawer({}).replace('direction: in', 'direction: out'),
    drawer({}).replace('dataType: varchar2', 'dataType: clob'),
    drawer({}).replace('ignoreOutput: false', 'ignoreOutput: true'),
    drawer({}).replace('procedureOrFunction: save_row', 'procedureOrFunction: save_rows'),
    drawer({}).replace('package: example_api', 'package: "example_api"'),
    drawer({}).replace('event: change', 'event: click'),
    drawer({}).replace('displaySequence: 2', 'displaySequence: 3'),
    drawer({}).replace(
      'sequence: 20\n        }\n    )\n    process load',
      'sequence: 21\n        }\n    )\n    process load',
    ),
  ])
    assert.equal(compareApexlangSource(changed, exported).equivalent, false, changed);
  const unsequenced = (text: string) =>
    text.replace(
      '            sequence: 10\n            point: beforeHeader\n',
      '            point: beforeHeader\n',
    );
  assert.equal(compareApexlangSource(unsequenced(drawer({})), unsequenced(exported)).equivalent, false);
  assert.equal(
    compareApexlangSource(
      'page 1 (\n    title: A\n    pageItems: [\n        P1_A\n    ]\n)\n',
      'page 1 (\n    title: A\n    pageItems: [\n        P1_A\n)\n',
    ).equivalent,
    false,
  );
});

const handWritten = (extra = '') => `page 6 (
    name: Speed 6
    pageItem P6_ALERT_ID (
        type: selectList
        lov {
            type: sqlQuery
            displayNullValue: true
            nullDisplayValue: - All -
        }
    )
    button save (
        buttonName: SAVE
        behavior {
            action: submitPage
        }
    )
    process acknowledge (
        name: Acknowledge
        type: executeCode
        execution {
            sequence: 10
        }${extra}
    )
)
`;
const serverForm = (identifier = '9634373364248393') => `page 6 (
    name: Speed 6
    pageItem P6_ALERT_ID (
        type: selectList
        lov {
            type: sqlQuery
            nullDisplayValue: - All -
        }
    )
    button save (
        buttonName: SAVE
    )
    process acknowledge (
        name: Acknowledge
        type: executeCode
        execution {
            sequence: 10
        }
        advanced {
            executionMappingIdentifier: ${identifier}
        }
    )
)
`;

test('a hand-written page equals its Oracle export: omitted defaults and a server-assigned process identifier', () => {
  const result = compareApexlangSource(handWritten(), serverForm());
  assert.equal(result.equivalent, true);
  for (const rule of [
    'pageItem.selectList.lov.displayNullValue:true-default',
    'button.behavior.action:submitPage-default',
    'process.advanced.executionMappingIdentifier:server-assigned',
  ])
    assert.ok(result.rules.includes(rule), rule);
});

test('the new default rules accept nothing but the pinned values', () => {
  assert.equal(
    compareApexlangSource(
      handWritten().replace('displayNullValue: true', 'displayNullValue: false'),
      serverForm(),
    ).equivalent,
    false,
  );
  assert.equal(
    compareApexlangSource(handWritten().replace('action: submitPage', 'action: redirectToPage'), serverForm())
      .equivalent,
    false,
  );
  // A non-select-list item keeps its explicit value.
  assert.equal(
    compareApexlangSource(
      handWritten().replace('type: selectList', 'type: radioGroup'),
      serverForm().replace('type: selectList', 'type: radioGroup'),
    ).equivalent,
    false,
  );
});

test('a process identifier the reviewed source states must match the server exactly', () => {
  const stated = handWritten(`
        advanced {
            executionMappingIdentifier: 1111111111111111
        }`);
  assert.equal(compareApexlangSource(stated, serverForm('1111111111111111')).equivalent, true);
  assert.equal(compareApexlangSource(stated, serverForm('2222222222222222')).equivalent, false);
  // The server may add an identifier; it may not lose one the source states.
  assert.equal(compareApexlangSource(serverForm(), handWritten()).equivalent, false);
});

const validation = (inner: string, error: string) => `page 11 (
    title: Transaction
    validation protect-period-balances (
        name: Protect submitted period balances
        execution {
            sequence: 10
        }
        validation {
            type: functionBody
${inner}            plsqlFunctionBody:
                \`\`\`plsql
                return hf_close_lock.transaction_change_error(:P11_ID);
                \`\`\`
        }
        error {
${error}            associatedItem: @P11_AMOUNT
        }
    )
)
`;

test('a PL/SQL page validation equals its Oracle export without the default language and display location', () => {
  const authored = validation(
    '            language: plsql\n',
    '            displayLocation: inlineWithFieldAndInNotification\n',
  );
  const exported = validation('', '');
  const result = compareApexlangSource(authored, exported);
  assert.equal(result.equivalent, true);
  assert.ok(result.rules.includes('validation.validation.language:plsql-default'));
  assert.ok(
    result.rules.includes('validation.error.displayLocation:inlineWithFieldAndInNotification-default'),
  );
});

test('validation default rules accept only the pinned values', () => {
  for (const [left, right] of [
    [validation('', '            displayLocation: inlineInNotification\n'), validation('', '')],
    [validation('            language: javascript\n', ''), validation('', '')],
    [
      validation('            language: plsql\n', '').replace(
        'validation protect-period-balances (',
        'process protect-period-balances (',
      ),
      validation('', '').replace('validation protect-period-balances (', 'process protect-period-balances ('),
    ],
  ] as const)
    assert.equal(compareApexlangSource(left, right).equivalent, false, right);
});

const REPORT = (body: string) => `page 10 (
    name: Customers
    region customers (
        name: Customers
        type: interactiveReport
${body}
    )
)
`;

test('Oracle 26.2 export forms of an edited interactive report match the reviewed source with named rules', () => {
  const reviewed = REPORT(`        source {
            sqlQuery:
                \`\`\`sql
                select id, name, created_at from customers where (:P10_STATUS is null)
                \`\`\`
        }
        advanced {
            htmlDomId: customers_report
        }
        link {
            linkColumn: customTarget
            target: {
                items: {
                    P80_ID: "#ID#"
                }
            }
        }
        column NAME (
            layout {
                sequence: 20
            }
        )
        column CREATED_AT (
            layout {
                sequence: 50
            }
        )
        savedReport 100010 (
            displayColumn NAME (
                sequence: 1
            )
            displayColumn CREATED_AT (
                sequence: 4
            )
        )`);
  const exported = REPORT(`        source {
            sqlQuery: select id, name, created_at from customers where (:P10_STATUS is null)
        }
        advanced {
            htmlDomId: customers_report
        }
        link {
            linkColumn: customTarget
            target: {
                items: {
                    P80_ID: #ID#
                }
            }
        }
        advanced {
            savedReportMappingIdentifier: 10214928081081357
        }
        column CREATED_AT (
            layout {
                sequence: 50
            }
            advanced {
                endUserAlias: E
            }
        )
        column NAME (
            layout {
                sequence: 20
            }
        )
        page {
            borderWidth: 0.5
            borderColor: #666666
        }
        savedReport 100010 (
            displayColumn CREATED_AT (
                sequence: 2
            )
            displayColumn NAME (
                sequence: 1
            )
        )`);
  const result = compareApexlangSource(reviewed, exported);
  assert.equal(result.equivalent, true, result.reason);
  for (const rule of [
    'single-line-fenced-literal-as-scalar',
    'same-name-sibling-groups-with-disjoint-members',
    'quoted-scalar-with-plain-form',
    'column.advanced.endUserAlias:server-assigned',
    'region.advanced.savedReportMappingIdentifier:server-assigned',
    'savedReport.displayColumn.sequence:relative-order',
    'region.interactiveReport.page.borderWidth:0.5,borderColor:#666666-default',
  ])
    assert.ok(result.rules.includes(rule), rule);
});

test('the export-form rules fail closed on changed meaning', () => {
  const fenced = (sql: string) =>
    REPORT(
      `        source {\n            sqlQuery:\n                \`\`\`sql\n${sql}\n                \`\`\`\n        }`,
    );
  const inline = (sql: string) => REPORT(`        source {\n            sqlQuery: ${sql}\n        }`);
  // A one-line payload is the scalar only byte for byte; two lines are never a scalar.
  assert.equal(
    compareApexlangSource(fenced('                select 1 from dual'), inline('select 1 from dual'))
      .equivalent,
    true,
  );
  assert.equal(
    compareApexlangSource(fenced('                 select 1 from dual'), inline('select 1 from dual'))
      .equivalent,
    false,
  );
  assert.equal(
    compareApexlangSource(fenced('                select 1 from dual'), inline('select 2 from dual'))
      .equivalent,
    false,
  );
  assert.equal(
    compareApexlangSource(
      fenced('                select 1\n                from dual'),
      inline('select 1 from dual'),
    ).equivalent,
    false,
  );
  // Quotes that are needed keep their meaning.
  const label = (value: string) => REPORT(`        heading {\n            heading: ${value}\n        }`);
  assert.equal(compareApexlangSource(label('"#ID#"'), label('#ID#')).equivalent, true);
  assert.equal(compareApexlangSource(label('" padded"'), label('padded')).equivalent, false);
  assert.equal(compareApexlangSource(label('"true"'), label('true')).equivalent, false);
  // Split groups merge only with disjoint members.
  const split = (second: string) =>
    REPORT(
      `        advanced {\n            htmlDomId: a\n        }\n        advanced {\n            ${second}\n        }`,
    );
  const merged = REPORT(`        advanced {\n            htmlDomId: a\n        }`);
  assert.equal(compareApexlangSource(merged, split('htmlDomId: b')).equivalent, false);
  // A server-assigned alias is accepted only where the reviewed column declares none.
  const column = (advanced: string) =>
    REPORT(`        column NAME (\n            type: plainText\n${advanced}        )`);
  assert.equal(
    compareApexlangSource(
      column(''),
      column('            advanced {\n                endUserAlias: E\n            }\n'),
    ).equivalent,
    true,
  );
  assert.equal(
    compareApexlangSource(
      column('            advanced {\n                endUserAlias: C\n            }\n'),
      column('            advanced {\n                endUserAlias: E\n            }\n'),
    ).equivalent,
    false,
  );
  // Display order is the relative order of the shown columns.
  const shown = (a: number, b: number) =>
    REPORT(
      `        savedReport 1 (\n            displayColumn A (\n                sequence: ${a}\n            )\n            displayColumn B (\n                sequence: ${b}\n            )\n        )`,
    );
  assert.equal(compareApexlangSource(shown(1, 4), shown(1, 2)).equivalent, true);
  assert.equal(compareApexlangSource(shown(1, 4), shown(2, 1)).equivalent, false);
});
