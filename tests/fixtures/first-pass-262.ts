import type { ScaffoldPage } from '../../packages/core/src/scaffold-spec.ts';

// Independent page inputs. No application IDs, connection details, shared writes or sample tables.
export const firstPassPages: ScaffoldPage[] = [
  {
    id: 9101,
    name: 'Station readings',
    alias: 'test-station-readings',
    navigation: false,
    regions: [
      {
        type: 'interactiveReport',
        id: 'readings',
        name: 'Temperature readings',
        sql: `select 'North' station_name, timestamp '2026-12-03 08:15:00' observed_at, -3.2 temp_c from dual
union all select 'Valley', timestamp '2026-12-03 09:00:00', 0 from dual
union all select 'Lakeside', timestamp '2026-12-03 10:45:00', 5.7 from dual`,
        columns: [
          { name: 'STATION_NAME', heading: 'Station', dataType: 'varchar2' },
          {
            name: 'OBSERVED_AT',
            heading: 'Recorded at',
            dataType: 'timestamp',
            formatMask: 'YYYY-MM-DD HH24:MI:SS',
          },
          { name: 'TEMP_C', heading: 'Temperature (°C)', dataType: 'number', formatMask: 'FM990D0' },
        ],
      },
    ],
  },
  {
    id: 9102,
    name: 'Workshop directory',
    alias: 'test-workshop-directory',
    navigation: false,
    regions: [
      {
        type: 'facetedSearch',
        id: 'topics',
        name: 'Find a workshop',
        filteredRegion: 'workshops',
        facets: [
          { item: 'P9102_QUERY', type: 'search', label: 'Keywords', columns: ['WORKSHOP_NAME', 'TOPIC'] },
          { item: 'P9102_TOPIC', type: 'checkboxGroup', label: 'Topic', columns: ['TOPIC'] },
        ],
      },
      {
        type: 'cards',
        id: 'workshops',
        name: 'Workshops',
        keyColumn: 'WORKSHOP_ID',
        titleColumn: 'WORKSHOP_NAME',
        bodyColumn: 'TOPIC',
        sql: `select 31 workshop_id, 'Colour and light' workshop_name, 'Design' topic from dual
union all select 32, 'Screen printing', 'Design' from dual
union all select 33, 'Sound recording', 'Audio' from dual
union all select 34, 'City gardens', 'Nature' from dual`,
      },
    ],
  },
  {
    id: 9103,
    name: 'Route comparison',
    alias: 'test-route-comparison',
    navigation: false,
    regions: [
      {
        type: 'chart',
        chartType: 'line',
        id: 'routes',
        name: 'Cycle traffic',
        xTitle: 'Week',
        yTitle: 'Trips',
        series: [
          {
            id: 'park',
            name: 'Park',
            labelColumn: 'WEEK_LABEL',
            valueColumn: 'TRIPS',
            sql: `select 'W1' week_label, 184 trips from dual
union all select 'W2', 223 from dual
union all select 'W3', 216 from dual`,
          },
          {
            id: 'riverside',
            name: 'Riverside',
            labelColumn: 'WEEK_LABEL',
            valueColumn: 'TRIPS',
            sql: `select 'W1' week_label, 132 trips from dual
union all select 'W2', 172 from dual
union all select 'W3', 248 from dual`,
          },
        ],
      },
    ],
  },
  {
    id: 9104,
    name: 'Studio bookings',
    alias: 'test-studio-bookings',
    navigation: false,
    regions: [
      {
        type: 'calendar',
        id: 'bookings',
        name: 'Studio bookings',
        keyColumn: 'BOOKING_ID',
        displayColumn: 'SESSION_NAME',
        startDateColumn: 'STARTS_AT',
        endDateColumn: 'ENDS_AT',
        initialDate: '2026-12-14',
        showTime: true,
        sql: `select 81 booking_id, 'Rehearsal' session_name, date '2026-12-14' + 9/24 starts_at, date '2026-12-14' + 11/24 ends_at from dual
union all select 82, 'Recording', date '2026-12-15' + 14/24, date '2026-12-15' + 17/24 from dual
union all select 83, 'Mixing', date '2026-12-18' + 10/24, date '2026-12-18' + 12/24 from dual`,
      },
    ],
  },
  {
    id: 9105,
    name: 'Library stock',
    alias: 'test-library-stock',
    navigation: false,
    regions: [
      { type: 'staticContent', id: 'filters', name: 'Filter stock' },
      {
        type: 'classicReport',
        id: 'books',
        name: 'Available copies',
        itemsToSubmit: ['P9105_SHELF'],
        sql: `select book_title, shelf_code, copies from (
  select 'Urban wildlife' book_title, 'SCI' shelf_code, 6 copies from dual
  union all select 'Night sky', 'SCI', 2 from dual
  union all select 'Paper & ink', 'ART', 4 from dual
  union all select 'Watercolours', 'ART', 0 from dual
) where :P9105_SHELF is null or shelf_code = :P9105_SHELF`,
        columns: [
          { name: 'BOOK_TITLE', heading: 'Book', dataType: 'varchar2' },
          { name: 'SHELF_CODE', heading: 'Shelf', dataType: 'varchar2' },
          { name: 'COPIES', heading: 'Available copies', dataType: 'number' },
        ],
      },
    ],
    items: [
      {
        name: 'P9105_SHELF',
        type: 'selectList',
        label: 'Shelf',
        region: 'filters',
        lov: [
          { label: 'Science', value: 'SCI' },
          { label: 'Art', value: 'ART' },
        ],
      },
    ],
    refreshes: [{ items: ['P9105_SHELF'], regions: ['books'] }],
  },
];
