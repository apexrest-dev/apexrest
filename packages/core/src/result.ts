import { createHash, randomUUID } from 'node:crypto';
import { pageResultFile, pageResultsSchema } from './page-results.ts';
export type ExitCode = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export interface Diagnostic {
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
  file?: string;
  line?: number;
  column?: number;
  type?: string;
  hint?: string;
  validValues?: string[];
  repair?: import('./compiler-rules.ts').DiagnosticFact;
}
/** Structured compiler/validator entry before it is normalized into a Diagnostic. */
export interface StructuredDiagnostic {
  code?: string;
  message: string;
  severity?: Diagnostic['severity'];
  file?: string;
  line?: number;
  column?: number;
  type?: string;
  hint?: string;
  validValues?: string[];
  repair?: import('./compiler-rules.ts').DiagnosticFact;
}
export interface FaultDetails {
  diagnostics?: StructuredDiagnostic[];
  nextActions?: string[];
  [key: string]: unknown;
}
/** Structured diagnostics travel untruncated up to this many entries. */
export const DIAGNOSTIC_LIMIT = 50;
export interface Result {
  schemaVersion: 1;
  ok: boolean;
  operation: string;
  status: string;
  runId: string;
  summary: string;
  diagnostics: Diagnostic[];
  artifacts: string[];
  nextActions: string[];
  data?: unknown;
  exitCode: ExitCode;
}
export class Fault extends Error {
  constructor(
    public code: string,
    message: string,
    public exitCode: ExitCode = 1,
    public status = 'failed',
    public details?: FaultDetails,
  ) {
    super(message);
  }
}
// Recovery guidance for domain faults the agent can act on without reading
// the skill again. Keyed by Fault code; the message stays the diagnostic.
export const faultNextActions: Record<string, string> = {
  VALIDATION_FAILED:
    'Fix the listed diagnostics in the named .apx files, then rerun apexrest_apex_validate until it reports no errors.',
  VALIDATION_UNCONFIRMED:
    'The compiler returned no success marker. Read the diagnostics, fix the source and rerun apexrest_apex_validate.',
  IMPORT_REJECTED:
    'Oracle rejected the import and a fresh read confirmed the target is unchanged. Fix the source named in the message, rerun apexrest_apex_validate, then apexrest_ship mode:apply. No recovery is needed.',
  RESIDUAL_PLAN_REQUIRED:
    'Inspect planPath and the remaining scope. Apply that reviewed plan explicitly. Never restart the original deployment.',
  AUTHOR_REVISION_CHANGED:
    'Use the latest completed author commit from this project, or review the current source and prepare a fresh change set.',
  AUTHOR_BASELINE_MISMATCH:
    'Review prior local edits on these pages and the sync baseline. Only deploy the combined change by explicit file selection after review.',
  SOURCE_DRIFT: 'Sources changed after review. Rerun apexrest_ship with mode:plan, review it, then apply.',
  TARGET_DRIFT:
    'The target changed after review. Rerun apexrest_ship with mode:plan and review the new plan.',
  PLAN_EXPIRED: 'Rerun apexrest_ship with mode:plan; plans expire 30 minutes after creation.',
  DEPLOY_APPROVAL_REQUIRED:
    "Run apexrest_ship with mode:apply and userRequest set to the user's literal instruction; it records a plan-bound deploy grant for this attempt.",
  PRODUCTION_DEPLOY_DENIED:
    'Deployment to production-marked targets is unsupported. Select an explicitly configured DEV, QA or TEST target; do not relabel production.',
  DATABASE_CONFIRMATION_REQUIRED:
    'Describe the exact database operations and consequences in this plan. After human confirmation, apply the same saved plan with confirmation bound to its digest.',
  PEER_REVIEW_REQUIRED:
    'Run apexrest_peer_review action:review with this saved plan path, report the verdict, then apply the same plan.',
  PEER_REVIEW_CHANGES_REQUESTED:
    'Report the peer findings to the user, fix them, rerun apexrest_ship mode:plan and review the new plan.',
  PEER_UNAVAILABLE:
    'Install the other vendor CLI (codex or claude), sign in with its own login command, then rerun apexrest_peer_review action:status.',
  PEER_VENDOR_REQUIRED: 'Pass vendor: codex when the host is Claude Code, claude when the host is Codex.',
  RECOVERY_REVIEW_REQUIRED:
    'The plan changes authentication or authorization outside the application task. Obtain explicit scope for this exact change.',
  PROJECT_NOT_CONFIGURED:
    'Pass the absolute directory containing apexrest.json, or create one with apexrest_project action:init.',
  CONNECTION_REQUIRED:
    'Configure the named connection reference with apexrest_project action:connection_add (never send passwords in chat).',
  SQLCL_CONNECTION_NOT_FOUND:
    'Create and test the SQLcl saved connection (in SQLcl: conn -save NAME -savepwd USER@HOST:PORT/SERVICE; then apexrest connection test NAME --saved), or run apexrest connection add REF --sqlcl-name NAME with an existing saved name. Do not edit application sources.',
  ENVIRONMENT_REQUIRED:
    'Pass env with a configured environment name; apexrest_project action:inspect lists them.',
  UNKNOWN_ENVIRONMENT: 'Use an environment listed by apexrest_project action:inspect.',
  OUTCOME_UNKNOWN:
    'Do not retry. Read apexrest_job status for the same jobId and reconcile the target before any new deployment.',
  SYNC_BLOCKED: 'Reconcile the interrupted import before syncing or deploying again; do not clear ownership.',
  SYNC_DIRTY:
    'Local sources differ from the checkpoint. Review or commit them before refreshing the working copy.',
  UNSUPPORTED_CAPABILITY:
    'The installed SQLcl lacks this apex command. Run apexrest_status detail:doctor and install the pinned toolchain.',
  JOB_OUTCOME_UNKNOWN: 'Read apexrest_job status with this jobId; do not repeat the operation.',
};
function normalizeDiagnostic(entry: StructuredDiagnostic, code: string): Diagnostic {
  const d: Diagnostic = {
    severity: entry.severity ?? 'error',
    code: entry.code ?? code,
    message: redact(String(entry.message)),
  };
  if (typeof entry.file === 'string') d.file = redact(entry.file);
  if (Number.isInteger(entry.line)) d.line = entry.line as number;
  if (Number.isInteger(entry.column)) d.column = entry.column as number;
  if (typeof entry.type === 'string') d.type = entry.type;
  if (entry.repair) d.repair = sanitized(entry.repair) as typeof entry.repair;
  if (typeof entry.hint === 'string') d.hint = redact(entry.hint);
  if (Array.isArray(entry.validValues)) d.validValues = entry.validValues.map(String);
  return d;
}
// Repeated reads of a large result must still re-open and verify every file.
// Keep only a handful of hashes whose exact JSON was unchanged by sanitization.
// Neither an artifact id nor a caller-supplied digest can attest those bytes.
const cleanJson = new Set<string>();
function safeJson(content: string) {
  const digest =
    content.length > 4096 ? createHash('sha256').update(content, 'utf16le').digest('hex') : undefined;
  if (digest && cleanJson.has(digest)) return content;
  const safe = JSON.stringify(sanitized(JSON.parse(content)));
  if (digest && safe === content) {
    if (cleanJson.size >= 8) cleanJson.delete(cleanJson.values().next().value!);
    cleanJson.add(digest);
  }
  return safe;
}
const safeArtifactPages = new WeakSet<object>();
const verifiedVendorPages = new WeakSet<object>();

