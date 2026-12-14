import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  currentReadScope,
  withConnectedReads
} from "./chunk-PSE636YS.mjs";
import {
  syncPath
} from "./chunk-L5A2YFTA.mjs";
import {
  IDLE_MS,
  PROBE_AFTER_MS,
  closeSqlclReadScope
} from "./chunk-ZMXOEL7W.mjs";
import {
  canonical,
  hash,
  inventory
} from "./chunk-GYCYDSSF.mjs";
import {
  Fault,
  pageErrorCode,
  pageResultsSchema
} from "./chunk-RSHOSTPD.mjs";

// packages/core/src/page-imports.ts
import path from "node:path";
var connectionLost = /ORA-(?:03(?:113|114|135|136)|00028|0101[23]|01089|12170|125\d\d|17\d{3}|254\d\d)|not connected|(?:closed|lost|reset) connection|connection (?:lost|reset|closed)|(?:IO|I\/O) Error|broken pipe|socket|timed? out|timeout/iu;
function pageRoot(runDir, index) {
  return index === 0 ? path.join(runDir, "snapshot") : path.join(runDir, "page-imports", String(index + 1));
}
function pageRoots(runDir, delivery) {
  return delivery?.strategy === "parallel" ? delivery.groups.map((_, i) => pageRoot(runDir, i)) : [];
}
async function together(jobs) {
  const results = await Promise.allSettled(jobs);
  return results.map((r) => {
    if (r.status === "rejected") throw r.reason;
    return r.value;
  });
}
async function checkPageDirectories(directories, expected) {
  await together(
    directories.map(async (directory) => {
      if (canonical(await inventory(directory)) !== canonical(expected))
        throw new Fault("SOURCE_DRIFT", "A private page import source differs from the frozen review.", 5);
    })
  );
}
async function runPageImports(groups, signal, submit) {
  const startedAt = (/* @__PURE__ */ new Date()).toISOString(), start = performance.now();
  const settled = await Promise.allSettled(
    groups.map(async (files, index) => {
      const at = performance.now();
      let status = "confirmed", code;
      let diagnostics = [];
      try {
        if (signal.aborted)
          throw new Fault("CANCELLED", "Import interrupted before submission.", 6, "cancelled");
        await submit([...files], index);
      } catch (error) {
        code = error instanceof Fault && pageErrorCode.safeParse(error.code).success ? error.code : "UNEXPECTED_FAILURE";
        const output = error instanceof Fault ? error.message : "";
        diagnostics = [
          ...new Set(output.toUpperCase().match(/\b(?:ORA|PLS|SP2|SQLCL)-\d{4,5}\b/gu) ?? [])
        ].slice(0, 5);
        const definite = error instanceof Fault && error.code === "ORACLE_COMMAND_FAILED" && error.exitCode === 1 && error.status === "failed" && /\b(?:ORA-|PLS-)\d{4,5}\b|\b(?:Compilation|Validation) failed/iu.test(error.message) && !connectionLost.test(error.message) && !signal.aborted;
        status = definite ? "command-failed" : "unknown";
      }
      return {
        files,
        status,
        ...code ? { code } : {},
        ...diagnostics.length ? { diagnostics } : {},
        startedMs: at - start,
        elapsedMs: performance.now() - at
      };
    })
  );
  const results = settled.map((r) => {
    if (r.status === "rejected") throw r.reason;
    return r.value;
  });
  return pageResultsSchema.parse({ startedAt, groups: results, elapsedMs: performance.now() - start });
}
function pageProof(planDigest, runId, results) {
  return hash(canonical({ planDigest, runId, results }));
}

