import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { relativePath, type ProjectContext } from './config.ts';
import { canonical, hash, readJson } from './fs.ts';
import { syncPath } from './sync.ts';
import { Fault } from './result.ts';
import { inspectSql, sqlTokens } from './sql-review.ts';
import type { OracleAdapter } from './oracle.ts';
import type { Connection } from './connections.ts';
import { parseApexLang, type ApxComponent, type ApxValue } from './preview/apexlang.ts';
import { scopedExportFile } from './partial-import.ts';
import type { RunOperation } from './deployment-journal.ts';

const digest = z.string().regex(/^[0-9a-f]{64}$/u);
const name = z.string().regex(/^[A-Z][A-Z0-9_$#]{0,127}$/u);
const step = z.strictObject({
  file: relativePath,
  checksum: digest,
  object: name,
  requires: z.array(relativePath).max(32),
  action: z.enum(['replace-package', 'create-table', 'drop-table', 'add-column', 'drop-column']),
  column: name.optional(),
  consequence: z.string().trim().min(1).max(600),
});
export const dependencyManifestSchema = z.strictObject({
  schemaVersion: z.literal(1),
  kind: z.enum(['package-page', 'migrations']),
  page: relativePath,
  steps: z.array(step).min(1).max(32),
  recovery: z.string().trim().min(1).max(1000),
  qualificationRun: z.uuid().optional(),
});
export const mixedBindingSchema = z.strictObject({
  schemaVersion: z.literal(1),
  recoveryVersion: z.literal(1),
  file: relativePath,
  digest,
  manifest: dependencyManifestSchema,
  requiredPackageBodies: z.array(relativePath).max(32).optional(),
  order: z.array(z.string()).min(3).max(128),
  verification: z.literal('pending-server-checks'),
  backup: z.literal('selected-apex-metadata-only'),
});
export type MixedBinding = z.infer<typeof mixedBindingSchema>;
type Step = z.infer<typeof step>;
const refuse = (message: string): never => {
  throw new Fault(
    'MIXED_DEPENDENCY_UNSUPPORTED',
    message + ' Use separate database and application plans or an explicitly reviewed full plan.',
    5,
    'blocked',
  );
};
const opKind = (s: Step) => (s.action === 'replace-package' ? ('package' as const) : ('migration' as const));
function pageMentions(page: string, object: string, asPackage: boolean) {
  // A label, comment, bind name or string literal cannot establish the declared
  // dependency. Match local table bindings and executable SQL/PLSQL properties.
  const visit = (value: ApxValue, key: string): boolean => {
    if (typeof value === 'string') {
      if (!asPackage && key === 'tableName') return value.toUpperCase() === object;
      if (
        !/^(?:sqlQuery|sqlStatement|sqlExpression|plsqlCode|plsqlFunctionBody|plsqlExpression|functionBody)$/iu.test(
          key,
        )
      )
        return false;
      const tokens = sqlTokens(value);
      return tokens.some((token, i) => {
        if (
          token.literal ||
          token.value !== object ||
          tokens[i - 1]?.value === '.' ||
          tokens[i - 1]?.value === ':'
        )
          return false;
        if (!asPackage) return true;
        const member = tokens[i + 2];
        return (
          tokens[i + 1]?.value === '.' &&
          !!member &&
          !member.literal &&
          /^[A-Z][A-Z0-9_$#]*$/u.test(member.value)
        );
      });
    }
    if (typeof value !== 'object') return false;
    if (Array.isArray(value)) return value.some((item) => visit(item, key));
    return Object.entries(value).some(([child, part]) => visit(part, child));
  };
  const walk = (component: ApxComponent): boolean =>
    visit(component.props, '') || component.children.some(walk);
  try {
    return parseApexLang(page).some(walk);
  } catch {
    return refuse('The selected page cannot be inspected for the declared local database dependency.');
  }
}
function hasBodyHeader(unit: string[]) {
  return unit[unit.indexOf('PACKAGE') + 1] === 'BODY';
}
function validateStep(sql: string, s: Step) {
  const tokens = sqlTokens(sql)
    .filter((t) => !t.literal)
    .map((t) => t.value);
  const statements = inspectSql(sql);
  if (
    !statements.length ||
    statements.some((item) => item.object !== s.object) ||
    tokens.some((t) => /^(?:WWV_|APEX_|DBMS_SQL|EXECUTE|ALTER_SESSION)/u.test(t)) ||
    tokens.includes('@') ||
    tokens.includes('&')
  )
    refuse('A script includes unreviewed objects, dynamic SQL, client substitution or APEX metadata access.');
  if (s.action === 'replace-package') {
    const units = sql
      .split(/^\s*\/\s*$/mu)
      .map((unit) =>
        sqlTokens(unit)
          .filter((t) => !t.literal)
          .map((t) => t.value),
      )
      .filter((u) => u.length);
    if (
      s.column ||
      !/^\s*\/\s*$/mu.test(sql) ||
      !units.length ||
      units.length > 2 ||
      (units.length === 2 && (hasBodyHeader(units[0]!) || !hasBodyHeader(units[1]!))) ||
      statements.some((item) => item.action !== 'create-program') ||
      units.some((unit) => {
        const text = unit.join(' ');
        const header =
          /^CREATE OR REPLACE (?:(?:NON)?EDITIONABLE )?PACKAGE (?:BODY )?([A-Z][\w$#]*) (?:IS|AS|AUTHID) /u.exec(
            text,
          );
        return header?.[1] !== s.object || !/(?:^| )END (?:[A-Z][\w$#]* )?;$/u.test(text);
      })
    )
      refuse('Expected only CREATE OR REPLACE of one package specification and/or its body, in that order.');
    return (
      units.some(hasBodyHeader) || tokens.some((token) => ['PROCEDURE', 'FUNCTION', 'CURSOR'].includes(token))
    );
  }
  // Deliberately bounded table DDL. Each file is one statement with one testable result.
  if (
    statements.length !== 1 ||
    tokens.filter((t) => t === ';').length !== 1 ||
    tokens.at(-1) !== ';' ||
    tokens.includes('/') ||
    tokens.some((t) =>
      [
        'CASCADE',
        'AS',
        'SELECT',
        'PURGE',
        'RENAME',
        'TRUNCATE',
        'EXEC',
        'REFERENCES',
        'DEFAULT',
        'CONSTRAINT',
      ].includes(t),
    )
  )
    refuse('A migration must contain one bounded DDL statement with no indirect effects.');
  const text = tokens.join(' ');
  const simpleColumn =
    '[A-Z][A-Z0-9_$#]* (?:NUMBER|DATE|TIMESTAMP|VARCHAR2|CHAR)(?: \\( \\d+ (?:, \\d+ )?\\))?(?: NOT NULL)?';
  const expected =
    s.action === 'create-table'
      ? new RegExp(
          '^CREATE TABLE [A-Z][A-Z0-9_$#]* \\( ' + simpleColumn + '(?: , ' + simpleColumn + ')* \\) ;$',
          'u',
        )
      : s.action === 'drop-table'
        ? /^DROP TABLE [A-Z][A-Z0-9_$#]* ;$/u
        : s.action === 'add-column'
          ? new RegExp('^ALTER TABLE [A-Z][A-Z0-9_$#]* ADD (?:\\( )?' + simpleColumn + '(?: \\))? ;$', 'u')
          : /^ALTER TABLE [A-Z][A-Z0-9_$#]* DROP COLUMN [A-Z][A-Z0-9_$#]* ;$/u;
  if (
    !expected.test(text) ||
    s.action.endsWith('column') !== !!s.column ||
    (s.column && tokens[tokens[4] === '(' || tokens[4] === 'COLUMN' ? 5 : 4] !== s.column)
  )
    refuse('Declared migration does not match the reviewed object, operation and column.');
  return false;
}

/** No SQL is executed by this function. Recompute the same declaration from bytes on plan and apply. */
export async function bindMixed(
  ctx: ProjectContext,
  file: string,
  files: string[],
  sources: Record<string, string>,
  operations: RunOperation[],
  targetDigest: string,
  packages: Record<string, string>,
) {
  if (!file.startsWith('.apexrest/') || !file.endsWith('.json') || path.posix.normalize(file) !== file)
    refuse('Use a project-private .apexrest JSON dependency declaration.');
  const bytes = await readFile(await syncPath(ctx, file));
  if (bytes.length > 128 * 1024) refuse('Declaration exceeds 128 KiB.');
  const manifest = dependencyManifestSchema.parse(JSON.parse(bytes.toString('utf8')));
  if (
    files.length !== 1 ||
    manifest.page !== files[0] ||
    !scopedExportFile(manifest.page) ||
    /^pages\/p00000/u.test(manifest.page)
  )
    refuse('Declare exactly one existing non-global page.');
  const page = await readFile(
    await syncPath(ctx, path.posix.join(ctx.config.application.sourceDir, manifest.page)),
    'utf8',
  );
  if (manifest.kind === 'package-page') {
    if (
      manifest.steps.length !== 1 ||
      manifest.steps[0]!.action !== 'replace-package' ||
      manifest.qualificationRun ||
      operations.some((o) => o.kind === 'migration')
    )
      refuse('The package-page contract excludes migrations and multi-step changes.');
  } else {
    if (!manifest.qualificationRun || !manifest.steps.some((s) => s.action !== 'replace-package'))
      refuse('A migration requires an earlier qualified package-page run.');
    const prior = '.apexrest/deployments/' + manifest.qualificationRun + '/';
    try {
      const audit = z
        .strictObject({
          runId: z.uuid(),
          targetDigest: digest,
          planDigest: digest,
          unselectedBefore: digest,
          unselectedAfter: digest,
          oracleVerified: z.literal(true),
        })
        .parse(await readJson(await syncPath(ctx, prior + 'qualification.json')));
      const status = z
        .looseObject({
          runId: z.uuid(),
          state: z.literal('succeeded'),
          targetDigest: digest,
          planDigest: digest,
        })
        .parse(await readJson(await syncPath(ctx, prior + 'state.json')));
      const { digest: previous, ...priorPlan } = (await readJson(
        await syncPath(ctx, prior + 'plan.json'),
      )) as Record<string, unknown>;
      if (
        previous !== hash(canonical(priorPlan)) ||
        previous !== audit.planDigest ||
        priorPlan.schemaVersion !== 5 ||
        priorPlan.targetDigest !== targetDigest ||
        priorPlan.projectId !== ctx.config.projectId ||
        mixedBindingSchema.parse(priorPlan.mixed).manifest.kind !== 'package-page' ||
        audit.runId !== manifest.qualificationRun ||
        audit.runId !== status.runId ||
        audit.planDigest !== status.planDigest ||
        audit.targetDigest !== targetDigest ||
        status.targetDigest !== targetDigest ||
        audit.unselectedBefore !== audit.unselectedAfter
      )
        refuse(
          'The prior package-page Oracle qualification is missing, for another target or contains unrelated changes.',
        );
    } catch (error) {
      if (error instanceof Fault) throw error;
      refuse('The prior package-page Oracle qualification is missing, unreadable or incomplete.');
    }
  }
  const seen = new Set<string>(),
    pending = operations.filter((o) => o.kind === 'migration' || o.kind === 'package');
  const order: string[] = [];
  const requiredPackageBodies: string[] = [];
  for (const s of manifest.steps) {
    const kind = opKind(s);
    const prefix =
      (kind === 'package' ? ctx.config.database.packagesDir : ctx.config.database.migrationsDir) + '/';
    if (
      !s.file.startsWith(prefix) ||
      !s.file.endsWith('.sql') ||
      s.checksum !== sources[s.file] ||
      seen.has(s.file) ||
      new Set(s.requires).size !== s.requires.length ||
      s.requires.some((dep) => !seen.has(dep))
    )
      refuse('A script checksum, order or declared predecessor is unconfirmed.');
    if (kind === 'package' && !packages[s.file])
      refuse('A package replacement requires its prior successful checksum.');
    if (
      s.action !== 'drop-table' &&
      !manifest.steps.some((other) => other.requires.includes(s.file)) &&
      !pageMentions(page, s.object, kind === 'package')
    )
      refuse('The declared page dependency is not present in the selected source.');
    const script = await readFile(await syncPath(ctx, s.file));
    if (hash(script) !== s.checksum) refuse('A declared SQL script changed.');
    if (validateStep(script.toString('utf8'), s)) requiredPackageBodies.push(s.file);
    seen.add(s.file);
    if (pending.some((o) => o.file === s.file)) {
      const op = pending.shift()!;
      if (op.file !== s.file || op.sha256 !== s.checksum || op.kind !== kind)
        refuse('SQL order does not match the reviewed dependency graph.');
      order.push('before:' + s.file, 'execute:' + s.file);
    }
    order.push('after:' + s.file);
  }
  if (pending.length) refuse('Pending SQL is not included in the declaration.');
  order.push('import:' + manifest.page, 'readback:' + manifest.page);
  return mixedBindingSchema.parse({
    schemaVersion: 1,
    recoveryVersion: 1,
    file,
    digest: hash(bytes),
    manifest,
    ...(requiredPackageBodies.length ? { requiredPackageBodies } : {}),
    order,
    verification: 'pending-server-checks',
    backup: 'selected-apex-metadata-only',
  });
}

/** Fixed read-only catalog queries. Never evaluate SQL from a dependency file. */
export async function verifyMixedStep(
  oracle: OracleAdapter,
  connection: Connection,
  schema: string,
  s: Step,
  phase: 'before' | 'after',
  signal?: AbortSignal,
  requireBody = false,
) {
  const isPackage = s.action === 'replace-package';
  const present =
    phase === 'after' ? !s.action.startsWith('drop-') : !['create-table', 'add-column'].includes(s.action);
  const query = s.column
    ? `select t.object_name table_name,t.status table_status,c.column_name object_name,c.data_type object_type,
              case when c.column_name is null then 'ABSENT' else 'PRESENT' end column_state
       from all_objects t left join all_tab_columns c
       on c.owner=t.owner and c.table_name=t.object_name and c.column_name=:p_column
       where t.owner=:p_owner and t.object_name=:p_object and t.object_type='TABLE' and t.subobject_name is null`
    : "select object_name, object_type, status from all_objects where owner=:p_owner and object_name=:p_object and object_type in ('PACKAGE', 'PACKAGE BODY', 'TABLE') order by object_type";
  const rows = await oracle.jsonQuery(
    query,
    connection,
    { p_owner: schema, p_object: s.object, ...(s.column ? { p_column: s.column } : {}) },
    signal,
  );
  const table = rows[0];
  const ok = s.column
    ? rows.length === 1 &&
      table?.table_name === s.object &&
      table.table_status === 'VALID' &&
      (present
        ? table.column_state === 'PRESENT' && table.object_name === s.column
        : table.column_state === 'ABSENT' && table.object_name == null)
    : !present
      ? rows.length === 0
      : rows.length > 0 &&
        rows.every(
          (row) =>
            row.object_name === s.object &&
            row.status === 'VALID' &&
            (isPackage
              ? ['PACKAGE', 'PACKAGE BODY'].includes(String(row.object_type))
              : row.object_type === 'TABLE'),
        ) &&
        (!isPackage ||
          (rows.some((row) => row.object_type === 'PACKAGE') &&
            (!requireBody || phase === 'before' || rows.some((row) => row.object_type === 'PACKAGE BODY'))));
  if (!ok)
    throw new Fault(
      'MIXED_DEPENDENCY_CHECK_FAILED',
      'Expected ' +
        (present ? 'valid' : 'absent') +
        ' ' +
        s.object +
        (s.column
          ? '.' + s.column + ' on an existing valid table'
          : requireBody && phase === 'after'
            ? ' including its package body'
            : '') +
        ' ' +
        phase +
        ' ' +
        s.file +
        '. No later operation may run.',
      5,
      'blocked',
      { phase, file: s.file, object: s.object },
    );
  return { file: s.file, checksum: s.checksum, phase, object: s.object, observed: hash(canonical(rows)) };
}
