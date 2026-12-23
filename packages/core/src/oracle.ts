import { openSpan, spanned } from './spans.ts';
import { propertyFix } from './contract-hints.ts';
import { performance } from 'node:perf_hooks';
import { recordSqlclTiming, recordStatementTimings, type SqlclLabel } from './sqlcl-timings.ts';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, stat } from 'node:fs/promises';
import { managedHome, parse, refName } from './config.ts';
import { compilerForBuild, metadataCompilerBuild, projectCompilerBuild } from './project-compiler.ts';
import type { Environment, ProjectContext } from './config.ts';
import type { Connection } from './connections.ts';
import {
  savedConnectionName,
  connectionReference,
  ordsCredentials,
  type OrdsCredentials,
} from './connections.ts';
import {
  atomicWrite,
  canonical,
  contained,
  exists,
  hash,
  inventory,
  readJson,
  withoutPreviewState,
  writeJson,
} from './fs.ts';
import { Fault } from './result.ts';
import { runProcess, SQLCL_READ_TIMEOUT_MS, SQLCL_WRITE_TIMEOUT_MS } from './process.ts';
import type { ProcessRequest, ProcessResult } from './process.ts';
import { sqlclConfig, type SqlclConfig } from './sqlcl-config.ts';
import { runSqlclMcp, type SqlclMcpRequest } from './sqlcl-mcp.ts';
import { runPooledSqlcl } from './sqlcl-session.ts';
import { currentReadScope, pageExportReader } from './sqlcl-read-scope.ts';
import {
  confirmPagePair,
  splitDigests,
  nativePageContents,
  nativePageSql,
  nativePageTarget,
  observePageExport,
  pageProofEnabled,
  type PageExportCandidate,
} from './page-export-proof.ts';
import { extractSelected } from './export-strategy.ts';
import { currentPageSession } from './page-session.ts';
import { ScriptSession, scriptSessionDisabled, WarmImportServer, warmImportDisabled } from './sqlcl-warm.ts';
import { runOrdsBridge, type OrdsBridgeJob } from './ords.ts';
import {
  evaluatePartialImportCompatibility,
  sourceMmdVersion,
  type TargetVersions,
} from './compatibility.ts';
import { parseCodeScan } from './upgrade-audit.ts';
import {
  CODESCAN_KNOWN_FALSE_POSITIVE_POLICY,
  classifyCodeScanFindings,
  readApplicationSource,
  type ClassifiedFinding,
} from './codescan-known-issues.ts';
import { localConnectionEndpoint, localServerHost } from './locality.ts';
import { LocalDeploymentControl } from './deployment-control.ts';
import { scopedExportFile, supportedFile } from './partial-import.ts';
export const targetIdentitySql = `select 'identity' target_record,
        sys_context('USERENV','DB_UNIQUE_NAME') db_unique_name,
        sys_context('USERENV','SERVICE_NAME') service_name,
        sys_context('USERENV','CURRENT_SCHEMA') parsing_schema,
        cast(null as varchar2(64)) workspace_id, null workspace, null application_id, null alias, null owner
       from dual
       union all
       select 'workspace', null, null, null, to_char(workspace_id, 'TM9', 'NLS_NUMERIC_CHARACTERS=''.,'''), workspace, null, null, null
       from apex_workspaces where workspace = :p_workspace
       union all
       select 'application', null, null, null, null, workspace, application_id, alias, owner
       from apex_applications where application_id = :p_app_id
       union all
       select 'schema', null, null, username, null, null, null,
              to_char(created - (sysdate - cast(sys_extract_utc(systimestamp) as date)), 'YYYY-MM-DD"T"HH24:MI:SS') || 'Z', null
       from all_users where username = sys_context('USERENV','CURRENT_SCHEMA')`;
/** Exact observations only. A rounded legacy number cannot recover an Oracle identifier. */
function workspaceIdentifier(value: unknown): string {
  if (typeof value === 'string' && /^(?:0|[1-9][0-9]{0,63})$/.test(value)) return value;
  // Explicit compatibility for old observations that are still exactly representable.
  // Stored plans/fingerprints/history retain their original bytes and comparisons.
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) return String(value);
  throw new Fault(
    'WORKSPACE_ID_UNCONFIRMED',
    'Workspace identity requires exact decimal text. An unsafe legacy numeric ID cannot be reconstructed. Preserve held recovery evidence and obtain a fresh exact observation.',
    3,
    'blocked',
    {
      nextActions: [
        'Obtain a fresh exact-string target observation and create a new apexrest_ship mode:plan. Preserve saved numeric plans, fingerprints and history.',
        'For a completed ready working copy, use apexrest_apex_sync action:refresh with clean sources before replanning. A 26.2 full plan can obtain a fresh target without changing the stored baseline.',
        'For importing or outcome_unknown runs, keep ownership and the original recovery evidence. Reconcile the original run before retry, refresh or invalidate.',
      ],
    },
  );
}
const applicationMetadataSql = `select to_char(last_updated_on, 'YYYY-MM-DD"T"HH24:MI:SS', 'NLS_DATE_LANGUAGE=American') last_updated_on,
        last_updated_by,
        case when last_updated_on is null then 'Y' else 'N' end last_updated_on_is_null,
        case when last_updated_by is null then 'Y' else 'N' end last_updated_by_is_null
        from apex_applications
        where application_id = :p_app_id and workspace = :p_workspace and owner = :p_owner`;
function parseApplicationMetadata(rows: Record<string, unknown>[]) {
  const row = rows[0];
  // SQLcl 26.3 omits null-valued JSON properties. Explicit SQL flags
  // distinguish a genuine database NULL from an incomplete result envelope.
  if (row && !Object.hasOwn(row, 'last_updated_on') && row.last_updated_on_is_null === 'Y')
    row.last_updated_on = null;
  if (row && !Object.hasOwn(row, 'last_updated_by') && row.last_updated_by_is_null === 'Y')
    row.last_updated_by = null;
  if (
    rows.length !== 1 ||
    !row ||
    !Object.hasOwn(row, 'last_updated_on') ||
    !Object.hasOwn(row, 'last_updated_by')
  )
    throw new Fault('SYNC_METADATA_UNCONFIRMED', 'Application update metadata is absent or inaccessible.', 5);
  if ([row.last_updated_on, row.last_updated_by].some((v) => v !== null && typeof v !== 'string'))
    throw new Fault('SYNC_METADATA_UNCONFIRMED', 'Unexpected application update metadata.', 5);
  return {
    lastUpdatedOn: row.last_updated_on as string | null,
    lastUpdatedBy: row.last_updated_by as string | null,
  };
}
const targetVersionSql =
  "select (select version_no from apex_release) apex_version, version_full database_version from product_component_version where product like 'Oracle%Database%'";
