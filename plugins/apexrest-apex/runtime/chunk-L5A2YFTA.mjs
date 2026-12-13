import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  isProductionTarget,
  managedHome,
  parse,
  relativePath,
  targetDigest
} from "./chunk-PMB2KA5B.mjs";
import {
  VERSION
} from "./chunk-6U4EFBOS.mjs";
import {
  canonical,
  contained,
  exists,
  hash,
  inventory,
  readJson,
  withLock,
  withoutPreviewState,
  writeJson
} from "./chunk-GYCYDSSF.mjs";
import {
  Fault,
  external_exports
} from "./chunk-RSHOSTPD.mjs";

// packages/core/src/sync.ts
import path2 from "node:path";
import { AsyncLocalStorage } from "node:async_hooks";
import { lstat, mkdir as mkdir2, readdir as readdir2, realpath, open, cp, chmod } from "node:fs/promises";

// packages/core/src/deployment-control.ts
import path from "node:path";
import { hostname } from "node:os";
import { mkdir, readdir, rename, rm, stat } from "node:fs/promises";
function coordination(env) {
  return {
    backend: "local",
    scope: "managed-home-schema",
    // Bind plans to the history store. Moving a plan to a fresh home is not migration recovery.
    storeDigest: hash(canonical({ home: managedHome(), ...env.databaseIdentity, schema: env.parsingSchema }))
  };
}
var ownerSchema = external_exports.strictObject({
  runId: external_exports.string(),
  pid: external_exports.number().int().positive(),
  hostname: external_exports.string(),
  phase: external_exports.enum(["preparing", "writing"]),
  createdAt: external_exports.string()
});
var digestSchema = external_exports.string().regex(/^[a-f0-9]{64}$/);
var serviceBindingSchema = external_exports.strictObject({ serviceName: external_exports.string().min(1), directory: digestSchema });
var packagesSchema = external_exports.record(external_exports.string(), external_exports.string().regex(/^[a-f0-9]{64}$/));
var schemaInstanceSchema = external_exports.strictObject({ created: external_exports.string().min(1) });
var historySchema = external_exports.array(
  external_exports.strictObject({
    version: external_exports.string(),
    checksum: external_exports.string().regex(/^[a-f0-9]{64}$/),
    status: external_exports.enum(["started", "succeeded"]),
    run_id: external_exports.string()
  })
);
var LocalDeploymentControl = class {
  directory;
  serviceBinding;
  serviceName;
  root;
  constructor(env) {
    const { dbUniqueName, serviceName } = env.databaseIdentity;
    const schema = env.parsingSchema;
    this.root = path.join(managedHome(), "deployment-control");
    this.directory = path.join(this.root, hash(canonical({ dbUniqueName, serviceName, schema })));
    this.serviceName = serviceName;
    this.serviceBinding = path.join(
      this.root,
      "schema-services",
      hash(canonical({ dbUniqueName, schema })) + ".json"
    );
  }
  file(name) {
    return path.join(this.directory, name);
  }
  async hasScriptHistory(directory) {
    const history = path.join(directory, "history.json");
    const packages = path.join(directory, "packages.json");
    return await exists(history) && parse(historySchema, await readJson(history)).length > 0 || await exists(packages) && Object.keys(parse(packagesSchema, await readJson(packages))).length > 0;
  }
  /** Register a known original store after a read-only plan has verified its target. */
  async registerExisting() {
    if (await this.hasScriptHistory(this.directory)) await this.checkService(true);
  }
  async checkService(bind = false) {
    const check = async () => {
      let binding;
      try {
        binding = parse(serviceBindingSchema, await readJson(this.serviceBinding));
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
      const directory = path.basename(this.directory);
      if (binding && (binding.serviceName !== this.serviceName || binding.directory !== directory))
        throw new Fault(
          "CONTROL_SERVICE_CHANGED",
          "This database name and schema already use a different Oracle service in the managed deployment store. Use the existing service to preserve migration history and reconcile interrupted runs.",
          5,
          "conflict"
        );
      if (!bind || binding) return;
      const bindings = path.dirname(this.serviceBinding);
      const recognized = /* @__PURE__ */ new Set([directory]);
      for (const file of (await readdir(bindings)).filter((name) => /^[a-f0-9]{64}\.json$/.test(name))) {
        recognized.add(parse(serviceBindingSchema, await readJson(path.join(bindings, file))).directory);
      }
      const knownHistory = await this.hasScriptHistory(this.directory);
      let unregisteredHistory = false;
      for (const entry of await readdir(this.root, { withFileTypes: true })) {
        if (!entry.isDirectory() || !digestSchema.safeParse(entry.name).success || recognized.has(entry.name))
          continue;
        const legacy = path.join(this.root, entry.name);
        if (await exists(path.join(legacy, "active.json")))
          throw new Fault(
            "LEGACY_CONTROL_OWNER_UNRESOLVED",
            "An older deployment store still has active ownership. Resolve that run using its original service before binding a different store.",
            5,
            "conflict"
          );
        if (!knownHistory && !unregisteredHistory) unregisteredHistory = await this.hasScriptHistory(legacy);
      }
      if (unregisteredHistory)
        throw new Fault(
          "LEGACY_CONTROL_HISTORY_UNREGISTERED",
          "An older deployment store has unregistered migration or package history. Run a full read-only deployment plan for each original environment using its original Oracle service before binding a new store.",
          5,
          "conflict"
        );
      await writeJson(this.serviceBinding, { serviceName: this.serviceName, directory });
    };
    if (bind) await withLock(path.join(path.dirname(this.serviceBinding), "bindings.lock"), check);
    else await check();
  }
  /**
   * Binds the local history to one instance of the parsing schema, identified by its creation time
   * (UTC, from the target identity query). A schema that was dropped and created again, or a
   * database rebuilt with the same name, service and schema, starts with no migrations: the
   * history recorded for the earlier instance is provably not on it and is moved aside instead of
   * silently skipping migrations. A store without a recorded instance is adopted unless the
   * schema was created after its history was last written. Nothing is replayed or deleted.
   */
  async reconcileSchemaInstance(created) {
    if (!await exists(this.directory)) return {};
    return withLock(this.file("control.lock"), async () => {
      const record = this.file("schema-instance.json");
      const recorded = await exists(record) ? parse(schemaInstanceSchema, await readJson(record)).created : void 0;
      if (recorded === created) return {};
      const scripts = ["history.json", "packages.json"].map((name) => this.file(name));
      let stale = recorded !== void 0;
      if (!stale && await this.hasScriptHistory(this.directory)) {
        let written = 0;
        for (const file of scripts)
          if (await exists(file)) written = Math.max(written, (await stat(file)).mtimeMs);
        const createdAt = Date.parse(created);
        stale = Number.isFinite(createdAt) && createdAt > written;
      }
      if (!stale || !await this.hasScriptHistory(this.directory)) {
        await writeJson(record, { created });
        return {};
      }
      const owner = await this.owner();
      if (owner && !(Date.parse(owner.createdAt) >= Date.parse(created)))
        throw new Fault(
          "CONTROL_SCHEMA_RECREATED",
          "The parsing schema was created again after a deployment run took ownership of its local history. Reconcile that run before deploying to the new schema.",
          5,
          "conflict"
        );
      const archive = this.file(
        `archived-schema-${(recorded ?? "unrecorded").replace(/[^0-9A-Za-z]/gu, "")}-${Date.now()}`
      );
      await mkdir(archive, { recursive: true, mode: 448 });
      const historyFile = this.file("history.json");
      const rows = await exists(historyFile) ? parse(historySchema, await readJson(historyFile)) : [];
      for (const file of scripts)
        if (await exists(file)) await rename(file, path.join(archive, path.basename(file)));
      const current = owner ? rows.filter((row) => row.run_id === owner.runId) : [];
      if (current.length) await writeJson(historyFile, current);
      await writeJson(record, { created });
      return { archived: archive };
    });
  }
  async history() {
    await this.checkService();
    const file = this.file("history.json");
    return await exists(file) ? parse(historySchema, await readJson(file)) : [];
  }
  /**
   * Checksum of each package script last applied successfully, by project-relative file. Package
   * scripts are re-runnable, so a plan only re-applies the ones that changed since then.
   */
  async packages(projectId) {
    await this.checkService();
    const file = this.file("packages.json");
    const all = await exists(file) ? parse(packagesSchema, await readJson(file)) : {};
    const prefix = projectId + ":";
    return Object.fromEntries(
      Object.entries(all).filter(([key]) => key.startsWith(prefix)).map(([key, sha]) => [key.slice(prefix.length), sha])
    );
  }
  async packageApplied(runId, projectId, file, checksum) {
    await withLock(this.file("control.lock"), async () => {
      await this.assertOwner(runId);
      const target = this.file("packages.json");
      const all = await exists(target) ? parse(packagesSchema, await readJson(target)) : {};
      all[projectId + ":" + file] = checksum;
      await writeJson(target, Object.fromEntries(Object.entries(all).sort(([a], [b]) => a.localeCompare(b))));
    });
  }
  async owner() {
    await this.checkService();
    const file = this.file("active.json");
    try {
      return parse(ownerSchema, await readJson(file));
    } catch (error) {
      if (error.code === "ENOENT") return void 0;
      throw error;
    }
  }
  async acquire(runId, bindService = true) {
    await this.checkService(bindService);
    await withLock(this.file("control.lock"), async () => {
      const owner = await this.owner();
      if (owner) {
        let dead = false;
        if (owner.hostname === hostname()) {
          try {
            process.kill(owner.pid, 0);
          } catch (e) {
            dead = e.code === "ESRCH";
          }
        }
        if (!dead || owner.phase === "writing")
          throw new Fault(
            "TARGET_LOCKED",
            "A runner owns this schema or an interrupted write needs reconciliation. Preserve its control state.",
            5,
            "conflict"
          );
      }
      await writeJson(this.file("active.json"), {
        runId,
        pid: process.pid,
        hostname: hostname(),
        phase: "preparing",
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    });
  }
  async assertOwner(runId) {
    const owner = await this.owner();
    if (owner?.runId !== runId || owner.pid !== process.pid || owner.hostname !== hostname())
      throw new Fault(
        "LEASE_LOST",
        "Local deployment ownership is no longer confirmed.",
        6,
        "outcome_unknown"
      );
    return owner;
  }
  async markWriting(runId) {
    await withLock(this.file("control.lock"), async () => {
      await writeJson(this.file("active.json"), { ...await this.assertOwner(runId), phase: "writing" });
    });
  }
  async migration(runId, version, checksum, status) {
    await withLock(this.file("control.lock"), async () => {
      await this.assertOwner(runId);
      const history = await this.history(), previous = history.find((row) => row.version === version);
      if (status === "started" ? Boolean(previous) : !previous || previous.run_id !== runId || previous.checksum !== checksum || previous.status !== "started")
        throw new Fault(
          "MIGRATION_HISTORY_CONFLICT",
          "Migration history requires reconciliation; it cannot be replayed or overwritten.",
          5
        );
      const next = history.filter((row) => row.version !== version);
      next.push({ version, checksum, status, run_id: runId });
      await writeJson(
        this.file("history.json"),
        next.sort((a, b) => a.version.localeCompare(b.version))
      );
    });
  }
  async release(runId) {
    await withLock(this.file("control.lock"), async () => {
      await this.assertOwner(runId);
      await rm(this.file("active.json"));
    });
  }
  /**
   * Applies a human-confirmed database reconciliation of one held run (deploy-reconcile.ts):
   * records what the person stated about each of the run's scripts, then releases the run's
   * ownership. Only the run that owns the store, on this host, with its process gone.
   */
  async reconcileRun(runId, projectId, statements, persist) {
    await this.checkService();
    return withLock(this.file("control.lock"), async () => {
      const owner = await this.owner();
      if (!owner || owner.runId !== runId)
        throw new Fault(
          "RUN_NOT_OWNER",
          "This run does not hold the deployment ownership of the target.",
          5,
          "conflict"
        );
      if (owner.hostname !== hostname())
        throw new Fault(
          "RUN_ON_OTHER_HOST",
          "The run was started on another host; reconcile it there.",
          5,
          "conflict"
        );
      let alive = true;
      try {
        process.kill(owner.pid, 0);
      } catch (error) {
        alive = error.code !== "ESRCH";
      }
      if (alive && owner.pid !== process.pid)
        throw new Fault(
          "RUN_STILL_ALIVE",
          "The process of this run is still alive; wait for its terminal result.",
          5,
          "conflict"
        );
      const historyFile = this.file("history.json");
      let history = await exists(historyFile) ? parse(historySchema, await readJson(historyFile)) : [];
      const packagesFile = this.file("packages.json");
      const packages = await exists(packagesFile) ? parse(packagesSchema, await readJson(packagesFile)) : {};
      for (const statement of statements) {
        if (statement.kind === "migration") {
          const succeeded = history.find((row) => row.version === statement.version && row.run_id === runId);
          if (succeeded && (succeeded.checksum !== statement.checksum || succeeded.status === "succeeded" && !statement.applied))
            throw new Fault("MIGRATION_HISTORY_CONFLICT", "Known completion cannot be reversed.", 5);
          const other = history.find((row) => row.version === statement.version && row.run_id !== runId);
          if (other)
            throw new Fault(
              "MIGRATION_HISTORY_CONFLICT",
              `${statement.version} is already recorded by run ${other.run_id}.`,
              5
            );
          history = history.filter((row) => row.version !== statement.version);
          if (statement.applied)
            history.push({
              version: statement.version,
              checksum: statement.checksum,
              status: "succeeded",
              run_id: runId
            });
        } else if (statement.applied) packages[projectId + ":" + statement.file] = statement.checksum;
      }
      await persist?.(owner);
      await writeJson(
        historyFile,
        history.sort((a, b) => a.version.localeCompare(b.version))
      );
      await writeJson(
        packagesFile,
        Object.fromEntries(Object.entries(packages).sort(([a], [b]) => a.localeCompare(b)))
      );
      if (!persist) await rm(this.file("active.json"));
      return owner;
    });
  }
  /** Release only the reconciled run after its worker has stopped. Keep history. */
  async claimReconciled(runId, hold = false) {
    await this.checkService(true);
    await withLock(this.file("control.lock"), async () => {
      const owner = await this.owner();
      if (!owner) {
        await writeJson(this.file("active.json"), {
          runId,
          pid: process.pid,
          hostname: hostname(),
          phase: hold ? "writing" : "preparing",
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
        return;
      }
      if (owner.runId !== runId || owner.hostname !== hostname())
        throw new Fault(
          "TARGET_LOCKED",
          "Another runner owns this target; reconciliation cannot clear its ownership.",
          5
        );
      if (owner.pid !== process.pid) {
        let dead = false;
        try {
          process.kill(owner.pid, 0);
        } catch (error) {
          dead = error.code === "ESRCH";
        }
        if (!dead)
          throw new Fault(
            "TARGET_LOCKED",
            "The import worker is still alive; wait for its terminal result.",
            5
          );
      }
      await writeJson(this.file("active.json"), {
        ...owner,
        pid: process.pid,
        phase: hold ? "writing" : "preparing"
      });
    });
  }
};

// packages/core/src/sync.ts
var digest = external_exports.string().regex(/^[a-f0-9]{64}$/);
var snapshotSchema = external_exports.strictObject({
  directory: relativePath,
  files: external_exports.record(relativePath, digest),
  digest
});
var serverMetadataSchema = external_exports.strictObject({
  lastUpdatedOn: external_exports.string().nullable(),
  lastUpdatedBy: external_exports.string().nullable()
});
var syncStateSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  syncId: external_exports.uuid(),
  revision: external_exports.number().int().nonnegative(),
  projectRoot: external_exports.string(),
  projectId: external_exports.string(),
  environment: external_exports.string(),
  targetDigest: digest,
  target: external_exports.record(external_exports.string(), external_exports.unknown()),
  sourceDir: relativePath,
  toolchainDigest: digest,
  runtimeVersion: external_exports.string(),
  compilerVersion: external_exports.string().min(1),
  exportedAt: external_exports.iso.datetime(),
  baseline: snapshotSchema,
  backup: external_exports.strictObject({ backupId: external_exports.uuid(), checksum: digest }),
  observedMetadata: serverMetadataSchema,
  lastSuccessfulImport: external_exports.strictObject({
    at: external_exports.iso.datetime(),
    runId: external_exports.uuid(),
    snapshot: snapshotSchema,
    verifiedFiles: external_exports.array(relativePath).optional()
  }).nullable(),
  recoveryCheckpoint: external_exports.strictObject({ at: external_exports.iso.datetime(), runId: external_exports.uuid(), snapshot: snapshotSchema }).nullable().optional(),
  status: external_exports.enum(["ready", "importing", "verification_failed", "outcome_unknown", "invalidated"]),
  importingRunId: external_exports.uuid().nullable()
});
async function syncPath(ctx, relative) {
  const file = await contained(ctx.root, relative);
  let probe = ctx.root;
  for (const part of path2.relative(ctx.root, file).split(path2.sep).filter(Boolean)) {
    probe = path2.join(probe, part);
    try {
      if ((await lstat(probe)).isSymbolicLink())
        throw new Fault("SYNC_PATH_UNSAFE", "Working-copy storage rejects symlinks.", 5);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  return file;
}
async function privateCopy(source, destination) {
  await cp(source, destination, { recursive: true, filter: withoutPreviewState(source) });
  async function secure(directory) {
    await chmod(directory, 448);
    for (const entry of await readdir2(directory, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) throw new Fault("SYNC_PATH_UNSAFE", "Private copies reject symlinks.", 5);
      const file = path2.join(directory, entry.name);
      if (entry.isDirectory()) await secure(file);
      else if (entry.isFile()) await chmod(file, 384);
      else throw new Fault("SYNC_PATH_UNSAFE", "Private copies accept regular files only.", 5);
    }
  }
  await secure(destination);
}
async function checkSnapshot(ctx, snapshot) {
  if (!snapshot.directory.startsWith(".apexrest/"))
    throw new Fault("SYNC_ARTIFACT_INVALID", "Snapshot must be private project storage.", 5);
  const actual = await inventory(await syncPath(ctx, snapshot.directory));
  if (!Object.keys(actual).length || canonical(actual) !== canonical(snapshot.files) || hash(canonical(actual)) !== snapshot.digest)
    throw new Fault("SYNC_ARTIFACT_INVALID", "Working-copy snapshot checksum verification failed.", 5);
  return actual;
}
async function checkSyncBackup(ctx, backup, envDigest, environmentName) {
  const directory = await syncPath(ctx, ".apexrest/backups/" + backup.backupId);
  const metadata = await readJson(
    await syncPath(ctx, ".apexrest/backups/" + backup.backupId + "/backup.json")
  );
  const files = await inventory(await syncPath(ctx, ".apexrest/backups/" + backup.backupId + "/application"));
  if (metadata.schemaVersion !== 1 || metadata.environment !== environmentName || metadata.backupId !== backup.backupId || metadata.targetDigest !== envDigest || metadata.digest !== backup.checksum || hash(canonical(files)) !== backup.checksum || canonical(metadata.files) !== canonical(files) || !Object.keys(files).length)
    throw new Fault("BACKUP_INVALID", "Source backup checksum or target verification failed.", 5);
  return { metadata, files };
}
function checkpoint(state) {
  return state.recoveryCheckpoint?.snapshot ?? state.lastSuccessfulImport?.snapshot ?? state.baseline;
}
var recoveryReader = new AsyncLocalStorage();
async function withRecoveryRead(ctx, env, runId, action) {
  await new LocalDeploymentControl(env).assertOwner(runId);
  return recoveryReader.run({ runId, root: ctx.root, digest: targetDigest(env) }, action);
}
var SyncStore = class {
  constructor(ctx, env, name) {
    this.ctx = ctx;
    this.env = env;
    this.name = name;
  }
  ctx;
  env;
  name;
  async file(key = targetDigest(this.env)) {
    return syncPath(this.ctx, ".apexrest/sync/" + key + "/state.json");
  }
  async lock(action) {
    return withLock(await syncPath(this.ctx, ".apexrest/sync/state.lock"), action);
  }
  /** Scan environment records so a changed target cannot silently become a legacy project. */
  async read(allowMappingChange = false) {
    const base = await syncPath(this.ctx, ".apexrest/sync");
    if (!await exists(base)) return null;
    const matches = [];
    for (const entry of await readdir2(base, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) throw new Fault("SYNC_PATH_UNSAFE", "Sync storage contains a symlink.", 5);
      if (!entry.isDirectory() || !/^[a-f0-9]{64}$/.test(entry.name)) continue;
      const file = await this.file(entry.name);
      if (!await exists(file)) {
        if (await exists(await syncPath(this.ctx, ".apexrest/sync/" + entry.name + "/journal.jsonl")))
          throw new Fault(
            "SYNC_STATE_INVALID",
            "A durable sync journal exists but its state is missing. Recover it explicitly; no export fallback.",
            5
          );
        continue;
      }
      let state2;
      try {
        state2 = syncStateSchema.parse(await readJson(file));
      } catch {
        throw new Fault(
          "SYNC_STATE_INVALID",
          "Corrupt working-copy state requires explicit recovery; no export fallback.",
          5
        );
      }
      if (state2.targetDigest !== entry.name)
        throw new Fault("SYNC_STATE_INVALID", "Sync record storage key differs from its target.", 5);
      if (state2.targetDigest === targetDigest(this.env) && state2.environment !== this.name && state2.status !== "invalidated")
        throw new Fault(
          "SYNC_MAPPING_CHANGED",
          "This target is bound to another environment. Explicitly invalidate the previous mapping first.",
          5
        );
      if (state2.environment === this.name && (state2.status !== "invalidated" || state2.targetDigest === targetDigest(this.env)))
        matches.push(state2);
    }
    const active = matches.filter((s) => s.status !== "invalidated");
    if (active.length > 1)
      throw new Fault("SYNC_STATE_INVALID", "Multiple active records require reconciliation.", 5);
    const state = active[0] ?? matches[0] ?? null;
    if (state && state.status !== "invalidated" && !allowMappingChange) await this.checkMapping(state);
    return state;
  }
  async checkMapping(state) {
    const { readFile } = await import("node:fs/promises");
    if (state.projectRoot !== await realpath(this.ctx.root) || state.projectId !== this.ctx.config.projectId || state.environment !== this.name || state.targetDigest !== targetDigest(this.env) || state.sourceDir !== this.ctx.config.application.sourceDir || state.runtimeVersion !== VERSION || state.toolchainDigest !== hash(await readFile(await contained(this.ctx.root, this.ctx.config.toolchain.lockFile))) || await isProductionTarget(this.env))
      throw new Fault(
        "SYNC_MAPPING_CHANGED",
        "Project, target, source directory or toolchain changed. Explicit refresh or invalidate is required.",
        5
      );
  }
  async validate(state, ready = true) {
    await this.checkMapping(state);
    if (ready && state.status !== "ready")
      throw new Fault(
        "SYNC_BLOCKED",
        `Working copy is ${state.status}. Inspect the existing run and reconcile before writes.`,
        5
      );
    const validRunSnapshot = (reference) => {
      const base = ".apexrest/deployments/" + reference.runId + "/";
      if (["snapshot", "server"].some(
        (kind) => reference.snapshot.directory === base + kind + "/" + state.sourceDir
      ))
        return true;
      const relative = reference.snapshot.directory.startsWith(base) ? reference.snapshot.directory.slice(base.length) : "";
      return /^recovery\/\d{10,17}\/application$/.test(relative);
    };
    if (state.baseline.directory !== ".apexrest/sync/" + state.targetDigest + "/baselines/" + state.syncId + "/application" || state.lastSuccessfulImport && !validRunSnapshot(state.lastSuccessfulImport) || state.recoveryCheckpoint && !validRunSnapshot(state.recoveryCheckpoint))
      throw new Fault(
        "SYNC_ARTIFACT_INVALID",
        "Snapshot reference does not match its sync or deployment owner.",
        5
      );
    if (state.status === "ready") {
      const control = new LocalDeploymentControl(this.env);
      const owner = await control.owner();
      if (owner?.phase === "writing") {
        const reader = recoveryReader.getStore();
        if (reader?.runId !== owner.runId || reader.root !== this.ctx.root || reader.digest !== targetDigest(this.env))
          throw new Fault("SYNC_BLOCKED", "A writing owner must complete or be reconciled before reuse.", 5);
        await control.assertOwner(owner.runId);
      }
    }
    await checkSnapshot(this.ctx, state.baseline);
    if (state.lastSuccessfulImport) await checkSnapshot(this.ctx, state.lastSuccessfulImport.snapshot);
    if (state.recoveryCheckpoint) await checkSnapshot(this.ctx, state.recoveryCheckpoint.snapshot);
    await checkSyncBackup(this.ctx, state.backup, state.targetDigest, this.name);
  }
  async write(state) {
    const valid = syncStateSchema.parse(state);
    const file = await this.file(valid.targetDigest);
    await mkdir2(path2.dirname(file), { recursive: true, mode: 448 });
    const journalFile = await syncPath(this.ctx, ".apexrest/sync/" + valid.targetDigest + "/journal.jsonl");
    const journal = await open(journalFile, "a", 384);
    try {
      await journal.writeFile(
        JSON.stringify({
          at: (/* @__PURE__ */ new Date()).toISOString(),
          syncId: valid.syncId,
          revision: valid.revision,
          status: valid.status,
          importingRunId: valid.importingRunId,
          baseline: valid.baseline.directory,
          backupId: valid.backup.backupId,
          latestApplied: valid.lastSuccessfulImport?.snapshot.directory ?? null
        }) + "\n"
      );
      await journal.sync();
    } finally {
      await journal.close();
    }
    await writeJson(file, valid);
    const directory = process.platform !== "win32" ? await open(path2.dirname(file), "r") : null;
    try {
      await directory?.sync();
    } finally {
      await directory?.close();
    }
  }
  async status() {
    const state = await this.read(true);
    if (!state) return { mode: "full-export", status: "absent", serverFreshness: "not-checked" };
    let blockedReason = null;
    try {
      await this.validate(state, false);
    } catch (error) {
      blockedReason = error instanceof Fault ? error.code : "SYNC_ARTIFACT_INVALID";
    }
    if ((await new LocalDeploymentControl(this.env).owner())?.phase === "writing")
      blockedReason = "SYNC_BLOCKED";
    const source = await syncPath(this.ctx, state.sourceDir);
    const files = await exists(source) ? await inventory(source) : {};
    return {
      mode: state.status === "invalidated" ? "full-export" : "working-copy",
      syncId: state.syncId,
      revision: state.revision,
      status: state.status,
      exportedAt: state.exportedAt,
      lastSuccessfulImport: state.lastSuccessfulImport ? {
        at: state.lastSuccessfulImport.at,
        runId: state.lastSuccessfulImport.runId,
        digest: state.lastSuccessfulImport.snapshot.digest,
        verifiedFiles: state.lastSuccessfulImport.verifiedFiles ?? null
      } : null,
      backupId: state.backup.backupId,
      importingRunId: state.importingRunId,
      dirty: canonical(files) !== canonical(checkpoint(state).files),
      blocked: !!blockedReason || !["ready", "invalidated"].includes(state.status),
      blockedReason,
      serverFreshness: "not-checked",
      assumption: "selected-content-conflicts; independent managed homes require external serialization"
    };
  }
};

export {
  coordination,
  LocalDeploymentControl,
  snapshotSchema,
  serverMetadataSchema,
  syncStateSchema,
  syncPath,
  privateCopy,
  checkSnapshot,
  checkSyncBackup,
  checkpoint,
  withRecoveryRead,
  SyncStore
};
