import { assertValidationInstallation, validateEffective, receiptReference } from './validation-receipts.ts';
import { withSqlclTimings, sqlclTimings } from './sqlcl-timings.ts';
import {
  appendJournal,
  writeJournal,
  parallelGroups,
  readDeploymentJournal,
  readAttestation,
  scriptEvidence,
  journalBinding,
  coordinationBoundary,
} from './deployment-journal.ts';
import { bindMixed, mixedBindingSchema, verifyMixedStep } from './mixed-deployment.ts';
import { freezeSources } from './source-freeze.ts';
import { correlationId, openSpan, spanned, traceReport } from './spans.ts';
import { withConnectedReads, withFreshConnectedReads } from './sqlcl-read-scope.ts';
import { currentPageSession } from './page-session.ts';
import { compilerPrewarmed } from './compiler-prewarm.ts';
import { pageProofEnabled, type PageExportCandidate } from './page-export-proof.ts';
import { observeExport } from './export-observations.ts';
import { chooseObservation, readExportProfile } from './export-strategy.ts';
import { withSourceWriter, assertReadable, assertSourceLease } from './source-lease.ts';
import path from 'node:path';
import { readFile, mkdir, cp, readdir, rename, rm, rmdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { atomicWrite, canonical, contained, exists, hash, inventory, readJson, writeJson } from './fs.ts';
import {
  environment,
  isProductionTarget,
  managedHome,
  parse,
  policy,
  refName,
  refuseProductionDeployment,
} from './config.ts';
import type { ProjectContext, Environment } from './config.ts';
import { resolveConnection } from './connections.ts';
import type { Connection } from './connections.ts';
import {
  pageRoots,
  together,
  checkPageDirectories,
  runPageImports,
  connectionLost as CONNECTION_LOST,
  type PageResults,
} from './page-imports.ts';
import { committedPages } from './source-journal.ts';
import { planPageDelivery } from './page-delivery.ts';
import { recordRevision, revisionOf } from './revision.ts';
import { Fault } from './result.ts';
import { OracleAdapter, SCRIPT_RESTRICT_LEVEL, sqlclToken } from './oracle.ts';
import { LocalDeploymentControl, coordination } from './deployment-control.ts';
import {
  SyncStore,
  checkpoint,
  privateCopy,
  syncPath,
  checkSnapshot,
  checkSyncBackup,
  targetDigest,
} from './sync.ts';
import { withRecoveryRead } from './sync.ts';
import type { SyncState } from './sync.ts';
import { deploymentBinding } from './composer/materializer.ts';
import { verifyDeploymentPredicates } from './composer/service.ts';
import { VERSION } from './version.ts';
import { inspectSql, executableSql, type DatabaseOperation } from './sql-review.ts';
import {
  APEXLANG_EQUIVALENCE_POLICIES,
  APEXLANG_EQUIVALENCE_POLICY,
  compareApplicationExports,
} from './apexlang-equivalence.ts';
import { databaseMeetsApex262Minimum, type TargetVersions } from './compatibility.ts';
import {
  generatedSourceNormalizations,
  lastImportRewrites,
  sourceDifferences,
  type SourceDifference,
  type SourceNormalization,
} from './sync-normalization.ts';
import {
  importOptions,
  importSelectionSchema,
  pageProofSchema,
  sourceRelease,
  selectImport,
  persistSnapshot,
  stageSelection,
  rebaseAfterImport,
  changedFiles,
  scopedExportFile,
  supportedFile,
  pickFiles,
  overlaySelection,
  type ImportOptions,
} from './partial-import.ts';
export type { ImportOptions } from './partial-import.ts';
export type DeploymentPlanOptions = ImportOptions;
export { targetDigest } from './sync.ts';
// The full-import path predates the 26.2 selector. Bind both paths to the
// actual Oracle-generated source stream, including plans saved by older builds.
async function importRelease(ctx: ProjectContext, directory: string) {
  const release = await sourceRelease(directory);
  const profile = ctx.config.toolchain.profile;
  if (profile && !release)
    throw new Fault(
      'APEX_PROFILE_MISMATCH',
      `Cannot identify the Oracle source release for the configured APEX ${profile} profile. Restore the original Oracle export.`,
      3,
      'blocked',
    );
  if (release && profile && release !== profile)
    throw new Fault(
      'APEX_PROFILE_MISMATCH',
      `Oracle source metadata identifies APEX ${release} but the project selects ${profile}. Use a matching project and export.`,
      3,
      'blocked',
    );
  return release;
}
function assertImportRelease(release: string, versions: TargetVersions) {
  if (
    versions.apexVersion.split('.').slice(0, 2).join('.') !== release ||
    (release === '26.2' && !databaseMeetsApex262Minimum(versions.databaseVersion))
  )
    throw new Fault(
      'APEX_VERSION_MISMATCH',
      `APEX ${release} sources cannot be imported on APEX ${versions.apexVersion} and database ${versions.databaseVersion}. Use a matching release and supported database.`,
      3,
      'blocked',
    );
}

/** The export a plan observed, kept in private project storage for its apply. */
const planObservationDirectory = (planId: string) => '.apexrest/plans/' + planId + '/live-before';
/**
 * Oracle errors after which the database session's fate is not known to the client (lost or
 * killed connection). An import that failed this way is never classified as rejected.
 */
const digestSchema = z.string().regex(/^[a-f0-9]{64}$/);
const filesSchema = z.record(z.string(), digestSchema);
const legacyPlanSchema = z.strictObject({
  schemaVersion: z.literal(1),
  id: z.uuid(),
  projectId: refName,
  projectRoot: z.string(),
  environment: refName,
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  sourceDigest: digestSchema,
  sources: filesSchema,
  configurationDigest: digestSchema,
  toolchainDigest: digestSchema,
  compiler: z.string(),
  validationReceipt: receiptReference.optional(),
  targetDigest: digestSchema,
  target: z.record(z.string(), z.unknown()),
  fingerprint: digestSchema,
  migrationHistory: z.array(z.record(z.string(), z.unknown())),
  // Package scripts already applied with these checksums are not re-run (absent in older plans).
  packageHistory: z.record(z.string(), digestSchema).optional(),
  // Always the local durable store; the shape is kept so existing plan digests stay stable.
  coordination: z.strictObject({
    backend: z.literal('local'),
    scope: z.literal('managed-home-schema'),
    storeDigest: digestSchema,
  }),
  // database-only plans run migrations and changed package scripts without an application import.
  scope: z.enum(['full-application-import', 'database-only']),
  operations: z.array(
    z.strictObject({
      kind: z.enum(['migration', 'package', 'import', 'verify']),
      file: z.string().optional(),
      sha256: digestSchema.optional(),
    }),
  ),
  risks: z.array(z.string()),
  databaseReview: z
    .strictObject({
      local: z.boolean(),
      localityEvidence: z.string(),
      operations: z.array(
        z.strictObject({
          file: z.string(),
          action: z.string(),
          object: z.string().nullable(),
          column: z.string().optional(),
          renamedTo: z.string().optional(),
          dangerous: z.boolean(),
          consequence: z.string(),
          dependencies: z.array(z.record(z.string(), z.unknown())),
          dependenciesStatus: z.enum(['read', 'unavailable', 'not-applicable']),
        }),
      ),
    })
    .optional(),
  approval: z.enum(['external-policy-required', 'task-authorized']),
  backupRequired: z.boolean(),
  digest: digestSchema,
  restore: z
    .strictObject({
      backupId: z.uuid(),
      checksum: digestSchema,
      alias: refName.optional(),
      format: z.literal('APEXLANG').optional(),
    })
    .optional(),
});
/** Reviewed plans are valid for at most this long after creation. */
export const PLAN_LIFETIME_MS = 30 * 60000;
const syncBindingSchema = z.strictObject({
  syncId: z.uuid(),
  revision: z.number().int().nonnegative(),
  baselineDigest: digestSchema,
  checkpointDigest: digestSchema,
  backupId: z.uuid(),
  backupChecksum: digestSchema,
});
const planV2Object = legacyPlanSchema.extend({
  schemaVersion: z.literal(2),
  mode: z.enum(['full-export', 'working-copy']),
  backupStrategy: z.enum(['fresh-export', 'initial-backup']),
  workingCopy: syncBindingSchema.nullable(),
});
type PlanMode = Pick<z.infer<typeof planV2Object>, 'mode' | 'backupStrategy' | 'workingCopy' | 'scope'>;
/** Working-copy mode and the sync binding always agree, whatever the plan imports. */
const bindsWorkingCopy = (plan: Pick<PlanMode, 'mode' | 'workingCopy'>) =>
  (plan.mode === 'working-copy') === (plan.workingCopy !== null);
/**
 * An import plan backs up a working copy from its initial baseline and anything else from a fresh
 * export. A database-only plan imports and backs up nothing: its strategy names how the target is
 * observed, which is always a fresh export, including when it binds a working copy.
 */
function checkPlanMode(plan: PlanMode, ctx: z.RefinementCtx) {
  const backupAgrees =
    plan.scope === 'database-only'
      ? plan.backupStrategy === 'fresh-export'
      : (plan.mode === 'working-copy') === (plan.backupStrategy === 'initial-backup');
  if (!backupAgrees || !bindsWorkingCopy(plan))
    ctx.addIssue({ code: 'custom', message: 'Plan mode, backup strategy and sync binding must agree.' });
}
const planV2Schema = planV2Object.superRefine(checkPlanMode);
export const composerBindingSchema = z.strictObject({
  generationDigest: digestSchema,
  blueprintDigest: digestSchema,
  stateDigest: digestSchema,
  lockDigest: digestSchema,
  catalogDigest: digestSchema,
  blueprintPath: z.string().min(1),
});
const planV3Schema = planV2Object
  .extend({ schemaVersion: z.literal(3), composer: composerBindingSchema })
  .superRefine(checkPlanMode);
const selectedPlanObject = planV2Object.extend({
  schemaVersion: z.literal(4),
  scope: z.enum(['full-application-import', 'selected-file-import']),
  composer: composerBindingSchema.nullable(),
  importSelection: importSelectionSchema,
});
function checkSelection(
  plan: Omit<z.infer<typeof selectedPlanObject>, 'schemaVersion'>,
  ctx: z.RefinementCtx,
) {
  const partial = plan.importSelection.resolvedMode === 'files';
  const delivery = plan.importSelection.pageDelivery;
  if (
    plan.importSelection.authorPlan &&
    (!partial ||
      plan.importSelection.requestedMode !== 'files' ||
      plan.restore ||
      plan.operations.some((o) => o.kind === 'migration' || o.kind === 'package'))
  )
    ctx.addIssue({
      code: 'custom',
      message: 'An author plan can bind only a page selection without database operations.',
    });
  if (
    plan.importSelection.observation?.pageProof &&
    (!plan.importSelection.authorPlan ||
      !partial ||
      plan.importSelection.files.length < 2 ||
      plan.importSelection.exportScope !== 'full' ||
      !plan.importSelection.capabilities.supported ||
      !plan.backupRequired ||
      plan.restore ||
      plan.importSelection.files.some((file) => !/^pages\/p\d{5}[-\w]*\.apx$/u.test(file)))
  )
    ctx.addIssue({
      code: 'custom',
      message: 'Native page evidence requires an authored multi-page import with a full observation.',
    });
  if (
    delivery &&
    (!partial ||
      plan.restore ||
      !plan.backupRequired ||
      !plan.importSelection.readbackPolicy ||
      !plan.importSelection.exportScope ||
      plan.importSelection.files.length < 2 ||
      delivery.groups.length > delivery.limit ||
      (delivery.strategy === 'parallel') !== delivery.groups.length > 1 ||
      canonical(delivery.groups.flat().sort()) !== canonical([...plan.importSelection.files].sort()) ||
      (delivery.strategy === 'parallel' &&
        (plan.risks.length ||
          plan.importSelection.dependencies.length ||
          !plan.importSelection.capabilities.supported)))
  )
    ctx.addIssue({
      code: 'custom',
      message: 'Concurrent page groups must partition one reviewed, supported page import.',
    });
  if (
    (partial && !!plan.restore && plan.restore.format !== 'APEXLANG') ||
    (plan.importSelection.requestedMode === 'files' && !partial) ||
    (plan.importSelection.requestedMode === 'full' && partial) ||
    (!partial && plan.mode === 'full-export' && plan.backupStrategy !== 'fresh-export') ||
    !bindsWorkingCopy(plan) ||
    (partial &&
      (!plan.importSelection.files.length ||
        !plan.importSelection.before ||
        !plan.importSelection.effective ||
        plan.backupStrategy !== 'fresh-export' ||
        !plan.workingCopy)) ||
    partial !== (plan.scope === 'selected-file-import') ||
    (!partial &&
      (plan.importSelection.files.length || plan.importSelection.before || plan.importSelection.effective))
  )
    ctx.addIssue({
      code: 'custom',
      message: 'Import selection, scope, snapshots and backup strategy must agree.',
    });
}
const planV4Schema = selectedPlanObject.superRefine((plan, ctx) => {
  checkSelection(plan, ctx);
  if (
    plan.importSelection.resolvedMode === 'files' &&
    plan.operations.some((op) => op.kind === 'migration' || op.kind === 'package')
  )
    ctx.addIssue({ code: 'custom', message: 'Mixed imports require a v5 dependency contract.' });
});
const planV5Schema = selectedPlanObject
  .extend({ schemaVersion: z.literal(5), mixed: mixedBindingSchema })
  .superRefine((plan, ctx) => {
    checkSelection(plan, ctx);
    if (
      plan.restore ||
      plan.scope !== 'selected-file-import' ||
      !plan.backupRequired ||
      !plan.packageHistory ||
      !plan.databaseReview ||
      plan.importSelection.requestedMode !== 'files' ||
      plan.importSelection.files.length !== 1 ||
      plan.importSelection.files[0] !== plan.mixed.manifest.page ||
      !plan.importSelection.before?.files[plan.mixed.manifest.page] ||
      !plan.importSelection.readbackPolicy ||
      !plan.importSelection.exportScope
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Mixed imports require one present, reviewed page and a scoped backup.',
      });
  });
export const deployPlanSchema = z.union([
  legacyPlanSchema,
  planV2Schema,
  planV3Schema,
  planV4Schema,
  planV5Schema,
]);
export type DeployPlan = z.infer<typeof deployPlanSchema>;
export type DeployState =
  | 'planned'
  | 'approved'
  | 'backing_up'
  | 'migrating'
  | 'importing'
  | 'verifying'
  | 'succeeded'
  | 'failed'
  | 'outcome_unknown';
const next: Record<DeployState, DeployState[]> = {
  planned: ['approved'],
  approved: ['backing_up'],
  backing_up: ['migrating'],
  migrating: ['importing', 'succeeded'],
  importing: ['verifying'],
  verifying: ['succeeded'],
  succeeded: [],
  failed: [],
  outcome_unknown: [],
};
export function assertTransition(from: DeployState, to: DeployState) {
  if (!next[from].includes(to) && !['failed', 'outcome_unknown'].includes(to))
    throw new Fault('INVALID_DEPLOY_STATE', `Invalid transition ${from} to ${to}.`, 5);
}
export function planDigest(value: Omit<DeployPlan, 'digest'> | DeployPlan) {
  const { digest: _digest, ...unsigned } = value as DeployPlan;
  return hash(canonical(unsigned));
}
// SQL*Plus/SQLcl client commands with their minimum abbreviation. A reviewed
// migration may contain SQL and PL/SQL only; client commands can run local
// programs, read or write files, switch connections or execute JavaScript.
const clientCommands: [string, number][] = [
  ['host', 2],
  ['start', 3],
  ['spool', 3],
  ['save', 3],
  ['store', 3],
  ['get', 3],
  ['edit', 2],
  ['connect', 4],
  ['disconnect', 4],
  ['password', 5],
  ['exit', 4],
  ['quit', 4],
  ['script', 6],
  ['javascript', 10],
  ['cd', 2],
  ['copy', 4],
  ['alias', 5],
  ['repeat', 6],
  ['load', 4],
  ['unload', 6],
  ['liquibase', 9],
  ['lb', 2],
  ['sshtunnel', 9],
  ['connmgr', 7],
  ['apex', 4],
  ['oci', 3],
  ['datapump', 8],
  ['dp', 2],
  ['cloudstorage', 12],
  ['cs', 2],
  ['soda', 4],
  ['mcp', 3],
];
const plsqlBlockStart =
  /^(?:begin|declare)\b|^create\s+(?:or\s+replace\s+)?(?:(?:editionable|noneditionable)\s+)?(?:and\s+(?:resolve|compile)\s+)?(?:noforce\s+)?(?:java|function|procedure|package|trigger|type|library)\b/i;
/** Unguessable end-of-script marker, so a user script cannot print it itself. */
export function scriptCompletionMarker() {
  return `APEXREST_SCRIPT_COMPLETE_${randomUUID().replaceAll('-', '')}`;
}
/** True only when the marker appears as a whole output line. */
export function scriptCompleted(output: string | undefined, marker: string) {
  return (output ?? '').split(/\r?\n/).some((line) => line.trim() === marker);
}
/**
 * Return 1-based line numbers that SQLcl could interpret as client commands.
 * Each line is tokenized after leading whitespace and leading block comments.
 * Literal/comment contents are masked while retaining line boundaries; they
 * do not become executable client commands. SQLcl still runs restricted.
 */