// packages/core/src/page-session.ts
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import path2 from "node:path";
import { mkdir, lstat, readdir, rmdir, realpath } from "node:fs/promises";
async function intact(directory, slot) {
  try {
    const info = await lstat(directory);
    return info.isDirectory() && await realpath(directory) === directory && info.dev === slot.device && info.ino === slot.inode && !(await readdir(directory)).length;
  } catch {
    return false;
  }
}
async function dispose(run) {
  await Promise.allSettled([...run.slots.values()].map(({ server }) => server.close()));
  for (const dir of run.directories) {
    for (let d = dir; d === run.root || d.startsWith(run.root + path2.sep); d = path2.dirname(d)) {
      try {
        if (await realpath(d) !== d) break;
        await rmdir(d);
      } catch {
        break;
      }
    }
  }
}
var PageSession = class {
  reader = randomUUID();
  qualified;
  primed = false;
  continuous = false;
  // A short single-batch request should not force the next parallel request
  // to cold-start. Keep only the widths observed in a recent apply. The
  // session (and any provisional demand) is discarded on failed work.
  widths = /* @__PURE__ */ new Map();
  standbyWidth(initial) {
    const now = performance.now();
    let width = initial;
    for (const [size, at] of this.widths) {
      if (now - at > PROBE_AFTER_MS) this.widths.delete(size);
      else width = Math.max(width, size);
    }
    return width;
  }
  // A pair of new compiler JVMs takes CPU away from the import in progress.
  // Start after success for interactive work. An immediate follow-up predicts
  // a burst, where that would put cold startup on the next critical path.
  resume(idleMs) {
    if (idleMs > PROBE_AFTER_MS) {
      this.continuous = false;
      this.widths.clear();
    } else if (idleMs < 2e3) this.continuous = true;
  }
  async connectReader(name, expected) {
    this.primed = false;
    const run = this.next;
    if (!run) return;
    for (const [directory, slot] of run.slots) if (!await intact(directory, slot)) return this.drop();
    for (const directory of run.directories.slice(0, 2))
      run.slots.get(directory)?.server.connectForApply(name, expected);
  }
  next;
  refill;
  replacement;
  get runId() {
    return this.next?.id;
  }
  /** A sync can load the offline compilers while the full export runs.
   * Only a qualified sync that touched neither writer can keep this UUID. */
  async prime(ctx, factory) {
    await this.prepare(ctx, 2, factory);
    this.refill = void 0;
    this.primed = true;
  }
  async prepare(ctx, count, factory) {
    this.primed = false;
    const limit = Math.min(count, 4);
    const initial = Math.min(limit, 2);
    const fill = async (run, size) => {
      for (let index = run.directories.length; index < size; index++) {
        const directory = await syncPath(
          ctx,
          path2.join(pageRoot(run.root, index), ctx.config.application.sourceDir)
        );
        await mkdir(path2.dirname(directory), { recursive: true, mode: 448 });
        await mkdir(directory, { mode: 448 });
        run.directories.push(directory);
        const info = await lstat(directory);
        if (!info.isDirectory() || await realpath(directory) !== directory || (await readdir(directory)).length)
          throw new Error("Untrusted page staging directory");
        const server = await factory(directory);
        if (server) run.slots.set(directory, { server, device: info.dev, inode: info.ino });
      }
    };
    const allocate = async (size) => {
      const id = randomUUID();
      const root = await syncPath(ctx, ".apexrest/deployments/" + id);
      await mkdir(path2.dirname(root), { recursive: true, mode: 448 });
      await mkdir(root, { mode: 448 });
      if (await realpath(root) !== root) throw new Error("Untrusted page staging root");
      const run = { id, root, directories: [], slots: /* @__PURE__ */ new Map() };
      try {
        await fill(run, size);
        return run;
      } catch (error) {
        await dispose(run);
        throw error;
      }
    };
    try {
      this.refill = () => allocate(this.standbyWidth(initial));
      if (!this.next) this.next = await allocate(initial);
      else {
        for (const directory of this.next.directories.slice(limit)) {
          const slot = this.next.slots.get(directory);
          this.next.slots.delete(directory);
          await slot?.server.close();
        }
        await fill(this.next, this.qualified ? limit : initial);
      }
    } catch {
      await this.drop();
    }
  }
  async take(id, directory) {
    this.primed = false;
    if (!this.next || id !== this.next.id) return;
    const slot = this.next.slots.get(directory);
    if (!slot || !await intact(directory, slot)) return;
    this.next.slots.delete(directory);
    return slot.server;
  }
  /** Once the writers have left the reserve, prepare the next empty
   * directories and offline JVMs alongside the current operation. No login,
   * sharing of working directories, or promotion before success. */
  startReplacement(runId, writers = 0) {
    if (!this.qualified || !this.refill || this.replacement || this.next?.id !== runId) return false;
    if (Number.isInteger(writers) && writers > 1 && writers <= 4) this.widths.set(writers, performance.now());
    if (!this.continuous || this.next.slots.size) return false;
    this.replacement = this.refill().catch(() => void 0);
    this.refill = void 0;
    return true;
  }
  async drop() {
    const current = this.next;
    this.next = void 0;
    if (current) await dispose(current);
  }
  async advance() {
    if (this.primed) {
      this.primed = false;
      return !!this.qualified && !!this.next?.slots.size;
    }
    await this.drop();
    const refill = this.refill;
    this.refill = void 0;
    this.next = this.replacement ? await this.replacement : await refill?.();
    this.replacement = void 0;
    return !!this.next?.slots.size;
  }
  async close() {
    this.primed = false;
    this.widths.clear();
    await closeSqlclReadScope(this.reader);
    await this.drop();
    const pending = await this.replacement;
    this.replacement = void 0;
    if (pending) await dispose(pending);
    this.refill = void 0;
  }
};
var pools = new AsyncLocalStorage();
var active = new AsyncLocalStorage();
var brokerPages = () => pools.getStore();
function currentPageSession() {
  const session = active.getStore();
  return session?.reader === currentReadScope() ? session : void 0;
}
var BrokerPages = class {
  idle;
  run(job) {
    return pools.run(this, job);
  }
  detach() {
    const idle = this.idle;
    this.idle = void 0;
    if (idle) clearTimeout(idle.timer);
    return idle;
  }
  async close() {
    const idle = this.detach();
    if (idle) await idle.session.close();
  }
  async use(key, job) {
    const idle = this.detach();
    if (idle && idle.key !== key) await idle.session.close();
    const session = idle?.key === key ? idle.session : new PageSession();
    if (idle?.key === key) session.resume(performance.now() - idle.released);
    const previousQualification = session.qualified;
    let retain = false;
    try {
      const result = await active.run(session, () => withConnectedReads(job, session.reader));
      if (session.qualified && session.qualified !== previousQualification && await session.advance().catch(() => false)) {
        const replaced = this.detach();
        const timer = setTimeout(() => {
          if (this.idle?.session === session) void this.close();
        }, IDLE_MS);
        timer.unref();
        this.idle = { key, session, timer, released: performance.now() };
        retain = true;
        await replaced?.session.close();
      }
      return result;
    } finally {
      if (!retain) await session.close();
    }
  }
};

export {
  connectionLost,
  pageRoots,
  together,
  checkPageDirectories,
  runPageImports,
  pageProof,
  brokerPages,
  currentPageSession,
  BrokerPages
};
