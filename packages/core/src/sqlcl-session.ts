import { performance } from 'node:perf_hooks';
import { executionTiming, emitSqlclTiming, type SqlclExecutionTiming } from './sqlcl-timings.ts';
import { canonical, hash } from './fs.ts';
import { SQLCL_READ_TIMEOUT_MS, type ProcessResult } from './process.ts';
import { Fault } from './result.ts';
import { SqlclMcpClient, mcpCallOptions, mcpFailure, mcpResult, type SqlclMcpRequest } from './sqlcl-mcp.ts';

/**
 * Persistent SQLcl sessions. SQLcl executes a piped stdin script only after
 * EOF, so the long-lived engine is SQLcl's own server mode (`sql [-R n] -mcp`):
 * one JVM per key {executable, javaHome, server args, connection, cwd} that
 * runs successive command batches through its SQLcl command tool. Commands on
 * one session are serialized; a key opens at most `limit` sessions and queues
 * the rest. A timed-out, cancelled, truncated or failed-transport command kills
 * its session so the next call starts fresh. Idle sessions are unref'd (a
 * one-shot CLI still exits naturally), reaped after IDLE_MS and killed at exit.
 */
export const IDLE_MS = 10 * 60 * 1000;
export const PROBE_AFTER_MS = 30 * 1000;
export interface SqlclSessionRequest extends SqlclMcpRequest {
  /** CLI-owned servers use SQLcl CONNECT, preserving JDBC auto-commit off. */
  commandConnect?: boolean;
  /** A SQLcl 26.3 JVM initialized by CodeScan may reject a supported MMD on validation. */
  scanner?: boolean;
  /** Sessions per key (default 1 for connected sessions, 2 for /nolog). */
  limit?: number;
  completionMarker?: string;
  /**
   * Operation scope that owns this connected server (see withConnectedReads in
   * sqlcl-read-scope.ts). A scoped read-only batch leaves its server open for the
   * next read of the same scope; without a scope a connected server is released
   * after its batch.
   */
  readScope?: string;
}
class PooledSession {
  busy = true;
  dead = false;
  lastUsed = Date.now();
  idleTimer: NodeJS.Timeout | undefined;
  readonly client: SqlclMcpClient;
  constructor(
    readonly key: string,
    request: SqlclSessionRequest,
  ) {
    this.client = new SqlclMcpClient(request);
    this.readScope = request.readScope;
  }
  readonly readScope: string | undefined;
  get alive() {
    return !this.dead && this.client.alive;
  }
  kill() {
    this.dead = true;
    clearTimeout(this.idleTimer);
    void this.client.close();
  }
}
interface Pool {
  sessions: PooledSession[];
  waiters: (() => void)[];
}
const pools = new Map<string, Pool>();
let exitHook = false;
let shutdownGeneration = 0;