export function sqlclControlLines(sql: string): number[] {
  sql = executableSql(sql);
  const found: number[] = [];
  let block = false;
  sql.split(/\r\n|\r|\n/).forEach((raw, index) => {
    let line = raw;
    for (;;) {
      line = line.replace(/^\s+/, '');
      if (!line.startsWith('/*')) break;
      const end = line.indexOf('*/', 2);
      line = end < 0 ? '' : line.slice(end + 2);
    }
    if (!line || line.startsWith('--')) return;
    if (/^[/.]\s*$/.test(line)) {
      block = false;
      return;
    }
    if (/^[!$@]/.test(line)) {
      found.push(index + 1);
      return;
    }
    const word = /^[A-Za-z][A-Za-z0-9_$#]*/.exec(line)?.[0].toLowerCase();
    if (!word) return;
    const rest = line.slice(word.length).trimStart();
    if (word.length >= 3 && 'remark'.startsWith(word)) return;
    if (plsqlBlockStart.test(line)) block = true;
    // SQL clauses that share a command word on continuation lines.
    if ('start'.startsWith(word) && word.length >= 3 && /^with\b/i.test(rest)) return;
    if ('connect'.startsWith(word) && word.length >= 4 && /^by\b/i.test(rest)) return;
    // PL/SQL EXIT [label] [WHEN ...] inside a block buffer.
    if (block && word === 'exit') return;
    if (
      (word === 'whenever' && /\bcontinue\b/i.test(rest)) ||
      (word === 'set' && /^(?:logsource|editfile)\b/i.test(rest)) ||
      clientCommands.some(([name, min]) => word.length >= min && name.startsWith(word))
    )
      found.push(index + 1);
  });
  return found;
}
export function migrationRisk(sql: string): string[] {
  const risks: string[] = [];
  if (inspectSql(sql).some((operation) => operation.dangerous)) risks.push('database-mutation');
  if (sqlclControlLines(executableSql(sql)).length) risks.push('sqlcl-script-control');
  return risks;
}
const legacyRestoreRisk = 'legacy-sql-restore';
const legacyRestoreOperation = (backupId: string, file: string) => ({
  file: `.apexrest/backups/${backupId}/application/${file}`,
  action: legacyRestoreRisk,
  object: null,
  dangerous: true,
  consequence:
    'Executes PL/SQL from the backup in Oracle. Review application, schema and data effects in the complete script.',
  dependencies: [],
  dependenciesStatus: 'unavailable' as const,
});

/** Legacy Oracle exports are one file of slash-terminated blocks with a known client-side wrapper. */
async function readLegacyRestore(directory: string, checksum: string) {
  const files = await inventory(directory);
  if (hash(canonical(files)) !== checksum)
    throw new Fault('BACKUP_INVALID', 'Legacy restore source changed after review.', 5);
  const entries = Object.keys(files);
  const file = entries[0];
  if (entries.length !== 1 || !file || !/^f\d+\.sql$/i.test(file))
    throw new Fault('RESTORE_LAYOUT_UNSUPPORTED', 'Legacy restore requires one non-split export file.', 3);
  const bytes = await readFile(await contained(directory, file));
  if (hash(bytes) !== files[file]) throw new Fault('BACKUP_INVALID', 'Legacy restore file changed.', 5);
  const sql = bytes.toString('utf8');
  if (!Buffer.from(sql).equals(bytes) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(sql))
    throw new Fault(
      'BACKUP_INVALID',
      'Legacy restore requires UTF-8 text without client control characters.',
      5,
    );

  const lines = sql.split(/\r\n|\r|\n/u);
  let start: number | undefined;
  let blocks = 0;
  let footer = false;
  const unsupported = (line: number) =>
    new Fault(
      'UNSUPPORTED_SQL_CLIENT_COMMAND',
      `Legacy restore contains an unsupported command or export layout at line ${line + 1}.`,
      4,
      'blocked',
    );
  for (const [index, line] of lines.entries()) {
    const text = line
      .trim()
      .replace(/[\t ]+/gu, ' ')
      .toLowerCase();
    if (start === undefined) {
      if (!text || /^(?:--|(?:rem(?:ark)?|prompt)(?: |$))/u.test(text)) continue;
      if (
        !blocks &&
        !footer &&
        ['set define off verify off feedback off', 'whenever sqlerror exit sql.sqlcode rollback'].includes(
          text,
        )
      )
        continue;
      if (blocks && !footer && text === 'set verify on feedback on define on') {
        footer = true;
        continue;
      }
      if (footer || !/^(?:begin|declare)(?:\s|$)/u.test(text)) throw unsupported(index);
      start = index;
    }
    // These characters can direct the SQL client before Oracle parses the block.
    if (/^\s*[!$@#]|^\s*\.\s*$/u.test(line)) throw unsupported(index);
    if (/^\s*\/(?!\*)/u.test(line) && text !== '/') throw unsupported(index);
    if (text !== '/') continue;
    const block = lines.slice(start, index).join('\n');
    const commands = sqlclControlLines(block);
    if (commands.length) throw unsupported(start + commands[0]! - 1);
    const executable = executableSql(block).trim();
    if (!/\bend\s*;$/iu.test(executable) || /^\s*(?:set|whenever|prompt)\b/imu.test(executable))
      throw unsupported(index);
    blocks++;
    start = undefined;
  }
  if (!blocks || start !== undefined) throw unsupported(start ?? 0);
  return { file, bytes };
}
const securityHeader =
  /^(?:(?:authentication|authorization)(?:[-_ ]?scheme)?\s*[:=]|(?:authentication|authorization)\s*(?:\{|[\w.-]+\s*\())/i;
/**
 * APEXlang security attributes of one source file: `authentication: public`,
 * `authorizationScheme: @admin`, and the bodies of `authentication { ... }`,
 * `authentication name ( ... )` and `authorization name ( ... )` blocks.
 */
export function securityAttributes(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (depth > 0) {
      out.push(line);
      depth += (line.match(/[{(]/g)?.length ?? 0) - (line.match(/[})]/g)?.length ?? 0);
      continue;
    }
    if (!securityHeader.test(line)) continue;
    out.push(line);
    depth = Math.max(0, (line.match(/[{(]/g)?.length ?? 0) - (line.match(/[})]/g)?.length ?? 0));
  }
  return out;
}
/** Detect added, removed or edited security components and security attributes. */
export async function securityChanged(
  local: { root: string; files: Record<string, string> },
  server: { root: string; files: Record<string, string> },
) {
  const read = async (root: string, files: Record<string, string>, file: string) =>
    files[file] === undefined ? [] : securityAttributes(await readFile(await contained(root, file), 'utf8'));
  for (const file of new Set([...Object.keys(server.files), ...Object.keys(local.files)])) {
    if (local.files[file] === server.files[file]) continue;
    if (/authenticat|authoriz/i.test(file)) return true;
    if (
      canonical(await read(local.root, local.files, file)) !==
      canonical(await read(server.root, server.files, file))
    )
      return true;
  }
  return false;
}
// A metadata-only restore always needs an exact grant. Only additional risks
// can depend on locality. Use the same rule for the host and the worker.
export const requiresLocalityCheck = (plan: Pick<DeployPlan, 'risks'>) =>
  plan.risks.some((risk) => risk !== 'application-restore');
export async function authorizePlan(ctx: ProjectContext, plan: DeployPlan, env: Environment, local = false) {
  if (await isProductionTarget(env, plan.targetDigest))
    throw new Fault(
      'PRODUCTION_DEPLOY_DENIED',
      'The plugin never deploys or restores production-marked targets.',
      4,
      'blocked',
    );
  if (plan.risks.some((r) => r.startsWith('sqlcl-script-control')))
    throw new Fault(
      'UNSUPPORTED_SQL_CLIENT_COMMAND',
      'Database scripts must contain reviewed SQL/PLSQL only; external script and host commands are unsupported.',
      4,
      'blocked',
    );
  const grants = (await policy()).grants;
  const grant = grants.find(
    (g) =>
      g.projectRoot === ctx.root &&
      g.targetDigest === plan.targetDigest &&
      g.operations.includes('deploy') &&
      g.planDigest === plan.digest &&
      Date.parse(g.expiresAt) > Date.now() &&
      Date.parse(g.expiresAt) <= Date.parse(plan.expiresAt),
  );
  if (!grant)
    throw new Fault(
      'DEPLOY_APPROVAL_REQUIRED',
      'The application task must authorize this exact project, target and plan.',
      4,
      'blocked',
    );
  if (
    !local &&
    requiresLocalityCheck(plan) &&
    (!plan.risks.filter((r) => r !== 'application-restore').every((r) => grant.confirmedRisks?.includes(r)) ||
      (plan.risks.includes(legacyRestoreRisk) && !grant.confirmationRequest?.trim()))
  )
    throw new Fault(
      'DATABASE_CONFIRMATION_REQUIRED',
      'Remote database or security changes require human confirmation of this exact plan.',
      4,
      'blocked',
    );
}
const migrationName = /^(\d{4,})__[A-Za-z0-9_-]+\.sql$/;
const migrationVersion = (file: string) => BigInt(migrationName.exec(path.basename(file))?.[1] ?? '-1');
/** Migrations run in numeric version order, then package files by path. */
function operationOrder(a: DeployPlan['operations'][number], b: DeployPlan['operations'][number]) {
  const kind = (a.kind === 'migration' ? 0 : 1) - (b.kind === 'migration' ? 0 : 1);
  if (kind) return kind;
  if (a.kind === 'migration' && b.kind === 'migration') {
    const left = migrationVersion(a.file ?? ''),
      right = migrationVersion(b.file ?? '');
    if (left !== right) return left < right ? -1 : 1;
  }
  return (a.file ?? '').localeCompare(b.file ?? '');
}
/** Flat, uniquely versioned migration files; new versions must follow applied history. */
function checkMigrations(
  ctx: ProjectContext,
  sources: Record<string, string>,
  history: Record<string, unknown>[],
) {
  const prefix = ctx.config.database.migrationsDir + '/';
  const versions = new Map<bigint, string>();
  const applied = new Set(history.map((row) => String(row.version)));
  let highest = -1n;
  for (const row of history) {
    const match = migrationName.exec(String(row.version));
    if (match && BigInt(match[1]!) > highest) highest = BigInt(match[1]!);
  }
  for (const file of Object.keys(sources)) {
    if (!file.startsWith(prefix)) continue;
    const name = file.slice(prefix.length);
    if (name.includes('/'))
      throw new Fault(
        'INVALID_MIGRATION_LAYOUT',
        `Migration ${file} is in a subdirectory. Keep migrations directly in ${ctx.config.database.migrationsDir}.`,
        2,
      );
    const match = migrationName.exec(name);
    if (!match)
      throw new Fault(
        'INVALID_MIGRATION_NAME',
        'Use ordered immutable migration names such as 0001__customers.sql.',
        2,
      );
    const version = BigInt(match[1]!);
    const duplicate = versions.get(version);
    if (duplicate)
      throw new Fault(
        'DUPLICATE_MIGRATION_VERSION',
        `Migrations ${duplicate} and ${name} share version ${match[1]}. Use one file per version.`,
        2,
      );
    versions.set(version, name);
    if (!applied.has(name) && version < highest)
      throw new Fault(
        'MIGRATION_OUT_OF_ORDER',
        `New migration ${name} is older than the highest applied version. Give it a higher version.`,
        5,
      );
  }
}
/**
 * Files whose server bytes differ from the trusted checkpoint only by Oracle's
 * canonical export form (proven by the selected-source equivalence policy). They
 * are not remote changes: the server holds what the checkpoint recorded.
 */
async function canonicalOnlyChanges(
  ctx: ProjectContext,
  baseline: { directory: string; files: Record<string, string> },
  exported: { directory: string; files: Record<string, string> },
  files: string[],
) {
  const candidates = files.filter(
    (file) => file.endsWith('.apx') && baseline.files[file] && exported.files[file],
  );
  if (!candidates.length) return new Set<string>();
  const comparison = await compareApplicationExports(
    await syncPath(ctx, baseline.directory),
    exported.directory,
    pickFiles(baseline.files, candidates),
    pickFiles(exported.files, candidates),
    candidates,
  );
  return new Set(candidates.filter((file) => !comparison.mismatchedFiles.includes(file)));
}

/** Application source files keyed relative to the application source directory. */
function applicationFiles(ctx: ProjectContext, sources: Record<string, string>) {
  const prefix = ctx.config.application.sourceDir + '/';
  return Object.fromEntries(
    Object.entries(sources)
      .filter(([file]) => file.startsWith(prefix))
      .map(([file, sha]) => [file.slice(prefix.length), sha]),
  );
}
export async function sourceInventory(ctx: ProjectContext) {
  const files: Record<string, string> = {};
  for (const relative of [
    ctx.config.application.sourceDir,
    ctx.config.database.migrationsDir,
    ctx.config.database.packagesDir,
  ]) {
    const dir = await contained(ctx.root, relative);
    if (await exists(dir))
      for (const [file, sha] of Object.entries(await inventory(dir))) files[relative + '/' + file] = sha;
  }
  for (const relative of ['package.json', 'package-lock.json'])
    if (await exists(path.join(ctx.root, relative)))
      files[relative] = hash(await readFile(await contained(ctx.root, relative)));
  return Object.fromEntries(Object.entries(files).sort());
}
/**
 * What a confirmed, verified full application import left on the server: the exact
 * application sources it imported and the target identity and update metadata read right
 * after it. Written into the run directory before the run is recorded as succeeded.
 */
const postImportSchema = z.strictObject({
  schemaVersion: z.literal(1),
  runId: z.uuid(),
  planDigest: digestSchema,
  projectId: refName,
  projectRoot: z.string(),
  environment: refName,
  targetDigest: digestSchema,
  sourceDir: z.string(),
  applicationDigest: digestSchema,
  target: z.record(z.string(), z.unknown()),
  metadata: z.strictObject({ lastUpdatedOn: z.string().nullable(), lastUpdatedBy: z.string().nullable() }),
  observedAt: z.iso.datetime(),
});
const POST_IMPORT_FILE = 'post-import.json';
/** Why the last recorded import does not explain a local/server difference. */
type ImportProofRefusal = 'no-recorded-import' | 'local-changed-since-import' | 'server-changed-since-import';
/**
 * The run that proves the local application sources are exactly what this project last
 * imported, in full, to this target, and that the server has not been updated since. Every
 * binding is read from the run's integrity-checked plan and its post-import record; the
 * current target and update metadata must equal those observed right after that import.
 */
async function lastImportProof(
  ctx: ProjectContext,
  name: string,
  env: Environment,
  local: Record<string, string>,
  current: { target: unknown; metadata: unknown },
): Promise<{ runId: string; observedAt: string } | { refused: ImportProofRefusal }> {
  const runs = path.join(ctx.root, '.apexrest/deployments');
  let refused: ImportProofRefusal = 'no-recorded-import';
  let proof: { runId: string; observedAt: string } | null = null;
  const entries = (await exists(runs)) ? await readdir(runs, { withFileTypes: true }) : [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const runDir = path.join(runs, entry.name);
    try {
      if (!(await exists(path.join(runDir, POST_IMPORT_FILE)))) continue;
      const record = postImportSchema.parse(await readJson(path.join(runDir, POST_IMPORT_FILE)));
      const plan = deployPlanSchema.parse(await readJson(path.join(runDir, 'plan.json')));
      const state = (await readJson(path.join(runDir, 'state.json'))) as { runId?: unknown; state?: unknown };
      const files = applicationFiles(ctx, plan.sources);
      if (
        record.runId !== entry.name ||
        state.runId !== record.runId ||
        state.state !== 'succeeded' ||
        plan.digest !== planDigest(plan) ||
        record.planDigest !== plan.digest ||
        plan.restore ||
        plan.scope !== 'full-application-import' ||
        ((plan.schemaVersion === 4 || plan.schemaVersion === 5) &&
          plan.importSelection.resolvedMode === 'files') ||
        plan.projectId !== ctx.config.projectId ||
        record.projectId !== ctx.config.projectId ||
        plan.projectRoot !== ctx.root ||
        record.projectRoot !== ctx.root ||
        plan.environment !== name ||
        record.environment !== name ||
        plan.targetDigest !== targetDigest(env) ||
        record.targetDigest !== targetDigest(env) ||
        record.sourceDir !== ctx.config.application.sourceDir ||
        record.applicationDigest !== hash(canonical(files))
      )
        continue;
      if (canonical(files) !== canonical(local)) {
        if (refused === 'no-recorded-import') refused = 'local-changed-since-import';
        continue;
      }
      if (
        canonical(record.target) !== canonical(current.target) ||
        canonical(record.metadata) !== canonical(current.metadata)
      ) {
        refused = 'server-changed-since-import';
        continue;
      }
      if (!proof || record.observedAt > proof.observedAt)
        proof = { runId: record.runId, observedAt: record.observedAt };
    } catch {
      // An unreadable or foreign run record proves nothing.
    }
  }
  return proof ?? { refused };
}
/** Bounded file lists for a SYNC_SOURCE_CONFLICT diagnostic and its result data. */
function sourceConflict(differences: SourceDifference[], reason?: ImportProofRefusal) {
  const names = (change: SourceDifference['change']) =>
    differences.filter((entry) => entry.change === change).map((entry) => entry.file);
  const added = names('added'),
    removed = names('removed'),
    changed = names('changed');
  const shown = differences
    .slice(0, 10)
    .map((entry) => `${entry.file} (${entry.change})`)
    .join(', ');
  const explanation =
    reason === 'local-changed-since-import'
      ? ' The local sources are not the ones last imported to this target.'
      : reason === 'server-changed-since-import'
        ? ' The server changed after the last recorded import of these sources.'
        : reason === 'no-recorded-import'
          ? ' No recorded import of these sources to this target explains the difference.'
          : '';
  return new Fault(
    'SYNC_SOURCE_CONFLICT',
    `Local sources differ from the expected inventory in ${differences.length} file${differences.length === 1 ? '' : 's'}: ${shown}${differences.length > 10 ? ', ...' : ''}.${explanation} Staged artifacts were retained; local files were preserved.`,
    5,
    'failed',
    {
      diagnostics: differences.map((entry) => ({
        code: 'SYNC_SOURCE_CONFLICT',
        file: entry.file,
        message:
          entry.change === 'added'
            ? 'Local file is absent from the expected inventory.'
            : entry.change === 'removed'
              ? 'Expected file is missing locally.'
              : 'Local file differs from the expected inventory.',
      })),
      differingFileCount: differences.length,
      addedFiles: added.slice(0, 50),
      removedFiles: removed.slice(0, 50),
      changedFiles: changed.slice(0, 50),
      fileListsTruncated: [added, removed, changed].some((list) => list.length > 50),
      ...(reason ? { importProof: reason } : {}),
    },
  );
}
export class DeploymentService {
  constructor(private oracle = new OracleAdapter()) {}
  async localTarget(ctx: ProjectContext, plan: Pick<DeployPlan, 'environment'>) {
    const env = environment(ctx, plan.environment);
    if (typeof this.oracle.connectionLocality !== 'function')
      return { local: false, evidence: 'unconfirmed-connection-endpoint' };
    const connection = await resolveConnection(env.deployConnectionRef);
    await this.oracle.verifyTarget(env, connection);
    return this.oracle.connectionLocality(connection);
  }
  async databaseReview(ctx: ProjectContext, plan: DeployPlan) {
    const env = environment(ctx, plan.environment);
    const databaseOperations: Array<
      DatabaseOperation & {
        file: string;
        dependencies: Record<string, unknown>[];
        dependenciesStatus: 'read' | 'unavailable' | 'not-applicable';
      }
    > = [];
    for (const operation of plan.operations) {
      if (!operation.file || !['migration', 'package'].includes(operation.kind)) continue;
      const sql = await readFile(await contained(ctx.root, operation.file), 'utf8');
      for (const described of inspectSql(sql)) {
        let dependencies: Record<string, unknown>[] = [],
          dependenciesStatus: 'read' | 'unavailable' | 'not-applicable' = 'not-applicable';
        if (
          described.object &&
          ['drop-table', 'rename-column', 'alter-table', 'rename-object'].includes(described.action)
        ) {
          dependenciesStatus = 'unavailable';
          if (typeof this.oracle.databaseDependencies === 'function') {
            try {
              dependencies = await this.oracle.databaseDependencies(
                env.parsingSchema,
                described.object,
                await resolveConnection(env.readConnectionRef),
              );
              dependenciesStatus = 'read';
            } catch {
              /* Explicitly unavailable, never claim an empty dependency result. */
            }
          }
        }
        databaseOperations.push({ ...described, file: operation.file, dependencies, dependenciesStatus });
      }
    }
    const locality =
      databaseOperations.length || plan.risks.length
        ? await this.localTarget(ctx, plan)
        : { local: false, evidence: 'not-needed-for-application-import' };
    return { local: locality.local, localityEvidence: locality.evidence, operations: databaseOperations };
  }
  async history(env: Environment, _connection: Connection) {
    // Migration history is local and durable; no Oracle control table is read.
    return new LocalDeploymentControl(env).history();
  }
  /**
   * Keep the export a plan observed. Apply reuses it as the pre-import backup instead of
   * exporting the same content again (planObservation). Keeping it is an optimization:
   * when it fails, apply exports as before.
   */
  private async keepPlanObservation(ctx: ProjectContext, planId: string, exported: string) {
    const directory = planObservationDirectory(planId);
    try {
      await rm(await syncPath(ctx, directory), { recursive: true, force: true });
      await persistSnapshot(ctx, exported, directory);
    } catch {
      await rm(await syncPath(ctx, directory), { recursive: true, force: true }).catch(() => {});
    }
  }
  /**
   * The plan's kept export, proven to be the one the plan fingerprinted: target identity and
   * migration history are read again and, together with the kept files' digest, must reproduce
   * `plan.fingerprint`. The kept copy cannot be altered without breaking that fingerprint.
   * Server content that changed after the plan is not seen here; the fresh export immediately
   * before the first write (checkBeforeImport) must still equal the plan, which also proves the
   * kept copy equals the server state the write replaces. Returns null when there is nothing
   * usable; the caller then exports.
   */
  private async planObservation(
    ctx: ProjectContext,
    plan: DeployPlan,
    env: Environment,
    connection: Connection,
    includeVersions: boolean,
  ) {
    try {
      const directory = await syncPath(ctx, planObservationDirectory(plan.id));
      if (!(await exists(directory))) return null;
      const files = await inventory(directory);
      const digest = hash(canonical(files));
      const inspection =
        includeVersions && this.oracle.versionedTarget
          ? await this.oracle.versionedTarget(env, connection)
          : null;
      const target = inspection?.target ?? (await this.oracle.verifyTarget(env, connection));
      if (!target.application) return null;
      const history = await this.history(env, connection);
      const fingerprint = hash(canonical({ target, history, exportDigest: digest }));
      if (fingerprint !== plan.fingerprint) return null;
      return {
        target,
        history,
        exported: { directory, files, digest },
        versions: inspection?.versions ?? null,
        fingerprint,
        kept: true as const,
      };
    } catch {
      return null;
    }
  }
  async fingerprint(
    env: Environment,
    connection: Connection,
    selection?: {
      files: string[];
      source: string;
      knownFiles: Record<string, string>;
      exportScope?: 'selected' | 'full';
      pageConcurrency?: number;
      candidate?: PageExportCandidate;
      monitor?: { ctx: ProjectContext; apexVersion: string; compilerVersion: string; target: unknown };
    },
    observed?: {
      target: Awaited<ReturnType<OracleAdapter['verifyTarget']>>;
      versions: Awaited<ReturnType<OracleAdapter['targetVersions']>>;
    },
    expectedRelease: string | null = null,
  ) {
    const inspection =
      observed ??
      ((selection || expectedRelease) && this.oracle.versionedTarget
        ? await this.oracle.versionedTarget(env, connection, undefined, !!selection?.candidate)
        : null);
    const target = inspection?.target ?? (await this.oracle.verifyTarget(env, connection));
    // A mismatched export cannot be used for review or backup. Check the
    // release in the identity batch before starting a potentially large copy.
    const versions =
      inspection?.versions ?? (expectedRelease ? await this.oracle.targetVersions(connection) : null);
    if (expectedRelease && versions) assertImportRelease(expectedRelease, versions);
    const history = await this.history(env, connection);
    const selectedExport = async (scope: NonNullable<typeof selection>) => {
      const run = () =>
        this.oracle.exportSelection(
          env,
          connection,
          scope.files,
          scope.source,
          scope.knownFiles,
          scope.exportScope,
          undefined,
          scope.pageConcurrency,
          scope.candidate,
          target,
        );
      const watch = scope.monitor;
      if (scope.candidate || !watch || canonical(watch.target) !== canonical(target)) return run();
      return observeExport(
        watch.ctx,
        {
          targetDigest: targetDigest(env),
          applicationId: env.applicationId,
          apexVersion: watch.apexVersion,
          compilerVersion: watch.compilerVersion,
        },
        scope.files,
        scope.exportScope ?? 'selected',
        run,
      );
    };
    const exported = target.application
      ? selection
        ? await selectedExport(selection)
        : await this.oracle.exportApplication(env, connection, 'APEXLANG')
      : null;
    return {
      target,
      history,
      exported,
      versions,
      fingerprint: hash(canonical({ target, history, exportDigest: exported?.digest ?? null })),
    };
  }
  async workingFingerprint(
    ctx: ProjectContext,
    name: string,
    state: SyncState,
    observedConnection?: Connection,
    includeVersions = false,
  ) {
    const env = environment(ctx, name),
      connection = observedConnection ?? (await resolveConnection(env.readConnectionRef));
    const { target, metadata, versions } = await this.oracle.targetWithMetadata(
      env,
      connection,
      includeVersions,
    );
    if (
      !target.application ||
      canonical(target) !== canonical(state.target) ||
      canonical(metadata) !== canonical(state.observedMetadata)
    )
      throw new Fault(
        'SYNC_SERVER_CHANGED',
        'Target or update metadata changed. Explicit refresh is required after external edits.',
        5,
      );
    const history = await this.history(env, connection);
    return {
      target,
      history,
      metadata,
      exported: checkpoint(state),
      versions: versions ?? null,
      fingerprint: hash(canonical({ target, history, metadata })),
    };
  }
  /**
   * What changed on the server since the working copy's checkpoint (for example Page Designer
   * edits), next to what changed locally. Read-only: one export, nothing is written to the
   * project sources, the sync state or Oracle. Server rewrites that are canonical forms of the
   * same source are not reported. Without a checkpoint the server is compared with local files.
   */
  async serverChanges(ctx: ProjectContext, name: string) {
    return withConnectedReads(async () => {
      const env = environment(ctx, name),
        store = new SyncStore(ctx, env, name),
        connection = await resolveConnection(env.readConnectionRef);
      const stored = await store.read();
      const state = stored && stored.status !== 'invalidated' ? stored : null;
      if (state) await store.validate(state);
      const target = await this.oracle.verifyTarget(env, connection);
      if (!target.application)
        throw new Fault(
          'APPLICATION_NOT_FOUND',
          `Application ${env.applicationId} does not exist in workspace ${env.workspace}; there is nothing to compare.`,
          3,
          'blocked',
        );
      const exported = await this.oracle.exportApplication(env, connection, 'APEXLANG');
      try {
        const local = applicationFiles(ctx, await sourceInventory(ctx));
        const kind = (before: Record<string, string>, after: Record<string, string>, file: string) =>
          !after[file] ? 'deleted' : !before[file] ? 'added' : 'modified';
        if (!state) {
          const differs = changedFiles(exported.files, local);
          return {
            baseline: 'none',
            completeness: 'textual-file-hashes-only',
            differsFromLocal: differs.map((file) => ({ file, local: kind(exported.files, local, file) })),
            nextAction: differs.length
              ? 'No sync checkpoint exists, so server and local edits cannot be told apart. apexrest_apex_sync action:init on unchanged sources records one.'
              : 'Server and local sources are identical.',
          };
        }
        const baseline = checkpoint(state);
        const changed = changedFiles(baseline.files, exported.files);
        const canonicalOnly = await canonicalOnlyChanges(ctx, baseline, exported, changed);
        const server = changed.filter((file) => !canonicalOnly.has(file));
        const localChanged = changedFiles(baseline.files, local);
        const conflicts = server.filter(
          (file) => localChanged.includes(file) && exported.files[file] !== local[file],
        );
        return {
          baseline: state.lastSuccessfulImport ? 'last-successful-import' : 'initial-baseline',
          completeness: 'textual-file-hashes-only',
          serverChanged: server.map((file) => ({ file, change: kind(baseline.files, exported.files, file) })),
          localChanged: localChanged.map((file) => ({ file, change: kind(baseline.files, local, file) })),
          conflicts,
          nextAction: conflicts.length
            ? 'The same files changed on the server and locally. Reconcile them before shipping; ship refuses to overwrite them.'
            : server.length
              ? localChanged.length
                ? 'Server and local changes touch different files: a selected-file ship keeps the server changes. apexrest_apex_sync action:refresh needs clean local sources.'
                : 'apexrest_apex_sync action:refresh brings the server changes into the working copy.'
              : 'The server matches the checkpoint.',
        };
      } finally {
        await this.oracle.discardStage?.((exported as { stage?: string }).stage);
      }
    });
  }
  async sync(
    ctx: ProjectContext,
    name: string,
    action: 'init' | 'status' | 'refresh' | 'invalidate',
    signal?: AbortSignal,
  ) {
    const env = environment(ctx, name),
      store = new SyncStore(ctx, env, name);
    if (action === 'status') return store.status();
    // Reuse only the read connection. Identity, metadata and exports are fresh observations.
    return withConnectedReads(() =>
      withSourceWriter(ctx, () =>
        store.lock(async () => {
          const previous = await store.read(action === 'refresh' || action === 'invalidate');
          if (previous && ['importing', 'outcome_unknown'].includes(previous.status))
            throw new Fault(
              'SYNC_BLOCKED',
              'An interrupted import needs reconciliation; sync cannot clear its ownership.',
              5,
            );
          if (action === 'invalidate') {
            if (previous)
              await store.write({ ...previous, status: 'invalidated', revision: previous.revision + 1 });
            return store.status();
          }
          if (action === 'init' && previous && previous.status !== 'invalidated') {
            await store.validate(previous);
            return store.status();
          }
          if (await isProductionTarget(env))
            throw new Fault(
              'SYNC_SCOPE_UNSUPPORTED',
              'Working copies support existing development/test applications only.',
              5,
            );
          if (
            ctx.config.application.sourceDir.startsWith('.apexrest') ||
            ctx.config.application.sourceDir === '.'
          )
            throw new Fault(
              'SYNC_PATH_UNSAFE',
              'Working sources must be separate from private control storage.',
              5,
            );
          if (action === 'refresh' && previous) {
            await checkSnapshot(ctx, checkpoint(previous));
            const source = await syncPath(ctx, previous.sourceDir);
            if (
              !(await exists(source)) ||
              canonical(await inventory(source)) !== canonical(checkpoint(previous).files)
            )
              throw new Fault(
                'SYNC_DIRTY',
                'Save and reconcile local edits before refresh. No export was performed.',
                5,
              );
          }
          const readConnection = await resolveConnection(env.readConnectionRef),
            deployConnection = await resolveConnection(env.deployConnectionRef),
            runId = randomUUID();
          await new LocalDeploymentControl(env).acquire(runId, false);
          try {
            if (signal?.aborted)
              throw new Fault('CANCELLED', 'Sync cancelled before export.', 6, 'cancelled');
            const target = await this.oracle.verifyTarget(env, readConnection, undefined, signal);
            if (!target.application)
              throw new Fault('SYNC_SCOPE_UNSUPPORTED', 'Sync requires an existing application.', 5);
            const metadata = await this.oracle.applicationMetadata(env, readConnection, signal);
            const exported = await this.oracle.exportApplication(env, readConnection, 'APEXLANG', signal, {
              project: ctx.root,
              workspace: target.workspace.workspace_id,
              alias: typeof target.application.alias === 'string' ? target.application.alias : '',
            });
            try {
              const syncId = randomUUID(),
                backupId = randomUUID();
              const baselineDir =
                '.apexrest/sync/' + targetDigest(env) + '/baselines/' + syncId + '/application';
              const baselineRoot = await syncPath(ctx, baselineDir),
                backupRoot = await syncPath(ctx, '.apexrest/backups/' + backupId);
              await mkdir(path.dirname(baselineRoot), { recursive: true, mode: 0o700 });
              await privateCopy(exported.directory, baselineRoot);
              const baseline = { directory: baselineDir, files: exported.files, digest: exported.digest };
              await checkSnapshot(ctx, baseline);
              await mkdir(backupRoot, { recursive: true, mode: 0o700 });
              await privateCopy(exported.directory, path.join(backupRoot, 'application'));
              await writeJson(path.join(backupRoot, 'backup.json'), {
                schemaVersion: 1,
                backupId,
                targetDigest: targetDigest(env),
                environment: name,
                digest: exported.digest,
                files: exported.files,
                format: 'APEXLANG',
                scope: 'full',
                restoreProcedure:
                  'Reviewed APEXlang import; application metadata only. Schema/data recovery is separate.',
              });
              await checkSyncBackup(ctx, { backupId, checksum: exported.digest }, targetDigest(env), name);
              const observedTarget = await this.oracle.verifyTarget(env, readConnection, undefined, signal);
              const observedMetadata = await this.oracle.applicationMetadata(env, readConnection, signal);
              if (
                canonical(target) !== canonical(observedTarget) ||
                canonical(metadata) !== canonical(observedMetadata)
              )
                throw new Fault(
                  'SYNC_SERVER_CHANGED',
                  'Application changed during sync. Staged artifacts were retained.',
                  5,
                );
              await this.lease(env, runId, false);
              if (signal?.aborted)
                throw new Fault('CANCELLED', 'Sync cancelled before installing sources.', 6, 'cancelled');
              const state: SyncState = {
                schemaVersion: 1,
                syncId,
                revision: (previous?.revision ?? -1) + 1,
                projectRoot: ctx.root,
                projectId: ctx.config.projectId,
                environment: name,
                targetDigest: targetDigest(env),
                target,
                sourceDir: ctx.config.application.sourceDir,
                toolchainDigest: hash(
                  await readFile(await contained(ctx.root, ctx.config.toolchain.lockFile)),
                ),
                runtimeVersion: VERSION,
                compilerVersion: exported.compiler.version,
                exportedAt: new Date().toISOString(),
                baseline,
                backup: { backupId, checksum: exported.digest },
                observedMetadata: metadata,
                lastSuccessfulImport: null,
                status: 'ready',
                importingRunId: null,
              };
              const source = await syncPath(ctx, ctx.config.application.sourceDir);
              const refreshKnown =
                action === 'refresh' && previous?.sourceDir === ctx.config.application.sourceDir;
              let normalized: SourceNormalization[] = [];
              let adoptedFromRun: string | undefined;
              if (await exists(source)) {
                const expected = refreshKnown ? checkpoint(previous!).files : exported.files;
                const local = await inventory(source);
                const differences = sourceDifferences(local, expected);
                if (differences.length) {
                  // A freshly generated app differs from its own server export only where Oracle
                  // rewrites it on import. Those files alone are adopted from the server.
                  let adopt =
                    action === 'init'
                      ? await generatedSourceNormalizations(
                          source,
                          baselineRoot,
                          local,
                          expected,
                          env.applicationId,
                        )
                      : undefined;
                  let proof: Awaited<ReturnType<typeof lastImportProof>> | undefined;
                  if (!adopt && action === 'init') {
                    // Local sources that are exactly this project's last verified full import to this
                    // target, with the server unchanged since, differ from the export only by Oracle's
                    // import rewrites. Those sources stay in the run's frozen snapshot.
                    proof = await lastImportProof(ctx, name, env, local, { target, metadata });
                    if (!('refused' in proof)) {
                      adopt = lastImportRewrites(local, expected);
                      adoptedFromRun = proof.runId;
                    }
                  }
                  // Any other difference is a real local edit and stays a conflict.
                  if (!adopt)
                    throw sourceConflict(
                      differences,
                      proof && 'refused' in proof ? proof.refused : undefined,
                    );
                  for (const change of adopt) {
                    const target = await contained(source, change.file);
                    await assertSourceLease(ctx);
                    if (change.action === 'removed') await rm(target);
                    else {
                      await mkdir(path.dirname(target), { recursive: true });
                      await cp(await contained(baselineRoot, change.file), target, { force: true });
                    }
                  }
                  const installed = await inventory(source);
                  if (canonical(installed) !== canonical(expected))
                    throw sourceConflict(sourceDifferences(installed, expected));
                  normalized = adopt;
                }
                if (refreshKnown) {
                  // Preserve the clean previous copy and atomically install the new server baseline.
                  const retained = await syncPath(
                    ctx,
                    '.apexrest/sync/' + targetDigest(env) + '/baselines/' + syncId + '/previous-working-copy',
                  );
                  const replacement = await syncPath(
                    ctx,
                    '.apexrest/sync/' + targetDigest(env) + '/baselines/' + syncId + '/new-working-copy',
                  );
                  await privateCopy(baselineRoot, replacement);
                  await store.write({ ...state, status: 'importing', importingRunId: runId });
                  await assertSourceLease(ctx);
                  await rename(source, retained);
                  try {
                    await assertSourceLease(ctx);
                    await rename(replacement, source);
                  } catch (error) {
                    await rename(retained, source);
                    throw error;
                  }
                }
              } else {
                await mkdir(path.dirname(source), { recursive: true });
                const replacement = await syncPath(
                  ctx,
                  '.apexrest/sync/' + targetDigest(env) + '/baselines/' + syncId + '/new-working-copy',
                );
                await privateCopy(baselineRoot, replacement);
                await store.write({ ...state, status: 'importing', importingRunId: runId });
                await assertSourceLease(ctx);
                await rename(replacement, source);
              }
              if (previous && previous.targetDigest !== state.targetDigest)
                await store.write({ ...previous, status: 'invalidated', revision: previous.revision + 1 });
              await store.write(state);
              return normalized.length
                ? {
                    ...(await store.status()),
                    normalized,
                    ...(adoptedFromRun ? { normalizedFromDeploymentRunId: adoptedFromRun } : {}),
                  }
                : store.status();
            } finally {
              // Private baseline and backup copies remain available for diagnosis.
              await this.oracle.discardStage?.(exported.stage);
            }
          } finally {
            await this.releaseLease(env, runId);
          }
        }),
      ),
    );
  }
  async releaseLease(env: Environment, runId: string) {
    await new LocalDeploymentControl(env).release(runId);
  }
  /** Planning only reads the target: its reads share one connected SQLcl server. */
  async plan(ctx: ProjectContext, name: string, options: ImportOptions | boolean = {}): Promise<DeployPlan> {
    assertReadable(ctx.root);
    const plan = await withConnectedReads(() => this.planObserved(ctx, name, options));
    assertReadable(ctx.root);
    await new LocalDeploymentControl(environment(ctx, name)).registerExisting();
    return plan;
  }
  private async planObserved(
    ctx: ProjectContext,
    name: string,
    options: ImportOptions | boolean = {},
  ): Promise<DeployPlan> {
    // Production is refused from configuration before any connection or SQLcl call. An unknown
    // environment is reported where it was before, after the source-level checks.
    const configured =
      name && Object.hasOwn(ctx.config.environments, name) ? ctx.config.environments[name] : undefined;
    if (configured) await refuseProductionDeployment(configured, name);
    if (typeof options === 'boolean') return this.legacyPlan(ctx, name, options);
    const input = importOptions(options);
    const authored = input.authorPlan ? await committedPages(ctx, input.authorPlan) : undefined;
    const requested = authored
      ? importOptions({ importMode: 'files', files: authored.files, pageConcurrency: input.pageConcurrency })
      : input;
    if (requested.importMode === 'none') return this.databasePlan(ctx, name);
    const source = await contained(ctx.root, ctx.config.application.sourceDir);
    const release = await importRelease(ctx, source);
    if (release !== '26.2') {
      if (requested.importMode === 'files')
        throw new Fault(
          'PARTIAL_IMPORT_UNSUPPORTED',
          'File import requires an Oracle-exported 26.2 source tree.',
          3,
        );
      return this.legacyPlan(ctx, name);
    }
    // A local no-op must not open a database connection or re-probe SQLcl.
    const stored = await new SyncStore(ctx, environment(ctx, name), name).read();
    if (requested.importMode !== 'full' && stored && stored.status !== 'invalidated') {
      await new SyncStore(ctx, environment(ctx, name), name).validate(stored);
      const sources = await sourceInventory(ctx);
      const local = applicationFiles(ctx, sources);
      if (authored) {
        if (revisionOf(local) !== authored.revision)
          throw new Fault('SOURCE_DRIFT', 'The committed application revision changed before planning.', 5);
        if (authored.files.some((file) => checkpoint(stored).files[file] !== authored.source[file]))
          throw new Fault(
            'AUTHOR_BASELINE_MISMATCH',
            'A selected page already had local edits before this request. Review the combined diff and select its files explicitly.',
            5,
          );
      }
      const candidates =
        requested.importMode === 'files' ? requested.files : changedFiles(checkpoint(stored).files, local);
      if (!candidates.length || candidates.every((file) => local[file] === checkpoint(stored).files[file])) {
        if (requested.importMode === 'auto') {
          const control = new LocalDeploymentControl(environment(ctx, name));
          const [history, packages] = await Promise.all([
            control.history(),
            control.packages(ctx.config.projectId),
          ]);
          checkMigrations(ctx, sources, history);
          if (history.some((row) => row.status !== 'succeeded'))
            throw new Fault(
              'MIGRATION_HISTORY_CONFLICT',
              'Resolve earlier migration outcomes before deployment.',
              5,
            );
          const applied = new Map(history.map((row) => [row.version, row.checksum]));
          let pending = false;
          for (const [file, sha] of Object.entries(sources)) {
            if (file.startsWith(ctx.config.database.migrationsDir + '/')) {
              const previous = applied.get(path.basename(file));
              if (previous && previous !== sha)
                throw new Fault('MIGRATION_HISTORY_CONFLICT', 'Applied migration changed.', 5);
              if (!previous) pending = true;
            }
            if (file.startsWith(ctx.config.database.packagesDir + '/') && packages[file] !== sha)
              pending = true;
          }
          // Only the no-op decision uses local history. The database plan still performs
          // its normal fresh identity/export/history checks and exact authorization review.
          if (pending) return this.databasePlan(ctx, name);
        }
        throw new Fault(
          'NO_LOCAL_CHANGES',
          'No local changes in the requested scope; server freshness was not checked.',
          2,
        );
      }
    }
    const env = environment(ctx, name),
      connection = await resolveConnection(env.readConnectionRef);
    const session = currentPageSession();
    const multi =
      (authored?.files.length ?? 0) > 1 && !!stored && stored.status === 'ready' && pageProofEnabled();
    if (
      multi &&
      session &&
      this.oracle.offlinePageCompiler &&
      !/^(?:off|false|0)$/iu.test(process.env.APEXREST_PREWARM ?? '') &&
      !/^(?:off|false|0)$/iu.test(process.env.APEXREST_WARM_IMPORT ?? '')
    )
      await session.prepare(ctx, requested.pageConcurrency, (dir) =>
        this.oracle.offlinePageCompiler(source, dir),
      );
    // A previous read on this exact saved login qualified the session.
    // The following live observation and the writer's own guard still run.
    if (
      multi &&
      session?.qualified?.target === hash(canonical([env, connection])) &&
      env.readConnectionRef === env.deployConnectionRef &&
      connection.name
    )
      session.connectReader(connection.name);
    const [inspection, preparation] = await Promise.allSettled([
      this.oracle.versionedTarget?.(env, connection, undefined, multi),
      multi && session?.qualified ? this.compileAuthored(ctx, stored, source, requested) : undefined,
    ]);
    if (inspection.status === 'rejected') throw inspection.reason;
    const observed = inspection.value;
    const versions = observed?.versions ?? (await this.oracle.targetVersions(connection));
    assertImportRelease(release, versions);
    const partial =
      requested.importMode === 'full'
        ? { reasons: ['full-import-requested'] }
        : await this.planFiles(ctx, name, requested, versions, undefined, observed, !!authored, preparation);
    if ('plan' in partial && partial.plan) {
      const plan = partial.plan;
      if (authored && input.authorPlan) {
        if (plan.schemaVersion !== 4 || revisionOf(applicationFiles(ctx, plan.sources)) !== authored.revision)
          throw new Fault('SOURCE_DRIFT', 'The authored source changed during planning.', 5);
        plan.importSelection.authorPlan = input.authorPlan;
        plan.digest = planDigest(plan);
      }
      return plan;
    }
    if (requested.importMode === 'files')
      throw new Fault('PARTIAL_IMPORT_UNSUPPORTED', partial.reasons.join('; '), 3, 'blocked', {
        reasons: partial.reasons,
      });
    // Full/new-app planning can use the identity already read with the version check.
    // A partial attempt may have observed/exported intervening state, so its fallback
    // deliberately takes a new identity. Apply always performs its own fresh checks.
    const reuseIdentity = requested.importMode === 'full' || !stored || stored.status === 'invalidated';
    const full = await this.legacyPlan(ctx, name, false, true, reuseIdentity ? observed : undefined);
    const plan: DeployPlan = {
      ...full,
      schemaVersion: 4,
      scope: 'full-application-import',
      mode: full.schemaVersion === 1 ? 'full-export' : full.mode,
      backupStrategy: full.schemaVersion === 1 ? 'fresh-export' : full.backupStrategy,
      workingCopy: full.schemaVersion === 1 ? null : full.workingCopy,
      composer: full.schemaVersion === 3 ? full.composer : null,
      importSelection: {
        requestedMode: requested.importMode,
        resolvedMode: 'full',
        files: [],
        reasons: partial.reasons,
        dependencies: [],
        before: null,
        effective: null,
        capabilities: { ...versions },
      },
    };
    plan.digest = planDigest(plan);
    return plan;
  }
  private async compileSelected(
    ctx: ProjectContext,
    root: string,
    before: ReturnType<typeof checkpoint>,
    source: string,
    selected: ReturnType<typeof selectImport>,
    sources: Record<string, string>,
  ) {
    const effective = await stageSelection(
      ctx,
      before,
      source,
      selected.files,
      selected.effective,
      root + '/effective',
    );
    if (currentPageSession()) await compilerPrewarmed(ctx.root);
    const validation = await validateEffective(
      ctx,
      this.oracle,
      await syncPath(ctx, effective.directory),
      'selected',
      undefined,
      effective.digest,
      async () => {
        if (canonical(await sourceInventory(ctx)) !== canonical(sources))
          throw new Fault('SOURCE_DRIFT', 'Sources changed during selected-file planning.', 5);
      },
    );
    return { effective, validation };
  }
  // With a trusted checkpoint we can compile an isolated copy while Oracle
  // exports. Reuse it only after normal three-way selection, remote and
  // source checks prove it is exactly the same application and scope.
  private async compileAuthored(
    ctx: ProjectContext,
    stored: SyncState,
    source: string,
    options: ReturnType<typeof importOptions>,
  ) {
    const id = randomUUID();
    const before = checkpoint(stored);
    const sources = await sourceInventory(ctx);
    const selected = selectImport(before.files, applicationFiles(ctx, sources), before.files, options);
    if (selected.reasons.length) return;
    const staged = await this.compileSelected(
      ctx,
      '.apexrest/plans/' + id,
      before,
      source,
      selected,
      sources,
    );
    return { id, sources, files: selected.files, base: before.digest, ...staged };
  }
  private async planFiles(
    ctx: ProjectContext,
    name: string,
    options: ReturnType<typeof importOptions>,
    versions: Awaited<ReturnType<OracleAdapter['targetVersions']>>,
    desiredSource?: string,
    observed?: {
      target: Awaited<ReturnType<OracleAdapter['verifyTarget']>>;
      versions: Awaited<ReturnType<OracleAdapter['targetVersions']>>;
    },
    authored = false,
    preparation?: PromiseSettledResult<Awaited<ReturnType<DeploymentService['compileAuthored']>>>,
  ): Promise<{ plan?: DeployPlan; reasons: string[] }> {
    const env = environment(ctx, name);
    if (await isProductionTarget(env)) return { reasons: ['production-requires-full-import'] };
    const store = new SyncStore(ctx, env, name),
      working = await store.read();
    if (!working || working.status === 'invalidated') return { reasons: ['trusted-sync-baseline-required'] };
    await store.validate(working);
    const source = await syncPath(ctx, ctx.config.application.sourceDir);
    const sources = await sourceInventory(ctx),
      local = desiredSource ? await inventory(desiredSource) : applicationFiles(ctx, sources);
    const candidates =
      options.importMode === 'files' ? options.files : changedFiles(checkpoint(working).files, local);
    if (candidates.some((file) => !local[file] || !supportedFile(file)))
      return { reasons: ['unsupported-component-files'] };
    const connection = await resolveConnection(env.readConnectionRef);
    const capabilities = await this.oracle.partialImportCapabilities(source, versions);
    // Per-page exports or one full export with extraction (export-strategy.ts); the plan binds it.
    const eligible =
      authored &&
      pageProofEnabled() &&
      capabilities.supported &&
      versions.apexVersion === '26.2.1' &&
      /^23\.26\./u.test(versions.databaseVersion) &&
      /^SQLcl: Release 26\.3\./u.test(capabilities.compilerVersion) &&
      candidates.length > 1 &&
      !options.mixedFile &&
      !desiredSource;
    const observation = chooseObservation({
      pageProof: eligible,
      files: candidates,
      targetDigest: targetDigest(env),
      applicationId: env.applicationId,
      apexVersion: versions.apexVersion,
      compilerVersion: String(capabilities.compilerVersion ?? ''),
      profile: await readExportProfile(ctx, targetDigest(env)),
    });
    const exportScope = observation.exportScope;
    const candidate: PageExportCandidate | undefined =
      eligible && exportScope === 'full'
        ? {
            project: ctx.root,
            directory: await syncPath(ctx, checkpoint(working).directory),
            release: versions.apexVersion,
            phase: 'plan',
          }
        : undefined;
    if (capabilities.compilerVersion !== working.compilerVersion)
      throw new Fault(
        'SYNC_COMPILER_CHANGED',
        'Refresh the working copy explicitly after a compiler upgrade.',
        5,
      );
    const session = currentPageSession();
    if (candidate && session && capabilities.supported) {
      // A broker only enters this scope for an explicit apply intent. If
      // both roles use the same verified login, start that login while
      // reading the plan. Nothing can be submitted until the apply barriers.
      if (
        observed?.target.application &&
        env.readConnectionRef === env.deployConnectionRef &&
        connection.name
      )
        session.connectReader(connection.name);
    }
    const current = await this.fingerprint(
      env,
      connection,
      {
        files: candidates,
        source: desiredSource ?? source,
        knownFiles: checkpoint(working).files,
        exportScope,
        pageConcurrency: desiredSource ? 1 : options.pageConcurrency,
        ...(candidate ? { candidate } : {}),
        monitor: {
          ctx,
          target: working.target,
          apexVersion: versions.apexVersion,
          compilerVersion: capabilities.compilerVersion,
        },
      },
      observed,
    );
    try {
      if (!current.exported) return { reasons: ['existing-application-required'] };
      if (canonical(current.target) !== canonical(working.target))
        throw new Fault('SYNC_SERVER_CHANGED', 'Application identity changed since the sync baseline.', 5);
      const remote = { ...checkpoint(working).files };
      const canonicalOnly = await canonicalOnlyChanges(
        ctx,
        checkpoint(working),
        current.exported,
        candidates.filter((file) => current.exported!.files[file] !== checkpoint(working).files[file]),
      );
      for (const file of candidates) {
        if (canonicalOnly.has(file)) continue;
        if (current.exported.files[file]) remote[file] = current.exported.files[file]!;
        else delete remote[file];
      }
      const selected = selectImport(checkpoint(working).files, local, remote, options);
      const fallback = (reasons: string[]) => {
        if (selected.remoteChanges.length)
          throw new Fault(
            'SYNC_SERVER_CHANGED',
            'The server has changed and this selection needs a full import. Reconcile the observed remote changes before making a full plan.',
            5,
          );
        return { reasons };
      };
      // Conflicts are checked before falling back; full import must not conceal a conflict.
      if (!capabilities.supported) return fallback(capabilities.reasons);
      if (selected.reasons.length) return fallback(selected.reasons);
      for (const file of selected.files) sqlclToken(file);
      if (current.history.some((row) => row.status !== 'succeeded'))
        throw new Fault(
          'MIGRATION_HISTORY_CONFLICT',
          'Resolve earlier migration outcomes before deployment.',
          5,
        );
      checkMigrations(ctx, sources, current.history);
      const history = new Map(current.history.map((row) => [String(row.version), row]));
      // Package scripts unchanged since their last successful run do not execute, as in a full plan.
      const packageHistory = await new LocalDeploymentControl(env).packages(ctx.config.projectId);
      const pending: DeployPlan['operations'] = [];
      for (const [file, sha] of Object.entries(sources)) {
        if (file.startsWith(ctx.config.database.packagesDir + '/')) {
          if (packageHistory[file] !== sha) pending.push({ kind: 'package', file, sha256: sha });
          continue;
        }
        if (file.startsWith(ctx.config.database.migrationsDir + '/')) {
          const old = history.get(path.basename(file));
          if (!old) {
            pending.push({ kind: 'migration', file, sha256: sha });
            continue;
          }
          if (old.checksum !== sha)
            throw new Fault('MIGRATION_HISTORY_CONFLICT', 'Applied migration changed.', 5);
        }
      }
      if (pending.length && !options.mixedFile) return fallback(['database-operations-require-full-import']);
      pending.sort(operationOrder);
      const mixed = options.mixedFile
        ? await bindMixed(
            ctx,
            options.mixedFile,
            selected.files,
            sources,
            pending,
            targetDigest(env),
            packageHistory,
          )
        : null;
      if (mixed) {
        if (!checkpoint(working).files[mixed.manifest.page] || !current.exported.files[mixed.manifest.page])
          return fallback(['existing-page-required']);
        const first = mixed.manifest.steps.find((s) => pending.some((p) => p.file === s.file));
        if (first) await verifyMixedStep(this.oracle, connection, env.parsingSchema, first, 'before');
      }
      if (preparation?.status === 'rejected') throw preparation.reason;
      const early = preparation?.value;
      const identical =
        early &&
        early.base === checkpoint(working).digest &&
        canonical(early.sources) === canonical(sources) &&
        canonical(early.files) === canonical(selected.files) &&
        canonical(early.effective.files) === canonical(selected.effective);
      const id = identical ? early.id : randomUUID(),
        root = '.apexrest/plans/' + id;
      // Canonical-only server forms keep the checkpoint bytes, so the reviewed
      // three-way comparison sees the same unchanged remote side.
      await overlaySelection(
        await syncPath(ctx, checkpoint(working).directory),
        current.exported.directory,
        candidates.filter((file) => !canonicalOnly.has(file)),
        await syncPath(ctx, root + '/before'),
      );
      const beforeFiles = await inventory(await syncPath(ctx, root + '/before'));
      const before = {
        directory: root + '/before',
        files: beforeFiles,
        digest: hash(canonical(beforeFiles)),
      };
      const { effective, validation } = identical
        ? early
        : await this.compileSelected(ctx, root, before, desiredSource ?? source, selected, sources);
      if (identical) await checkSnapshot(ctx, effective);
      if (validation.compiler.version !== working.compilerVersion)
        throw new Fault('SYNC_COMPILER_CHANGED', 'Compiler changed while validating the import.', 5);
      if (canonical(await sourceInventory(ctx)) !== canonical(sources))
        throw new Fault('SOURCE_DRIFT', 'Sources changed during selected-file planning.', 5);
      const risks = (await securityChanged(
        { root: await syncPath(ctx, effective.directory), files: effective.files },
        { root: await syncPath(ctx, before.directory), files: before.files },
      ))
        ? ['authentication-or-authorization-change']
        : [];
      const createdAt = Date.now();
      const plan: DeployPlan = {
        schemaVersion: 4,
        mode: 'working-copy',
        backupStrategy: 'fresh-export',
        workingCopy: this.syncBinding(working),
        composer: await deploymentBinding(ctx),
        id,
        projectId: ctx.config.projectId,
        projectRoot: ctx.root,
        environment: name,
        createdAt: new Date(createdAt).toISOString(),
        expiresAt: new Date(createdAt + PLAN_LIFETIME_MS).toISOString(),
        sourceDigest: hash(canonical(sources)),
        sources,
        configurationDigest: hash(canonical(ctx.config)),
        toolchainDigest: hash(await readFile(await contained(ctx.root, ctx.config.toolchain.lockFile))),
        compiler: validation.compiler.version,
        ...(validation.validationReceipt?.reference
          ? { validationReceipt: validation.validationReceipt.reference }
          : {}),
        targetDigest: targetDigest(env),
        target: current.target,
        fingerprint: current.fingerprint,
        migrationHistory: current.history,
        packageHistory,
        coordination: coordination(env),
        scope: 'selected-file-import',
        operations: [{ kind: 'import' }, { kind: 'verify' }],
        risks,
        approval: 'task-authorized',
        backupRequired: true,
        digest: '0'.repeat(64),
        importSelection: {
          // importMode none never reaches file selection (plan() returns a database plan first).
          requestedMode: options.importMode as 'auto' | 'full' | 'files',
          resolvedMode: 'files',
          files: selected.files,
          reasons:
            observation.provenance.kind === 'required'
              ? ['shared-components-require-full-apexlang-observation']
              : [],
          dependencies: selected.files.filter((file) => file.startsWith('shared-components/')),
          ...(!desiredSource && !mixed && selected.files.length > 1 && selected.files.length <= 1000
            ? {
                pageDelivery: await planPageDelivery(
                  ctx,
                  selected.files,
                  before,
                  effective,
                  local,
                  risks,
                  options.pageConcurrency,
                ),
              }
            : {}),
          before,
          effective,
          capabilities,
          readbackPolicy: APEXLANG_EQUIVALENCE_POLICY,
          exportScope,
          observation: {
            strategy: observation.strategy,
            reason: observation.reason,
            provenance: observation.provenance,
            ...('pageProof' in current.exported && current.exported.pageProof
              ? { pageProof: pageProofSchema.parse(current.exported.pageProof) }
              : {}),
          },
        },
      };
      if (mixed) {
        const bound: DeployPlan = {
          ...plan,
          schemaVersion: 5,
          mixed,
          operations: [...pending, ...plan.operations],
        };
        for (const op of pending)
          bound.risks.push(
            ...migrationRisk(await readFile(await syncPath(ctx, op.file!), 'utf8')).map(
              (r) => r + ':' + op.file,
            ),
          );
        bound.databaseReview = await this.databaseReview(ctx, bound);
        if (bound.databaseReview.operations.some((item) => item.dependenciesStatus === 'unavailable'))
          throw new Fault(
            'MIXED_DEPENDENCY_UNSUPPORTED',
            'Read the affected database dependencies before mixed deployment.',
            5,
          );
        bound.digest = planDigest(bound);
        const reviewed = planV5Schema.parse(bound);
        await this.keepPlanObservation(ctx, id, current.exported.directory);
        return { plan: reviewed, reasons: [] };
      }
      plan.digest = planDigest(plan);
      await this.keepPlanObservation(ctx, id, current.exported.directory);
      return { plan, reasons: [] };
    } finally {
      await this.oracle.discardStage?.(current.exported?.stage);
    }
  }
  /**
   * Migrations and changed package scripts only. The target is observed with a fresh export like a
   * full plan, so identity, drift and history checks are unchanged; nothing is backed up or imported.
   * A working copy stays bound (mode `working-copy`) so apply still checks its revision.
   */
  private async databasePlan(ctx: ProjectContext, name: string): Promise<DeployPlan> {
    // No application import: the alias of the workspace's other applications does not matter.
    const full = await this.legacyPlan(ctx, name, false, true, undefined, undefined, false);
    const operations = full.operations.filter((o) => o.kind === 'migration' || o.kind === 'package');
    if (!operations.length)
      throw new Fault(
        'NO_DATABASE_CHANGES',
        'No pending migrations or changed package scripts; nothing to deploy to the database.',
        2,
      );
    const plan = { ...full, scope: 'database-only', operations, backupRequired: false } as DeployPlan;
    plan.digest = planDigest(plan);
    return plan;
  }
  private async legacyPlan(
    ctx: ProjectContext,
    name: string,
    restore = false,
    fresh = false,
    observed?: Parameters<DeploymentService['fingerprint']>[3],
    backupAlias?: string,
    applicationImport = true,
    restoreSource?: string,
  ): Promise<DeployPlan> {
    const env = environment(ctx, name);
    await refuseProductionDeployment(env, name);
    const connection = await resolveConnection(env.readConnectionRef);
    const syncStore = new SyncStore(ctx, env, name),
      stored = await syncStore.read();
    const working = !restore && stored?.status !== 'invalidated' ? stored : null;
    const alias = restore ? backupAlias : ctx.config.application.alias;
    const release =
      applicationImport && (!restore || restoreSource)
        ? await importRelease(
            ctx,
            restoreSource ?? (await contained(ctx.root, ctx.config.application.sourceDir)),
          )
        : null;
    if (working) await syncStore.validate(working);
    if (restore && stored && ['importing', 'outcome_unknown'].includes(stored.status))
      throw new Fault('SYNC_BLOCKED', 'Reconcile interrupted writes before restore planning.', 5);
    // Target reads and compilation use independent inputs. Settle both before
    // returning an error so a failed preflight leaves no Oracle work running.
    const [targetCheck, sourceCheck, aliasCheck] = await Promise.allSettled([
      working && !fresh
        ? this.workingFingerprint(ctx, name, working, connection, !!release)
        : this.fingerprint(env, connection, undefined, observed, release),
      (async () => {
        const sources = await sourceInventory(ctx);
        const startedAt = new Date().toISOString();
        const validation = await validateEffective(
          ctx,
          this.oracle,
          await contained(ctx.root, ctx.config.application.sourceDir),
          'full',
          undefined,
          hash(canonical(applicationFiles(ctx, sources))),
        );
        // The compiler staged exactly these application bytes (it refuses drift while staging).
        await recordRevision(ctx.root, 'validated', {
          revision: revisionOf(sources),
          startedAt,
          finishedAt: new Date().toISOString(),
        }).catch(() => false);
        const lock = await contained(ctx.root, ctx.config.toolchain.lockFile);
        if (!(await exists(lock)))
          throw new Fault('TOOLCHAIN_LOCK_REQUIRED', 'The project needs its pinned toolchain lock.', 3);
        return { sources, validation, lock };
      })(),
      // APEX imports an application whose alias another workspace application already uses
      // under a changed alias, which then fails post-import verification. Refuse it here.
      // Only without a sync baseline (a new or first-imported application); the post-import identity
      // check stays the guard, so a failed lookup never blocks planning.
      applicationImport && !working && alias && typeof this.oracle.aliasHolders === 'function'
        ? this.oracle.aliasHolders(env, connection, alias).catch(() => [] as number[])
        : Promise.resolve([] as number[]),
    ]);
    if (targetCheck.status === 'rejected') throw targetCheck.reason;
    const current = targetCheck.value;
    const ownsExport = !working || fresh;
    try {
      if (release)
        assertImportRelease(
          release,
          current.versions ?? observed?.versions ?? (await this.oracle.targetVersions(connection)),
        );
      if (sourceCheck.status === 'rejected') throw sourceCheck.reason;
      if (aliasCheck.status === 'rejected') throw aliasCheck.reason;
      if (aliasCheck.value.length)
        throw new Fault(
          'APPLICATION_ALIAS_IN_USE',
          `Alias ${alias} is already used by application ${aliasCheck.value.join(', ')} in workspace ${env.workspace}. ` +
            `APEX would import application ${env.applicationId} under a changed alias and the deployment would fail verification. ` +
            'Choose an unused alias, set it in apexrest.json (application.alias) and in application.apx (alias), then plan again.',
          5,
          'conflict',
          { alias, usedBy: aliasCheck.value },
        );
      const { sources, validation, lock } = sourceCheck.value,
        risks: string[] = [];
      if (fresh && working && current.exported) {
        const changed = changedFiles(checkpoint(working).files, current.exported.files);
        const canonicalOnly = await canonicalOnlyChanges(ctx, checkpoint(working), current.exported, changed);
        const remoteChanges = changed.filter((file) => !canonicalOnly.has(file));
        if (
          remoteChanges.some((file) => applicationFiles(ctx, sources)[file] !== current.exported!.files[file])
        )
          throw new Fault(
            'SYNC_SERVER_CHANGED',
            'A full import would overwrite remote changes. Reconcile the full export first.',
            5,
          );
      }
      if (working && validation.compiler.version !== working.compilerVersion)
        throw new Fault(
          'SYNC_COMPILER_CHANGED',
          'SQLcl compiler version changed. Explicit working-copy refresh is required.',
          5,
        );
      const operations: DeployPlan['operations'] = [];
      const history = new Map(current.history.map((row) => [String(row.version), row]));
      if (current.history.some((row) => row.status !== 'succeeded'))
        throw new Fault(
          'MIGRATION_HISTORY_CONFLICT',
          'An earlier migration has an unresolved outcome. Reconcile it before any new deployment.',
          5,
        );
      checkMigrations(ctx, sources, current.history);
      const packageHistory = await new LocalDeploymentControl(env).packages(ctx.config.projectId);
      for (const [file, sha256] of Object.entries(sources)) {
        const migration = file.startsWith(ctx.config.database.migrationsDir + '/');
        const pkg = file.startsWith(ctx.config.database.packagesDir + '/');
        if (!migration && !pkg) continue;
        if (!file.endsWith('.sql'))
          throw new Fault(
            'UNSUPPORTED_DB_SOURCE',
            'Database execution directories accept .sql files only.',
            3,
          );
        const sql = await readFile(await contained(ctx.root, file), 'utf8');
        // Only scripts this plan runs carry risks: applied migrations and unchanged packages do not.
        const runs = migration ? !history.has(path.basename(file)) : packageHistory[file] !== sha256;
        if (runs) risks.push(...migrationRisk(sql).map((r) => `${r}:${file}`));
        if (migration) {
          const version = path.basename(file);
          if (!/^\d{4,}__[A-Za-z0-9_-]+\.sql$/.test(version))
            throw new Fault(
              'INVALID_MIGRATION_NAME',
              'Use ordered immutable migration names such as 0001__customers.sql.',
              2,
            );
          const previous = history.get(version);
          if (previous && (previous.checksum !== sha256 || previous.status !== 'succeeded'))
            throw new Fault(
              'MIGRATION_HISTORY_CONFLICT',
              'An existing migration changed checksum or has an unresolved outcome.',
              5,
            );
          if (!previous) operations.push({ kind: 'migration', file, sha256 });
        } else if (runs) operations.push({ kind: 'package', file, sha256 });
      }
      const id = randomUUID();
      if (current.exported) {
        if (
          await securityChanged(
            restoreSource
              ? { root: restoreSource, files: await inventory(restoreSource) }
              : {
                  root: await contained(ctx.root, ctx.config.application.sourceDir),
                  files: applicationFiles(ctx, sources),
                },
            { root: path.resolve(ctx.root, current.exported.directory), files: current.exported.files },
          )
        )
          risks.push('authentication-or-authorization-change');
      }
      operations.sort(operationOrder);
      operations.push({ kind: 'import' }, { kind: 'verify' });
      const createdAt = Date.now();
      const plan: DeployPlan = {
        schemaVersion: 2,
        mode: working ? 'working-copy' : 'full-export',
        backupStrategy: working && !fresh ? 'initial-backup' : 'fresh-export',
        workingCopy: working ? this.syncBinding(working) : null,
        id,
        projectId: ctx.config.projectId,
        projectRoot: ctx.root,
        environment: name,
        createdAt: new Date(createdAt).toISOString(),
        expiresAt: new Date(createdAt + PLAN_LIFETIME_MS).toISOString(),
        sourceDigest: hash(canonical(sources)),
        sources,
        configurationDigest: hash(canonical(ctx.config)),
        toolchainDigest: hash(await readFile(lock)),
        compiler: validation.compiler.version,
        ...(validation.validationReceipt?.reference
          ? { validationReceipt: validation.validationReceipt.reference }
          : {}),
        targetDigest: targetDigest(env),
        target: current.target,
        fingerprint: current.fingerprint,
        migrationHistory: current.history,
        packageHistory,
        coordination: coordination(env),
        scope: 'full-application-import',
        operations,
        risks: [...new Set(risks)],
        approval: 'task-authorized',
        backupRequired: !!current.target.application,
        digest: '0'.repeat(64),
      };
      const composer = await deploymentBinding(ctx);
      plan.databaseReview = await this.databaseReview(ctx, plan);
      const bound: DeployPlan = composer ? { ...plan, schemaVersion: 3, composer } : plan;
      bound.digest = planDigest(bound);
      if (
        ownsExport &&
        current.exported &&
        (applicationImport || operations.some((op) => op.kind === 'migration' || op.kind === 'package'))
      )
        await this.keepPlanObservation(ctx, id, path.resolve(ctx.root, current.exported.directory));
      return bound;
    } finally {
      if (ownsExport && current.exported)
        await this.oracle.discardStage?.((current.exported as { stage?: string }).stage);
    }
  }
  syncBinding(state: SyncState) {
    return {
      syncId: state.syncId,
      revision: state.revision,
      baselineDigest: state.baseline.digest,
      checkpointDigest: checkpoint(state).digest,
      backupId: state.backup.backupId,
      backupChecksum: state.backup.checksum,
    };
  }
  async checkWorkingPlan(ctx: ProjectContext, plan: DeployPlan, permitImporting = false) {
    const store = new SyncStore(ctx, environment(ctx, plan.environment), plan.environment),
      state = await store.read();
    if (plan.restore && state && ['importing', 'outcome_unknown'].includes(state.status) && !permitImporting)
      throw new Fault('SYNC_BLOCKED', 'Reconcile interrupted imports before restoring.', 5);
    if (
      state &&
      state.status !== 'invalidated' &&
      (!plan.restore ||
        ((plan.schemaVersion === 4 || plan.schemaVersion === 5) &&
          plan.importSelection.resolvedMode === 'files'))
    ) {
      if (
        plan.schemaVersion === 1 ||
        plan.mode !== 'working-copy' ||
        canonical(plan.workingCopy) !== canonical(this.syncBinding(state)) ||
        plan.compiler !== state.compilerVersion
      )
        throw new Fault(
          'SYNC_REPLAN_REQUIRED',
          'Plan does not bind the current working-copy revision. Re-plan.',
          5,
        );
      const reviewed = checkpoint(state);
      if (
        !plan.risks.includes('authentication-or-authorization-change') &&
        !(
          (plan.schemaVersion === 4 || plan.schemaVersion === 5) &&
          plan.importSelection.resolvedMode === 'files'
        ) &&
        (await securityChanged(
          {
            root: await contained(ctx.root, ctx.config.application.sourceDir),
            files: applicationFiles(ctx, plan.sources),
          },
          { root: await syncPath(ctx, reviewed.directory), files: reviewed.files },
        ))
      )
        throw new Fault('PLAN_TAMPERED', 'Plan omits an authentication or authorization change.', 5);
      await store.validate(state, !(permitImporting && state.status === 'importing'));
      return state;
    }
    if (plan.schemaVersion !== 1 && plan.mode === 'working-copy')
      throw new Fault('SYNC_REPLAN_REQUIRED', 'The reviewed working copy is no longer active.', 5);
    return null;
  }
  async checkLocal(ctx: ProjectContext, value: unknown, permitImporting = false) {
    const plan = parse(deployPlanSchema, value),
      env = environment(ctx, plan.environment);
    const composer = await deploymentBinding(ctx);
    if (
      canonical(composer) !==
      canonical(
        plan.schemaVersion === 3 || plan.schemaVersion === 4 || plan.schemaVersion === 5
          ? plan.composer
          : null,
      )
    )
      throw new Fault(
        'COMPOSITION_REPLAN_REQUIRED',
        'Deployment plan must bind the current materialized Composer generation.',
        5,
      );
    if (plan.sourceDigest !== hash(canonical(plan.sources)) || plan.digest !== planDigest(plan))
      throw new Fault('PLAN_TAMPERED', 'Plan digest verification failed.', 5);
    if (
      plan.projectId !== ctx.config.projectId ||
      plan.projectRoot !== ctx.root ||
      plan.targetDigest !== targetDigest(env)
    )
      throw new Fault('PLAN_TARGET_MISMATCH', 'Plan project or target differs from the current request.', 5);
    if (Date.parse(plan.expiresAt) <= Date.now())
      throw new Fault('PLAN_EXPIRED', 'Create and review a new plan.', 5);
    const lifetime = Date.parse(plan.expiresAt) - Date.parse(plan.createdAt);
    if (!(lifetime > 0 && lifetime <= PLAN_LIFETIME_MS) || Date.parse(plan.createdAt) > Date.now() + 60000)
      throw new Fault('PLAN_TAMPERED', 'Plan lifetime exceeds the reviewed plan limit.', 5);
    if (
      plan.sourceDigest !== hash(canonical(await sourceInventory(ctx))) ||
      plan.configurationDigest !== hash(canonical(ctx.config)) ||
      plan.toolchainDigest !== hash(await readFile(await contained(ctx.root, ctx.config.toolchain.lockFile)))
    )
      throw new Fault('SOURCE_DRIFT', 'Sources, configuration or toolchain lock changed after review.', 5);
    if (plan.validationReceipt) {
      const effective =
        plan.schemaVersion === 4 || plan.schemaVersion === 5
          ? plan.importSelection?.effective?.files
          : undefined;
      await assertValidationInstallation(
        this.oracle,
        plan.validationReceipt,
        hash(canonical(effective ?? applicationFiles(ctx, plan.sources))),
      );
    }
    const databaseOnly = plan.scope === 'database-only';
    if (plan.backupRequired !== (!databaseOnly && Boolean(plan.target.application)))
      throw new Fault('PLAN_TAMPERED', 'Backup requirement does not match reviewed target.', 5);
    if (databaseOnly && plan.restore)
      throw new Fault('PLAN_TAMPERED', 'A restore always imports the application.', 5);
    if (canonical(plan.coordination) !== canonical(coordination(env)))
      throw new Fault(
        'CONTROL_STORE_CHANGED',
        'Deployment control mode or local history store changed. Re-plan using the original durable state.',
        5,
      );
    const expected: DeployPlan['operations'] = [];
    if (!plan.restore) {
      checkMigrations(ctx, plan.sources, plan.migrationHistory);
      const history = new Map(plan.migrationHistory.map((row) => [String(row.version), row]));
      for (const [file, sha256] of Object.entries(plan.sources)) {
        const kind = file.startsWith(ctx.config.database.migrationsDir + '/')
          ? 'migration'
          : file.startsWith(ctx.config.database.packagesDir + '/')
            ? 'package'
            : undefined;
        if (!kind) continue;
        if (!file.endsWith('.sql'))
          throw new Fault('UNSUPPORTED_DB_SOURCE', 'Database sources must be SQL files.', 5);
        const previous = history.get(path.basename(file));
        if (
          kind === 'migration' &&
          previous &&
          (previous.checksum !== sha256 || previous.status !== 'succeeded')
        )
          throw new Fault('MIGRATION_HISTORY_CONFLICT', 'Migration requires reconciliation.', 5);
        const runs = kind === 'migration' ? !previous : plan.packageHistory?.[file] !== sha256;
        if (!runs) continue;
        expected.push({ kind, file, sha256 });
        const risks = migrationRisk(await readFile(await contained(ctx.root, file), 'utf8')).map(
          (r) => `${r}:${file}`,
        );
        if (risks.some((r) => !plan.risks.includes(r)))
          throw new Fault('PLAN_TAMPERED', 'Plan omits a SQL risk.', 5);
      }
      expected.sort(operationOrder);
    } else if (plan.restore.format !== 'APEXLANG') {
      if (!plan.risks.includes(legacyRestoreRisk))
        throw new Fault('PLAN_TAMPERED', 'Legacy restore plan omits executable SQL. Create a new plan.', 5);
      const backup = await contained(ctx.root, '.apexrest/backups/' + plan.restore.backupId);
      const metadata = (await readJson(await contained(backup, 'backup.json'))) as {
        environment?: string;
        targetDigest?: string;
        digest?: string;
        format?: string;
      };
      if (metadata.environment !== plan.environment || metadata.targetDigest !== plan.targetDigest)
        throw new Fault('BACKUP_TARGET_MISMATCH', 'Backup belongs to another target.', 5);
      if (metadata.format === 'APEXLANG' || metadata.digest !== plan.restore.checksum)
        throw new Fault('BACKUP_INVALID', 'Legacy backup metadata changed after review.', 5);
      const { file } = await readLegacyRestore(await contained(backup, 'application'), plan.restore.checksum);
      if (
        canonical(plan.databaseReview?.operations ?? []) !==
        canonical([legacyRestoreOperation(plan.restore.backupId, file)])
      )
        throw new Fault(
          'PLAN_TAMPERED',
          'Legacy restore plan omits or changes the SQL review. Create a new plan.',
          5,
        );
    }
    if (!databaseOnly) expected.push({ kind: 'import' }, { kind: 'verify' });
    if (databaseOnly && !expected.length)
      throw new Fault('PLAN_TAMPERED', 'A database-only plan must run at least one script.', 5);
    if (canonical(expected) !== canonical(plan.operations))
      throw new Fault(
        'PLAN_TAMPERED',
        'Plan operations do not match reviewed sources and migration history.',
        5,
      );
    if (plan.schemaVersion === 5) {
      const bound = await bindMixed(
        ctx,
        plan.mixed.file,
        plan.importSelection.files,
        plan.sources,
        expected,
        plan.targetDigest,
        plan.packageHistory!,
      );
      if (canonical(bound) !== canonical(plan.mixed))
        throw new Fault('PLAN_TAMPERED', 'Mixed contract changed after review.', 5);
    }
    const working = await this.checkWorkingPlan(ctx, plan, permitImporting);
    if (plan.restore?.format === 'APEXLANG') {
      if (!plan.risks.includes('application-restore'))
        throw new Fault('PLAN_TAMPERED', 'The plan omits its application restore risk.', 5);
      const { metadata, files } = await checkSyncBackup(
        ctx,
        plan.restore,
        plan.targetDigest,
        plan.environment,
      );
      const selected =
        (plan.schemaVersion === 4 || plan.schemaVersion === 5) &&
        plan.importSelection.resolvedMode === 'files'
          ? plan.importSelection
          : null;
      if (
        metadata.format !== 'APEXLANG' ||
        (metadata.scope ?? 'full') !== (selected ? 'selected' : 'full') ||
        (metadata.absentFiles !== undefined &&
          (!Array.isArray(metadata.absentFiles) || metadata.absentFiles.length)) ||
        (selected
          ? !Array.isArray(metadata.selectedFiles) ||
            canonical([...metadata.selectedFiles].sort()) !== canonical(Object.keys(files).sort()) ||
            selected.files.some((file) => !Object.hasOwn(files, file)) ||
            Object.keys(files).some((file) => files[file] !== selected.effective!.files[file])
          : metadata.selectedFiles !== undefined)
      )
        throw new Fault('BACKUP_INVALID', 'Restore source or scope differs from the reviewed backup.', 5);
    }
    if (
      (plan.schemaVersion === 4 || plan.schemaVersion === 5) &&
      plan.importSelection.resolvedMode === 'files'
    ) {
      const selection = plan.importSelection;
      if (
        selection.before!.directory !== '.apexrest/plans/' + plan.id + '/before' ||
        selection.effective!.directory !== '.apexrest/plans/' + plan.id + '/effective'
      )
        throw new Fault('PLAN_TAMPERED', 'Selected-import artifacts must belong to this plan.', 5);
      await checkSnapshot(ctx, selection.before!);
      await checkSnapshot(ctx, selection.effective!);
      if (selection.authorPlan) {
        const authored = await committedPages(ctx, selection.authorPlan),
          local = applicationFiles(ctx, plan.sources);
        if (
          revisionOf(local) !== authored.revision ||
          authored.files.some((file) => checkpoint(working!).files[file] !== authored.source[file]) ||
          canonical(authored.files.filter((file) => local[file] !== selection.before!.files[file])) !==
            canonical(selection.files)
        )
          throw new Fault(
            'PLAN_TAMPERED',
            'The selected page set differs from the committed author plan.',
            5,
          );
      }
      if (selection.pageDelivery) {
        const actual = await planPageDelivery(
          ctx,
          selection.files,
          selection.before!,
          selection.effective!,
          applicationFiles(ctx, plan.sources),
          plan.risks,
          selection.pageDelivery.limit,
        );
        if (canonical(actual) !== canonical(selection.pageDelivery))
          throw new Fault(
            'PLAN_TAMPERED',
            'Page grouping no longer matches the reviewed sources and dependencies.',
            5,
          );
      }
      const selected = selectImport(
        checkpoint(working!).files,
        plan.restore?.format === 'APEXLANG'
          ? selection.effective!.files
          : applicationFiles(ctx, plan.sources),
        selection.before!.files,
        {
          importMode: selection.requestedMode,
          ...(selection.requestedMode === 'files' ? { files: selection.files } : {}),
        },
      );
      if (
        selected.reasons.length ||
        canonical(selected.files) !== canonical(selection.files) ||
        canonical(selected.effective) !== canonical(selection.effective!.files)
      )
        throw new Fault('PLAN_TAMPERED', 'Selected files do not match the reviewed three-way comparison.', 5);
      if (
        !plan.risks.includes('authentication-or-authorization-change') &&
        (await securityChanged(
          { root: await syncPath(ctx, selection.effective!.directory), files: selection.effective!.files },
          { root: await syncPath(ctx, selection.before!.directory), files: selection.before!.files },
        ))
      )
        throw new Fault(
          'PLAN_TAMPERED',
          'Selected import omits its authentication or authorization risk.',
          4,
          'blocked',
        );
    }
    return { plan, env };
  }
  /** Acquire or re-confirm local schema ownership. No Oracle objects are touched. */
  async lease(env: Environment, runId: string, acquire: boolean) {
    const control = new LocalDeploymentControl(env);
    if (acquire) await control.acquire(runId);
    else await control.assertOwner(runId);
  }
  async apply(
    ctx: ProjectContext,
    value: unknown,
    signal?: AbortSignal,
    progress?: (state: DeployState) => void,
  ) {
    return withSqlclTimings(() => withConnectedReads(() => this.applyObserved(ctx, value, signal, progress)));
  }
  private async applyObserved(
    ctx: ProjectContext,
    value: unknown,
    signal?: AbortSignal,
    progress?: (state: DeployState) => void,
  ) {
    const applyTimingStart = sqlclTimings().length;
    const { env, plan } = await spanned(
      'setup',
      async () => {
        const checked = await this.checkLocal(ctx, value);
        // Locality probing connects; refuse production-marked targets first.
        await refuseProductionDeployment(checked.env, checked.plan.environment, checked.plan.targetDigest);
        const locality = requiresLocalityCheck(checked.plan)
          ? await this.localTarget(ctx, checked.plan)
          : { local: false };
        await authorizePlan(ctx, checked.plan, checked.env, locality.local);
        await this.oracle.requireMutationSupport();
        return checked;
      },
      { stage: 'apply' },
    );
    const reserved =
      plan.schemaVersion === 4 &&
      plan.importSelection.authorPlan &&
      plan.importSelection.observation?.pageProof &&
      !plan.risks.length
        ? currentPageSession()?.runId
        : undefined;
    const runId = reserved ?? randomUUID();
    const waiting = openSpan('ownershipWait');
    return withSourceWriter(ctx, async () => {
      waiting.end();
      // Ownership starts before the live comparison, closing the local check/write race.
      await this.lease(env, runId, true);
      try {
        return await this.applyLocked(ctx, value, runId, signal, progress, applyTimingStart);
      } finally {
        const control = new LocalDeploymentControl(env);
        const owner = await control.owner();
        // A writing lease is retained by applyLocked only for an unknown outcome.
        if (owner?.runId === runId && owner.phase !== 'writing') await control.release(runId);
      }
    });
  }
  private async applyLocked(
    ctx: ProjectContext,
    value: unknown,
    runId: string,
    signal?: AbortSignal,
    progress?: (state: DeployState) => void,
    applyTimingStart = 0,
  ) {
    if (signal?.aborted)
      throw new Fault('CANCELLED', 'Deployment cancelled before execution.', 6, 'cancelled');
    const { plan, env } = await this.checkLocal(ctx, value);
    const selection =
      (plan.schemaVersion === 4 || plan.schemaVersion === 5) && plan.importSelection.resolvedMode === 'files'
        ? plan.importSelection
        : null;
    const scoped =
      selection?.exportScope !== undefined
        ? {
            files: selection.files,
            source: await syncPath(ctx, selection.effective!.directory),
            knownFiles: selection.before!.files,
            exportScope: selection.exportScope,
            pageConcurrency: selection.pageDelivery?.groups.length ?? 1,
            ...(selection.observation?.pageProof &&
            selection.authorPlan &&
            selection.capabilities.apexVersion === '26.2.1' &&
            !plan.restore &&
            !plan.risks.length
              ? {
                  candidate: {
                    project: ctx.root,
                    directory: await syncPath(ctx, selection.before!.directory),
                    release: '26.2.1',
                    phase: 'prewrite' as const,
                  },
                }
              : {}),
          }
        : undefined;
    const fresh = plan.schemaVersion !== 1 && plan.backupStrategy === 'fresh-export';
    const readConnection = await resolveConnection(env.readConnectionRef),
      deployConnection = await resolveConnection(env.deployConnectionRef);
    let working = await this.checkWorkingPlan(ctx, plan);
    const syncStore = new SyncStore(ctx, env, plan.environment);
    // An APEXlang import follows: load the compiler while the target is observed.
    // A reserved server can log in during backup. It is closed with this run.
    // A selected-file import names files relative to SQLcl's working directory, so its
    // server starts in the directory the frozen selected source is later copied into.
    const prepare =
      (!plan.restore || !!selection) && plan.scope !== 'database-only' && !!this.oracle.prepareImport;
    const runDir = path.join(ctx.root, '.apexrest/deployments', runId);
    const roots = pageRoots(runDir, selection?.pageDelivery);
    const directories =
      prepare && selection
        ? (roots.length ? roots : [path.join(runDir, 'snapshot')]).map((root) =>
            path.join(root, ctx.config.application.sourceDir),
          )
        : [];
    const warmImports: { close: () => Promise<void> }[] = [];
    // Each selected import gets a dedicated JVM and CWD. Loading overlaps live observation.
    const prepareOne = async (source: string, directory?: string) => {
      const preparing = openSpan('compilerPreparation', undefined, { background: true });
      const warm = await this.oracle.prepareImport!(
        source,
        deployConnection,
        directory,
        scoped?.candidate ? runId : undefined,
      ).catch(() => undefined);
      if (warm) warmImports.push(warm);
      if (!warm) preparing.end({ prepared: false });
      else if (warm.ready)
        void warm.ready.then(
          (usable) => preparing.end({ prepared: usable !== false }),
          (error: unknown) => preparing.fail(error),
        );
      else preparing.end({ prepared: true });
    };
    try {
      if (prepare) {
        const source = await contained(ctx.root, ctx.config.application.sourceDir);
        for (const dir of directories)
          await mkdir(await syncPath(ctx, dir), { recursive: true, mode: 0o700 });
        await together(
          directories.length ? directories.map((dir) => prepareOne(source, dir)) : [prepareOne(source)],
        );
      }
      if (scoped?.candidate) currentPageSession()?.startReplacement(runId);
      return await this.applyPrepared(
        ctx,
        plan,
        env,
        runId,
        selection,
        scoped,
        fresh,
        working,
        signal,
        progress,
        applyTimingStart,
      );
    } finally {
      await Promise.allSettled(warmImports.map(async (prepared) => prepared.close()));
      // A run that stopped before freezing its sources leaves no empty run directory behind.
      for (const importDirectory of directories)
        for (
          let directory = importDirectory;
          directory && directory.startsWith(runDir);
          directory = path.dirname(directory)
        ) {
          try {
            await rmdir(directory);
          } catch {
            break;
          }
        }
    }
  }
  private async applyPrepared(
    ctx: ProjectContext,
    plan: DeployPlan,
    env: Environment,
    runId: string,
    selection: (DeployPlan & { schemaVersion: 4 })['importSelection'] | null,
    scoped:
      | {
          files: string[];
          source: string;
          knownFiles: Record<string, string>;
          exportScope: 'selected' | 'full';
          pageConcurrency: number;
          candidate?: PageExportCandidate;
        }
      | undefined,
    fresh: boolean,
    working: Awaited<ReturnType<DeploymentService['checkWorkingPlan']>>,
    signal: AbortSignal | undefined,
    progress: ((state: DeployState) => void) | undefined,
    applyTimingStart: number,
  ) {
    const readConnection = await resolveConnection(env.readConnectionRef),
      deployConnection = await resolveConnection(env.deployConnectionRef);
    const syncStore = new SyncStore(ctx, env, plan.environment);
    // A fresh-export plan kept its observed export: prove it is the planned one and read only
    // identity and history here. Content drift is caught by the export before the first write.
    type Observation =
      | Awaited<ReturnType<DeploymentService['fingerprint']>>
      | Awaited<ReturnType<DeploymentService['workingFingerprint']>>
      | NonNullable<Awaited<ReturnType<DeploymentService['planObservation']>>>;
    const release =
      plan.scope === 'database-only' || (plan.restore && plan.restore.format !== 'APEXLANG')
        ? null
        : await importRelease(
            ctx,
            await syncPath(
              ctx,
              selection?.effective?.directory ??
                (plan.restore
                  ? '.apexrest/backups/' + plan.restore.backupId + '/application'
                  : ctx.config.application.sourceDir),
            ),
          );
    const freshTarget = (async (): Promise<Observation> => {
      if (working && !selection && !fresh)
        return this.workingFingerprint(ctx, plan.environment, working, readConnection, !!release);
      const kept = fresh
        ? await this.planObservation(ctx, plan, env, readConnection, !!selection || !!release)
        : null;
      return kept ?? this.fingerprint(env, readConnection, scoped, undefined, release);
    })();
    const observing = openSpan('targetObservation');
    const [deployTargetCheck, fingerprintCheck, capabilityCheck] = await Promise.allSettled([
      canonical(readConnection) === canonical(deployConnection)
        ? freshTarget.then((observation) => observation.target)
        : this.oracle.verifyTarget(env, deployConnection),
      freshTarget,
      this.oracle.requireCapability('import'),
    ]);
    observing.end({
      observation:
        fingerprintCheck.status === 'fulfilled' && 'kept' in fingerprintCheck.value
          ? 'retained-plan-observation'
          : working && !selection && !fresh
            ? 'working-copy'
            : 'fresh-export',
    });
    const liveStage =
      (!working || selection || fresh) && fingerprintCheck.status === 'fulfilled'
        ? (fingerprintCheck.value.exported as { stage?: string } | null)?.stage
        : undefined;
    let backupSource: Awaited<ReturnType<typeof persistSnapshot>> | null = null;
    // Where a fresh-export plan's backup comes from: the copy kept at planning, or this run's
    // start observation when that copy is unusable.
    let backupOrigin: 'retained-plan-observation' | 'start-observation-export' | undefined;
    try {
      if (deployTargetCheck.status === 'rejected') throw deployTargetCheck.reason;
      if (fingerprintCheck.status === 'rejected') throw fingerprintCheck.reason;
      const live = fingerprintCheck.value;
      if (live.fingerprint !== plan.fingerprint)
        throw new Fault('TARGET_DRIFT', 'Target or migration history changed after review.', 5);
      if (fresh && live.exported) {
        backupOrigin = 'kept' in live ? 'retained-plan-observation' : 'start-observation-export';
        if ('kept' in live)
          backupSource = {
            directory: planObservationDirectory(plan.id),
            files: live.exported.files,
            digest: live.exported.digest,
          };
        else {
          // An unusable kept copy must not mix into the backup of the export just taken.
          await rm(await syncPath(ctx, planObservationDirectory(plan.id)), { recursive: true, force: true });
          backupSource = await persistSnapshot(
            ctx,
            live.exported.directory,
            planObservationDirectory(plan.id),
          );
        }
      }
      // The fingerprint covers the observed target; the plan's own copies must match it too.
      if (
        canonical(live.target) !== canonical(plan.target) ||
        canonical(live.history) !== canonical(plan.migrationHistory)
      )
        throw new Fault('PLAN_TAMPERED', 'Plan target or migration history differs from the live target.', 5);
      // Recompute security risk from the live export instead of trusting plan.risks.
      if (
        !working &&
        (!plan.restore || plan.restore.format === 'APEXLANG') &&
        live.exported &&
        !plan.risks.includes('authentication-or-authorization-change')
      ) {
        const root = plan.restore
          ? await syncPath(ctx, '.apexrest/backups/' + plan.restore.backupId + '/application')
          : await contained(ctx.root, ctx.config.application.sourceDir);
        const files = plan.restore ? await inventory(root) : applicationFiles(ctx, plan.sources);
        if (plan.restore && hash(canonical(files)) !== plan.restore.checksum)
          throw new Fault('BACKUP_INVALID', 'Full restore source changed after review.', 5);
        if (
          await securityChanged(
            { root, files },
            { root: live.exported.directory, files: live.exported.files },
          )
        )
          throw new Fault('PLAN_TAMPERED', 'Plan omits an authentication or authorization change.', 5);
      }
    } finally {
      await this.oracle.discardStage?.(liveStage);
    }
    // Backup necessity follows the live target, never only the plan's claim.
    const liveApplication =
      (fingerprintCheck.value.target.application as { alias?: unknown } | null) ??
      (deployTargetCheck.value.application as { alias?: unknown } | null);
    if (capabilityCheck.status === 'rejected') throw capabilityCheck.reason;
    const capability = capabilityCheck.value;
    if (capability.version !== plan.compiler)
      throw new Fault('COMPILER_DRIFT', 'SQLcl version changed after plan.', 5);
    const expectedVersions =
      (plan.schemaVersion === 4 || plan.schemaVersion === 5) &&
      !selection &&
      plan.importSelection.capabilities.apexVersion
        ? plan.importSelection.capabilities
        : undefined;
    const versions =
      fingerprintCheck.value.versions ??
      (release || expectedVersions || selection ? await this.oracle.targetVersions(readConnection) : null);
    if (expectedVersions && canonical(versions) !== canonical(expectedVersions))
      throw new Fault('TARGET_DRIFT', 'Target release changed after the full-import plan.', 5);
    if (release) assertImportRelease(release, versions!);
    if (selection) {
      const observed = await this.oracle.partialImportCapabilities(
        await syncPath(ctx, selection.effective!.directory),
        versions!,
      );
      if (!observed.supported || canonical(observed) !== canonical(selection.capabilities))
        throw new Fault('COMPILER_DRIFT', 'Selected-import capabilities changed after planning.', 5);
    }
    if (signal?.aborted)
      throw new Fault('CANCELLED', 'Deployment cancelled before lease acquisition.', 6, 'cancelled');
    const runs = path.join(ctx.root, '.apexrest/deployments'),
      runDir = path.join(runs, runId);
    await mkdir(runDir, { recursive: true, mode: 0o700 });
    let state: DeployState = 'planned',
      writeStarted = false,
      importConfirmed = false,
      importRejected = false,
      scriptRejected = false,
      syncMarked = false,
      syncSucceeded = false;
    const mixed = plan.schemaVersion === 5 ? plan.mixed : undefined;
    const committedScripts: { file: string; checksum: string }[] = [];
    let sqlPending = false,
      apexSubmitted = false;
    let freshBackupId: string | null = null;
    const roots = pageRoots(runDir, selection?.pageDelivery);
    const directories = roots.map((root) => path.join(root, ctx.config.application.sourceDir));
    let pageResults: PageResults | undefined;
    let pageReadback: 'native-apexlang' | 'native-sql-comparison' | undefined;
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) abort();
    let timingCursor = applyTimingStart;
    // Revision states (revision.ts) follow the journal: the first write marks the plan's source
    // revision as importing, success as deployed, failure as failed. An unknown outcome leaves both
    // the import and the last confirmed deployment as they are. Recording never alters the run.
    const revisionStartedAt = new Date().toISOString();
    const recordRunRevision = async (nextState: DeployState, details: unknown) => {
      const revision = (plan as { sourceDigest?: string }).sourceDigest;
      const kind =
        nextState === 'migrating'
          ? 'importing'
          : nextState === 'succeeded'
            ? 'deployed'
            : nextState === 'failed'
              ? 'failed'
              : undefined;
      if (!revision || !kind) return;
      try {
        const code = (details as { code?: unknown })?.code;
        await recordRevision(ctx.root, kind, {
          revision,
          startedAt: revisionStartedAt,
          finishedAt: new Date().toISOString(),
          environment: plan.environment,
          runId,
          ...(kind === 'failed' && typeof code === 'string' ? { detail: { code } } : {}),
        });
      } catch {
        /* The journal is the deployment record; the revision report is derived from it. */
      }
    };
    let readback: ReturnType<typeof openSpan> | undefined;
    const record = async (nextState: DeployState, details: unknown = {}) => {
      assertTransition(state, nextState);
      const timingPhase = state;
      state = nextState;
      if (nextState === 'verifying') readback = openSpan('readback');
      else if (timingPhase === 'verifying' && nextState === 'succeeded') readback?.end();
      else if (timingPhase === 'verifying')
        readback?.fail(new Fault(nextState === 'failed' ? 'FAILED' : 'OUTCOME_UNKNOWN', '', 1, nextState));
      const terminal = ['succeeded', 'failed', 'outcome_unknown'].includes(nextState);
      const trace = correlationId();
      // Progress is informational for job status; the journal stays the record.
      try {
        progress?.(nextState);
      } catch {
        /* Observers never alter deployment outcome. */
      }
      const event = {
        runId,
        planId: plan.id,
        planDigest: plan.digest,
        targetDigest: plan.targetDigest,
        state,
        at: new Date().toISOString(),
        ...(trace ? { correlationId: trace } : {}),
        details: {
          ...(details as object),
          sqlclTimings: sqlclTimings().slice(timingCursor),
          timingPhase,
          // The operation spans so far, on the run's last event (unfinished ones without an end).
          ...(terminal && trace ? { operations: traceReport() } : {}),
        },
      };
      timingCursor = sqlclTimings().length;
      await appendJournal(runDir, event);
      await recordRunRevision(nextState, details);
    };
    const writes = writeJournal(runDir, runId, plan);
    await writeJson(path.join(runDir, 'plan.json'), plan);
    await record('approved');
    await this.lease(env, runId, false);
    try {
      await record('backing_up');
      const backingUp = openSpan('backup');
      working = await this.checkWorkingPlan(ctx, plan);
      if (working) await checkSyncBackup(ctx, working.backup, plan.targetDigest, plan.environment);
      const databaseOnly = plan.scope === 'database-only';
      // The recorded path is the code path taken, never inferred from a duration.
      backingUp.set({
        path:
          databaseOnly || !(plan.backupRequired || liveApplication)
            ? 'none'
            : working && !selection && !fresh
              ? 'working-copy-baseline'
              : backupSource
                ? (backupOrigin ?? 'retained-plan-observation')
                : 'fresh-export',
      });
      if (!databaseOnly && (plan.backupRequired || liveApplication) && (!working || selection || fresh)) {
        const backup =
          backupSource ??
          (await spanned(
            'backupExport',
            () => this.oracle.exportApplication(env, readConnection, 'APEXLANG'),
            undefined,
            backingUp.id,
          ));
        const copying = openSpan('backupCopyHash', undefined, { parent: backingUp.id });
        try {
          const backupId = randomUUID(),
            directory = path.join(ctx.root, '.apexrest/backups', backupId);
          await mkdir(directory, { recursive: true, mode: 0o700 });
          const backupPath = backup.directory.startsWith('.apexrest/')
            ? await syncPath(ctx, backup.directory)
            : backup.directory;
          await privateCopy(backupPath, path.join(directory, 'application'));
          const files = await inventory(path.join(directory, 'application'));
          if ((!scoped && !Object.keys(files).length) || hash(canonical(files)) !== backup.digest)
            throw new Fault('BACKUP_INVALID', 'Backup copy failed checksum verification.', 1);
          await writeJson(path.join(directory, 'backup.json'), {
            schemaVersion: 1,
            backupId,
            runId,
            planDigest: plan.digest,
            targetDigest: plan.targetDigest,
            environment: plan.environment,
            digest: backup.digest,
            files,
            format: 'APEXLANG',
            scope: scoped ? 'selected' : 'full',
            ...(scoped
              ? { selectedFiles: scoped.files, absentFiles: scoped.files.filter((file) => !files[file]) }
              : {}),
            ...(typeof liveApplication?.alias === 'string' ? { alias: liveApplication.alias } : {}),
            restoreProcedure:
              'Reviewed APEXlang import in the recorded scope; newly created components have no previous source to restore. Schema/data recovery is separate.',
          });
          freshBackupId = backupId;
          await writeJson(path.join(runDir, 'backup.json'), {
            backupId,
            checksum: backup.digest,
            targetDigest: plan.targetDigest,
          });
          copying.end({ files: Object.keys(files).length });
        } catch (error) {
          copying.fail(error);
          throw error;
        } finally {
          await this.oracle.discardStage?.((backup as { stage?: string }).stage);
        }
      }
      backingUp.end();
      await this.checkLocal(ctx, plan);
      // Keep this barrier only when backup performed an additional export.
      // Fresh-export plans reuse the start observation as backup and retain
      // the stronger post-freeze observation immediately before import.
      if ((!working || selection) && !fresh) {
        const after = await spanned('backupDriftCheck', () => this.fingerprint(env, readConnection, scoped));
        try {
          if (after.fingerprint !== plan.fingerprint)
            throw new Fault('TARGET_DRIFT', 'Target changed during backup.', 5);
        } finally {
          await this.oracle.discardStage?.((after.exported as { stage?: string } | null)?.stage);
        }
      }
      // Execute a frozen copy. A later working-tree edit cannot alter reviewed bytes.
      const snapshot = path.join(runDir, 'snapshot');
      await together(
        (roots.length ? roots : [snapshot]).map((root, i) =>
          freezeSources(
            ctx,
            root,
            i === 0 ? plan.sources : {},
            selection?.effective ?? undefined,
            controller.signal,
          ),
        ),
      );
      if (plan.sourceDigest !== hash(canonical(await sourceInventory(ctx))))
        throw new Fault('SOURCE_DRIFT', 'Reviewed sources changed during freeze.', 5);
      if (controller.signal.aborted)
        throw new Fault('CANCELLED', 'Deployment cancelled before writes.', 6, 'cancelled');
      if (working && !databaseOnly) {
        await syncStore.lock(async () => {
          await this.checkWorkingPlan(ctx, plan);
          await syncStore.write({ ...working!, status: 'importing', importingRunId: runId });
          syncMarked = true;
        });
      }
      const expectedPackages = { ...plan.packageHistory };
      const mixedChecks = async (file: string, phase: 'before' | 'after') => {
        if (!mixed) return;
        const step = mixed.manifest.steps.find((s) => s.file === file);
        if (!step) throw new Fault('MIXED_DEPENDENCY_UNSUPPORTED', 'Missing reviewed script dependency.', 5);
        const binding = journalBinding(runId, plan);
        try {
          const evidence = await spanned(
            'dependencyCheck',
            () =>
              verifyMixedStep(
                this.oracle,
                readConnection,
                env.parsingSchema,
                step,
                phase,
                controller.signal,
                mixed.requiredPackageBodies?.includes(step.file),
              ),
            { phase },
          );
          await appendJournal(
            runDir,
            {
              ...binding,
              state: 'dependency',
              at: new Date().toISOString(),
              status: 'confirmed',
              ...evidence,
            },
            false,
          );
        } catch (error) {
          await appendJournal(
            runDir,
            {
              ...binding,
              state: 'dependency',
              at: new Date().toISOString(),
              status: 'failed',
              phase,
              file,
              checksum: step.checksum,
            },
            false,
          );
          throw error;
        }
      };
      if (mixed) {
        if (!freshBackupId || !selection)
          throw new Fault(
            'BACKUP_INVALID',
            'Mixed execution needs the selected application backup before SQL.',
            5,
          );
        if (canonical(await this.databaseReview(ctx, plan)) !== canonical(plan.databaseReview))
          throw new Fault('TARGET_DRIFT', 'Database dependencies or locality changed since review.', 5);
      }
      const completedMigrations: DeployPlan['migrationHistory'] = [];
      const checkBeforeImport = () => spanned('prewriteObservation', checkBeforeImportNow);
      const checkBeforeImportNow = async () => {
        if (
          mixed &&
          canonical(await new LocalDeploymentControl(env).packages(plan.projectId)) !==
            canonical(expectedPackages)
        )
          throw new Fault('TARGET_DRIFT', 'Package history changed before submission.', 5);
        if (selection && plan.sourceDigest !== hash(canonical(await sourceInventory(ctx))))
          throw new Fault('SOURCE_DRIFT', 'Reviewed sources changed before submission.', 5);
        const sameConnection = canonical(readConnection) === canonical(deployConnection);
        const observation =
          working && !selection && !fresh
            ? await this.workingFingerprint(
                ctx,
                plan.environment,
                working,
                sameConnection ? deployConnection : readConnection,
                !!release,
              )
            : await this.fingerprint(env, readConnection, scoped, undefined, release);
        try {
          if (
            'exported' in observation &&
            observation.exported &&
            'pageProof' in observation.exported &&
            observation.exported.pageProof
          ) {
            const proof = pageProofSchema.parse(observation.exported.pageProof);
            await writeJson(path.join(runDir, 'prewrite-page-proof.json'), proof);
            if (proof.native !== selection?.observation?.pageProof?.native)
              throw new Fault('TARGET_DRIFT', 'The native Oracle export changed before import.', 5);
          }
          if (release) {
            const currentVersions =
              observation.versions ?? (await this.oracle.targetVersions(readConnection));
            assertImportRelease(release, currentVersions);
            if (versions && canonical(versions) !== canonical(currentVersions))
              throw new Fault('TARGET_DRIFT', 'Target release changed before submission.', 5);
          }
          const expectedHistory = [...plan.migrationHistory, ...completedMigrations].sort((a, b) =>
            String(a.version).localeCompare(String(b.version)),
          );
          if (canonical(observation.history) !== canonical(expectedHistory))
            throw new Fault('TARGET_DRIFT', 'Migration history changed before import.', 5);
          // Only this run's confirmed migrations may differ from the planned
          // history. Server identity/content must still match the plan.
          const fingerprint = completedMigrations.length
            ? hash(
                canonical({
                  target: observation.target,
                  history: plan.migrationHistory,
                  ...('metadata' in observation
                    ? { metadata: observation.metadata }
                    : { exportDigest: observation.exported?.digest ?? null }),
                }),
              )
            : observation.fingerprint;
          if (fingerprint !== plan.fingerprint)
            throw new Fault('TARGET_DRIFT', 'Target changed before import.', 5);
          if (!sameConnection) await this.oracle.verifyTarget(env, deployConnection);
        } finally {
          if (!working || selection || fresh)
            await this.oracle.discardStage?.((observation.exported as { stage?: string } | null)?.stage);
        }
      };
      // Database scripts, when present, also retain a fresh post-freeze
      // check before their first write. Import has its own later barrier.
      if (plan.operations.some((o) => ['migration', 'package'].includes(o.kind))) await checkBeforeImport();
      await writes.prepare();
      await record('migrating');
      // Once writes begin, ownership is never automatically reclaimed. It must be reconciled.
      await new LocalDeploymentControl(env).markWriting(runId);
      const scripts = plan.operations.filter((o) => ['migration', 'package'].includes(o.kind));
      const scripting = scripts.length ? openSpan('scripts', { count: scripts.length }) : undefined;
      // Several scripts share one restricted, reset server (sqlcl-warm.ts ScriptSession); a single
      // script, or any script that could not use it before submission, runs in its own process.
      const scriptSession =
        scripts.length > 1
          ? await this.oracle.prepareScripts?.(deployConnection).catch(() => undefined)
          : undefined;
      try {
        for (const operation of scripts) {
          if (controller.signal.aborted)
            throw new Fault(
              'LEASE_OR_CANCELLATION',
              'Execution was interrupted.',
              6,
              writeStarted ? 'outcome_unknown' : 'cancelled',
            );
          await this.lease(env, runId, false);
          const file = await syncPath(ctx, path.join(snapshot, operation.file!));
          if (mixed) {
            if (committedScripts.length) await checkBeforeImport();
            const step = mixed.manifest.steps.find((s) => s.file === operation.file)!;
            for (const predecessor of step.requires) await mixedChecks(predecessor, 'after');
            await mixedChecks(operation.file!, 'before');
          }
          if (hash(await readFile(file)) !== operation.sha256)
            throw new Fault('SOURCE_DRIFT', 'Frozen database script changed before execution.', 5);
          if (operation.kind === 'migration')
            await new LocalDeploymentControl(env).migration(
              runId,
              path.basename(file),
              operation.sha256!,
              'started',
            );
          sqlPending = true;
          await writes.submit(operation);
          writeStarted = true;
          // User scripts run restricted (no host/spool/save); level 2 still allows @file.
          // A per-run marker printed after the script proves SQLcl reached its end:
          // a script that exits early or consumes the remaining stdin (ACCEPT,
          // PAUSE) must not be recorded as applied.
          const marker = scriptCompletionMarker();
          let executed: Awaited<ReturnType<OracleAdapter['session']>>;
          try {
            executed = await spanned(
              'databaseStep',
              () =>
                this.oracle.session(
                  `@${sqlclToken(file)}\nprompt ${marker}`,
                  deployConnection,
                  true,
                  controller.signal,
                  undefined,
                  'text',
                  SCRIPT_RESTRICT_LEVEL,
                  false,
                  'session',
                  scriptSession?.usable ? scriptSession : undefined,
                ),
              { kind: operation.kind },
            );
          } catch (error) {
            // SQLcl runs scripts under WHENEVER SQLERROR EXIT, so when the run's completion marker
            // is in the reported output every statement executed and Oracle only reported errors
            // that do not stop a script, such as objects compiled with errors. The outcome is then
            // known and no import has started. Lost connections, cancellation and a missing marker
            // stay unknown.
            if (
              error instanceof Fault &&
              error.code === 'ORACLE_COMMAND_FAILED' &&
              scriptCompleted(error.message, marker) &&
              !CONNECTION_LOST.test(error.message) &&
              !controller.signal.aborted
            ) {
              await writes.finish(operation.kind === 'package' ? 'rejected' : 'confirmed');
              scriptRejected = true;
              const report = error.message.replace(marker, '').trim();
              // A package script is re-runnable CREATE OR REPLACE source: it is not recorded as
              // applied and runs again on the next ship.
              if (operation.kind === 'package')
                throw new Fault(
                  'PACKAGE_SCRIPT_FAILED',
                  `${path.basename(file)} ran to completion and Oracle reported errors; it is not recorded as applied. Fix the script and ship again.\n${report}`.slice(
                    0,
                    6000,
                  ),
                  1,
                  'failed',
                  { file: operation.file },
                );
              // A migration ran every statement, so it is applied and never runs again. Its invalid
              // objects are fixed forward by a new migration.
              await new LocalDeploymentControl(env).migration(
                runId,
                path.basename(file),
                operation.sha256!,
                'succeeded',
              );
              throw new Fault(
                'MIGRATION_COMPILED_WITH_ERRORS',
                `${path.basename(file)} ran every statement and is recorded as applied, but Oracle reported errors such as objects compiled with errors. It will not run again: add a new migration that fixes the reported objects (for example CREATE OR REPLACE), then ship again.\n${report}`.slice(
                  0,
                  6000,
                ),
                1,
                'failed',
                { file: operation.file },
              );
            }
            throw error;
          }
          if (!scriptCompleted(executed?.output, marker))
            throw new Fault(
              'SCRIPT_INCOMPLETE',
              `SQLcl did not confirm that ${path.basename(file)} ran to completion.`,
              6,
              'outcome_unknown',
            );
          await writes.finish('confirmed');
          committedScripts.push({ file: operation.file!, checksum: operation.sha256! });
          if (operation.kind === 'package')
            await new LocalDeploymentControl(env).packageApplied(
              runId,
              ctx.config.projectId,
              operation.file!,
              operation.sha256!,
            );
          if (operation.kind === 'migration') {
            await new LocalDeploymentControl(env).migration(
              runId,
              path.basename(file),
              operation.sha256!,
              'succeeded',
            );
            completedMigrations.push({
              version: path.basename(file),
              checksum: operation.sha256!,
              status: 'succeeded',
              run_id: runId,
            });
          }
          if (operation.kind === 'package') expectedPackages[operation.file!] = operation.sha256!;
          sqlPending = false;
          await mixedChecks(operation.file!, 'after');
        }
        if (mixed)
          for (const step of mixed.manifest.steps) {
            if (!committedScripts.some((s) => s.file === step.file)) await mixedChecks(step.file, 'after');
          }
        scripting?.end();
      } catch (error) {
        scripting?.fail(error);
        throw error;
      } finally {
        await scriptSession?.close();
      }
      if (databaseOnly) {
        // The application was not imported, so its working copy and sync state stay as they were.
        await this.oracle.verifyTarget(env, readConnection);
        await record('succeeded');
        return { runId, state, directory: runDir };
      }
      await record('importing');
      await this.lease(env, runId, false);
      // Restoring an absent application still uses the alias captured with its backup.
      const previousAlias = (plan.target.application as { alias?: unknown } | null)?.alias;
      const expectedAlias = plan.restore
        ? (plan.restore.alias ??
          (typeof previousAlias === 'string' ? previousAlias : ctx.config.application.alias))
        : ctx.config.application.alias;
      if (plan.restore && plan.restore.format !== 'APEXLANG') {
        const backupRoot = await contained(
          ctx.root,
          '.apexrest/backups/' + plan.restore.backupId + '/application',
        );
        const { file, bytes } = await readLegacyRestore(backupRoot, plan.restore.checksum);
        await atomicWrite(path.join(runDir, 'restore', file), bytes);
        const restoredSync = await syncStore.read();
        if (restoredSync && restoredSync.status !== 'invalidated')
          await syncStore.lock(() =>
            syncStore.write({ ...restoredSync, status: 'invalidated', revision: restoredSync.revision + 1 }),
          );
        await checkBeforeImport();
        if (controller.signal.aborted)
          throw new Fault('CANCELLED', 'Deployment cancelled before import.', 6, 'cancelled');
        await writes.submit({ kind: 'import' });
        apexSubmitted = true;
        writeStarted = true;
        await spanned(
          'importSubmission',
          () => this.oracle.restoreApplication(env, deployConnection, bytes, controller.signal),
          { kind: 'restore' },
        );
      } else {
        if (
          plan.restore &&
          hash(
            canonical(
              await inventory(
                await syncPath(ctx, '.apexrest/backups/' + plan.restore.backupId + '/application'),
              ),
            ),
          ) !== plan.restore.checksum
        )
          throw new Fault('BACKUP_INVALID', 'Restore source changed after approval.', 5);
        if (
          selection &&
          canonical(await inventory(path.join(snapshot, ctx.config.application.sourceDir))) !==
            canonical(selection.effective!.files)
        )
          throw new Fault('SOURCE_DRIFT', 'Frozen selected source changed before import.', 5);
        if (controller.signal.aborted)
          throw new Fault('CANCELLED', 'Deployment cancelled before import.', 6, 'cancelled');
        let importSource = path.join(snapshot, ctx.config.application.sourceDir);
        if (plan.restore && !selection) {
          const frozen = path.join(runDir, 'restore');
          await privateCopy(
            await syncPath(ctx, '.apexrest/backups/' + plan.restore.backupId + '/application'),
            frozen,
          );
          if (hash(canonical(await inventory(frozen))) !== plan.restore.checksum)
            throw new Fault('BACKUP_INVALID', 'Restore copy changed.', 5);
          importSource = frozen;
          const restoredSync = await syncStore.read();
          if (restoredSync && restoredSync.status !== 'invalidated')
            await syncStore.lock(() =>
              syncStore.write({
                ...restoredSync,
                status: 'invalidated',
                revision: restoredSync.revision + 1,
              }),
            );
        }
        await checkBeforeImport();
        if (selection && canonical(await inventory(importSource)) !== canonical(selection.effective!.files))
          throw new Fault('SOURCE_DRIFT', 'Frozen selected source changed before import.', 5);
        const composer =
          (plan.schemaVersion === 3 || plan.schemaVersion === 4 || plan.schemaVersion === 5) && plan.composer;
        if (!plan.restore && composer) {
          try {
            await verifyDeploymentPredicates(
              ctx,
              composer,
              env,
              readConnection,
              this.oracle,
              controller.signal,
            );
          } catch (error) {
            // All database scripts finished and were journaled before this read. No APEX import began.
            importRejected = true;
            throw error;
          }
        }
        if (controller.signal.aborted)
          throw new Fault('CANCELLED', 'Deployment cancelled before import.', 6, 'cancelled');
        const delivery = selection?.pageDelivery;
        if (delivery?.strategy === 'parallel') {
          if (!freshBackupId)
            throw new Fault('BACKUP_INVALID', 'Concurrent page imports require a fresh backup.', 5);
          await this.lease(env, runId, false);
          await authorizePlan(ctx, plan, env);
          await checkPageDirectories(directories, selection!.effective!.files);
          if (controller.signal.aborted)
            throw new Fault('CANCELLED', 'Cancelled before page imports.', 6, 'cancelled');
        }
        await writes.submit({ kind: 'import' });
        apexSubmitted = true;
        writeStarted = true;
        const importTimings = sqlclTimings().length;
        const importing = openSpan('importSubmission', { kind: selection ? 'selected-files' : 'full' });
        try {
          if (delivery?.strategy === 'parallel') {
            pageResults = await runPageImports(delivery.groups, controller.signal, (files, i) =>
              this.oracle.importApplication(
                ctx,
                env,
                deployConnection,
                directories[i]!,
                controller.signal,
                files,
              ),
            );
            importing.set({ sessions: delivery.groups.length });
            if (pageResults.groups.some((g) => g.status !== 'confirmed'))
              throw new Fault(
                'PAGE_IMPORT_INCOMPLETE',
                'One or more page imports require live reconciliation.',
                6,
                'outcome_unknown',
              );
          } else
            await this.oracle.importApplication(
              plan.restore && !selection
                ? {
                    ...ctx,
                    config: {
                      ...ctx.config,
                      application: { ...ctx.config.application, alias: expectedAlias },
                    },
                  }
                : ctx,
              env,
              deployConnection,
              importSource,
              controller.signal,
              selection?.files,
            );
          // Connection and execution of the import itself, from its SQLcl timing record.
          const timing = pageResults
            ? undefined
            : sqlclTimings()
                .slice(importTimings)
                .find((entry) => entry.label === 'import');
          importing.end(
            timing
              ? {
                  transport: timing.transport,
                  reusedServer: timing.reused,
                  ...(timing.connectMs !== null ? { connectMs: Math.round(timing.connectMs) } : {}),
                  ...(timing.spawnMs !== null ? { spawnMs: Math.round(timing.spawnMs) } : {}),
                  executeMs: Math.round(timing.executeMs),
                }
              : undefined,
          );
        } catch (error) {
          importing.fail(error);
          // SQLcl ran the import to its end and reported an Oracle or compiler error: the batch
          // stopped and rolled back. That alone is not trusted. Only when a fresh read then shows
          // the target exactly as planned (plus this run's own migrations) is the import reported
          // as rejected with Oracle's message; anything else stays an unknown outcome.
          if (
            !(error instanceof Fault) ||
            error.code !== 'ORACLE_COMMAND_FAILED' ||
            CONNECTION_LOST.test(error.message) ||
            controller.signal.aborted
          )
            throw error;
          try {
            await checkBeforeImport();
          } catch {
            throw error;
          }
          await writes.finish('rejected');
          importRejected = true;
          throw new Fault(
            'IMPORT_REJECTED',
            `Oracle rejected the import and the target is unchanged (confirmed by a fresh read). Fix the reported source and ship again.\n${error.message}`,
            1,
            'failed',
            { ...error.details, targetUnchanged: true },
          );
        }
      }
      await writes.finish('confirmed', pageResults);
      importConfirmed = true;
      // A full import of the local sources (not a restore or a selected-file import) leaves a
      // post-import record that lets sync init recognise Oracle's rewrites of those sources.
      const recordsImport = !plan.restore && !selection;
      let serverSnapshot: Awaited<ReturnType<typeof persistSnapshot>> | null = null;
      let target: Awaited<ReturnType<OracleAdapter['verifyTarget']>>;
      let postImportMetadata: Awaited<ReturnType<OracleAdapter['applicationMetadata']>> | undefined;
      try {
        await record('verifying');
        if (working) {
          const observed = await this.oracle.targetWithMetadata(
            env,
            readConnection,
            false,
            !!scoped?.candidate,
          );
          target = observed.target;
          postImportMetadata = observed.metadata;
        } else if (recordsImport && typeof this.oracle.targetWithMetadata === 'function') {
          // The same single read also observes the update metadata a later sync init compares.
          try {
            const observed = await this.oracle.targetWithMetadata(env, readConnection);
            target = observed.target;
            postImportMetadata = observed.metadata;
          } catch {
            target = await this.oracle.verifyTarget(env, readConnection);
          }
        } else target = await this.oracle.verifyTarget(env, readConnection);
        if (
          !target.application ||
          String(target.application.alias).toLowerCase() !== String(expectedAlias).toLowerCase()
        )
          throw new Fault(
            'POST_DEPLOY_IDENTITY_FAILED',
            target.application
              ? `Application ${env.applicationId} was imported with alias ${String(target.application.alias)}, not ${String(expectedAlias)}: another application in workspace ${env.workspace} probably uses that alias. Change application.alias in apexrest.json and application.apx to an unused alias, then ship again.`
              : `Application ${env.applicationId} was not found in workspace ${env.workspace} after the import.`,
            1,
            'failed',
            {
              deploymentRunId: runId,
              expectedAlias: String(expectedAlias),
              ...(target.application ? { observedAlias: String(target.application.alias) } : {}),
            },
          );
        if (selection) {
          const observed = scoped
            ? await this.oracle.exportSelection(
                env,
                readConnection,
                scoped.files,
                scoped.source,
                selection.effective!.files,
                scoped.exportScope,
                undefined,
                scoped.pageConcurrency,
                scoped.candidate
                  ? { ...scoped.candidate, directory: scoped.source, phase: 'readback' }
                  : undefined,
                target,
              )
            : await this.oracle.exportApplication(env, readConnection, 'APEXLANG');
          try {
            serverSnapshot = await persistSnapshot(
              ctx,
              observed.directory,
              '.apexrest/deployments/' + runId + '/server/' + ctx.config.application.sourceDir,
            );
            const comparison =
              selection.readbackPolicy && APEXLANG_EQUIVALENCE_POLICIES.includes(selection.readbackPolicy)
                ? await compareApplicationExports(
                    await syncPath(ctx, selection.effective!.directory),
                    await syncPath(ctx, serverSnapshot.directory),
                    scoped
                      ? pickFiles(selection.effective!.files, selection.files)
                      : selection.effective!.files,
                    serverSnapshot.files,
                    selection.files,
                  )
                : {
                    equivalent: canonical(serverSnapshot.files) === canonical(selection.effective!.files),
                    policy: 'exact-bytes',
                    normalizations: [],
                  };
            if (selection.observation?.pageProof)
              pageReadback =
                'pageProof' in observed &&
                pageProofSchema.optional().parse(observed.pageProof)?.method === 'native-sql-comparison'
                  ? 'native-sql-comparison'
                  : 'native-apexlang';
            await writeJson(path.join(runDir, 'readback-verification.json'), {
              ...comparison,
              ...('pageProof' in observed && observed.pageProof ? { pageProof: observed.pageProof } : {}),
              scope: scoped ? 'selected' : 'full',
              sourceObservationScope: selection.exportScope ?? 'full',
              verifiedFiles: selection.files,
              unselectedServerContentChecked: !scoped,
            });
            if (!comparison.equivalent)
              throw new Fault(
                'POST_DEPLOY_CONTENT_FAILED',
                'Import confirmed but readback differs from the reviewed result; reconcile the retained server snapshot.',
                5,
              );
            if (scoped) {
              const mergedDirectory =
                '.apexrest/deployments/' + runId + '/snapshot/' + ctx.config.application.sourceDir;
              // The durable checkpoint retains dependency context, not a claim of a fresh full export.
              await overlaySelection(
                await syncPath(ctx, selection.before!.directory),
                observed.directory,
                selection.files,
                await syncPath(ctx, mergedDirectory),
              );
              const mergedFiles = await inventory(await syncPath(ctx, mergedDirectory));
              serverSnapshot = {
                directory: mergedDirectory,
                files: mergedFiles,
                digest: hash(canonical(mergedFiles)),
              };
            }
          } finally {
            await this.oracle.discardStage?.(observed.stage);
          }
        }
      } catch (error) {
        // The import itself was confirmed. An unexpected verification error is a
        // verification failure, not an unknown import outcome.
        if (error instanceof Fault) throw error;
        throw new Fault(
          'POST_DEPLOY_VERIFICATION_FAILED',
          `Import was confirmed but verification failed: ${error instanceof Error ? error.message : 'unexpected error'}`,
          1,
        );
      }
      if (working) {
        await this.completeWorkingCopy(
          ctx,
          plan,
          env,
          runId,
          working,
          target,
          serverSnapshot,
          postImportMetadata!,
        );
        syncSucceeded = true;
      }
      if (recordsImport && postImportMetadata) {
        try {
          const files = applicationFiles(ctx, plan.sources);
          await writeJson(
            path.join(runDir, POST_IMPORT_FILE),
            postImportSchema.parse({
              schemaVersion: 1,
              runId,
              planDigest: plan.digest,
              projectId: plan.projectId,
              projectRoot: plan.projectRoot,
              environment: plan.environment,
              targetDigest: plan.targetDigest,
              sourceDir: ctx.config.application.sourceDir,
              applicationDigest: hash(canonical(files)),
              target,
              metadata: postImportMetadata,
              observedAt: new Date().toISOString(),
            }),
          );
        } catch {
          // The record is optional evidence: without it sync init reports a conflict instead.
        }
      }
      await record('succeeded');
      return {
        runId,
        state,
        directory: runDir,
        ...(freshBackupId ? { backupId: freshBackupId } : {}),
        ...(pageResults ? { pageResults } : {}),
        ...(pageReadback ? { pageReadback } : {}),
      };
    } catch (error) {
      if (mixed && committedScripts.length && !apexSubmitted && !sqlPending) importRejected = true;
      if (mixed && committedScripts.length && error instanceof Fault) {
        error.details = {
          ...error.details,
          committedScripts,
          apexSubmitted,
          backupId: freshBackupId,
          backupScope: 'APEX metadata only',
        };
        error.message +=
          ' Database steps were completed. The selected APEX backup does not restore schema or business data.';
      }
      // A failure to persist the terminal event leaves the durable submission unresolved.
      await writes.finish('unknown', pageResults).catch(() => {});
      const unknown =
        writeStarted &&
        !importRejected &&
        !scriptRejected &&
        (!importConfirmed || !(error instanceof Fault) || error.exitCode === 6);
      // A refused or rejected APEX import leaves the application working copy unchanged.
      const applicationWritten = writeStarted && !importRejected && !scriptRejected;
      if (working && syncMarked) {
        try {
          await syncStore.lock(async () => {
            const owned = await syncStore.read();
            if (!owned || (owned.importingRunId !== runId && owned.lastSuccessfulImport?.runId !== runId))
              throw new Error('Sync ownership changed during failure recording.');
            const status = unknown ? 'outcome_unknown' : applicationWritten ? 'verification_failed' : 'ready';
            // Once this run's success checkpoint is durable, never roll it back
            // to the pre-import state; only the status may change.
            await syncStore.write(
              syncSucceeded || owned.lastSuccessfulImport?.runId === runId
                ? { ...owned, status, importingRunId: status === 'ready' ? null : runId }
                : { ...working!, importingRunId: applicationWritten ? runId : null, status },
            );
          });
        } catch {
          state = 'outcome_unknown';
          throw new Fault(
            'OUTCOME_UNKNOWN',
            `Deployment ${runId} needs reconciliation; durable sync state could not be saved.`,
            6,
            'outcome_unknown',
          );
        }
      }
      await record(unknown ? 'outcome_unknown' : 'failed', {
        code: error instanceof Fault ? error.code : 'UNEXPECTED_FAILURE',
        ...(mixed ? { committedScripts, apexSubmitted } : {}),
      });
      if (unknown)
        throw new Fault(
          'OUTCOME_UNKNOWN',
          `Deployment ${runId} requires reconciliation before retry.`,
          6,
          'outcome_unknown',
          {
            deploymentRunId: runId,
            cause: error instanceof Fault ? error.code : 'UNEXPECTED_FAILURE',
            ...(roots.length ? { parallel: true, pageResults, backupId: freshBackupId } : {}),
          },
        );
      if (error instanceof Fault) error.details = { ...error.details, deploymentRunId: runId };
      throw error;
    } finally {
      signal?.removeEventListener('abort', abort);
      // An unknown outcome retains writing ownership until it is reconciled.
      if ((state as DeployState) !== 'outcome_unknown')
        await new LocalDeploymentControl(env).release(runId).catch(() => {});
    }
  }
  /** Record a confirmed, verified import as the working copy's new successful checkpoint. */
  private async completeWorkingCopy(
    ctx: ProjectContext,
    plan: DeployPlan,
    env: Environment,
    runId: string,
    working: SyncState,
    target: Awaited<ReturnType<OracleAdapter['verifyTarget']>>,
    serverSnapshot: Awaited<ReturnType<typeof persistSnapshot>> | null,
    metadata: Awaited<ReturnType<OracleAdapter['applicationMetadata']>>,
  ) {
    const selection =
      (plan.schemaVersion === 4 || plan.schemaVersion === 5) && plan.importSelection.resolvedMode === 'files'
        ? plan.importSelection
        : null;
    const syncStore = new SyncStore(ctx, env, plan.environment);
    const directory = '.apexrest/deployments/' + runId + '/snapshot/' + ctx.config.application.sourceDir;
    const files = await inventory(await syncPath(ctx, directory));
    const snapshot = serverSnapshot ?? { directory, files, digest: hash(canonical(files)) };
    if (selection && serverSnapshot) {
      try {
        await rebaseAfterImport(
          ctx,
          runId,
          applicationFiles(ctx, plan.sources),
          checkpoint(working).files,
          serverSnapshot,
          selection.files,
        );
      } catch (error) {
        if (error instanceof Fault) throw error;
        throw new Fault(
          'LOCAL_RECONCILIATION_REQUIRED',
          'Import confirmed; local rebase failed. Inspect the retained source and server snapshots.',
          5,
        );
      }
    }
    await syncStore.lock(async () => {
      const state = await syncStore.read();
      if (!state || state.importingRunId !== runId || state.revision !== working.revision)
        throw new Error('Sync ownership changed after import.');
      await syncStore.write({
        ...state,
        status: 'ready',
        revision: state.revision + 1,
        importingRunId: null,
        observedMetadata: metadata,
        target,
        lastSuccessfulImport: {
          at: new Date().toISOString(),
          runId,
          snapshot,
          ...(selection?.exportScope !== undefined ? { verifiedFiles: selection.files } : {}),
        },
        recoveryCheckpoint: null,
      });
    });
  }
  private async recoverySetup(ctx: ProjectContext, runId: string, requestedEnvironment?: string) {
    parse(z.uuid(), runId);
    const directory = await contained(ctx.root, '.apexrest/deployments/' + runId);
    if (!(await exists(path.join(directory, 'plan.json'))))
      throw new Fault(
        'DEPLOYMENT_RUN_NOT_FOUND',
        `No deployment run ${runId} exists in this project. Pass the deploymentRunId from the failed apexrest_ship result (data.deploymentRunId), not the result's runId or a jobId.`,
        2,
      );
    const plan = parse(deployPlanSchema, await readJson(path.join(directory, 'plan.json')));
    if (requestedEnvironment !== undefined && requestedEnvironment !== plan.environment)
      throw new Fault(
        'PLAN_ENVIRONMENT_MISMATCH',
        'The interrupted deployment belongs to a different environment. Use the environment recorded with the run.',
        5,
      );
    const env = environment(ctx, plan.environment);
    if (
      plan.digest !== planDigest(plan) ||
      plan.sourceDigest !== hash(canonical(plan.sources)) ||
      plan.projectRoot !== ctx.root ||
      plan.projectId !== ctx.config.projectId ||
      plan.targetDigest !== targetDigest(env)
    )
      throw new Fault('PLAN_TARGET_MISMATCH', 'Reconciliation must use the original project and target.', 5);
    if (canonical(plan.coordination) !== canonical(coordination(env)))
      throw new Fault(
        'COORDINATION_STORE_CHANGED',
        'Reconciliation requires the original managed coordination home.',
        5,
      );
    const control = new LocalDeploymentControl(env),
      owner = await control.owner();
    if (owner && owner.runId !== runId) throw new Fault('TARGET_LOCKED', 'Another run owns this schema.', 5);
    const journal = await readDeploymentJournal(directory, runId, plan);
    const attestation = await readAttestation(directory, runId, plan);
    const scripts = await scriptEvidence(control, runId, plan, journal);
    const mixed = plan.operations.some((op) => ['migration', 'package'].includes(op.kind));
    if (attestation && attestation.importStarted !== journal.importStarted)
      throw new Fault('RECOVERY_JOURNAL_INVALID', 'The statement and operation journal differ.', 5);
    const databasePending =
      mixed &&
      (!journal.importStarted ||
        !!scripts.unknown.length ||
        scripts.known.some(
          (s) => !s.applied && !attestation?.statements.some((d) => d.file === s.file && !d.applied),
        ));
    const needsSettlement =
      !!parallelGroups(plan) ||
      mixed ||
      [
        'TIMEOUT',
        'CANCELLED',
        'OUTPUT_LIMIT',
        'LEASE_OR_CANCELLATION',
        'SQLCL_MCP_INCOMPLETE',
        'SCRIPT_INCOMPLETE',
        'ORACLE_COMMAND_FAILED',
      ].includes(String(journal.lastCode)) ||
      !['failed', 'outcome_unknown', 'succeeded'].includes(journal.originalState);
    const settled = journal.executionSettled || (!!attestation && journal.reconciled) || !needsSettlement;
    return {
      directory,
      env,
      plan,
      control,
      owner,
      journal,
      attestation,
      scripts,
      mixed,
      databasePending,
      settled,
    };
  }
  private async recoveryRead(
    ctx: ProjectContext,
    runId: string,
    setup: Awaited<ReturnType<DeploymentService['recoverySetup']>>,
  ) {
    const { plan, env, directory, owner, mixed, databasePending, settled } = setup;
    const selection =
      (plan.schemaVersion === 4 || plan.schemaVersion === 5) && plan.importSelection.resolvedMode === 'files'
        ? plan.importSelection
        : null;
    const scoped =
      selection?.exportScope !== undefined
        ? {
            files: selection.files,
            source: await syncPath(ctx, selection.effective!.directory),
            knownFiles: selection.before!.files,
            exportScope: selection.exportScope,
            pageConcurrency: selection.pageDelivery?.groups.length ?? 1,
          }
        : undefined;
    const plannedVersion =
      plan.schemaVersion === 4 || plan.schemaVersion === 5
        ? plan.importSelection.capabilities.apexVersion
        : undefined;
    const release = selection
      ? '26.2'
      : typeof plannedVersion === 'string'
        ? plannedVersion.split('.').slice(0, 2).join('.')
        : null;
    const current = await this.fingerprint(
      env,
      await resolveConnection(env.readConnectionRef),
      scoped,
      undefined,
      release,
    );
    try {
      if (
        canonical(current.target.identity) !== canonical(plan.target.identity) ||
        canonical(current.target.workspace) !== canonical(plan.target.workspace) ||
        (plan.target.application &&
          canonical(current.target.application) !== canonical(plan.target.application))
      )
        throw new Fault(
          'IDENTITY_MISMATCH',
          'The actual server/application identity changed before reconciliation.',
          5,
        );
      const state = await readJson(path.join(directory, 'state.json'));
      const expectedDirectory =
        selection?.effective?.directory ??
        '.apexrest/deployments/' + runId + '/snapshot/' + ctx.config.application.sourceDir;
      const expectedInventory = selection?.effective?.files ?? applicationFiles(ctx, plan.sources);
      const expectedFiles = scoped ? pickFiles(expectedInventory, selection!.files) : expectedInventory;
      const expectedRoot = await syncPath(ctx, expectedDirectory);
      const workingState =
        plan.schemaVersion !== 1 && plan.workingCopy
          ? await new SyncStore(ctx, env, plan.environment).read()
          : null;
      if (workingState) await new SyncStore(ctx, env, plan.environment).validate(workingState, false);
      let before = selection?.before ?? (workingState ? checkpoint(workingState) : null);
      if (before) await checkSnapshot(ctx, before);
      if (!before && mixed && (await exists(path.join(directory, 'backup.json')))) {
        const backup = z
          .object({ backupId: z.uuid(), checksum: digestSchema, targetDigest: digestSchema })
          .parse(await readJson(path.join(directory, 'backup.json')));
        const previous = '.apexrest/backups/' + backup.backupId + '/application';
        const files = await inventory(await syncPath(ctx, previous));
        if (hash(canonical(files)) !== backup.checksum || backup.targetDigest !== plan.targetDigest)
          throw new Fault('BACKUP_INVALID', 'Original application backup changed.', 5);
        before = { directory: previous, files, digest: backup.checksum };
      }
      const allowed = selection?.files ?? Object.keys(expectedFiles).filter((file) => file.endsWith('.apx'));
      let comparison: Awaited<ReturnType<typeof compareApplicationExports>> | null = null;
      let conflictFiles: string[] = [];
      if (current.exported && !plan.restore && (await exists(expectedRoot))) {
        if (canonical(await inventory(expectedRoot)) !== canonical(expectedInventory))
          throw new Fault('SOURCE_DRIFT', 'The frozen reviewed sources changed before reconciliation.', 5);
        comparison = await compareApplicationExports(
          expectedRoot,
          current.exported.directory,
          expectedFiles,
          current.exported.files,
          allowed,
        );
        if (!comparison.equivalent) {
          if (!before) conflictFiles = comparison.mismatchedFiles;
          else
            for (const file of comparison.mismatchedFiles) {
              const prior = await compareApplicationExports(
                await syncPath(ctx, before.directory),
                current.exported.directory,
                before.files[file] ? { [file]: before.files[file]! } : {},
                current.exported.files[file] ? { [file]: current.exported.files[file]! } : {},
                allowed,
              );
              if (!prior.equivalent) conflictFiles.push(file);
            }
        }
      } else conflictFiles = ['reviewed-source-or-server-export-unavailable'];
      const normalized = hash(
        canonical({
          target: current.target,
          history: plan.migrationHistory,
          exportDigest: current.exported?.digest ?? null,
        }),
      );
      let unchanged = normalized === plan.fingerprint;
      const parallel = !!parallelGroups(plan);
      if (before && current.exported && !comparison?.equivalent) {
        const prior = await compareApplicationExports(
          await syncPath(ctx, before.directory),
          current.exported.directory,
          scoped ? pickFiles(before.files, selection!.files) : before.files,
          current.exported.files,
          allowed,
        );
        unchanged = prior.equivalent;
        // With independent commits, a page already at its reviewed result is not a conflict.
        // Only a third, unreviewed value blocks the residual scope.
        if (!unchanged && !parallel)
          conflictFiles = [...new Set([...conflictFiles, ...prior.mismatchedFiles])];
      }
      // After a confirmed import, a later restore can exactly match its baseline.
      // Report current differences without suggesting replay of a completed run.
      if (setup.journal.succeeded && !comparison?.equivalent) {
        if (comparison) conflictFiles = [...comparison.mismatchedFiles];
      } else if (unchanged && comparison) conflictFiles = [];
      if (mixed && comparison?.equivalent && setup.scripts.known.some((d) => !d.applied))
        conflictFiles.push('unapplied-database-predecessor');
      const appliedFiles =
        parallel && comparison
          ? selection!.files.filter((file) => !comparison!.mismatchedFiles.includes(file))
          : [];
      const residualFiles =
        parallel && comparison
          ? selection!.files.filter(
              (file) => comparison!.mismatchedFiles.includes(file) && !conflictFiles.includes(file),
            )
          : [];
      const partial = appliedFiles.length > 0 && residualFiles.length > 0;
      const blocked = databasePending || !!plan.restore;
      const result = {
        runId,
        state,
        currentTarget: current.target,
        currentFingerprint: current.fingerprint,
        comparisonProvenance: 'explicit-live-export',
        targetUnchanged: unchanged,
        coordination: coordinationBoundary,
        databaseOperations: mixed,
        executionSettled: settled,
        unresolvedScripts: setup.scripts.unknown.map((op) => ({ file: op.file, checksum: op.sha256 })),
        importedSourcesMatch: comparison?.equivalent ?? false,
        ...(parallel ? { appliedFiles, residualFiles, pageResults: setup.journal.pageResults } : {}),
        history: current.history,
        retryAllowed:
          !setup.journal.succeeded &&
          settled &&
          !blocked &&
          (unchanged || partial) &&
          !conflictFiles.length &&
          !comparison?.equivalent,
        recoveryStatus: blocked
          ? 'database-review-required'
          : !settled
            ? 'execution-unsettled'
            : conflictFiles.length
              ? 'conflict'
              : comparison?.equivalent
                ? 'already-applied'
                : partial
                  ? 'partially-applied'
                  : 'safe-to-replan',
        conflictFiles,
        readbackComparison: comparison,
        ...(selection ? { importMode: 'files', selectedFiles: selection.files } : { importMode: 'full' }),
      };
      return { result, plan, env, current, directory, selection, owner, release };
    } catch (error) {
      await this.oracle.discardStage?.((current.exported as { stage?: string } | null)?.stage);
      throw error;
    }
  }
  async reconcile(ctx: ProjectContext, runId: string) {
    return withFreshConnectedReads(async () => {
      const observed = await this.recoveryRead(ctx, runId, await this.recoverySetup(ctx, runId));
      try {
        return observed.result;
      } finally {
        await this.oracle.discardStage?.((observed.current.exported as { stage?: string } | null)?.stage);
      }
    });
  }
  /** Recovery makes no SQL write. One resumable decision owns the target through publication. */
  async recover(ctx: ProjectContext, runId: string, requestedEnvironment?: string) {
    return withFreshConnectedReads(() => this.recoverObserved(ctx, runId, requestedEnvironment));
  }
  private async recoverObserved(ctx: ProjectContext, runId: string, requestedEnvironment?: string) {
    return withSourceWriter(ctx, async () => {
      const setup = await this.recoverySetup(ctx, runId, requestedEnvironment);
      const { plan, env, directory, control, journal, mixed, attestation } = setup;
      await refuseProductionDeployment(env, plan.environment, plan.targetDigest);
      const receipt = path.join(directory, 'recovery', 'terminal.json');
      const binding = journalBinding(runId, plan);
      type Outcome = (
        | { status: 'succeeded'; state: 'succeeded'; directory: string; recovered: true }
        | { status: 'replan_required'; planPath: string; retryPlan: DeployPlan }
      ) & { runId: string; reconciliation: Awaited<ReturnType<DeploymentService['reconcile']>> };
      const finish = async (outcome: Outcome, at: string) => {
        const success = outcome.status === 'succeeded';
        if (
          !success &&
          (outcome.retryPlan.digest !== planDigest(outcome.retryPlan) ||
            outcome.retryPlan.targetDigest !== plan.targetDigest ||
            outcome.planPath !== '.apexrest/plans/recovery-' + outcome.retryPlan.id + '.json')
        )
          throw new Fault('RECOVERY_JOURNAL_INVALID', 'Residual plan does not match the recovery record.', 5);
        const state = (await readJson(path.join(directory, 'state.json'))) as {
          details?: { reconciled?: boolean };
        };
        if (!state.details?.reconciled)
          await appendJournal(directory, {
            ...binding,
            state: success ? 'succeeded' : 'failed',
            at,
            details: { reconciled: true, recoveryStatus: outcome.reconciliation.recoveryStatus },
          });
        await recordRevision(ctx.root, success ? 'deployed' : 'failed', {
          revision: plan.sourceDigest,
          runId,
          environment: plan.environment,
          startedAt: plan.createdAt,
          finishedAt: at,
          detail: { reconciled: true },
        });
        if ((await control.owner())?.runId === runId) {
          await control.claimReconciled(runId, true);
          await control.release(runId);
        }
        return outcome;
      };
      if (await exists(receipt)) {
        const { checksum, ...saved } = (await readJson(receipt)) as {
          checksum: string;
          binding: typeof binding;
          at: string;
          outcome: Outcome;
        };
        if (
          !journal.settling ||
          canonical(saved.binding) !== canonical(binding) ||
          hash(canonical(saved)) !== checksum ||
          saved.outcome.runId !== runId
        )
          throw new Fault('RECOVERY_JOURNAL_INVALID', 'Terminal recovery checkpoint changed.', 5);
        return finish(saved.outcome, saved.at);
      }
      if (
        !['migrating', 'importing', 'verifying', 'failed', 'outcome_unknown'].includes(journal.originalState)
      )
        throw new Fault('RUN_NOT_HELD', 'This deployment is not awaiting recovery.', 5);
      if (setup.databasePending || plan.restore)
        throw new Fault(
          'DATABASE_RECOVERY_REQUIRED',
          'Inspect unresolved scripts and their checksums with deploy reconcile. No SQL was replayed.',
          4,
          'blocked',
          { unresolved: setup.scripts.unknown },
        );
      if (!setup.settled)
        throw new Fault(
          'ORIGINAL_EXECUTION_UNSETTLED',
          'Verify the original Oracle call stopped, then record deploy reconcile --execution-settled for this run. ' +
            coordinationBoundary,
          4,
          'blocked',
          { runId, expected: runId + ':' + plan.digest.slice(0, 12) },
        );
      if (attestation && !journal.reconciled)
        throw new Fault(
          'DATABASE_RECOVERY_REQUIRED',
          'Resume the same reconciliation to finish writing its history.',
          4,
          'blocked',
        );
      await control.claimReconciled(runId, true);
      if (mixed) {
        const history = await control.history(),
          packages = await control.packages(plan.projectId);
        const expectedHistory = [...plan.migrationHistory],
          expectedPackages = { ...plan.packageHistory };
        for (const item of attestation?.statements ?? setup.scripts.known) {
          if (!item.applied) continue;
          if (item.kind === 'migration')
            expectedHistory.push({
              version: item.version,
              checksum: item.checksum,
              status: 'succeeded',
              run_id: runId,
            });
          else expectedPackages[item.file] = item.checksum;
        }
        expectedHistory.sort((a, b) => String(a.version).localeCompare(String(b.version)));
        if (
          canonical(history) !== canonical(expectedHistory) ||
          canonical(packages) !== canonical(expectedPackages)
        )
          throw new Fault(
            'MIGRATION_HISTORY_CONFLICT',
            'Reconcile the exact committed scripts before APEX recovery.',
            5,
          );
      }
      const observed = await withRecoveryRead(ctx, env, runId, () => this.recoveryRead(ctx, runId, setup));
      const { result, current, selection } = observed;
      try {
        if (!result.importedSourcesMatch && !result.retryAllowed && !result.conflictFiles.length)
          throw new Fault('TARGET_DRIFT', 'Cannot establish the original baseline in the reviewed scope.', 5);
        if (result.conflictFiles.length)
          throw new Fault(
            'TARGET_DRIFT',
            'Server content differs from both reviewed desired and baseline sources. Preserve the server snapshot and resolve these files: ' +
              result.conflictFiles.join(', '),
            5,
            'failed',
            result.pageResults
              ? {
                  deploymentRunId: runId,
                  conflictFiles: result.conflictFiles,
                  appliedFiles: result.appliedFiles,
                  residualFiles: result.residualFiles,
                  pageResults: result.pageResults,
                }
              : undefined,
          );
        if (
          plan.configurationDigest !== hash(canonical(ctx.config)) ||
          plan.toolchainDigest !==
            hash(await readFile(await contained(ctx.root, ctx.config.toolchain.lockFile))) ||
          plan.sourceDigest !== hash(canonical(await sourceInventory(ctx)))
        )
          throw new Fault(
            'SOURCE_DRIFT',
            'Local sources/configuration/toolchain changed; recovery cannot repeat a different task.',
            5,
          );
        // A second fresh read prevents releasing ownership on a changing target.
        const connection = await resolveConnection(env.readConnectionRef);
        const scoped =
          selection?.exportScope !== undefined
            ? {
                files: selection.files,
                source: await syncPath(ctx, selection.effective!.directory),
                knownFiles: selection.before!.files,
                exportScope: selection.exportScope,
                pageConcurrency: selection.pageDelivery?.groups.length ?? 1,
              }
            : undefined;
        if (plan.schemaVersion === 5) {
          for (const step of plan.mixed.manifest.steps)
            await verifyMixedStep(
              this.oracle,
              connection,
              env.parsingSchema,
              step,
              'after',
              undefined,
              plan.mixed.requiredPackageBodies?.includes(step.file),
            );
        }
        const second = await this.fingerprint(env, connection, scoped, undefined, observed.release);
        try {
          if (
            second.fingerprint !== current.fingerprint ||
            canonical(second.versions) !== canonical(current.versions)
          )
            throw new Fault('TARGET_DRIFT', 'Server changed during reconciliation.', 5);
        } finally {
          await this.oracle.discardStage?.((second.exported as { stage?: string } | null)?.stage);
        }
        await control.assertOwner(runId);
        const store = new SyncStore(ctx, env, plan.environment);
        const working = await store.read();
        const checkpointed =
          working?.lastSuccessfulImport?.runId === runId || working?.recoveryCheckpoint?.runId === runId;
        if (
          plan.schemaVersion !== 1 &&
          plan.workingCopy &&
          (!working ||
            (!checkpointed && canonical(this.syncBinding(working)) !== canonical(plan.workingCopy)))
        )
          throw new Fault('SYNC_REPLAN_REQUIRED', 'The original working-copy checkpoint changed.', 5);
        if (checkpointed && result.importedSourcesMatch !== (working?.lastSuccessfulImport?.runId === runId))
          throw new Fault(
            'TARGET_DRIFT',
            'Current observation no longer matches the durable recovery decision.',
            5,
          );
        const finalObservation =
          working && !checkpointed
            ? await this.oracle.targetWithMetadata(env, connection, !!observed.release)
            : null;
        if (finalObservation) {
          const versions = observed.release
            ? (finalObservation.versions ?? (await this.oracle.targetVersions(connection)))
            : null;
          if (
            canonical(finalObservation.target) !== canonical(current.target) ||
            (versions && canonical(versions) !== canonical(current.versions))
          )
            throw new Fault(
              'TARGET_DRIFT',
              'Server identity or release changed before recovery checkpoint.',
              5,
            );
          await control.assertOwner(runId);
        }
        const at = new Date().toISOString();
        const decisionFile = path.join(directory, 'recovery', 'decision.json');
        const decision = { ...binding, observed: current.fingerprint, applied: result.importedSourcesMatch };
        if (await exists(decisionFile)) {
          if (canonical(await readJson(decisionFile)) !== canonical(decision))
            throw new Fault('TARGET_DRIFT', 'Recovery observation changed after a partial checkpoint.', 5);
        } else await writeJson(decisionFile, decision);
        if (!journal.settling)
          await appendJournal(directory, { ...binding, state: 'settling', at, decision }, false);
        if (checkpointed && working && working.status !== 'ready') {
          await store.lock(async () => {
            const latest = await store.read();
            if (!latest || latest.revision !== working.revision || latest.importingRunId !== runId)
              throw new Fault('TARGET_DRIFT', 'Working copy changed during recovery.', 5);
            await store.write({ ...latest, status: 'ready', importingRunId: null });
          });
        }
        if (working && finalObservation) {
          if (working.importingRunId && working.importingRunId !== runId)
            throw new Fault('TARGET_LOCKED', 'Another import owns the working copy.', 5);
          let server = await persistSnapshot(
            ctx,
            current.exported!.directory,
            '.apexrest/deployments/' + runId + '/recovery/' + Date.now() + '/application',
          );
          if (scoped) {
            const raw = await syncPath(ctx, server.directory);
            const merged = server.directory + '-context';
            await overlaySelection(
              await syncPath(ctx, selection!.before!.directory),
              // A partial recovery retains the verified reviewed bytes for completed pages.
              // Oracle may normalize them. Keeping the same author revision avoids replay on auto.
              result.recoveryStatus === 'partially-applied'
                ? await syncPath(ctx, selection!.effective!.directory)
                : raw,
              result.recoveryStatus === 'partially-applied' ? result.appliedFiles! : scoped.files,
              await syncPath(ctx, merged),
            );
            if (result.recoveryStatus === 'partially-applied') await rename(raw, raw + '-observed');
            else await rm(raw, { recursive: true });
            await rename(await syncPath(ctx, merged), raw);
            const mergedFiles = await inventory(raw);
            server = {
              directory: server.directory,
              files: mergedFiles,
              digest: hash(canonical(mergedFiles)),
            };
          }
          if (result.importedSourcesMatch) {
            if (!working.importingRunId)
              await store.lock(() => store.write({ ...working, importingRunId: runId }));
            await this.completeWorkingCopy(
              ctx,
              plan,
              env,
              runId,
              { ...working, importingRunId: runId },
              finalObservation.target,
              server,
              finalObservation.metadata,
            );
          } else {
            await store.lock(async () => {
              const latest = await store.read();
              if (!latest || latest.revision !== working.revision)
                throw new Fault('TARGET_DRIFT', 'Working copy changed during recovery.', 5);
              await store.write({
                ...latest,
                status: 'ready',
                importingRunId: null,
                revision: latest.revision + 1,
                target: current.target,
                observedMetadata: finalObservation.metadata,
                recoveryCheckpoint: { at: new Date().toISOString(), runId, snapshot: server },
              });
            });
          }
        }
        let outcome: Outcome;
        if (result.importedSourcesMatch)
          outcome = {
            status: 'succeeded',
            runId,
            state: 'succeeded',
            directory,
            recovered: true,
            reconciliation: result,
          };
        else {
          const residualFiles = result.residualFiles ?? selection?.files;
          const options = selection
            ? {
                importMode: 'files' as const,
                files: residualFiles!,
                ...(selection.pageDelivery ? { pageConcurrency: 1 } : {}),
                ...(plan.schemaVersion === 5 ? { mixedFile: plan.mixed.file } : {}),
              }
            : { importMode: 'full' as const };
          const retryPlan = await withRecoveryRead(ctx, env, runId, () =>
            this.plan(ctx, plan.environment, options),
          );
          const allowed = attestation?.statements.filter((s) => !s.applied) ?? [];
          const residual = retryPlan.operations.filter((o) => ['migration', 'package'].includes(o.kind));
          if (
            residual.length !== allowed.length ||
            residual.some(
              (op, i) =>
                op.kind !== allowed[i]?.kind ||
                op.file !== allowed[i]?.file ||
                op.sha256 !== allowed[i]?.checksum,
            ) ||
            retryPlan.sourceDigest !== plan.sourceDigest ||
            retryPlan.scope !== plan.scope ||
            (selection &&
              ((retryPlan.schemaVersion !== 4 && retryPlan.schemaVersion !== 5) ||
                canonical(retryPlan.importSelection.files) !== canonical(residualFiles)))
          )
            throw new Fault(
              'RECOVERY_SCOPE_CHANGED',
              'New plan would extend or change the reviewed residual operations.',
              5,
            );
          const planPath = '.apexrest/plans/recovery-' + retryPlan.id + '.json';
          await writeJson(await contained(ctx.root, planPath), retryPlan);
          outcome = { status: 'replan_required', runId, planPath, retryPlan, reconciliation: result };
        }
        const saved = JSON.parse(JSON.stringify({ binding, at, outcome }));
        await writeJson(receipt, { ...saved, checksum: hash(canonical(saved)) });
        return await finish(outcome, at);
      } finally {
        await this.oracle.discardStage?.((current.exported as { stage?: string } | null)?.stage);
      }
    });
  }
  async restorePlan(ctx: ProjectContext, backupId: string) {
    parse(z.uuid(), backupId);
    const directory = await contained(ctx.root, '.apexrest/backups/' + backupId);
    const backup = (await readJson(await contained(directory, 'backup.json'))) as {
      digest: string;
      environment: string;
      targetDigest: string;
      alias?: unknown;
      format?: string;
      scope?: string;
      selectedFiles?: string[];
      absentFiles?: string[];
    };
    const env = environment(ctx, backup.environment);
    await refuseProductionDeployment(env, backup.environment);
    if (targetDigest(env) !== backup.targetDigest)
      throw new Fault('BACKUP_TARGET_MISMATCH', 'Backup belongs to another target.', 5);
    const application = await contained(directory, 'application');
    const legacy = backup.format === 'APEXLANG' ? null : await readLegacyRestore(application, backup.digest);
    const files = legacy ? {} : await inventory(application);
    if (!legacy && hash(canonical(files)) !== backup.digest)
      throw new Fault('BACKUP_INVALID', 'Backup digest does not match.', 5);
    let plan: DeployPlan;
    const backupAlias = refName.safeParse(backup.alias).data;
    if (backup.format === 'APEXLANG' && backup.scope === 'selected') {
      if (!backup.selectedFiles?.length || backup.absentFiles?.length || !Object.keys(files).length)
        throw new Fault(
          'RESTORE_LAYOUT_UNSUPPORTED',
          'A creation snapshot records absence; removing the new component requires a separately reviewed deletion.',
          3,
        );
      if (canonical(Object.keys(files).sort()) !== canonical([...backup.selectedFiles].sort()))
        throw new Fault('BACKUP_INVALID', 'Selected backup files differ from its recorded scope.', 5);
      const context = await syncPath(ctx, '.apexrest/restore-context/' + randomUUID());
      try {
        await overlaySelection(
          await syncPath(ctx, ctx.config.application.sourceDir),
          path.join(directory, 'application'),
          backup.selectedFiles,
          context,
        );
        const selectedFiles = backup.selectedFiles;
        const planned = await withConnectedReads(async () => {
          const release = await importRelease(ctx, context);
          if (release !== '26.2')
            throw new Fault(
              'RESTORE_LAYOUT_UNSUPPORTED',
              'Selected APEXlang restore requires 26.2 sources.',
              3,
            );
          const connection = await resolveConnection(env.readConnectionRef);
          const observed = await this.oracle.versionedTarget?.(env, connection);
          const versions = observed?.versions ?? (await this.oracle.targetVersions(connection));
          assertImportRelease(release, versions);
          return this.planFiles(
            ctx,
            backup.environment,
            importOptions({ importMode: 'files', files: selectedFiles }),
            versions,
            context,
            observed,
          );
        });
        if (!planned.plan) throw new Fault('RESTORE_LAYOUT_UNSUPPORTED', planned.reasons.join('; '), 3);
        plan = planned.plan;
      } finally {
        await rm(context, { recursive: true, force: true });
      }
    } else {
      if (backup.format === 'APEXLANG') await this.oracle.validate(path.join(directory, 'application'));
      plan = await withConnectedReads(() =>
        this.legacyPlan(
          ctx,
          backup.environment,
          true,
          false,
          undefined,
          backupAlias,
          true,
          legacy ? undefined : application,
        ),
      );
    }
    if (plan.targetDigest !== backup.targetDigest)
      throw new Fault('BACKUP_TARGET_MISMATCH', 'Backup belongs to another target.', 5);
    // Record the backed-up alias: the application may be absent when restoring.
    const alias = backupAlias ?? (plan.target.application as { alias?: unknown } | null)?.alias;
    plan.restore = {
      backupId,
      checksum: backup.digest,
      ...(backup.format === 'APEXLANG' ? { format: 'APEXLANG' as const } : {}),
      ...(typeof alias === 'string' && refName.safeParse(alias).success ? { alias } : {}),
    };
    // A restore imports the reviewed backup, never pending SQL in the project.
    // Preserve the security comparison of those exact APEXlang bytes.
    plan.risks = [
      'application-restore',
      ...(!legacy && plan.risks.includes('authentication-or-authorization-change')
        ? ['authentication-or-authorization-change']
        : []),
    ];
    plan.operations = [{ kind: 'import' }, { kind: 'verify' }];
    if (legacy) {
      plan.risks.push(legacyRestoreRisk);
      const locality = await this.localTarget(ctx, plan);
      plan.databaseReview = {
        local: locality.local,
        localityEvidence: locality.evidence,
        operations: [legacyRestoreOperation(backupId, legacy.file)],
      };
    }
    plan.digest = planDigest(plan);
    return plan;
  }
}
