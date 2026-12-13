import type { TestContext } from 'node:test';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import { fixture } from './project.ts';
import { atomicWrite, writeJson } from '../../packages/core/src/fs.ts';
import { enumLovSource } from '../../packages/core/src/composer/shared-lovs.ts';
export const contracts = [
  {
    schemaVersion: 2,
    id: 'customer',
    label: 'Customer',
    pluralLabel: 'Customers',
    read: { table: 'CUSTOMERS' },
    key: ['ID'],
    keyGeneration: { ID: 'database' },
    fields: {
      ID: { type: 'number', label: 'ID', required: true, readOnly: true },
      NAME: { type: 'varchar2', label: 'Name', required: true, maxLength: 80 },
      STATUS: { type: 'varchar2', label: 'Status', lov: { shared: 'status-list' } },
    },
    authorization: { read: { scheme: 'read-customer' }, write: { scheme: 'write-customer' } },
    write: { table: 'CUSTOMERS', operations: ['insert', 'update', 'delete'], lostUpdate: 'rowValues' },
  },
  {
    schemaVersion: 2,
    id: 'accounts',
    label: 'Customer',
    pluralLabel: 'Customers',
    read: { table: 'ACCOUNTS' },
    key: ['ID'],
    keyGeneration: { ID: 'database' },
    fields: {
      ID: { type: 'number', label: 'ID', required: true, readOnly: true },
      NAME: { type: 'varchar2', label: 'Name', required: true, maxLength: 80 },
      VERSION_NO: { type: 'number', label: 'Version', readOnly: true },
    },
    authorization: { read: { scheme: 'read-accounts' }, write: { scheme: 'write-accounts' } },
    write: {
      table: 'ACCOUNTS',
      operations: ['insert', 'update', 'delete'],
      lostUpdate: { rowVersion: 'VERSION_NO' },
    },
  },
  {
    schemaVersion: 2,
    id: 'orders',
    label: 'Order',
    pluralLabel: 'Orders',
    read: { table: 'ORDERS' },
    key: ['ID'],
    keyGeneration: { ID: 'database' },
    fields: {
      ID: { type: 'number', label: 'ID', required: true, readOnly: true },
      ACCOUNT_ID: { type: 'number', required: true, label: 'Account' },
      AMOUNT: { type: 'number', label: 'Amount', required: true },
      DELIVERY: { type: 'date', label: 'Delivery' },
    },
    authorization: { read: { scheme: 'read-orders' }, write: { scheme: 'write-orders' } },
    write: { table: 'ORDERS', operations: ['insert', 'update', 'delete'], lostUpdate: 'rowValues' },
    relationships: [
      {
        id: 'account',
        target: 'accounts',
        direction: 'many-to-one',
        pairs: [{ local: 'ACCOUNT_ID', remote: 'ID' }],
        nullable: false,
      },
    ],
  },
  {
    schemaVersion: 2,
    id: 'events',
    label: 'Event',
    pluralLabel: 'Events',
    read: { table: 'EVENTS' },
    key: ['ID'],
    keyGeneration: { ID: 'database' },
    fields: {
      ID: { type: 'number', label: 'ID', required: true, readOnly: true },
      NAME: { type: 'varchar2', label: 'Name', required: true, maxLength: 80 },
      STATUS: { type: 'varchar2', label: 'Status', lov: { shared: 'status-list' } },
      START_AT: { type: 'date', label: 'Start', required: true },
      END_AT: { type: 'date', label: 'End' },
    },
    authorization: { read: { scheme: 'read-events' }, write: { scheme: 'write-events' } },
    write: { table: 'EVENTS', operations: ['insert', 'update', 'delete'], lostUpdate: 'rowValues' },
    presentation: { calendar: { start: 'START_AT', end: 'END_AT', title: 'NAME' } },
  },
  {
    schemaVersion: 2,
    id: 'lines',
    label: 'Line',
    pluralLabel: 'Lines',
    read: { table: 'LINES' },
    key: ['ACCOUNT_ID', 'ID'],
    keyGeneration: { ID: 'user', ACCOUNT_ID: 'user' },
    fields: {
      ID: { type: 'number', label: 'ID', required: true, readOnly: true },
      ACCOUNT_ID: { type: 'number', required: true, label: 'Account' },
      AMOUNT: { type: 'number', label: 'Amount', required: true },
      DELIVERY: { type: 'date', label: 'Delivery' },
    },
    authorization: { read: { scheme: 'read-lines' }, write: { scheme: 'write-lines' } },
    write: { table: 'LINES', operations: ['update', 'delete'], lostUpdate: 'rowValues' },
    relationships: [],
  },
];
export const samples = [
  {
    recipe: 'master-detail',
    instance: 'orders',
    entity: 'accounts',
    detail: 'orders',
    relationship: 'account',
    page: 42,
    master: { source: { kind: 'table', table: 'ACCOUNTS', parsingSchema: 'LOCAL' }, mode: 'write' },
    child: {
      source: { kind: 'table', table: 'ORDERS', parsingSchema: 'LOCAL' },
      mode: 'write',
      creation: 'saved-master-only',
    },
  },
  {
    recipe: 'editable-grid',
    instance: 'accounts',
    entity: 'accounts',
    page: 43,
    mode: 'write',
    source: { kind: 'table', table: 'ACCOUNTS', parsingSchema: 'LOCAL' },
  },
  {
    recipe: 'editable-grid',
    instance: 'archive',
    entity: 'accounts',
    page: 44,
    mode: 'read-only',
    source: { kind: 'table', table: 'ACCOUNTS', parsingSchema: 'LOCAL' },
  },
  {
    recipe: 'faceted-search',
    instance: 'clients',
    entity: 'customer',
    page: 45,
    fields: ['NAME', 'STATUS', 'ID'],
    facets: [
      { type: 'search', item: 'P45_SEARCH', columns: ['NAME'], label: 'Find' },
      { type: 'checkboxGroup', item: 'P45_STATUS', columns: ['STATUS'], label: 'Status' },
      { type: 'radioGroup', item: 'P45_ID', columns: ['ID'], label: 'Customer' },
    ],
  },
  {
    recipe: 'event-calendar',
    instance: 'events',
    entity: 'events',
    pages: { calendar: 46, details: 47 },
    mode: 'write',
    source: { kind: 'table', table: 'EVENTS', parsingSchema: 'LOCAL' },
    temporal: {
      clock: 'wall-clock',
      showTime: true,
      datatype: 'DATE',
      end: 'exclusive',
      nullableEnd: true,
      validation: 'end-after-start',
      allDay: false,
    },
  },
  { recipe: 'report-form', entity: 'lines', pages: { report: 48, form: 49 }, keyBinding: 'composite' },
  {
    recipe: 'editable-grid',
    instance: 'lines',
    entity: 'lines',
    page: 50,
    mode: 'write',
    source: { kind: 'table', table: 'LINES', parsingSchema: 'LOCAL' },
    keyBinding: 'composite',
  },
];
export async function businessFixture(t: TestContext) {
  const { ctx } = await fixture();
  t.after(() => rm(ctx.root, { recursive: true, force: true }));
  const app = path.join(ctx.root, ctx.config.application.sourceDir);
  await writeJson(path.join(app, '.apex/apexlang.json'), { mmdVersion: '26.2.0+3479' });
  await atomicWrite(
    path.join(app, 'shared-components/lists/navigation-menu.apx'),
    'list navigation-menu (\n    name: Navigation Menu\n)\n',
  );
  await atomicWrite(
    path.join(app, 'shared-components/lovs/status-list.apx'),
    enumLovSource({ identity: 'status-list', name: 'STATUS_LIST', values: ['Active', 'Inactive'] }),
  );
  const files = async (id: string, value: unknown) =>
    writeJson(path.join(ctx.root, 'entities', id + '.json'), value);
  for (const c of contracts) await files(c.id, c);
  return { ctx, app, files };
}