export function sqlclSessionKey(request: SqlclSessionRequest) {
  return hash(
    canonical({
      executable: request.executable,
      javaHome: request.env?.JAVA_HOME ?? null,
      tnsAdmin: request.env?.TNS_ADMIN ?? null,
      args: request.args,
      connectionName: request.connectionName ?? null,
      commandConnect: request.commandConnect ?? false,
      cwd: request.cwd,
      readScope: request.readScope ?? null,
      scanner: request.scanner === true,
    }),
  );
}
function pool(key: string) {
  let p = pools.get(key);
  if (!p) pools.set(key, (p = { sessions: [], waiters: [] }));
  return p;
}
function release(session: PooledSession) {
  const p = pool(session.key);
  session.busy = false;
  if (session.alive) session.lastUsed = Date.now();
  if (session.alive) {
    session.client.transport.setActive(false);
    clearTimeout(session.idleTimer);
    session.idleTimer = setTimeout(() => {
      if (!session.busy) discard(session);
    }, IDLE_MS);
    session.idleTimer.unref();
  } else discard(session);
  const waiter = p.waiters.shift();
  waiter?.();
}
function discard(session: PooledSession) {
  session.kill();
  const p = pool(session.key);
  p.sessions = p.sessions.filter((s) => s !== session);
  if (!p.sessions.length && !p.waiters.length) pools.delete(session.key);
}
async function acquire(request: SqlclSessionRequest, key: string): Promise<PooledSession> {
  const generation = shutdownGeneration;
  const limit = request.limit ?? (request.connectionName ? 1 : 2);
  for (;;) {
    if (generation !== shutdownGeneration) throw new Fault('CANCELLED', 'SQLcl pool closed.', 6, 'cancelled');
    if (request.signal?.aborted) throw new Fault('CANCELLED', 'SQLcl session cancelled.', 6, 'cancelled');
    const p = pool(key);
    const idle = p.sessions.find((s) => !s.busy && s.alive);
    if (idle) {
      idle.busy = true;
      clearTimeout(idle.idleTimer);
      idle.client.transport.setActive(true);
      return idle;
    }
    // A new session owns its slot before prepare() starts the child process.
    if (p.sessions.filter((s) => !s.dead && (s.busy || s.alive)).length < limit) {
      const session = new PooledSession(key, request);
      p.sessions.push(session);
      installExitHook();
      return session;
    }
    await new Promise<void>((resolve) => {
      const wake = () => {
        request.signal?.removeEventListener('abort', wake);
        p.waiters = p.waiters.filter((w) => w !== wake);
        resolve();
      };
      p.waiters.push(wake);
      request.signal?.addEventListener('abort', wake, { once: true });
    });
  }
}
function installExitHook() {
  if (exitHook) return;
  exitHook = true;
  process.on('exit', () => {
    for (const p of pools.values()) for (const session of p.sessions) session.kill();
  });
}
async function prepare(
  session: PooledSession,
  request: SqlclSessionRequest,
  options: () => ReturnType<typeof mcpCallOptions>,
  timing: SqlclExecutionTiming,
) {
  const fresh = !session.client.alive;
  if (fresh) {
    const spawnStarted = performance.now();
    await session.client.open(options()());
    timing.spawnMs = (timing.spawnMs ?? 0) + performance.now() - spawnStarted;
    if (request.connectionName) {
      const connectStarted = performance.now();
      const connected = await session.client.connect(
        request.connectionName,
        options(),
        request.commandConnect,
      );
      timing.connectMs = (timing.connectMs ?? 0) + performance.now() - connectStarted;
      if (connected.isError) return mcpResult(connected, session.client.text(connected));
    }
    return;
  }
  // A reused connected session re-checks its database link only after a pause.
  if (request.connectionName && Date.now() - session.lastUsed > PROBE_AFTER_MS) {
    const probe = await session.client.execute(
      'select 1 as apexrest_probe from dual;',
      options(),
      () => false,
    );
    if (probe.isError || !/apexrest_probe/i.test(session.client.text(probe)))
      throw new Error('SQLcl session lost its database connection.');
  }
  return;
}
export async function runPooledSqlcl(request: SqlclSessionRequest): Promise<ProcessResult> {
  if (request.signal?.aborted)
    return { code: null, stdout: '', stderr: '', timedOut: false, cancelled: true, truncated: false };
  const started = performance.now();
  const timing = executionTiming(
    'mcp-pool',
    request.mutation,
    !!request.connectionName || !!request.sqlclConnected,
  );
  const key = sqlclSessionKey(request);
  let session = await acquire(request, key);
  if (request.mutation && session.client.alive) {
    session.kill();
    release(session);
    session = await acquire(request, key);
  }
  timing.queueMs = performance.now() - started;
  timing.reused = session.client.alive;
  const deadline = Date.now() + (request.timeoutMs ?? SQLCL_READ_TIMEOUT_MS);
  const options = () => mcpCallOptions(request, deadline);
  let submitted = false;
  let executeStarted: number | undefined;
  try {
    let failed;
    try {
      failed = await prepare(session, request, options, timing);
    } catch (error) {
      // A failed idle probe has submitted no user batch; reconnect once.
      if (!session.client.alive || request.signal?.aborted || Date.now() >= deadline) throw error;
      session.kill();
      release(session);
      session = await acquire(request, key);
      failed = await prepare(session, request, options, timing);
    }
    if (failed) {
      session.kill();
      return failed;
    }
    submitted = true;
    executeStarted = performance.now();
    const result = await session.client.execute(request.input ?? '', options(), () => request.mutation);
    timing.executeMs = performance.now() - executeStarted;
    const output = session.client.text(result, request.mutation);
    // Connected servers are released after each batch: no session state (binds,
    // SET options, current schema) carries over between connected calls. Offline
    // servers stay in the pool. The idle probe in prepare() therefore applies only
    // when a connected server is handed to a waiter before this release.
    // The exception is a read-only batch inside an operation's read scope: its
    // server serves the next read of the same operation (the adapter resets the
    // session state at the start of every batch) and is closed with the scope.
    if (
      (request.connectionName && !request.readScope) ||
      request.mutation ||
      result.isError ||
      /(?:ORA-|SP2-|PLS-)\d+/i.test(output) ||
      (request.completionMarker &&
        !output.split(/\r?\n/).some((line) => line.trim() === request.completionMarker))
    )
      session.kill();
    return mcpResult(result, output);
  } catch (error) {
    session.kill();
    if (session.client.transport.outputLimitExceeded) throw mcpFailure(error, request, submitted, true);
    if (error instanceof Fault) throw error;
    // Interrupted commands report like an interrupted CLI process: the adapter's
    // diagnostics turn these into TIMEOUT/CANCELLED with an unknown outcome for
    // writes. Other transport failures keep the SQLcl MCP fault semantics.
    const interrupted = request.signal?.aborted
      ? 'cancelled'
      : Date.now() >= deadline
        ? 'timedOut'
        : undefined;
    if (interrupted)
      return {
        code: null,
        stdout: '',
        stderr: '',
        timedOut: interrupted === 'timedOut',
        cancelled: interrupted === 'cancelled',
        truncated: false,
      };
    throw mcpFailure(error, request, submitted);
  } finally {
    if (executeStarted !== undefined) timing.executeMs = performance.now() - executeStarted;
    release(session);
    emitSqlclTiming(request.onSqlclTiming, timing, started);
  }
}
/** Kill every pooled SQLcl server (process exit, tests, explicit shutdown). */
export async function closeSqlclSessions() {
  shutdownGeneration++;
  for (const p of pools.values()) for (const wake of [...p.waiters]) wake();
  const sessions = [...pools.values()].flatMap((p) => p.sessions);
  pools.clear();
  await Promise.all(sessions.map((session) => session.client.close()));
  for (const session of sessions) session.kill();
}
/** Close the connected servers of one read scope; servers of other scopes and offline servers stay. */
export async function closeSqlclReadScope(readScope: string) {
  const owned = [...pools.values()].flatMap((p) => p.sessions).filter((s) => s.readScope === readScope);
  for (const session of owned) {
    // A busy server is discarded by its own release() once it is marked dead.
    if (session.busy) session.kill();
    else discard(session);
  }
}
export function sqlclSessionStats() {
  return [...pools.entries()].map(([key, p]) => ({
    key,
    sessions: p.sessions.filter((s) => s.alive).length,
    busy: p.sessions.filter((s) => s.busy).length,
    waiting: p.waiters.length,
  }));
}