/** SQLcl local elapsed output avoids extra timestamp queries and NLS/server-clock assumptions. */
export function parseStatementMs(output: string) {
  const tail = output.slice(output.lastIndexOf('}') + 1);
  const matches = [...tail.matchAll(/^Elapsed: (\d+):(\d{2}):(\d{2}(?:\.\d+)?)\s*$/gm)];
  if (matches.length !== 1)
    throw new Fault('SQLCL_TIMING_UNCONFIRMED', 'SQLcl did not return one statement elapsed interval.', 1);
  const m = matches[0]!;
  const value = (Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])) * 1000;
  if (!Number.isFinite(value) || Number(m[2]) >= 60 || Number(m[3]) >= 60)
    throw new Fault('SQLCL_TIMING_UNCONFIRMED', 'Invalid SQLcl statement elapsed interval.', 1);
  return value;
}
export type Runner = (request: ProcessRequest) => Promise<ProcessResult>;
export interface SqlclCapabilities {
  version: string;
  commands: Record<string, boolean>;
  helpHash: string;
  help: string;
}
// One capability probe per SQLcl installation per process. The key covers the
// launcher, the compiler libraries and the Java runtime; every adapter in the
// process shares it, so an import after a validate never re-probes.
// Cache a positive HELP probe only for the lifetime of the exact capabilities object.
const codeScanSupported = new WeakSet<SqlclCapabilities>();
const capabilityCache = new Map<string, Promise<SqlclCapabilities>>();
const CAPABILITY_CACHE_MS = 24 * 60 * 60 * 1000;
const importHelpCache = new Map<string, Promise<string>>();
export function resetCapabilityCache() {
  capabilityCache.clear();
  importHelpCache.clear();
}
function raceCancellation<T>(promise: Promise<T>, signal: AbortSignal | undefined, message: string) {
  const cancelled = () => new Fault('CANCELLED', message, 6, 'cancelled');
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(cancelled());
  return new Promise<T>((resolve, reject) => {
    const abort = () => reject(cancelled());
    signal.addEventListener('abort', abort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}
export function sqlclToken(value: string) {
  if (!value || /[\r\n\x00"&]/.test(value))
    throw new Fault(
      'INVALID_SQLCL_TOKEN',
      'SQLcl argument contains a forbidden quote, newline or substitution character.',
      2,
    );
  return '"' + value.replaceAll('\\', '/') + '"';
}
export function sqlLiteral(value: string) {
  if (/[\x00-\x1f]/.test(value) || value.length > 1024)
    throw new Fault('INVALID_SQL_LITERAL', 'Invalid SQL literal.', 2);
  return "'" + value.replaceAll("'", "''") + "'";
}
export function oracleDiagnostics(
  r: ProcessResult,
  mutation = false,
  format: 'text' | 'json' = 'text',
  captureCompilerOutput = false,
) {
  const stdout = r.stdout.replace(/\x1b\[[0-9;]*m/g, ''),
    stderr = r.stderr.replace(/\x1b\[[0-9;]*m/g, ''),
    output = stdout + '\n' + stderr;
  if (r.cancelled || r.timedOut || r.truncated)
    throw new Fault(
      r.truncated ? 'OUTPUT_LIMIT' : r.cancelled ? 'CANCELLED' : 'TIMEOUT',
      'SQLcl did not complete with a confirmed outcome.',
      6,
      mutation ? 'outcome_unknown' : 'cancelled',
    );
  let diagnostics = output;
  if (format === 'json') {
    // Error messages returned as data (for example an APEX activity log row)
    // are not SQLcl failures. Strip only rows of decoded result envelopes;
    // keep stderr, surrounding output and envelope error metadata observable.
    diagnostics = stripEnvelopeRows(stdout) + '\n' + stderr;
  }
  // SQLcl exits 1 (MCP connect: isError) after naming an unknown saved connection.
  const missingConnection = r.code !== 0 ? missingSavedConnection(diagnostics) : undefined;
  if (missingConnection !== undefined)
    throw new Fault(
      'SQLCL_CONNECTION_NOT_FOUND',
      `SQLcl has no saved connection named ${missingConnection}. Create it in SQLcl (conn -save ${missingConnection} ...) or point the APEXREST reference at an existing saved name; the application sources were not checked.`,
      3,
      'blocked',
      { savedConnection: missingConnection },
    );
  if (/ORA-01017|ORA-28000|ORA-28001/i.test(diagnostics))
    throw new Fault('AUTHENTICATION_FAILED', 'Oracle authentication failed.', 4, 'blocked');
  if (/ORA-01031/i.test(diagnostics))
    throw new Fault('DB_PRIVILEGE', 'Oracle privileges are insufficient.', 4, 'blocked');
  if (
    r.code !== 0 ||
    /(?:ORA-|PLS-|SP2-|SQLCL-)[0-9]+|(?:^|\n)\s*(?:Error(?:\s|:)|Unknown command|Invalid command|Invalid option|Compilation failed|Validation failed)|not connected|Unable to|No APEXlang files/i.test(
      diagnostics,
    )
  )
    throw new Fault(
      'ORACLE_COMMAND_FAILED',
      output.trim().slice(0, 6000) || 'SQLcl exited without success.',
      1,
      'failed',
      captureCompilerOutput ? { output } : undefined,
    );
  return output;
}
/**
 * SQLcl reports an unknown saved name (`sql -name X`, MCP connect) as a plain
 * line before any command runs, for example "Unknown connection X". Only a
 * line-leading message is matched so that query data cannot trigger it.
 */
export function missingSavedConnection(output: string): string | undefined {
  const match =
    /(?:^|\n)[ \t]*(?:Unknown connection|Connection not found|No (?:saved )?connection (?:named|found(?: with name)?))[: \t]+["']?([^\r\n"']*[^\s"'])["']?[ \t.]*(?:\r?\n|$)/i.exec(
      output,
    ) ??
    /(?:^|\n)[ \t]*(?:The )?(?:saved )?connection[ \t]+["']?([^\s"']+?)["']?[ \t]+(?:was not found|not found|does not exist|doesn't exist)\b/i.exec(
      output,
    );
  return match ? match[1]! : undefined;
}
/** Top-level JSON documents in SQLcl output, as [start, end) offsets. */
export function jsonDocuments(text: string) {
  const spans: [number, number][] = [];
  let depth = 0,
    start = -1,
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '\\') i++;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === '{') {
      if (depth++ === 0) start = i;
    } else if (c === '}' && depth > 0 && --depth === 0) spans.push([start, i + 1]);
  }
  return spans;
}
function stripEnvelopeRows(stdout: string) {
  let result = '',
    cursor = 0;
  for (const [start, end] of jsonDocuments(stdout)) {
    let replacement = stdout.slice(start, end);
    try {
      const envelope = JSON.parse(replacement) as { results?: { items?: unknown[] }[] };
      if (
        Array.isArray(envelope.results) &&
        envelope.results.length > 0 &&
        envelope.results.every((entry) => Array.isArray(entry.items))
      )
        replacement = JSON.stringify({
          ...envelope,
          results: envelope.results.map(({ items: _items, ...metadata }) => metadata),
        });
    } catch {
      // Malformed or command-error JSON receives the normal text diagnostics.
    }
    result += stdout.slice(cursor, start) + replacement;
    cursor = end;
  }
  return result + stdout.slice(cursor);
}
/**
 * SQLcl CLI restrict level for sessions that execute reviewed SQL files
 * (migrations, packages, restores, SQL tests) and application imports. Level 2
 * disables HOST/!/$/EDIT plus SPOOL/SAVE/STORE, so a script cannot run local
 * programs or write client files. apexrest's own wrappers need only SET,
 * WHENEVER, PROMPT, CONNECT and @/@@ (an Oracle SQL export and split scripts
 * use @@), which level 3 would disable. SQLcl apex commands work at level 2.
 */
export const SCRIPT_RESTRICT_LEVEL = '2';
export class OracleAdapter {
  private selectedTransport: Promise<SqlclConfig> | undefined;
  private selectedConnections = new Map<string, Promise<{ name?: string; ords?: OrdsCredentials }>>();
  constructor(
    private runner: Runner = runProcess,
    private executable = process.env.APEXREST_SQLCL ?? 'sql',
    private mcpRunner: (request: SqlclMcpRequest) => Promise<ProcessResult> = runSqlclMcp,
  ) {}
  // Only an identity object returned by this exact live metadata batch can
  // consume the corresponding export. Never persist or reuse the transport rows.
  private pageBatches = new WeakMap<object, { key: string; rows: Record<string, unknown>[] }>();
  private pageBindings(env: Environment, workspace: string, alias: string) {
    return {
      p_workspace: env.workspace,
      p_owner: env.parsingSchema,
      p_service: env.databaseIdentity.serviceName,
      p_db: env.databaseIdentity.dbUniqueName,
      p_workspace_id: workspace,
      p_alias: alias,
    };
  }
  private pageBatch(env: Environment, connection: Connection, enabled: boolean) {
    const qualified = currentPageSession()?.qualified;
    if (
      !enabled ||
      !qualified ||
      !pageProofEnabled() ||
      qualified.target !== hash(canonical([env, connection]))
    )
      return [];
    return [
      {
        sql: nativePageSql(String(env.applicationId)),
        large: true,
        bindings: this.pageBindings(env, qualified.workspace, qualified.alias),
      },
    ];
  }
  private async pageBinding(
    project: string,
    env: Environment,
    connection: Connection,
    workspace: string,
    compiler: string,
  ) {
    const settings = await this.settings();
    const installation = await this.capabilityKey(settings);
    return {
      binding: hash(
        canonical({
          version: 1,
          project,
          env,
          workspace,
          name: connection.name,
          compiler,
          executable: settings.executable,
          installation: installation ?? null,
          home: managedHome(),
        }),
      ),
      persist: !!installation,
    };
  }
  private localCompiler?: string;
  private compilerBuild?: () => Promise<string | undefined>;
  private compilerSelection:
    Promise<{ build: string | undefined; executable: string | undefined }> | undefined;
  /** Resolve the project's compiler lazily, once per operation, including plan and apply. */
  forProject(ctx: ProjectContext) {
    this.compilerBuild = () => projectCompilerBuild(ctx);
    this.compilerSelection = undefined;
    return this;
  }
  forSourceMetadata(file: string) {
    this.compilerBuild = () => metadataCompilerBuild(file);
    this.compilerSelection = undefined;
    return this;
  }
  /** A request-scoped selection. A user override always takes precedence. */
  selectLocalCompiler(executable: string) {
    this.localCompiler = executable;
  }
  async settings() {
    const file = path.join(managedHome(), 'runtime.json');
    const state = (await exists(file)) ? ((await readJson(file)) as { sqlcl?: string; java?: string }) : {};
    if (this.compilerBuild) {
      this.compilerSelection ??= this.compilerBuild().then(async (build) => ({
        build,
        executable: await compilerForBuild(build, state.sqlcl),
      }));
    }
    const selection = await this.compilerSelection;
    // Pin the transport for this operation, including plan/apply preflight and writes.
    const transport = await (this.selectedTransport ??= sqlclConfig());
    return {
      ...transport,
      executable:
        process.env.APEXREST_SQLCL ??
        this.localCompiler ??
        selection?.executable ??
        state.sqlcl ??
        this.executable,
      javaHome:
        process.env.APEXREST_JAVA_HOME ??
        (state.java ? path.dirname(path.dirname(state.java)) : process.env.JAVA_HOME),
    };
  }
  async selectedConnection(connection: Connection) {
    const settings = await this.settings();
    const key = connectionReference(connection) ?? JSON.stringify(connection);
    let selected = this.selectedConnections.get(key);
    if (!selected) {
      selected = (async () => {
        if (settings.databaseTransport === 'ords') {
          if (settings.mode !== 'cli')
            throw new Fault('ORDS_CLI_REQUIRED', 'ORDS HTTP requires SQLcl CLI mode.', 3, 'blocked');
          return { ords: await ordsCredentials(connection) };
        }
        if (!connection.name)
          throw new Fault(
            'DIRECT_CONNECTION_REQUIRED',
            'Configure a direct SQLcl saved connection for this reference or select ORDS HTTP in plugin settings.',
            3,
            'blocked',
          );
        return { name: parse(savedConnectionName, connection.name) };
      })();
      this.selectedConnections.set(key, selected);
    }
    return selected;
  }
  async session(
    input: string,
    connection?: Connection,
    mutation = false,
    signal?: AbortSignal,
    cwd?: string,
    format: 'text' | 'json' = 'text',
    restrictLevel?: typeof SCRIPT_RESTRICT_LEVEL,
    isolated = false,
    label: SqlclLabel = 'session',
    warm?: WarmImportServer | ScriptSession,
  ) {
    if (restrictLevel && (await this.settings()).mode === 'mcp')
      throw new Fault(
        'SQLCL_MCP_SCRIPT_RESTRICT_UNAVAILABLE',
        'Restricted script operations require SQLcl CLI mode with -R 2; MCP does not provide an equivalent restriction.',
        3,
        'blocked',
      );
    const work = cwd ?? (await this.stage());
    try {
      return await this.sessionIn(
        work,
        input,
        connection,
        mutation,
        signal,
        format,
        restrictLevel,
        isolated,
        label,
        warm,
      );
    } finally {
      if (!cwd) await this.discardStage(work);
    }
  }
  private async sessionIn(
    work: string,
    input: string,
    connection: Connection | undefined,
    mutation: boolean,
    signal: AbortSignal | undefined,
    format: 'text' | 'json',
    restrictLevel: typeof SCRIPT_RESTRICT_LEVEL | undefined,
    isolated: boolean,
    label: SqlclLabel,
    warm?: WarmImportServer | ScriptSession,
  ) {
    const settings = await this.settings();
    if (mutation) await this.requireMutationSupport();
    const selected = connection ? await this.selectedConnection(connection) : undefined;
    const args = [
      '-S',
      '-L',
      ...(restrictLevel ? ['-R', restrictLevel] : []),
      ...(selected?.name ? ['-name', selected.name] : ['/nolog']),
    ];
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      SQLPATH: '',
      ORACLE_PATH: '',
      TNS_ADMIN: process.env.TNS_ADMIN,
      JAVA_HOME: settings.javaHome,
    };
    delete env.NODE_OPTIONS;
    delete env.JAVA_TOOL_OPTIONS;
    delete env._JAVA_OPTIONS;
    delete env.JDK_JAVA_OPTIONS;
    const preamble =
      'set define off\nset echo off\nset feedback off\n' +
      (settings.mode === 'mcp' && settings.mcpRestrictLevel === '4'
        ? ''
        : 'whenever oserror exit failure rollback\nwhenever sqlerror exit failure rollback\n');
    // Credentials are read from the plugin's private store and passed only on
    // stdin. Validation forbids command delimiters; quotes retain literal
    // spaces and substitution is disabled before CONNECT executes.
    const connect = selected?.ords
      ? `set history filter default connect\nconnect -orest -user "${selected.ords.username}" -password "${selected.ords.password}" -url "${selected.ords.url}"\n`
      : '';
    const marker = `APEXREST_COMPLETE_${randomUUID().replaceAll('-', '')}`;
    let timingRecorded = false;
    const request: ProcessRequest = {
      mutation,
      sqlclConnected: !!selected,
      onSqlclTiming: (timing) => {
        timingRecorded = true;
        recordSqlclTiming(label, timing);
      },
      executable: settings.executable,
      args,
      cwd: work,
      env,
      input: preamble + connect + input + '\nexit\n',
      timeoutMs: mutation ? SQLCL_WRITE_TIMEOUT_MS : SQLCL_READ_TIMEOUT_MS,
      ...(signal ? { signal } : {}),
    };
    // Persistent engine: SQLcl executes a piped script only after stdin EOF, so
    // reuse runs through SQLcl's server mode (sqlcl-session.ts). CLI mode pools
    // offline (/nolog) work such as generate/validate/help; connected CLI
    // sessions (saved name, ORDS) keep one process per call. MCP mode routes
    // every batch through the session pool, but a connected batch releases its
    // server afterwards (sqlcl-session.ts), so connected work is also one server
    // per call. Injected test runners keep the per-call path.
    // Inside an operation's read scope (sqlcl-read-scope.ts) a read-only batch on a
    // saved connection also uses a server, kept for the next read of that operation.
    // Writes and restricted scripts never run on it.
    const readScope =
      !mutation && !restrictLevel && !isolated && selected?.name && !selected.ords
        ? currentReadScope()
        : undefined;
    const pooled =
      !isolated &&
      (settings.mode === 'mcp'
        ? this.mcpRunner === runSqlclMcp
        : this.runner === runProcess && (!selected || !!readScope) && settings.databaseTransport !== 'ords');
    let viaServer = settings.mode === 'mcp' || pooled;
    const executionStarted = performance.now();
    let raw: ProcessResult | undefined;
    try {
      // A prepared import server (sqlcl-warm.ts) runs the one write it was started for.
      // It keeps the import process's fail-stop preamble: on an error SQLcl rolls back
      // and stops the batch, so the COMMIT and the completion marker are reached only
      // after a successful import (the process's final EXIT committed the same way).
      if (warm && mutation && !viaServer && selected?.name && !selected.ords) {
        raw = await warm.run({
          input:
            preamble +
            'set serveroutput off\nset sqlformat default\n' +
            input +
            `\ncommit;\nprompt\nprompt ${marker}\n`,
          timeoutMs: SQLCL_WRITE_TIMEOUT_MS,
          ...(signal ? { signal } : {}),
          onSqlclTiming: request.onSqlclTiming!,
          connectionName: selected.name,
          completionMarker: marker,
        });
        if (raw) viaServer = true;
      }
      raw ??= viaServer
        ? await (pooled ? runPooledSqlcl : this.mcpRunner)({
            ...request,
            cwd: pooled ? await this.sessionHome() : work,
            // Let SQLcl apply its MCP default. In 26.1, explicit -R 4
            // also suppresses connmgr output, unlike the default MCP profile.
            args:
              settings.mode === 'mcp'
                ? settings.mcpRestrictLevel === '4'
                  ? ['-mcp']
                  : ['-R', '1', '-mcp']
                : [...(restrictLevel ? ['-R', restrictLevel] : []), '-mcp'],
            // CLI's final EXIT commits on success. Preserve that transaction
            // boundary before acknowledging a write over a persistent session.
            input:
              (settings.mode === 'cli' ? preamble.replace(/exit failure rollback/g, 'continue') : preamble) +
              // Persistent servers keep SET state between batches; start neutral.
              (selected?.name
                ? (currentPageSession() && !mutation ? 'begin rollback; ' : 'rollback;\nbegin ') +
                  "dbms_session.reset_package; execute immediate 'alter session set current_schema = ' || dbms_assert.enquote_name(sys_context('USERENV', 'SESSION_USER'), false); end;\n/\n"
                : '') +
              'set serveroutput off\nset sqlformat default\n' +
              input +
              (mutation ? '\ncommit;\n' : '\n') +
              // SQLcl 26.3's JSON formatter can omit its final newline; an empty
              // PROMPT keeps the completion marker on a line of its own.
              `prompt\nprompt ${marker}\n`,
            mutation,
            completionMarker: marker,
            ...(selected?.name ? { connectionName: selected.name } : {}),
            ...(pooled && settings.mode === 'cli' ? { commandConnect: true } : {}),
            ...(readScope && pooled ? { readScope } : {}),
            ...(pooled && !selected && label === 'codescan' ? { scanner: true, limit: 1 } : {}),
          })
        : await this.runner(request);
    } finally {
      if (!timingRecorded) {
        const elapsed = performance.now() - executionStarted;
        recordSqlclTiming(label, {
          queueMs: 0,
          spawnMs: null,
          connectMs: null,
          executeMs: elapsed,
          totalMs: elapsed,
          reused: false,
          mutation,
          connected: !!selected,
          transport: viaServer ? (pooled ? 'mcp-pool' : 'mcp') : 'cli',
        });
      }
    }
    const secret = selected?.ords?.password;
    // Internal JSON rows can legitimately equal a short password (for example
    // the schema name). Do not rewrite result data before parsing/identity
    // checks. Any thrown diagnostic is still redacted before it leaves here.
    const result =
      secret && format !== 'json'
        ? {
            ...raw,
            stdout: raw.stdout.replaceAll(secret, '[REDACTED]'),
            stderr: raw.stderr.replaceAll(secret, '[REDACTED]'),
          }
        : raw;
    let output: string;
    try {
      output = oracleDiagnostics(result, mutation, format, label === 'validate' || label === 'import');
    } catch (error) {
      if (
        format === 'json' &&
        input.includes('apex_export.get_application') &&
        error instanceof Fault &&
        error.code === 'ORACLE_COMMAND_FAILED'
      ) {
        // Partial JSON can contain reversibly encoded application source.
        // Never attach result rows or fragments to a diagnostic.
        const codes = [...new Set(error.message.match(/(?:ORA|SP2|PLS|SQLCL)-\d{4,5}/gu) ?? [])];
        throw new Fault(
          error.code,
          'The guarded Oracle page export did not complete.' + (codes.length ? ' ' + codes.join(', ') : ''),
          error.exitCode,
          error.status,
        );
      }
      if (secret && error instanceof Error) error.message = error.message.replaceAll(secret, '[REDACTED]');
      throw error;
    }
    if (viaServer && !output.split(/\r?\n/).some((line) => line.trim() === marker))
      throw new Fault(
        'SQLCL_MCP_INCOMPLETE',
        'SQLcl MCP did not confirm the complete command batch.',
        6,
        mutation ? 'outcome_unknown' : 'failed',
      );
    return { ...result, output: viaServer ? output.replace(marker, '').trim() : output, work };
  }
  /** Working directory of pooled SQLcl servers: a durable private directory, never a per-call stage. */
  async sessionHome() {
    const root = path.join(managedHome(), 'staging');
    await mkdir(root, { recursive: true, mode: 0o700 });
    return root;
  }
  async requireMutationSupport() {
    const settings = await this.settings();
    if (settings.databaseTransport === 'ords' && settings.mode !== 'cli')
      throw new Fault('ORDS_CLI_REQUIRED', 'ORDS HTTP requires SQLcl CLI mode.', 3, 'blocked');
    if (settings.mode === 'mcp' && settings.mcpRestrictLevel !== '1')
      throw new Fault(
        'SQLCL_MCP_RESTRICTED',
        'SQLcl MCP restrict level 4 cannot provide fail-stop scripts for writes. Explicitly select MCP restrict level 1 in SQLcl settings for authorized deployment/scripts.',
        3,
        'blocked',
      );
  }
  async stage() {
    const root = path.join(managedHome(), 'staging');
    await mkdir(root, { recursive: true, mode: 0o700 });
    return mkdtemp(path.join(root, 'oracle-'));
  }
  /** Remove a private staging directory created by stage(). Other paths are never removed. */
  async discardStage(stage: string | undefined) {
    if (!stage) return;
    const relative = path.relative(path.join(managedHome(), 'staging'), path.resolve(stage));
    if (!/^oracle-[^/\\]+$/.test(relative)) return;
    await rm(stage, { recursive: true, force: true });
  }
  async ordsBridge(job: OrdsBridgeJob, connection?: Connection, signal?: AbortSignal, stage?: string) {
    const settings = await this.settings();
    const selected = connection ? await this.selectedConnection(connection) : undefined;
    if (connection && !selected?.ords)
      throw new Fault(
        'ORDS_CONNECTION_REQUIRED',
        'Select the ORDS transport for this operation.',
        3,
        'blocked',
      );
    const work = stage ?? (await this.stage());
    try {
      return await runOrdsBridge(settings, job, selected?.ords, work, signal, this.runner);
    } finally {
      if (!stage) await this.discardStage(work);
    }
  }
  async validationInstallation() {
    if (this.runner !== runProcess || this.mcpRunner !== runSqlclMcp) return;
    const settings = await this.settings();
    if (settings.mode !== 'cli') return;
    const { installationIdentity } = await import('./compiler-installation.ts');
    return installationIdentity(settings.executable, settings.javaHome, await this.capabilityKey(settings));
  }
  async compilerInstallation() {
    return this.capabilityKey(await this.settings());
  }
  private async capabilityKey(settings: Awaited<ReturnType<OracleAdapter['settings']>>) {
    // Only cache for an identifiable SQLcl installation. Bare PATH commands and
    // custom layouts retain fresh probes on every call. A few stats replace the
    // former bin/lib walk: the launcher, the lib directory and the APEX jars.
    if (!path.isAbsolute(settings.executable)) return;
    try {
      const executable = await realpath(settings.executable);
      const bin = path.dirname(executable);
      if (path.basename(bin) !== 'bin') return;
      const lib = path.join(path.dirname(bin), 'lib');
      const mark = async (file: string, required: boolean) => {
        try {
          const info = await stat(file, { bigint: true });
          return [info.dev, info.ino, info.mode, info.size, info.mtimeNs, info.ctimeNs].map(String);
        } catch (error) {
          if (required) throw error;
          return 'absent';
        }
      };
      const marks = {
        executable: await mark(executable, true),
        lib: await mark(lib, true),
        apex: await mark(path.join(lib, 'dbtools-apex.jar'), false),
        apexlang: await mark(path.join(lib, 'apexlang-compiler.jar'), false),
        ext: await mark(path.join(lib, 'ext'), false),
        extApex: await mark(path.join(lib, 'ext/dbtools-apex.jar'), false),
        extApexlang: await mark(path.join(lib, 'ext/apexlang-compiler.jar'), false),
      };
      const { executable: _executable, ...rest } = settings;
      return hash(canonical({ ...rest, executable, marks }));
    } catch {
      // A cache miss must never replace the actual capability check.
      return;
    }
  }
  /**
   * Capabilities of an unchanged SQLcl installation, kept across processes. Each
   * deployment worker is a new process and would otherwise start two SQLcl JVMs
   * (`-version`, `help apex`) before its first read. The key covers the launcher,
   * the compiler libraries and the settings, so a changed installation probes
   * again; entries expire after a day. Injected test runners never use it.
   */
  private async capabilityFile(key: string | undefined) {
    if (
      !key ||
      this.runner !== runProcess ||
      /^(?:0|false|off)$/i.test(process.env.APEXREST_CAPABILITY_CACHE ?? '')
    )
      return undefined;
    return path.join(managedHome(), 'cache', 'sqlcl-capabilities', key + '.json');
  }
  private async storedCapabilities(key: string | undefined): Promise<SqlclCapabilities | undefined> {
    const file = await this.capabilityFile(key);
    if (!file) return undefined;
    try {
      const stored = (await readJson(file)) as { savedAt?: number; capabilities?: SqlclCapabilities };
      const value = stored.capabilities;
      if (
        typeof stored.savedAt !== 'number' ||
        Date.now() - stored.savedAt > CAPABILITY_CACHE_MS ||
        stored.savedAt > Date.now() ||
        !value ||
        typeof value.version !== 'string' ||
        typeof value.help !== 'string' ||
        value.helpHash !== hash(value.help) ||
        typeof value.commands !== 'object'
      )
        return undefined;
      return value;
    } catch {
      return undefined;
    }
  }
  private async storeCapabilities(key: string | undefined, capabilities: SqlclCapabilities) {
    const file = await this.capabilityFile(key);
    // Saving is an optimization only; the probed answer is returned either way.
    if (file && capabilities.version && key === (await this.capabilityKey(await this.settings())))
      try {
        await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
        await writeJson(file, { savedAt: Date.now(), capabilities });
      } catch {
        /* A read-only managed home keeps probing. */
      }
    return capabilities;
  }
  private async probeCapabilities(
    settings: Awaited<ReturnType<OracleAdapter['settings']>>,
    key: string | undefined,
  ): Promise<SqlclCapabilities> {
    const versionStage = await this.stage();
    let version: ProcessResult;
    try {
      version = await this.runner({
        executable: settings.executable,
        args: ['-version'],
        cwd: versionStage,
        env: { ...process.env, JAVA_HOME: settings.javaHome },
        timeoutMs: 15000,
      });
    } finally {
      await this.discardStage(versionStage);
    }
    oracleDiagnostics(version);
    const help = (
      await this.session(
        'help apex',
        undefined,
        false,
        undefined,
        undefined,
        'text',
        undefined,
        false,
        'capability',
      )
    ).output;
    // An installation replaced during the probe must not keep this answer.
    if (key && key !== (await this.capabilityKey(settings))) capabilityCache.delete(key);
    const commands = Object.fromEntries(
      ['generate', 'export', 'validate', 'import'].map((command) => [
        command,
        new RegExp('\\b' + command + '\\b', 'i').test(help),
      ]),
    );
    return { version: version.stdout.trim(), commands, helpHash: hash(help), help };
  }
  async capabilities(signal?: AbortSignal) {
    const settings = await this.settings();
    const key = await this.capabilityKey(settings);
    let pending = key ? capabilityCache.get(key) : undefined;
    if (!pending) {
      // The shared probe runs without any caller's cancellation: one cancelled
      // caller must never cancel an unrelated caller's capability check.
      pending = this.storedCapabilities(key).then(
        (stored) =>
          stored ??
          this.probeCapabilities(settings, key).then((probed) => this.storeCapabilities(key, probed)),
      );
      if (key) {
        capabilityCache.set(key, pending);
        pending.catch(() => {
          if (capabilityCache.get(key) === pending) capabilityCache.delete(key);
        });
      } else pending.catch(() => {});
    }
    return raceCancellation(pending, signal, 'Capability check cancelled.');
  }
  async requireCapability(name: 'generate' | 'export' | 'validate' | 'import', signal?: AbortSignal) {
    const capabilities = await this.capabilities(signal);
    const expected = (await this.compilerSelection)?.build;
    if (expected && /\bBuild:? (\d+(?:\.\d+)+)\b/.exec(capabilities.version)?.[1] !== expected)
      throw new Fault(
        'PROFILE_COMPILER_MISMATCH',
        `The selected APEX profile requires SQLcl ${expected}, found ${capabilities.version}. Install the pinned toolchain or select a compatible APEXREST_SQLCL.`,
        3,
        'blocked',
      );
    if (!capabilities.commands[name])
      throw new Fault('UNSUPPORTED_CAPABILITY', `This SQLcl does not advertise apex ${name}.`, 3, 'blocked');
    return { version: capabilities.version, helpHash: capabilities.helpHash };
  }
  /** Inspect selected-file support without connecting or trusting the generic APEX help. */
  async importHelp(signal?: AbortSignal) {
    const key = await this.capabilityKey(await this.settings());
    let pending = key ? importHelpCache.get(key) : undefined;
    if (!pending) {
      pending = this.storedImportHelp(key).then(
        (stored) =>
          stored ??
          this.session('help apex import')
            .then((result) => result.output.replace(/\x1b\[[0-9;]*m/g, ''))
            .then((help) => this.storeImportHelp(key, help)),
      );
      if (key) {
        importHelpCache.set(key, pending);
        pending.catch(() => importHelpCache.delete(key));
      }
    }
    return raceCancellation(pending, signal, 'Import capability check cancelled.');
  }
  /**
   * `help apex import` of an unchanged SQLcl installation, kept across processes like the
   * capabilities above: a deployment worker otherwise starts one more SQLcl JVM to read it.
   */
  private async importHelpFile(key: string | undefined) {
    const file = await this.capabilityFile(key);
    return file?.replace(/\.json$/, '.import-help.json');
  }
  private async storedImportHelp(key: string | undefined): Promise<string | undefined> {
    const file = await this.importHelpFile(key);
    if (!file) return undefined;
    try {
      const stored = (await readJson(file)) as { savedAt?: number; help?: string; helpHash?: string };
      if (
        typeof stored.savedAt !== 'number' ||
        Date.now() - stored.savedAt > CAPABILITY_CACHE_MS ||
        stored.savedAt > Date.now() ||
        typeof stored.help !== 'string' ||
        !stored.help ||
        stored.helpHash !== hash(stored.help)
      )
        return undefined;
      return stored.help;
    } catch {
      return undefined;
    }
  }
  private async storeImportHelp(key: string | undefined, help: string) {
    const file = await this.importHelpFile(key);
    // Saving is an optimization only; the read answer is returned either way.
    if (file && help && key === (await this.capabilityKey(await this.settings())))
      try {
        await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
        await writeJson(file, { savedAt: Date.now(), help, helpHash: hash(help) });
      } catch {
        /* A read-only managed home keeps reading the help. */
      }
    return help;
  }
  async partialImportCapabilities(source: string, target: TargetVersions, signal?: AbortSignal) {
    const compiler = await this.requireCapability('import', signal);
    const settings = await this.settings();
    const help = await this.importHelp(signal);
    return evaluatePartialImportCompatibility({
      ...target,
      compilerVersion: compiler.version,
      mmdVersion: await sourceMmdVersion(source),
      importFiles: /(?:^|\s)-files(?:\s|\|)/m.test(help),
      mode: settings.mode,
      databaseTransport: settings.databaseTransport ?? 'direct',
      helpHash: hash(help),
    });
  }
  async codeScan(
    source: string,
    signal?: AbortSignal,
  ): Promise<{
    status: 'advisory' | 'unavailable';
    findings: ClassifiedFinding[];
    knownFalsePositivePolicy?: string;
    knownFalsePositives?: number;
    reason?: string;
  }> {
    const compiler = await this.capabilities(signal);
    if (!/Release 26\.3\./.test(compiler.version))
      return {
        status: 'unavailable',
        findings: [],
        reason: 'APEXlang CodeScan is qualified only for SQLcl 26.3.',
      };
    const stage = await this.stage(),
      copy = path.join(stage, 'application');
    try {
      // A scanner can now run beside validation. Verify its own input tree
      // before passing a private copy to SQLcl.
      const sourceFiles = await inventory(source);
      await cp(source, copy, { recursive: true, filter: withoutPreviewState(source) });
      if (canonical(await inventory(copy)) !== canonical(sourceFiles))
        throw new Fault('SOURCE_DRIFT', 'Source changed while staging CodeScan.', 5);
      if (!codeScanSupported.has(compiler)) {
        const help = (
          await this.session(
            'help codescan',
            undefined,
            false,
            signal,
            stage,
            'text',
            undefined,
            false,
            'codescan',
          )
        ).output;
        if (!/\.apx\b/i.test(help) || !/-extensions\b/i.test(help))
          return {
            status: 'unavailable',
            findings: [],
            reason: 'Selected SQLcl does not advertise APEXlang CodeScan.',
          };
        codeScanSupported.add(compiler);
      }
      const result = await this.session(
        `codescan -path ${sqlclToken(copy)} -extensions apx -format json`,
        undefined,
        false,
        signal,
        stage,
        'text',
        undefined,
        false,
        'codescan',
      );
      // Read the inspected copy so the proof matches the scanned bytes.
      const findings = classifyCodeScanFindings(parseCodeScan(result.output, copy), {
        compilerVersion: compiler.version,
        mmdVersion: await sourceMmdVersion(copy),
        application: await readApplicationSource(copy),
      });
      return {
        status: 'advisory',
        findings,
        knownFalsePositivePolicy: CODESCAN_KNOWN_FALSE_POSITIVE_POLICY,
        knownFalsePositives: findings.filter((finding) => finding.knownFalsePositive).length,
      };
    } catch (error) {
      if (signal?.aborted || (error instanceof Fault && error.code === 'CANCELLED')) throw error;
      return {
        status: 'unavailable',
        findings: [],
        reason: error instanceof Error ? error.message : 'CodeScan did not complete.',
      };
    } finally {
      await this.discardStage(stage);
    }
  }
  async generate(name: string, alias: string, signal?: AbortSignal) {
    const compiler = await this.requireCapability('generate', signal);
    const stage = await this.stage();
    try {
      const result = await this.session(
        `apex generate -name ${sqlclToken(name)} -alias ${sqlclToken(parse(refName, alias))} -dir ${sqlclToken(stage)}`,
        undefined,
        false,
        signal,
        stage,
        'text',
        undefined,
        // SQLcl 26.3 rejects freshly generated MMD when generation and validation
        // share a JVM. The cause is in the vendor process state. Keep
        // generation disposable; do not close pools used by other callers.
        /Release 26\.3\./.test(compiler.version),
      );
      const directory = await this.findApplication(stage);
      return { directory, compiler, output: result.output, files: await inventory(directory), stage };
    } catch (error) {
      await this.discardStage(stage);
      throw error;
    }
  }
  async findApplication(root: string): Promise<string> {
    if (await exists(path.join(root, 'application.apx'))) return root;
    const found: string[] = [];
    for (const entry of await readdir(root, { withFileTypes: true }))
      if (entry.isDirectory()) {
        const dir = path.join(root, entry.name);
        if (await exists(path.join(dir, 'application.apx'))) found.push(dir);
        else
          for (const sub of await readdir(dir, { withFileTypes: true }))
            if (sub.isDirectory() && (await exists(path.join(dir, sub.name, 'application.apx'))))
              found.push(path.join(dir, sub.name));
      }
    if (found.length !== 1)
      throw new Fault(
        'ORACLE_OUTPUT_MISSING',
        'Expected exactly one generated/exported APEXlang application.',
        1,
      );
    return found[0]!;
  }
  /**
   * `metadataFile` supplies Oracle-generated `.apex/apexlang.json` from elsewhere (the nearest
   * project) for a source tree without its own; it is copied into the staged copy only.
   */
  async validate(source: string, signal?: AbortSignal, options: { metadataFile?: string } = {}) {
    const installation = await this.compilerInstallation();
    const compiler = await this.requireCapability('validate', signal);
    const before = await inventory(source);
    const metadataFile = before['.apex/apexlang.json']
      ? path.join(source, '.apex/apexlang.json')
      : options.metadataFile;
    if (!metadataFile)
      throw new Fault(
        'MMD_METADATA_REQUIRED',
        'Preserve Oracle-generated .apex/apexlang.json before validation.',
        3,
      );
    const metadata = await readFile(metadataFile);
    const expected = { ...before, '.apex/apexlang.json': hash(metadata) };
    if (before['.apex/apexlang.json'] && before['.apex/apexlang.json'] !== expected['.apex/apexlang.json'])
      throw new Fault('SOURCE_DRIFT', 'Metadata changed before validation.', 5);
    const stage = await this.stage(),
      copy = path.join(stage, 'application');
    let result;
    const staging = openSpan('validationStaging');
    try {
      await cp(source, copy, { recursive: true, filter: withoutPreviewState(source) });
      if (!before['.apex/apexlang.json']) {
        await mkdir(path.join(copy, '.apex'), { recursive: true });
        await cp(metadataFile, path.join(copy, '.apex/apexlang.json'));
      }
      // The compiler must see the inventory we bind, including borrowed metadata. A source
      // edit while copying can otherwise compile different bytes even if later reverted.
      if (canonical(await inventory(copy)) !== canonical(expected))
        throw new Fault('SOURCE_DRIFT', 'Source changed while staging validation.', 5);
      staging.end({ files: Object.keys(expected).length });
      result = await spanned(
        'offlineValidation',
        () =>
          this.session(
            `apex validate -input ${sqlclToken(copy)}`,
            undefined,
            false,
            signal,
            stage,
            'text',
            undefined,
            false,
            'validate',
          ),
        { compilerCalls: 1 },
      );
      if (!compilerSucceeded(result.output)) throw await compilerFault(result.output, source);
      if (
        canonical(await inventory(copy)) !== canonical(expected) ||
        installation !== (await this.compilerInstallation())
      )
        throw new Fault('SOURCE_DRIFT', 'Compiler inputs changed during validation.', 5);
    } catch (error) {
      staging.fail(error);
      // Only a proven, unchanged full tree can produce an executable diagnostic.
      if (
        error instanceof Fault &&
        ['ORACLE_COMMAND_FAILED', 'VALIDATION_FAILED', 'VALIDATION_UNCONFIRMED'].includes(error.code)
      ) {
        const output =
          typeof error.details?.output === 'string'
            ? error.details.output
            : (result?.output ?? error.message);
        const details = error.details?.diagnostics ? error.details : await compilerDetails(output, source);
        const failure =
          details?.diagnostics && error.code === 'ORACLE_COMMAND_FAILED'
            ? new Fault('VALIDATION_FAILED', error.message, 1, 'failed', details)
            : error;
        failure.details = { ...failure.details, output };
        if (
          !signal?.aborted &&
          installation &&
          installation === (await this.compilerInstallation()) &&
          canonical(await inventory(copy)) === canonical(expected) &&
          canonical(await inventory(source)) === canonical(before)
        )
          failure.details.compiledInputs = {
            compiler: compiler.version,
            helpHash: compiler.helpHash,
            sourceRevision: hash(canonical(expected)),
            installation,
            metadataDigest: hash(metadata),
          };
        throw failure;
      }
      throw error;
    } finally {
      await this.discardStage(stage);
    }
    if (canonical(before) !== canonical(await inventory(source)))
      throw new Fault('SOURCE_DRIFT', 'Source changed during validation.', 5);
    if (hash(await readFile(metadataFile)) !== expected['.apex/apexlang.json'])
      throw new Fault('SOURCE_DRIFT', 'Metadata changed during validation.', 5);
    return {
      status: 'passed',
      compiler,
      mmd: JSON.parse(metadata.toString('utf8')) as unknown,
      sourceDigest: hash(canonical(before)),
      output: result.output,
    };
  }
  private async livePages(
    env: Environment,
    connection: Connection,
    workspace: string,
    alias: string,
    signal?: AbortSignal,
  ) {
    const app = String(env.applicationId);
    const [rows] = await this.jsonQueryBatch(
      [
        {
          sql: nativePageSql(app),
          large: true,
          bindings: this.pageBindings(env, workspace, alias),
        },
      ],
      connection,
      signal,
      'export',
    );
    try {
      return nativePageContents(app, rows!);
    } catch {
      return;
    }
  }
  private async pairedExport(stage: string, app: string, connection: Connection, signal?: AbortSignal) {
    const dir = path.join(stage, 'pair');
    await mkdir(dir, { mode: 0o700 });
    const { output } = await this.session(
      `apex export -applicationid ${app} -exptype APEXLANG,SQL -split -skipExportDate -expOriginalIds -dir ${sqlclToken(dir)}`,
      connection,
      false,
      signal,
      dir,
      'text',
      undefined,
      false,
      'export',
    );
    const directory = await this.findApplication(dir);
    const sqlRoot = path.join(stage, 'paired-sql');
    const nested = await contained(directory, 'f' + app);
    if (!(await exists(nested))) return;
    await rename(nested, sqlRoot);
    return { directory, sqlRoot, output };
  }
  /** An explicit working-copy init/refresh already needs a full APEXlang export.
   * Qualify the paired representation here when possible. The backup and source
   * tree always come from Oracle's APEXlang files, never the projected bytes. */
  private async syncPair(
    env: Environment,
    connection: Connection,
    compiler: Pick<SqlclCapabilities, 'version' | 'helpHash'>,
    sync: { project: string; workspace: string; alias: string },
    signal?: AbortSignal,
  ) {
    const settings = await this.settings();
    if (settings.mode !== 'cli' || (settings.databaseTransport ?? 'direct') !== 'direct' || !connection.name)
      return;
    const versions = await this.targetVersions(connection, signal);
    if (versions.apexVersion !== '26.2.1' || !/^23\.26\./u.test(versions.databaseVersion)) return;
    const app = String(env.applicationId);
    const live = await this.livePages(env, connection, sync.workspace, sync.alias, signal);
    if (!live) return;
    const stage = await this.stage();
    let keep = false;
    try {
      const pair = await this.pairedExport(stage, app, connection, signal);
      if (!pair) return;
      const proof = await confirmPagePair({
        pair,
        app,
        release: versions.apexVersion,
        native: hash(canonical(splitDigests(live))),
        ...(await this.pageBinding(sync.project, env, connection, sync.workspace, compiler.version)),
      });
      if (!proof) return;
      const session = currentPageSession();
      if (session && proof.proof.pages > 1)
        session.qualified = {
          target: hash(canonical([env, connection])),
          workspace: sync.workspace,
          alias: sync.alias,
        };
      keep = true;
      return {
        directory: pair.directory,
        files: proof.files,
        digest: proof.proof.apexlang,
        format: 'APEXLANG' as const,
        compiler,
        output: pair.output,
        stage,
      };
    } finally {
      if (!keep) await this.discardStage(stage);
    }
  }
  async exportApplication(
    env: Environment,
    connection: Connection,
    format: 'APEXLANG' | 'SQL' = 'APEXLANG',
    signal?: AbortSignal,
    sync?: { project: string; workspace: string; alias: string },
  ) {
    const compiler = await this.requireCapability('export', signal);
    if (
      sync &&
      /^[a-zA-Z0-9_$#.-]+$/u.test(sync.alias) &&
      format === 'APEXLANG' &&
      pageProofEnabled() &&
      this.runner === runProcess &&
      /^SQLcl: Release 26\.3\./u.test(compiler.version)
    ) {
      const observed = await this.syncPair(env, connection, compiler, sync, signal);
      if (observed) return observed;
    }
    const stage = await this.stage();
    try {
      const ords = (await this.settings()).databaseTransport === 'ords';
      const exportRoot = ords ? path.join(stage, 'export') : stage;
      const result = ords
        ? {
            output: String(
              (
                await this.ordsBridge(
                  {
                    operation: 'export',
                    applicationId: env.applicationId,
                    exportType: format,
                    split: format === 'APEXLANG',
                    outputDirectory: exportRoot,
                  },
                  connection,
                  signal,
                  stage,
                )
              ).message ?? 'Export successful',
            ),
          }
        : await this.session(
            `apex export -applicationid ${env.applicationId} -exptype ${format} -skipExportDate -expOriginalIds -dir ${sqlclToken(stage)}`,
            connection,
            false,
            signal,
            stage,
            'text',
            undefined,
            false,
            'export',
          );
      const directory = format === 'APEXLANG' ? await this.findApplication(exportRoot) : exportRoot;
      const files = await inventory(directory);
      if (
        !Object.keys(files).length ||
        (format === 'SQL' && !Object.keys(files).some((f) => f.endsWith('.sql')))
      )
        throw new Fault('EMPTY_BACKUP', 'Oracle export produced no usable files.', 1);
      // Callers own `stage` and remove it with discardStage() once copied or compared.
      return {
        directory,
        files,
        digest: hash(canonical(files)),
        format,
        compiler,
        output: result.output,
        stage,
      };
    } catch (error) {
      await this.discardStage(stage);
      throw error;
    }
  }
  /** Native page export; shared files use an explicitly bound full APEXlang observation. */
  async exportSelection(
    env: Environment,
    connection: Connection,
    selected: string[],
    source: string,
    knownFiles: Record<string, string> = {},
    exportScope: 'selected' | 'full' = 'selected',
    signal?: AbortSignal,
    pageConcurrency = 1,
    candidate?: PageExportCandidate,
    identity?: Awaited<ReturnType<OracleAdapter['verifyTarget']>>,
  ) {
    if (!Number.isInteger(pageConcurrency) || pageConcurrency < 1 || pageConcurrency > 4)
      throw new Fault('INVALID_INPUT', 'Expected one to four page readers.', 2);
    if (
      !selected.length ||
      new Set(selected).size !== selected.length ||
      selected.some((file) => !(exportScope === 'selected' ? scopedExportFile(file) : supportedFile(file)))
    )
      throw new Fault(
        'PARTIAL_EXPORT_UNSUPPORTED',
        'Selection has no qualified native component export mapping.',
        3,
      );
    const settings = await this.settings();
    if (settings.mode !== 'cli' || (settings.databaseTransport ?? 'direct') !== 'direct')
      throw new Fault(
        'PARTIAL_EXPORT_UNSUPPORTED',
        'Component export requires direct SQLcl CLI transport.',
        3,
      );
    const compiler = await this.requireCapability('export', signal);
    const stage = await this.stage(),
      directory = path.join(stage, 'selection');
    await mkdir(directory, { mode: 0o700 });
    try {
      if (exportScope === 'full') {
        const alias = identity?.application?.alias;
        const compatible =
          typeof alias === 'string' &&
          /^[a-zA-Z0-9_$#.-]+$/u.test(alias) &&
          candidate &&
          pageProofEnabled() &&
          candidate.release === '26.2.1' &&
          identity?.application &&
          this.runner === runProcess &&
          /^SQLcl: Release 26\.3\./u.test(compiler.version) &&
          selected.length > 1 &&
          selected.every((file) => scopedExportFile(file) && knownFiles[file]);
        const app = String(env.applicationId);
        const batch = identity && this.pageBatches.get(identity);
        if (identity) this.pageBatches.delete(identity);
        const key = hash(canonical([env, connection]));
        const proven = compatible
          ? await observePageExport({
              candidate,
              app,
              files: knownFiles,
              ...(await this.pageBinding(
                candidate.project,
                env,
                connection,
                identity.workspace.workspace_id,
                compiler.version,
              )),
              live: async () => {
                if (batch && batch.key === key) {
                  try {
                    return nativePageContents(app, batch.rows);
                  } catch {
                    return undefined;
                  }
                }
                return this.livePages(env, connection, identity.workspace.workspace_id, alias, signal);
              },
              paired: () => this.pairedExport(stage, app, connection, signal),
            })
          : undefined;
        const session = currentPageSession();
        if (proven && identity?.application && session && typeof alias === 'string')
          session.qualified = { target: key, workspace: identity.workspace.workspace_id, alias };
        const exported = proven ?? (await this.exportApplication(env, connection, 'APEXLANG', signal));
        try {
          // Full observations may include unrelated files; only the reviewed scope is retained.
          let picked: Record<string, string>;
          try {
            picked = extractSelected(exported.files, selected);
          } catch {
            throw new Fault('PARTIAL_EXPORT_AMBIGUOUS', 'Export has duplicate selected identities.', 5);
          }
          for (const [file, source] of Object.entries(picked)) {
            const target = await contained(directory, file);
            await mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
            await cp(await contained(exported.directory, source), target);
          }
          const files = await inventory(directory);
          if (proven && Object.entries(picked).some(([file, source]) => files[file] !== proven.files[source]))
            throw new Fault(
              'SOURCE_DRIFT',
              'A verified page changed while copying the server observation.',
              5,
            );
          return {
            directory,
            files,
            ...(proven ? { pageProof: proven.proof } : {}),
            digest: hash(canonical(files)),
            format: 'APEXLANG' as const,
            compiler,
            output: exported.output,
            stage,
          };
        } finally {
          if ('stage' in exported) await this.discardStage(exported.stage);
        }
      }
      const mappings: Array<{ file: string; type: string; id: string }> = [];
      const queries: string[] = [];
      if (selected.some((file) => file.startsWith('pages/') && !knownFiles[file]))
        queries.push(
          "select 'PAGE' component_type, to_char(page_id) component_id, to_char(page_id) component_name from apex_application_pages where application_id = :p_app",
        );
      const metadata = queries.length
        ? await this.jsonQuery(queries.join(' union all '), connection, { p_app: env.applicationId }, signal)
        : [];
      for (const file of selected) {
        const page = /^pages\/p(\d{5})/.exec(file);
        if (page) {
          const id = String(Number(page[1]));
          if (
            knownFiles[file] ||
            metadata.some((row) => row.component_type === 'PAGE' && row.component_id === id)
          )
            mappings.push({ file, type: 'PAGE', id });
        }
      }
      if (new Set(mappings.map((entry) => entry.type + ':' + entry.id)).size !== mappings.length)
        throw new Fault(
          'PARTIAL_EXPORT_AMBIGUOUS',
          'Multiple selected files map to one server component.',
          5,
        );
      let output = 'Selected components are absent; no previous source export required.';
      const outputs: string[] = [];
      const observed = new Set<string>();
      // APEX 26.2 APEXlang export accepts one component per call: a space-separated
      // list fails with ORA-20987 (even for existing pages) and a comma list with
      // ORA-20001. Each component therefore gets its own call and directory.
      const exportOne = async (index: number) => {
        const mapping = mappings[index]!;
        const exportDirectory = path.join(stage, 'component-' + (index + 1));
        await mkdir(exportDirectory, { mode: 0o700 });
        const result = await this.session(
          `apex export -applicationid ${env.applicationId} -exptype APEXLANG -skipExportDate -expOriginalIds -dir ${sqlclToken(exportDirectory)} -expComponents ${sqlclToken(mapping.type + ':' + mapping.id)}`,
          connection,
          false,
          signal,
          exportDirectory,
          'text',
          undefined,
          false,
          'export',
        );
        outputs[index] = result.output;
        const emitted = await inventory(exportDirectory);
        for (const [file] of Object.entries(emitted)) {
          if (!file.endsWith('.apx'))
            throw new Fault(
              'PARTIAL_EXPORT_SCOPE_FAILED',
              'Native export emitted an unexpected artifact.',
              5,
            );
          // Oracle names the file from its current page alias, not the caller's filename.
          const exportedPage = /(?:^|\/)pages\/p(\d{5})[-\w]*\.apx$/.exec(file);
          if (
            mapping.type !== 'PAGE' ||
            !exportedPage ||
            mapping.id !== String(Number(exportedPage[1])) ||
            observed.has(mapping.file)
          )
            throw new Fault(
              'PARTIAL_EXPORT_SCOPE_FAILED',
              'Native export emitted an unselected or ambiguous page identity.',
              5,
            );
          observed.add(mapping.file);
          const target = await contained(directory, mapping.file);
          await mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
          await cp(await contained(exportDirectory, file), target);
        }
      };
      // Keep native output and component validation ordered, drain readers before discarding the stage.
      let cursor = 0,
        stopped = false;
      const readers = Array.from({ length: Math.min(pageConcurrency, mappings.length) }, (_, index) =>
        pageExportReader(index, async () => {
          try {
            while (!stopped && cursor < mappings.length) {
              if (signal?.aborted) throw new Fault('CANCELLED', 'Page export cancelled.', 6, 'cancelled');
              await exportOne(cursor++);
            }
          } catch (error) {
            stopped = true;
            throw error;
          }
        }),
      );
      for (const result of await Promise.allSettled(readers))
        if (result.status === 'rejected') throw result.reason;
      if (outputs.length) output = outputs.join('\n');
      const files = await inventory(directory);
      return {
        directory,
        files,
        digest: hash(canonical(files)),
        format: 'APEXLANG' as const,
        compiler,
        output,
        stage,
      };
    } catch (error) {
      await this.discardStage(stage);
      throw error;
    }
  }
  async connectionLocality(connection: Connection) {
    const selected = await this.selectedConnection(connection);
    if (selected.ords) {
      const host = new URL(selected.ords.url).hostname;
      if (!['localhost', '127.0.0.1', '[::1]'].includes(host))
        return { local: false, evidence: 'remote-ords-endpoint' };
    }
    const endpoint = selected.ords
      ? { local: true, evidence: 'effective-loopback-ords-endpoint' }
      : localConnectionEndpoint((await this.session('show connection', connection)).output);
    if (!endpoint.local) return endpoint;
    const rows = await this.jsonQuery(
      "select sys_context('USERENV','SERVER_HOST') server_host from dual",
      connection,
    );
    const verified = typeof rows[0]?.server_host === 'string' && (await localServerHost(rows[0].server_host));
    return {
      local: verified,
      evidence: verified
        ? endpoint.evidence + '+local-server-identity'
        : 'loopback-server-identity-unconfirmed',
    };
  }
  async databaseDependencies(schema: string, object: string, connection: Connection) {
    const identifier = /^(?:"(?:[^"]|"")+"|[A-Za-z][A-Za-z0-9_$#]*)$/;
    const parts = object.match(/"(?:[^"]|"")+"|[A-Za-z][A-Za-z0-9_$#]*/g) ?? [];
    if (
      !parts.length ||
      parts.length > 2 ||
      parts.join('.') !== object ||
      !parts.every((part) => identifier.test(part))
    )
      throw new Fault(
        'DATABASE_DEPENDENCY_UNRESOLVED',
        'Cannot resolve the reviewed object name for dependency inspection.',
        4,
      );
    const value = (part: string) =>
      part.startsWith('"') ? part.slice(1, -1).replaceAll('""', '"') : part.toUpperCase();
    if (parts.length === 2) schema = value(parts[0]!);
    object = value(parts.at(-1)!);
    return this.jsonQuery(
      'select owner, name, type from all_dependencies where referenced_owner=:p_owner and referenced_name=:p_name order by owner,name,type',
      connection,
      { p_owner: schema, p_name: object },
    );
  }
  async savedConnections(signal?: AbortSignal) {
    const marker = `APEXREST_CONNECTIONS_${randomUUID().replaceAll('-', '')}`;
    const result = await this.session(
      `prompt ${marker}_BEGIN\nconnmgr list -flat\nprompt ${marker}_END`,
      undefined,
      false,
      signal,
    );
    const lines = result.output.split(/\r?\n/).map((line) => line.trim());
    const start = lines.indexOf(`${marker}_BEGIN`),
      end = lines.indexOf(`${marker}_END`);
    if (start < 0 || end <= start)
      throw new Fault(
        'CONNECTION_LIST_UNCONFIRMED',
        'SQLcl did not return a complete saved connection list.',
        3,
      );
    const names = [...new Set(lines.slice(start + 1, end).filter(Boolean))];
    return {
      source: 'sqlcl-store',
      connections: names.map((name) => ({ name: parse(savedConnectionName, name) })),
    };
  }
  private bindPreamble(bindings: Record<string, string | number>, ords: boolean) {
    return Object.entries(bindings)
      .map(([key, value]) => {
        if (!/^p_[a-z_]+$/.test(key)) throw new Fault('INVALID_BIND', 'Invalid internal bind name.', 2);
        const declaration = `variable ${key} ${typeof value === 'number' ? 'number' : 'varchar2(1024)'}`;
        const literal = typeof value === 'number' ? value : sqlLiteral(value);
        // Initialize OREST bind values in SQLcl itself. A separate EXEC for an
        // OUT bind fails with ORA-17283 in the REST driver before the SELECT.
        if (ords || (currentPageSession() && /^(?:[a-zA-Z0-9_$#.-]+)$/u.test(String(value)))) {
          if (typeof value === 'string' && /[\x00-\x1f\x7f-\x9f]/.test(value))
            throw new Fault(
              'INVALID_BIND',
              'ORDS metadata bind values cannot contain control characters.',
              2,
            );
          // VARIABLE removes its outer quotes without SQL string unescaping, so
          // embedded quotes are passed through literally (covered by ords-transport tests).
          return `${declaration} = ${typeof value === 'number' ? value : `'${value}'`}`;
        }
        return `${declaration}\nexec :${key} := ${literal};`;
      })
      .join('\n');
  }
  private parseRows(output: string) {
    const start = output.indexOf('{'),
      end = output.lastIndexOf('}');
    if (start < 0) throw new Fault('EMPTY_QUERY_RESULT', 'SQLcl did not return its JSON result envelope.', 1);
    let json: unknown;
    try {
      json = JSON.parse(output.slice(start, end + 1));
    } catch {
      throw new Fault('INVALID_ORACLE_JSON', 'Cannot decode Oracle metadata result.', 1);
    }
    const resultSets = (json as { results?: { items?: Record<string, unknown>[] }[] } | null)?.results;
    if (!Array.isArray(resultSets) || resultSets.length !== 1 || !Array.isArray(resultSets[0]?.items))
      throw new Fault('INVALID_ORACLE_JSON', 'SQLcl result has no items collection.', 1);
    return resultSets[0]!.items!;
  }
  async jsonQuery(
    sql: string,
    connection: Connection,
    bindings: Record<string, string | number> = {},
    signal?: AbortSignal,
    label: SqlclLabel = 'metadata-batch',
  ) {
    const ords = (await this.settings()).databaseTransport === 'ords';
    const result = await this.session(
      `${this.bindPreamble(bindings, ords)}\nset sqlformat json\n${sql};`,
      connection,
      false,
      signal,
      undefined,
      'json',
      undefined,
      false,
      label,
    );
    return this.parseRows(result.output);
  }
  /**
   * Several read-only queries in one SQLcl session. Each query's rows are
   * delimited by a private marker; a missing marker fails the whole batch and
   * never yields a partial result.
   */
  async jsonQueryBatch(
    queries: { sql: string; bindings?: Record<string, string | number>; large?: boolean }[],
    connection: Connection,
    signal?: AbortSignal,
    label: SqlclLabel = 'metadata-batch',
    debugTimings = false,
  ) {
    if (!queries.length) return [];
    const ords = (await this.settings()).databaseTransport === 'ords';
    const token = `APEXREST_ROWS_${randomUUID().replaceAll('-', '')}`;
    const large = queries.some((query) => query.large);
    const statements = queries
      .map(
        (query, index) =>
          `${this.bindPreamble(query.bindings ?? {}, ords)}\n${large ? '' : 'set sqlformat json\n'}${debugTimings ? 'set timing on\n' : ''}${query.sql};\n${debugTimings ? 'set timing off\n' : ''}prompt ${token}_${index}`,
      )
      .join('\n');
    const input = large
      ? 'set arraysize 1000\nset sqlformat json\n' + statements + '\nset arraysize 15'
      : statements;
    const result = await this.session(
      input,
      connection,
      false,
      signal,
      undefined,
      'json',
      undefined,
      false,
      label,
    );
    // SQLcl 26.3's JSON formatter can omit its final newline, so PROMPT
    // immediately follows the envelope's closing brace. Normalize only our
    // private end-of-line delimiter; never rewrite returned JSON row data.
    const lines = result.output
      .replace(new RegExp(`}(?=${token}_\\d+[ \\t]*(?:\\r?\\n|$))`, 'g'), '}\n')
      .split(/\r?\n/);
    const rows: Record<string, unknown>[][] = [];
    const statementMs: number[] = [];
    let from = 0;
    for (let index = 0; index < queries.length; index++) {
      const at = lines.findIndex((line, i) => i >= from && line.trim() === `${token}_${index}`);
      if (at < 0)
        throw new Fault('EMPTY_QUERY_RESULT', 'SQLcl did not return every JSON result envelope.', 1);
      const block = lines.slice(from, at).join('\n');
      rows.push(this.parseRows(block));
      if (debugTimings) statementMs.push(parseStatementMs(block));
      from = at + 1;
    }
    if (debugTimings) recordStatementTimings(label, statementMs);
    return rows;
  }
  async identity(connection: Connection, signal?: AbortSignal) {
    const rows = await this.jsonQuery(
      "select sys_context('USERENV','DB_UNIQUE_NAME') db_unique_name, sys_context('USERENV','SERVICE_NAME') service_name, sys_context('USERENV','CURRENT_SCHEMA') parsing_schema from dual",
      connection,
      {},
      signal,
    );
    if (rows.length !== 1) throw new Fault('IDENTITY_UNCONFIRMED', 'Database identity was not confirmed.', 3);
    return rows[0]!;
  }
  /** Read-only release discovery, separate from identity checks for legacy callers. */
  async targetVersions(connection: Connection, signal?: AbortSignal): Promise<TargetVersions> {
    const rows = await this.jsonQuery(targetVersionSql, connection, {}, signal);
    return this.parseTargetVersions(rows);
  }
  private parseTargetVersions(rows: Record<string, unknown>[]): TargetVersions {
    const row = rows[0];
    if (
      rows.length !== 1 ||
      typeof row?.apex_version !== 'string' ||
      typeof row.database_version !== 'string' ||
      !/^\d+\.\d+(?:\.\d+)*$/.test(row.apex_version) ||
      !/^\d+\.\d+(?:\.\d+)*$/.test(row.database_version)
    )
      throw new Fault(
        'TARGET_VERSION_UNCONFIRMED',
        'APEX and database releases could not be confirmed.',
        3,
        'blocked',
      );
    return { apexVersion: row.apex_version, databaseVersion: row.database_version };
  }
  async verifyTarget(
    env: Environment,
    connection: Connection,
    observed?: Record<string, unknown>[],
    signal?: AbortSignal,
  ) {
    // One read-only statement observes all target identifiers in the same live
    // SQLcl session. Never reuse this result between plan/apply/write checks.
    const rows =
      observed ??
      (await this.jsonQuery(
        targetIdentitySql,
        connection,
        {
          p_workspace: env.workspace,
          p_app_id: env.applicationId,
        },
        signal,
        'verifyTarget',
      ));
    const identities = rows.filter((row) => row.target_record === 'identity');
    if (identities.length !== 1)
      throw new Fault('IDENTITY_UNCONFIRMED', 'Database identity was not confirmed.', 3);
    const identity = {
      db_unique_name: identities[0]!.db_unique_name,
      service_name: identities[0]!.service_name,
      parsing_schema: identities[0]!.parsing_schema,
    };
    if (
      identity.db_unique_name !== env.databaseIdentity.dbUniqueName ||
      identity.service_name !== env.databaseIdentity.serviceName ||
      identity.parsing_schema !== env.parsingSchema
    )
      throw new Fault(
        'TARGET_MISMATCH',
        'Connection does not match the configured database/service/schema.',
        5,
        'conflict',
      );
    const workspaces = rows
      .filter((row) => row.target_record === 'workspace')
      .map((row) => ({ workspace_id: workspaceIdentifier(row.workspace_id), workspace: row.workspace }));
    if (workspaces.length !== 1)
      throw new Fault(
        'WORKSPACE_UNCONFIRMED',
        'Configured workspace is absent or inaccessible.',
        4,
        'blocked',
      );
    const applications = rows
      .filter((row) => row.target_record === 'application')
      .map((row) => ({
        application_id: row.application_id,
        alias: row.alias,
        owner: row.owner,
        workspace: row.workspace,
      }));
    if (
      applications.length > 1 ||
      applications.some((a) => a.workspace !== env.workspace || a.owner !== env.parsingSchema)
    )
      throw new Fault(
        'APPLICATION_TARGET_MISMATCH',
        'Application belongs to a different workspace or parsing schema.',
        5,
      );
    // The 'schema' row carries the parsing schema's creation time (UTC) in its alias column. A
    // recreated schema must not inherit the local migration history of the one it replaced.
    const instance = rows.find(
      (row) => row.target_record === 'schema' && row.parsing_schema === env.parsingSchema,
    )?.alias;
    if (typeof instance === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/u.test(instance)) {
      const { archived } = await new LocalDeploymentControl(env).reconcileSchemaInstance(instance);
      if (archived)
        process.stderr.write(
          `APEXREST: ${env.parsingSchema} was created at ${instance}, after the local migration history was written; that history belonged to an earlier schema and was moved to ${archived}.\n`,
        );
    }
    return { identity, workspace: workspaces[0]!, application: applications[0] ?? null };
  }
  /** Other applications of the workspace that already use this alias (APEX aliases are case-insensitive). */
  async aliasHolders(env: Environment, connection: Connection, alias: string): Promise<number[]> {
    const rows = await this.jsonQuery(
      `select application_id from apex_applications
        where workspace = :p_workspace and upper(alias) = upper(:p_alias) and application_id <> :p_app_id`,
      connection,
      { p_workspace: env.workspace, p_alias: alias, p_app_id: env.applicationId },
      undefined,
      'metadata-batch',
    );
    return rows.map((row) => Number(row.application_id)).filter((id) => Number.isFinite(id));
  }
  /** Fresh identity and versions share one read-only SQLcl session. */
  async versionedTarget(env: Environment, connection: Connection, signal?: AbortSignal, withPages = false) {
    const [identity, versions, pages] = await this.jsonQueryBatch(
      [
        { sql: targetIdentitySql, bindings: { p_workspace: env.workspace, p_app_id: env.applicationId } },
        { sql: targetVersionSql },
        ...this.pageBatch(env, connection, withPages),
      ],
      connection,
      signal,
    );
    const target = await this.verifyTarget(env, connection, identity!);
    if (pages) this.pageBatches.set(target, { key: hash(canonical([env, connection])), rows: pages });
    return {
      target,
      versions: this.parseTargetVersions(versions!),
    };
  }
  async applicationMetadata(env: Environment, connection: Connection, signal?: AbortSignal) {
    const rows = await this.jsonQuery(
      applicationMetadataSql,
      connection,
      { p_app_id: env.applicationId, p_workspace: env.workspace, p_owner: env.parsingSchema },
      signal,
      'applicationMetadata',
    );
    return parseApplicationMetadata(rows);
  }
  async targetWithMetadata(
    env: Environment,
    connection: Connection,
    includeVersions = false,
    withPages = false,
  ) {
    const page = this.pageBatch(env, connection, withPages);
    const rows = await this.jsonQueryBatch(
      [
        { sql: targetIdentitySql, bindings: { p_workspace: env.workspace, p_app_id: env.applicationId } },
        {
          sql: applicationMetadataSql,
          bindings: { p_app_id: env.applicationId, p_workspace: env.workspace, p_owner: env.parsingSchema },
        },
        ...(includeVersions ? [{ sql: targetVersionSql }] : []),
        ...page,
      ],
      connection,
      undefined,
      'targetWithMetadata',
    );
    if (rows.length !== (includeVersions ? 3 : 2) + page.length)
      throw new Fault('EMPTY_QUERY_RESULT', 'SQLcl did not answer the complete target observation.', 1);
    const target = await this.verifyTarget(env, connection, rows[0]!);
    if (page.length)
      this.pageBatches.set(target, { key: hash(canonical([env, connection])), rows: rows.at(-1)! });
    return {
      target,
      metadata: parseApplicationMetadata(rows[1]!),
      ...(includeVersions ? { versions: this.parseTargetVersions(rows[2]!) } : {}),
    };
  }

  async nativeDeployment(ctx: ProjectContext, env: Environment, source: string) {
    const output = path.join(await this.stage(), 'deployment.json');
    const defaults = path.join(source, 'deployments/default.json');
    const native = (await exists(defaults))
      ? (JSON.parse(await readFile(defaults, 'utf8')) as Record<string, unknown>)
      : {};
    const oldApp = (native.app ?? {}) as Record<string, unknown>;
    await writeJson(output, {
      ...native,
      app: {
        ...oldApp,
        id: env.applicationId,
        alias: ctx.config.application.alias,
        databaseSession: { ...((oldApp.databaseSession as object) ?? {}), parsingSchema: env.parsingSchema },
      },
      workspace: { name: env.workspace },
    });
    return output;
  }
  async importApplication(
    ctx: ProjectContext,
    env: Environment,
    connection: Connection,
    source: string,
    signal?: AbortSignal,
    selectedFiles?: string[],
  ) {
    await this.requireCapability('import', signal);
    if (selectedFiles !== undefined) {
      const settings = await this.settings();
      if (settings.mode !== 'cli' || (settings.databaseTransport ?? 'direct') !== 'direct')
        throw new Fault(
          'PARTIAL_IMPORT_TRANSPORT_UNSUPPORTED',
          'Partial import requires direct SQLcl CLI transport.',
          3,
          'blocked',
        );
      if (!selectedFiles.length || new Set(selectedFiles).size !== selectedFiles.length)
        throw new Fault(
          'PARTIAL_IMPORT_FILES_INVALID',
          'Select a nonempty, unique list of APEXlang files.',
          2,
        );
      for (const file of selectedFiles) {
        if (
          !/^[A-Za-z0-9_./-]+\.apx$/.test(file) ||
          path.isAbsolute(file) ||
          file.split('/').some((part) => !part || part === '.' || part === '..')
        )
          throw new Fault(
            'PARTIAL_IMPORT_FILES_INVALID',
            'Partial-import files must be literal contained APEXlang paths without globs.',
            2,
          );
        let valid = false;
        try {
          const physical = await realpath(await contained(source, file));
          valid =
            path.relative(await realpath(source), physical).replaceAll(path.sep, '/') === file &&
            (await stat(physical)).isFile();
        } catch {
          /* Missing or inaccessible files must fail before import. */
        }
        if (!valid)
          throw new Fault(
            'PARTIAL_IMPORT_FILES_INVALID',
            'Partial-import files must be regular contained files without aliases.',
            2,
          );
      }
      const help = await this.importHelp(signal);
      if (!/(?:^|\s)-files(?:\s|\|)/m.test(help))
        throw new Fault(
          'PARTIAL_IMPORT_UNSUPPORTED',
          'The selected SQLcl does not advertise apex import -files.',
          3,
          'blocked',
        );
    }
    const config = await this.nativeDeployment(ctx, env, source);
    try {
      return await this.importWith(env, connection, source, config, signal, selectedFiles);
    } finally {
      await this.discardStage(path.dirname(config));
    }
  }
  // A prepared process belongs to exactly one import directory, never a shared SQLcl session.
  private warmImports = new Map<string, WarmImportServer>();
  private async importServerOptions(source: string, importDirectory?: string) {
    const settings = await this.settings();
    if (
      warmImportDisabled() ||
      this.runner !== runProcess ||
      settings.mode !== 'cli' ||
      (settings.databaseTransport ?? 'direct') !== 'direct'
    )
      return;
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      SQLPATH: '',
      ORACLE_PATH: '',
      TNS_ADMIN: process.env.TNS_ADMIN,
      JAVA_HOME: settings.javaHome,
    };
    delete env.NODE_OPTIONS;
    delete env._JAVA_OPTIONS;
    delete env.JDK_JAVA_OPTIONS;
    env.JAVA_TOOL_OPTIONS = currentPageSession()
      ? '-XX:ActiveProcessorCount=2 -XX:+UseSerialGC'
      : '-XX:ActiveProcessorCount=2';
    return {
      executable: settings.executable,
      cwd: importDirectory ?? (await this.sessionHome()),
      env,
      restrictLevel: SCRIPT_RESTRICT_LEVEL,
      warmup: `apex validate -input ${sqlclToken(source)}`,
    };
  }
  async offlinePageCompiler(source: string, directory: string) {
    const options = await this.importServerOptions(source, directory);
    return options ? new WarmImportServer(options) : undefined;
  }
  /**
   * Start loading the APEXlang compiler for an import of `source` that this
   * deployment is about to run (sqlcl-warm.ts). Returns nothing when the transport
   * is not a saved SQLcl connection in CLI mode; the import then runs as before.
   * The caller closes the returned handle when the deployment ends.
   *
   * A selected-file import names its files relative to SQLcl's working directory.
   * `importDirectory` is the existing directory that import will read; the server
   * starts in it and serves only a selected-file import of exactly that directory.
   * Without it the server serves a full import.
   */
  async prepareImport(
    source: string,
    connection: Connection,
    importDirectory?: string,
    reservedRun?: string,
  ): Promise<{ ready?: Promise<boolean>; close: () => Promise<void> } | undefined> {
    const key = importDirectory ? path.resolve(importDirectory) : '';
    const options = await this.importServerOptions(source, importDirectory);
    if (!options) return undefined;
    const selected = await this.selectedConnection(connection);
    if (!selected?.name || selected.ords || this.warmImports.has(key)) return undefined;
    const session = currentPageSession();
    const spare =
      reservedRun && importDirectory ? await session?.take(reservedRun, importDirectory) : undefined;
    const reusable = spare?.matches(options);
    if (spare && !reusable) await spare.close();
    const server = spare && reusable ? spare : new WarmImportServer(options);
    if (reservedRun && session) server.connectForApply(selected.name);
    this.warmImports.set(key, server);
    return {
      ready: server.readiness,
      close: async () => {
        if (this.warmImports.get(key) === server) this.warmImports.delete(key);
        await server.close();
      },
    };
  }
  /**
   * One restricted server for the database scripts of one apply (sqlcl-warm.ts ScriptSession), on a
   * saved direct connection in CLI mode. Undefined where it does not apply; the caller then runs
   * one process per script. `APEXREST_SCRIPT_SESSION=0` disables it.
   */
  async prepareScripts(connection: Connection): Promise<ScriptSession | undefined> {
    if (scriptSessionDisabled() || this.runner !== runProcess) return undefined;
    const settings = await this.settings();
    if (settings.mode !== 'cli' || (settings.databaseTransport ?? 'direct') !== 'direct') return undefined;
    const selected = await this.selectedConnection(connection);
    if (!selected?.name || selected.ords) return undefined;
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      SQLPATH: '',
      ORACLE_PATH: '',
      TNS_ADMIN: process.env.TNS_ADMIN,
      JAVA_HOME: settings.javaHome,
    };
    delete env.NODE_OPTIONS;
    delete env.JAVA_TOOL_OPTIONS;
    delete env._JAVA_OPTIONS;
    delete env.JDK_JAVA_OPTIONS;
    return new ScriptSession({
      executable: settings.executable,
      cwd: await this.stage(),
      env,
      restrictLevel: SCRIPT_RESTRICT_LEVEL,
    });
  }
  /**
   * The prepared server serves one import: a full import of any frozen copy of the application
   * it was started for, or a selected-file import of the directory it was started in. A server
   * prepared for the other kind is left for its owner to close.
   */
  private takeWarmImport(source: string, selected: boolean) {
    const key = selected ? path.resolve(source) : '';
    const server = this.warmImports.get(key);
    this.warmImports.delete(key);
    return server;
  }
  private async importWith(
    env: Environment,
    connection: Connection,
    source: string,
    config: string,
    signal?: AbortSignal,
    selectedFiles?: string[],
  ) {
    if ((await this.settings()).databaseTransport === 'ords') {
      await this.requireMutationSupport();
      const result = await this.ordsBridge(
        {
          operation: 'import',
          input: source,
          deployment: config,
          applicationId: env.applicationId,
          workspace: env.workspace,
          parsingSchema: env.parsingSchema,
        },
        connection,
        signal,
      );
      return String(result.message ?? 'Import successful');
    }
    // Even when a writer logged in during the read phase verify its own
    // session inside the fail-stop import batch, before the first write.
    const qualified = selectedFiles && currentPageSession()?.qualified;
    const guard = qualified
      ? this.bindPreamble(this.pageBindings(env, qualified.workspace, qualified.alias), false) +
        '\ndeclare matched number; begin\n' +
        nativePageTarget(String(env.applicationId)).replace('select 1 from', 'select 1 into matched from') +
        ';\nend;\n/\n'
      : '';
    let result;
    try {
      result = await this.session(
        guard +
          `apex import -input ${sqlclToken(source)} -deployment ${sqlclToken(config)} -workspace ${sqlclToken(env.workspace)} -schema ${sqlclToken(env.parsingSchema)} -id ${env.applicationId}${selectedFiles ? ' -files ' + selectedFiles.map((file) => sqlclToken(file)).join(' ') : ''}`,
        connection,
        true,
        signal,
        selectedFiles ? source : undefined,
        'text',
        SCRIPT_RESTRICT_LEVEL,
        false,
        'import',
        this.takeWarmImport(source, selectedFiles !== undefined),
      );
    } catch (error) {
      // Compiler output arrives as text with exit code 0; keep the fault, add structure.
      if (error instanceof Fault && error.code === 'ORACLE_COMMAND_FAILED' && !error.details?.diagnostics) {
        const output = typeof error.details?.output === 'string' ? error.details.output : error.message;
        error.details = { ...error.details, ...(await compilerDetails(output, source)) };
      }
      throw error;
    }
    if (!/import.*(?:success|complete)|successfully.*import/is.test(result.output))
      throw new Fault(
        'IMPORT_UNCONFIRMED',
        'Import returned without a tested success marker; reconcile the target.',
        6,
        'outcome_unknown',
      );
    return result.output;
  }
  async restoreApplication(env: Environment, connection: Connection, sql: Buffer, signal?: AbortSignal) {
    const setup = `begin\n apex_application_install.set_workspace(${sqlLiteral(env.workspace)});\n apex_application_install.set_schema(${sqlLiteral(env.parsingSchema)});\n apex_application_install.set_application_id(${env.applicationId});\nend;\n/\n`;
    const ords = (await this.settings()).databaseTransport === 'ords';
    const stage = await this.stage();
    try {
      const input = path.join(stage, 'restore.sql');
      if (ords) {
        await this.requireMutationSupport();
        // Keep installation context and the complete backup in one server-side request.
        await atomicWrite(input, Buffer.concat([Buffer.from(setup), sql]));
        return await this.ordsBridge({ operation: 'script', input }, connection, signal, stage);
      }
      await atomicWrite(input, sql);
      return await this.session(
        setup + `@${sqlclToken(input)}`,
        connection,
        true,
        signal,
        stage,
        'text',
        SCRIPT_RESTRICT_LEVEL,
      );
    } finally {
      await this.discardStage(stage);
    }
  }
}
export interface CompilerDiagnostic {
  code: string;
  severity: 'error' | 'warning';
  file: string;
  line: number;
  column: number;
  type: string;
  message: string;
  validValues?: string[];
  hint?: string;
}
/**
 * Parse the APEXlang compiler's text report (SQLcl 26.1):
 *   File: pages/p00080-customer.apx / Line: 6 / Column: 8 / Type: LOV_NOT_FOUND
 *   Error: Invalid LOV required parameter: appearance - pageMode (string)
 *   Valid parameters are: modalDialog / -nonModalDialog / -normal
 * Blocks are separated by blank lines; continuation lines extend the message.
 */
export function parseCompilerDiagnostics(output: string): CompilerDiagnostic[] {
  const diagnostics: CompilerDiagnostic[] = [];
  let current: Partial<CompilerDiagnostic> | undefined, values: string[] | undefined;
  const flush = () => {
    if (current?.file && current.type && current.message !== undefined)
      diagnostics.push({
        code: current.type,
        severity: current.severity ?? 'error',
        file: current.file,
        line: current.line ?? 0,
        column: current.column ?? 0,
        type: current.type,
        message: current.message,
        ...(values?.length ? { validValues: values } : {}),
      });
    current = undefined;
    values = undefined;
  };
  for (const raw of output.replace(/\x1b\[[0-9;]*m/g, '').split(/\r?\n/)) {
    const line = raw.trimEnd();
    const field = line.match(/^\s*(File|Line|Column|Type|Error|Warning|Warn):\s?(.*)$/i);
    const name = field?.[1]?.toLowerCase();
    if (/^\s*(?:APEXlang Compile (?:Errors|Warnings):|Validation (?:successful|complete))/i.test(line)) {
      flush();
    } else if (name === 'file') {
      flush();
      current = { file: field![2]!.trim() };
    } else if (!current) {
      const unlocated = /^\s*(?:\[(warn(?:ing)?|error)\]|(warn(?:ing)?|error):)\s*(.+)$/i.exec(line);
      if (unlocated) {
        const severity = /^warn/i.test(unlocated[1] ?? unlocated[2]!) ? 'warning' : 'error';
        diagnostics.push({
          code: severity === 'warning' ? 'COMPILER_WARNING' : 'COMPILER_ERROR',
          severity,
          file: '',
          line: 0,
          column: 0,
          type: severity === 'warning' ? 'COMPILER_WARNING' : 'COMPILER_ERROR',
          message: unlocated[3]!,
        });
      }
    } else if (name === 'line') current.line = Number(field![2]);
    else if (name === 'column') current.column = Number(field![2]);
    else if (name === 'type') current.type = field![2]!.trim();
    else if (name === 'error' || name === 'warning' || name === 'warn') {
      current.message = field![2]!.trim();
      current.severity = name === 'error' ? 'error' : 'warning';
    } else if (!line.trim()) flush();
    else if (current.message === undefined) continue;
    else {
      const valid = line.match(/^Valid (?:parameters|values|options) are\s*:\s*(.*)$/i);
      if (valid) values = valid[1]!.trim() ? [valid[1]!.trim()] : [];
      else if (values) values.push(line.trim().replace(/^-/, ''));
      else current.message += ' ' + line.trim();
    }
  }
  flush();
  return diagnostics;
}
/**
 * Cheap source context for a diagnostic: the enclosing APEXlang declarations
 * (for example "inside appearance of region bad (type: form)") read from the
 * reported file around the reported line. Never fails the diagnostic itself.
 */
export async function diagnosticHint(root: string, diagnostic: CompilerDiagnostic) {
  return diagnosticHintFromSource(root, diagnostic);
}
async function diagnosticHintFromSource(
  root: string,
  diagnostic: CompilerDiagnostic,
  sourceLines?: Map<string, Promise<string[]>>,
) {
  if (!diagnostic.line || !/^INVALID_PROPERTY|MISSING_REQUIRED|_NOT_FOUND$|INVALID_/.test(diagnostic.type))
    return;
  try {
    const file = await contained(root, diagnostic.file);
    let pending = sourceLines?.get(file);
    if (!pending) {
      pending = readFile(file, 'utf8').then((text) => text.split(/\r?\n/));
      sourceLines?.set(file, pending);
    }
    const lines = await pending;
    const indent = (text: string) => text.match(/^\s*/)![0].length;
    const open = /^\s*([A-Za-z][\w-]*)(?:\s+([^\s({]+))?\s*[({]\s*$/;
    const chain: string[] = [];
    const reported = lines[diagnostic.line - 1] ?? '';
    // A missing required property is reported at the opening line of the component that lacks it:
    // name that component, not only its parent.
    const own = /^MISSING_REQUIRED/.test(diagnostic.type) && /\(\s*$/.test(reported) && open.test(reported);
    let level = indent(reported) + (own ? 1 : 0);
    for (let i = diagnostic.line - (own ? 1 : 2); i >= 0 && chain.length < 3; i--) {
      const text = lines[i]!;
      if (!text.trim() || indent(text) >= level) continue;
      const match = text.match(open);
      if (!match) continue;
      level = indent(text);
      const kind = match[1]!,
        name = match[2];
      let label = name ? `${kind} ${name}` : kind;
      if (name) {
        // A declaration's own type property, when stated directly below it.
        for (let j = i + 1; j < lines.length && j < i + 40; j++) {
          const property = lines[j]!.match(/^\s*type:\s*(\S+)/);
          if (indent(lines[j]!) <= level && lines[j]!.trim()) break;
          if (property && indent(lines[j]!) === level + (indent(lines[i + 1] ?? '') - level || 4)) {
            label += ` (type: ${property[1]})`;
            break;
          }
        }
      }
      chain.push(label);
    }
    return chain.length ? `inside ${chain.join(' of ')}` : undefined;
  } catch {
    return;
  }
}
export async function compilerDetails(output: string, root?: string) {
  const diagnostics = parseCompilerDiagnostics(output);
  if (root) {
    // Reuse source lines only for this report; containment is still checked for every diagnostic.
    const sourceLines = new Map<string, Promise<string[]>>();
    for (const diagnostic of diagnostics) {
      const hint = await diagnosticHintFromSource(root, diagnostic, sourceLines);
      if (hint) diagnostic.hint = hint;
      const fix = await propertyFix(diagnostic.type, diagnostic.message, hint);
      if (fix) diagnostic.hint = hint ? `${hint}. Fix: ${fix}` : `Fix: ${fix}`;
    }
  }
  return diagnostics.length ? { diagnostics, output } : undefined;
}
/** Validation failure with structured diagnostics; the raw report stays the message. */
export async function compilerFault(output: string, root?: string) {
  const details = await compilerDetails(output, root);
  // The message is bounded; say so, because the report usually lists the first error type only.
  const count = details?.diagnostics.length ?? 0;
  const message =
    output.length > 4000
      ? `${output.slice(0, 4000)}\n… report truncated${count ? `; all ${count} diagnostics are in details.diagnostics` : ''}.`
      : output;
  return new Fault(
    details ? 'VALIDATION_FAILED' : 'VALIDATION_UNCONFIRMED',
    message || 'Compiler returned no success marker.',
    1,
    'failed',
    details,
  );
}
/**
 * SQLcl reports compiler errors as text while still exiting 0. Success needs a
 * success marker and no error indication, including counted summaries such as
 * "Validation completed with 3 errors".
 */
export function compilerSucceeded(output: string) {
  const success =
    /validat(?:ion|ed).*?(?:success|complete)|successfully.*validat|compil(?:ation|ed).*?(?:success|complete)|successfully.*compil/is.test(
      output,
    );
  const counted = [...output.matchAll(/\b(\d+)\s+(?:errors?|failures?)\b/gi)].some(
    (match) => Number(match[1]) > 0,
  );
  const failed =
    /(?:^|\n)\s*(?:error\b|errors?:)|\bwith\s+errors?\b|compile\s+errors?|\bfail(?:ed|ure)\b|\bunsuccessful\b|\bnot\s+successful\b/i.test(
      output,
    );
  return (
    success &&
    !counted &&
    !failed &&
    !parseCompilerDiagnostics(output).some((entry) => entry.severity === 'error')
  );
}
export async function installSources(
  source: string,
  root: string,
  destination: string,
  guard?: () => Promise<void>,
) {
  const target = await contained(root, destination);
  if (await exists(target))
    throw new Fault(
      'LOCAL_EDITS_CONFLICT',
      'Destination already exists; export remains in staging. Review and merge explicitly.',
      5,
      'conflict',
    );
  await mkdir(path.dirname(target), { recursive: true });
  const staging = await mkdtemp(path.join(path.dirname(target), '.apexrest-copy-'));
  await inventory(source);
  await cp(source, staging, { recursive: true, filter: withoutPreviewState(source) });
  await guard?.();
  if (await exists(target))
    throw new Fault(
      'LOCAL_EDITS_CONFLICT',
      'Destination was created while staging. Preserve it for review.',
      5,
      'conflict',
    );
  await rename(staging, target);
  return { directory: target, files: await inventory(target) };
}