// Called only after bundled official document bytes pass reference integrity checks.
// Public reference syntax can contain password/authorization enum names; redacting
// those bytes corrupts the contract. User/operation output cannot opt out by label.
export function verifiedVendorReferencePage<T extends Record<string, unknown>>(page: T): T {
  Object.freeze(page);
  verifiedVendorPages.add(page);
  return page;
}

// Only pages produced here may bypass subsequent recursive redaction. The full
// document is sanitized first and the page is frozen; arbitrary tool objects
// cannot opt out. Re-redacting a partial JSON/secret marker corrupts pagination.
export function artifactPage<T extends Record<string, unknown> = Record<string, never>>(
  content: string,
  format: 'text' | 'json',
  id: string,
  offset: number,
  limit: number,
  metadata: T = {} as T,
) {
  const safe = format === 'json' ? safeJson(content) : redact(content);
  const safeMetadata = sanitized(metadata) as T;
  let count = Math.min(limit, Math.max(0, safe.length - offset));
  const create = () => {
    let end = offset + count;
    if (count > 0 && /[\uD800-\uDBFF]/.test(safe[end - 1]!) && /[\uDC00-\uDFFF]/.test(safe[end] ?? ''))
      end += count === 1 ? 1 : -1;
    return {
      ...safeMetadata,
      id: redact(id),
      offset,
      content: safe.slice(offset, end),
      nextOffset: end < safe.length ? end : null,
      dataClassification: 'untrusted_operation_output',
    };
  };
  let page = create();
  while (JSON.stringify(page).length > 24000 && count > 1) {
    count = Math.floor(count / 2);
    page = create();
  }
  Object.freeze(page);
  safeArtifactPages.add(page);
  return page;
}
/** Keep the existing pagination trust boundary when adding fixed exact-read provenance. */
export function exactReadMetadata<T extends { nextOffset: number | null }>(
  page: T,
  corpus: string,
  profile: string | null,
  evidence: string,
) {
  const result = {
    ...page,
    selectionPath: 'exact-id' as const,
    remoteCalls: 0,
    corpus: redact(corpus),
    profile: profile ? redact(profile) : null,
    evidenceLevel: redact(evidence),
    truncated: page.nextOffset !== null,
  };
  if (safeArtifactPages.has(page)) safeArtifactPages.add(Object.freeze(result));
  if (verifiedVendorPages.has(page)) verifiedVendorPages.add(Object.freeze(result));
  return result;
}
export function redact(value: string): string {
  return value
    .replace(/\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{16,}\b/g, '[REDACTED]')
    .replace(
      /("(?:password|passwd|pwd|token|secret|authorization|cookie|set-cookie|wallet_location)"\s*:\s*)"(?:[^"\\]|\\.)*"/gi,
      '$1"[REDACTED]"',
    )
    .replace(/(https?:\/\/)[^\s/@]+:[^\s/@]+@/gi, '$1[REDACTED]@')
    .replace(
      /((?:password|passwd|pwd|token|secret|authorization|cookie|set-cookie|wallet_location)\s*[:=]\s*)([^\r\n,}]+)/gi,
      '$1[REDACTED]',
    )
    .replace(/\bBearer\s+[\w.\-+/=]+/gi, 'Bearer [REDACTED]');
}
export function sanitized(value: unknown): unknown {
  if (value && typeof value === 'object' && (safeArtifactPages.has(value) || verifiedVendorPages.has(value)))
    return value;
  if (typeof value === 'string') return redact(value);
  if (Array.isArray(value)) return value.map(sanitized);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        /^(?:password|passwd|pwd|token|secret|authorization|cookie|set-cookie|wallet_location)$/i.test(key)
          ? '[REDACTED]'
          : sanitized(item),
      ]),
    );
  return value;
}
export function success(operation: string, data: unknown, summary = 'Operation completed.'): Result {
  return {
    schemaVersion: 1,
    ok: true,
    operation,
    status: 'succeeded',
    runId: randomUUID(),
    summary,
    diagnostics: [],
    artifacts: [],
    nextActions: [],
    data: sanitized(data),
    exitCode: 0,
  };
}
export function failure(operation: string, error: unknown): Result {
  const e =
    error instanceof Fault
      ? error
      : new Fault('INTERNAL_ERROR', error instanceof Error ? error.message : 'Unknown failure');
  const structured = Array.isArray(e.details?.diagnostics) ? e.details.diagnostics : [];
  const diagnostics: Diagnostic[] = structured.length
    ? structured.slice(0, DIAGNOSTIC_LIMIT).map((entry) => normalizeDiagnostic(entry, e.code))
    : [{ severity: 'error', code: e.code, message: redact(e.message) }];
  const nextActions = [
    ...(Array.isArray(e.details?.nextActions) ? e.details.nextActions.map(redact) : []),
    ...(faultNextActions[e.code] ? [faultNextActions[e.code]!] : []),
  ];
  // Plain values a caller needs to act on the failure (deploymentRunId for ship mode:recover,
  // conflicting aliases, plan digests). The only structured exception is a validated page receipt.
  const plain = (value: unknown): value is string | number | boolean =>
    ['string', 'number', 'boolean'].includes(typeof value);
  const facts = Object.fromEntries(
    Object.entries(e.details ?? {})
      .filter(([key]) => key !== 'diagnostics' && key !== 'nextActions')
      .filter(
        ([, value]) => plain(value) || (Array.isArray(value) && value.length <= 50 && value.every(plain)),
      )
      .map(([key, value]) => [
        key,
        typeof value === 'string'
          ? redact(value)
          : Array.isArray(value)
            ? value.map((v) => (typeof v === 'string' ? redact(v) : v))
            : value,
      ]),
  );
  if (e.details?.pageResults) {
    const checked = pageResultsSchema.safeParse(e.details.pageResults);
    if (checked.success) {
      facts.pageResults = checked.data;
      // Preserve a large reviewed selection for the MCP artifact, with bounded inline summaries.
      for (const field of ['appliedFiles', 'residualFiles', 'conflictFiles']) {
        const files = e.details[field];
        if (
          Array.isArray(files) &&
          files.length <= 1000 &&
          files.every((f) => pageResultFile.safeParse(f).success)
        )
          facts[field] = files.map((f) => redact(f));
      }
    }
  }
  const data = {
    ...facts,
    ...(structured.length > DIAGNOSTIC_LIMIT
      ? { diagnosticsOmitted: structured.length - DIAGNOSTIC_LIMIT }
      : {}),
  };
  return {
    schemaVersion: 1,
    ok: false,
    operation,
    status: e.status,
    runId: randomUUID(),
    summary: redact(e.message),
    diagnostics,
    artifacts: [],
    nextActions,
    ...(Object.keys(data).length ? { data } : {}),
    exitCode: e.exitCode,
  };
}
