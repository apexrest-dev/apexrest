import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  recordRevision,
  revisionOf,
  sourceChange
} from "./chunk-FC422OXM.mjs";
import {
  APEXLANG_EQUIVALENCE_POLICIES,
  APEXLANG_EQUIVALENCE_POLICY,
  OracleAdapter,
  PROFILE_MAX_AGE_DAYS,
  SCRIPT_RESTRICT_LEVEL,
  changedFiles,
  chooseObservation,
  compareApplicationExports,
  exportProfileSchema,
  importOptions,
  importSelectionSchema,
  overlaySelection,
  pageProofEnabled,
  pageProofSchema,
  persistSnapshot,
  pickFiles,
  privatePath,
  profileFile,
  readExportProfile,
  rebaseAfterImport,
  receiptStorage,
  resolveConnection,
  resourceRoot,
  scopedExportFile,
  selectImport,
  sourceRelease,
  sqlclToken,
  stageSelection,
  supportedFile,
  targetIdentitySql
} from "./chunk-KZVMS64G.mjs";
import {
  checkPageDirectories,
  connectionLost,
  currentPageSession,
  pageProof,
  pageRoots,
  runPageImports,
  together
} from "./chunk-LMMGYAH4.mjs";
import {
  correlationId,
  openSpan,
  spanned,
  traceReport
} from "./chunk-X2WCE2OT.mjs";
import {
  withConnectedReads,
  withFreshConnectedReads
} from "./chunk-PSE636YS.mjs";
import {
  COMPOSER_262_PROFILE,
  composerProfiles,
  requireComposerCompiler
} from "./chunk-5BDGFFI7.mjs";
import {
  ApexLangDocument,
  assertReadable,
  assertSourceLease,
  canonical as canonical2,
  committedView,
  databaseMeetsApex262Minimum,
  documentText,
  parseApexLang,
  parseDocumentData,
  planDigest,
  planLimits,
  readDocument,
  safePath,
  semanticDigest,
  validate,
  withSourceWriter
} from "./chunk-J6OUCODR.mjs";
import {
  LocalDeploymentControl,
  SyncStore,
  checkSnapshot,
  checkSyncBackup,
  checkpoint,
  coordination,
  privateCopy,
  syncPath,
  withRecoveryRead
} from "./chunk-L5A2YFTA.mjs";
import {
  environment,
  identifier,
  isProductionTarget,
  loadProject,
  managedHome,
  parse,
  policy,
  refName,
  refuseProductionDeployment,
  relativePath,
  targetDigest
} from "./chunk-PMB2KA5B.mjs";
import {
  VERSION
} from "./chunk-6U4EFBOS.mjs";
import {
  sqlclTimings,
  withSqlclTimings
} from "./chunk-QJ7QJMYG.mjs";
import {
  PREVIEW_STATE_DIR,
  atomicWrite,
  canonical,
  contained,
  exists,
  hash,
  inventory,
  publishOnce,
  readJson,
  syncDirectory,
  withLock,
  withoutPreviewState,
  writeJson
} from "./chunk-GYCYDSSF.mjs";
import {
  Fault,
  artifactPage,
  external_exports,
  pageResultsSchema,
  redact,
  sanitized
} from "./chunk-RSHOSTPD.mjs";

// packages/core/src/validation-receipts.ts
import { hostname } from "node:os";
import { createHmac, randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, unlink } from "node:fs/promises";
var digest = external_exports.string().regex(/^[0-9a-f]{64}$/u);
var scope = external_exports.enum(["project", "machine"]);
var fingerprint = (v) => hash(canonical(v));
var MAX = 24;
var AGE = 24 * 60 * 60 * 1e3;
var inputSchema = external_exports.strictObject({
  version: external_exports.literal(1),
  scope,
  partition: digest,
  projectConfig: digest,
  lock: digest,
  effective: digest,
  profile: external_exports.string(),
  metadata: digest,
  mmd: external_exports.string(),
  installation: digest,
  compiler: external_exports.strictObject({ version: external_exports.string().min(1), helpHash: digest }),
  options: external_exports.literal("offline/full-apexlang/own-metadata/cli/v1")
});
var proof = external_exports.strictObject({
  version: external_exports.literal(1),
  id: external_exports.uuid(),
  input: inputSchema,
  key: digest,
  status: external_exports.literal("passed"),
  output: external_exports.literal("Validation successful."),
  provenance: external_exports.enum(["project", "composer", "full", "selected", "aggregate"]),
  issuedAt: external_exports.number().int().positive(),
  expiresAt: external_exports.number().int().positive()
});
var signed = external_exports.strictObject({ proof, signature: digest });
var receiptReference = external_exports.strictObject({
  version: external_exports.literal(1),
  scope,
  key: digest,
  digest,
  sourceDigest: digest,
  installation: digest,
  validationReused: external_exports.boolean()
});
var receiptMetrics = external_exports.strictObject({
  scope,
  verdict: external_exports.enum(["hit", "miss", "incompatible", "invalid"]),
  reason: external_exports.string(),
  validationReused: external_exports.boolean(),
  lookupMs: external_exports.number().nonnegative(),
  compilerMs: external_exports.number().nonnegative(),
  totalMs: external_exports.number().nonnegative(),
  compilerCalls: external_exports.number().int().min(0).max(1),
  reference: receiptReference.optional()
});
var name = /^([a-f0-9]{64})-(\d{13})-([a-f0-9-]{36})\.json$/u;
function reuseScope() {
  const setting = process.env.APEXREST_VALIDATION_REUSE;
  return setting === "project" || setting === "machine" ? setting : void 0;
}
var cancel = (signal) => {
  if (signal?.aborted) throw new Fault("CANCELLED", "Offline validation cancelled.", 6, "cancelled");
};
async function store(ctx, kind) {
  const { state, secret } = await receiptStorage("validation-receipts-v1");
  const root = kind === "machine" ? await safePath(state, "machine") : await safePath(ctx.root, ".apexrest/validation-receipts-v1");
  await mkdir(root, { recursive: true, mode: 448 });
  await privatePath(root, true);
  const sign = (payload) => createHmac("sha256", secret).update(canonical(payload)).digest("hex");
  const names = async () => (await readdir(root)).filter((f) => name.test(f)).sort((a, b) => b.slice(65, 78).localeCompare(a.slice(65, 78)));
  return {
    async lookup(input) {
      const key = fingerprint(input);
      const files = await names();
      const match2 = files.find((f) => f.startsWith(key + "-"));
      if (!match2) return { verdict: "miss", reason: files.length ? "inputs-changed" : "empty" };
      try {
        const file = await safePath(root, match2);
        await privatePath(file);
        const parsed = signed.parse(JSON.parse(await readFile(file, "utf8")));
        const p = parsed.proof;
        if (p.key !== key || p.key !== fingerprint(p.input) || canonical(p.input) !== canonical(input) || sign(p) !== parsed.signature || match2 !== p.key + "-" + p.issuedAt + "-" + p.id + ".json")
          throw Error("Receipt authentication failed");
        if (p.expiresAt - p.issuedAt !== AGE || p.issuedAt > Date.now() || p.expiresAt <= Date.now())
          return { verdict: "incompatible", reason: "expired" };
        return { verdict: "hit", reason: "exact-inputs", receipt: p };
      } catch {
        return { verdict: "invalid", reason: "untrusted-receipt" };
      }
    },
    async publish(input, route, verify) {
      const issuedAt = Date.now();
      const p = proof.parse({
        version: 1,
        id: randomUUID(),
        input,
        key: fingerprint(input),
        status: "passed",
        output: "Validation successful.",
        provenance: route,
        issuedAt,
        expiresAt: issuedAt + AGE
      });
      const target = await safePath(root, p.key + "-" + p.issuedAt + "-" + p.id + ".json");
      await atomicWrite(target, JSON.stringify({ proof: p, signature: sign(p) }), verify);
      const all = await names();
      for (const [index, f] of all.entries()) {
        if (index < MAX && Number(f.slice(65, 78)) + AGE > Date.now()) continue;
        try {
          const file = await safePath(root, f);
          await privatePath(file);
          await unlink(file);
        } catch {
        }
      }
      return p;
    }
  };
}
async function inputs(ctx, oracle, source3, kind, signal) {
  cancel(signal);
  assertReadable(ctx.root);
  const installation = typeof oracle.validationInstallation === "function" ? await oracle.validationInstallation() : void 0;
  if (!installation || !process.getuid) return;
  const files = await inventory(source3);
  if (!files[".apex/apexlang.json"] || !files["application.apx"]) return;
  const meta = await readFile(await safePath(source3, ".apex/apexlang.json"));
  if (hash(meta) !== files[".apex/apexlang.json"])
    throw new Fault("SOURCE_DRIFT", "Metadata drift during lookup.", 5);
  const mmd = JSON.parse(meta.toString("utf8"));
  const profile = Object.keys(composerProfiles).find((id2) => composerProfiles[id2].mmd === mmd.mmdVersion);
  if (!profile || ctx.config.toolchain.profile && !mmd.mmdVersion.startsWith(ctx.config.toolchain.profile + "."))
    return;
  const lock = await readFile(await safePath(ctx.root, ctx.config.toolchain.lockFile));
  const compiler = await oracle.requireCapability("validate", signal);
  const build = /\bBuild:? (\d+(?:\.\d+)+)\b/u.exec(compiler.version)?.[1];
  if (build !== composerProfiles[profile].sqlcl) return;
  const record = JSON.parse(lock.toString("utf8")).artifacts;
  if (!record?.some((a) => a.id === "sqlcl" && a.version === build) || record.some((a) => a.id === "sqlcl" && a.version !== build))
    return;
  const projectConfig = fingerprint(ctx.config);
  if (projectConfig !== fingerprint((await loadProject(ctx.root)).config))
    throw new Fault("SOURCE_DRIFT", "Project configuration changed.", 5);
  const input = inputSchema.parse({
    version: 1,
    scope: kind,
    partition: fingerprint({
      owner: process.getuid(),
      machine: hostname(),
      home: managedHome(),
      project: kind === "project" ? ctx.root : ctx.config.projectId
    }),
    projectConfig,
    lock: hash(lock),
    effective: fingerprint(files),
    metadata: hash(meta),
    mmd: mmd.mmdVersion,
    compiler,
    profile,
    installation,
    options: "offline/full-apexlang/own-metadata/cli/v1"
  });
  return { input, mmd };
}
function reference(p, reused) {
  return receiptReference.parse({
    version: 1,
    scope: p.input.scope,
    key: p.key,
    digest: fingerprint(p),
    sourceDigest: p.input.effective,
    installation: p.input.installation,
    validationReused: reused
  });
}
async function assertValidationInstallation(oracle, ref, expected) {
  if (!ref) return;
  const current = await oracle.validationInstallation().catch(() => void 0);
  if (ref.sourceDigest !== expected || !current || ref.installation !== current)
    throw new Fault(
      "SOURCE_DRIFT",
      "The proven effective source or installed compiler changed. Validate and plan again.",
      5
    );
}
async function validateEffective(ctx, oracle, source3, route, signal, expected, guard) {
  const kind = reuseScope();
  if (!kind) return oracle.validate(source3, signal);
  const start = performance.now(), span = openSpan("validationLookup", { scope: kind, route });
  let identity2, cache;
  let verdict = "incompatible", reason = "unknown-identity", receipt;
  try {
    identity2 = await inputs(ctx, oracle, source3, kind, signal);
    if (identity2) {
      if (expected && expected !== identity2.input.effective)
        throw new Fault("SOURCE_DRIFT", "Requested effective inventory has changed.", 5);
      cache = await store(ctx, kind);
      const found = await cache.lookup(identity2.input);
      verdict = found.verdict;
      reason = found.reason;
      if ("receipt" in found) receipt = found.receipt;
    }
  } catch (error) {
    if (signal?.aborted || error instanceof Fault && ["SOURCE_DRIFT", "CANCELLED", "LOCKED", "RECOVERY_REQUIRED"].includes(error.code)) {
      span.fail(error);
      cancel(signal);
      throw error;
    }
    cache = void 0;
    reason = "storage-or-identity-unavailable";
  }
  const verify = async () => {
    cancel(signal);
    await guard?.();
    const current = await inputs(ctx, oracle, source3, kind, signal);
    if (!identity2 || !current || canonical(current.input) !== canonical(identity2.input))
      throw new Fault("SOURCE_DRIFT", "Validation inputs changed during verification.", 5);
    cancel(signal);
  };
  if (receipt && identity2) {
    try {
      await verify();
    } catch (error) {
      span.fail(error);
      throw error;
    }
    const lookupMs2 = performance.now() - start;
    span.end({ validationReused: true, compilerCalls: 0, lookupMs: lookupMs2 });
    return {
      status: "passed",
      sourceDigest: identity2.input.effective,
      compiler: identity2.input.compiler,
      mmd: identity2.mmd,
      output: receipt.output,
      validationReceipt: {
        scope: kind,
        verdict: "hit",
        reason,
        validationReused: true,
        lookupMs: lookupMs2,
        compilerCalls: 0,
        compilerMs: 0,
        totalMs: performance.now() - start,
        reference: reference(receipt, true)
      }
    };
  }
  const lookupMs = performance.now() - start;
  span.end({ validationReused: false, compilerCalls: 1, reason, lookupMs });
  cancel(signal);
  const began = performance.now();
  const validated = await oracle.validate(source3, signal);
  const compilerMs = performance.now() - began;
  cancel(signal);
  if (expected && validated.sourceDigest !== expected)
    throw new Fault("SOURCE_DRIFT", "The validated tree differs from the intended input.", 5);
  let ref;
  if (cache && identity2 && validated.status === "passed" && validated.output === "Validation successful." && validated.sourceDigest === identity2.input.effective && canonical(identity2.input.compiler) === canonical(validated.compiler) && canonical(identity2.mmd) === canonical(validated.mmd)) {
    try {
      ref = reference(await cache.publish(identity2.input, route, verify), false);
    } catch (error) {
      cancel(signal);
      if (error instanceof Fault) throw error;
      reason = "receipt-not-published";
    }
  }
  cancel(signal);
  return {
    ...validated,
    validationReceipt: {
      scope: kind,
      verdict,
      reason,
      validationReused: false,
      lookupMs,
      compilerCalls: 1,
      compilerMs,
      totalMs: performance.now() - start,
      ...ref ? { reference: ref } : {}
    }
  };
}

// packages/core/src/deployment-journal.ts
import path from "node:path";
import { open, readFile as readFile2 } from "node:fs/promises";
var coordinationBoundary = "One managed home and schema. Serialize other homes and machines externally. Client exit is not server completion.";
function journalBinding(runId, plan) {
  return {
    runId,
    planId: plan.id,
    planDigest: plan.digest,
    targetDigest: plan.targetDigest,
    sourceDigest: plan.sourceDigest
  };
}
async function appendJournal(runDir, event, updateState = true) {
  const trace = correlationId();
  if (trace && !event.correlationId) event = { ...event, correlationId: trace };
  const journal2 = await open(path.join(runDir, "journal.jsonl"), "a", 384);
  try {
    await journal2.writeFile(JSON.stringify(event) + "\n");
    await journal2.sync();
  } finally {
    await journal2.close();
  }
  if (updateState) await writeJson(path.join(runDir, "state.json"), event);
}
var phase = external_exports.enum(["prepared", "submitted", "confirmed", "rejected", "unknown"]);
var operationKey = (operation) => operation.kind === "import" ? "import" : operation.file;
function operationBinding(plan, operation) {
  const selected = plan.schemaVersion === 4 || plan.schemaVersion === 5 ? plan.importSelection.effective?.digest : void 0;
  return {
    kind: operation.kind,
    file: operation.file ?? null,
    checksum: operation.sha256 ?? selected ?? plan.sourceDigest
  };
}
function parallelGroups(plan) {
  const delivery = plan.schemaVersion === 4 ? plan.importSelection.pageDelivery : void 0;
  return delivery?.strategy === "parallel" ? delivery.groups : void 0;
}
function writeJournal(directory, runId, plan) {
  let active2;
  async function record(operation, status, pageResults) {
    await appendJournal(
      directory,
      {
        ...journalBinding(runId, plan),
        state: "operation",
        at: (/* @__PURE__ */ new Date()).toISOString(),
        operation: operationBinding(plan, operation),
        ...operation.kind === "import" && status === "submitted" && parallelGroups(plan) ? { pageGroups: parallelGroups(plan) } : {},
        ...pageResults ? { pageResults, pageProof: pageProof(plan.digest, runId, pageResults) } : {},
        status
      },
      false
    );
    if (status === "submitted") active2 = operation;
    else if (status !== "prepared") active2 = void 0;
  }
  return {
    prepare: async () => {
      for (const op of plan.operations) if (op.kind !== "verify") await record(op, "prepared");
    },
    submit: (op) => record(op, "submitted"),
    finish: async (status, pageResults) => {
      if (active2) await record(active2, status, pageResults);
    }
  };
}
var journalError = () => new Fault(
  "RECOVERY_JOURNAL_INVALID",
  "Deployment evidence is missing, out of order or differs from the original run, plan, target or script. Keep the ownership block.",
  5,
  "conflict"
);
var eventSchema = external_exports.looseObject({
  runId: external_exports.string(),
  state: external_exports.enum([
    "approved",
    "backing_up",
    "migrating",
    "importing",
    "verifying",
    "failed",
    "succeeded",
    "outcome_unknown",
    "operation",
    "reconciled",
    "settling",
    "dependency"
  ]),
  planDigest: external_exports.string().optional(),
  planId: external_exports.string().optional(),
  targetDigest: external_exports.string().optional(),
  sourceDigest: external_exports.string().optional(),
  details: external_exports.looseObject({ code: external_exports.string().optional(), reconciled: external_exports.boolean().optional() }).optional()
});
async function readDeploymentJournal(directory, runId, plan) {
  try {
    const raw = await readFile2(path.join(directory, "journal.jsonl"), "utf8");
    if (!raw.endsWith("\n") || !raw.trim()) throw journalError();
    const events = raw.trimEnd().split("\n").map((line) => eventSchema.parse(JSON.parse(line)));
    const phases = /* @__PURE__ */ new Map();
    const binding = journalBinding(runId, plan);
    const operations = plan.operations.filter((op) => op.kind !== "verify");
    let importStarted = false, verified = false, settling = false, reconciled = false;
    let lastCode;
    const groups = parallelGroups(plan);
    let pageResults;
    const transitions = {
      approved: ["backing_up"],
      backing_up: ["migrating"],
      migrating: ["importing", "succeeded"],
      importing: ["verifying"],
      verifying: ["succeeded"]
    };
    let previous;
    for (const event of events) {
      if (event.runId !== runId || Object.entries(binding).some(([k, v]) => event[k] !== void 0 && event[k] !== v))
        throw journalError();
      if (event.state === "dependency") {
        if (plan.schemaVersion !== 5 || event.planDigest !== plan.digest || event.sourceDigest !== plan.sourceDigest || event.targetDigest !== plan.targetDigest)
          throw journalError();
        continue;
      }
      if (event.state === "reconciled") {
        reconciled = true;
        continue;
      }
      if (event.state === "settling") {
        settling = true;
        continue;
      }
      if (event.details?.reconciled) continue;
      if (event.state !== "operation") {
        if (event.planDigest !== plan.digest || event.planId !== plan.id || event.targetDigest !== plan.targetDigest)
          throw journalError();
        if (!previous && event.state !== "approved" || previous && (!transitions[previous] || !transitions[previous].includes(event.state) && !["outcome_unknown", "failed"].includes(event.state)))
          throw journalError();
        previous = event.state;
        if (event.state === "importing") importStarted = true;
        if (event.state === "verifying") verified = true;
        if (event.details?.code) lastCode = event.details.code;
        continue;
      }
      if (event.sourceDigest !== plan.sourceDigest || event.planDigest !== plan.digest || event.targetDigest !== plan.targetDigest || event.planId !== plan.id)
        throw journalError();
      const op = operations.find(
        (item3) => canonical(operationBinding(plan, item3)) === canonical(event.operation)
      );
      if (!op) throw journalError();
      const key = operationKey(op), last = phases.get(key), next2 = phase.parse(event.status);
      if (!last && next2 !== "prepared" || last === "prepared" && next2 !== "submitted" || last === "submitted" && !["confirmed", "rejected", "unknown"].includes(next2) || last && last !== "prepared" && last !== "submitted")
        throw journalError();
      if (next2 === "submitted" && operations.slice(0, operations.indexOf(op)).some((item3) => phases.get(operationKey(item3)) !== "confirmed"))
        throw journalError();
      if (groups && key === "import") {
        if (next2 === "submitted" && canonical(event.pageGroups) !== canonical(groups)) throw journalError();
        if (event.pageResults !== void 0) {
          if (!["unknown", "confirmed"].includes(next2) || pageResults) throw journalError();
          pageResults = pageResultsSchema.parse(event.pageResults);
          if (event.pageProof !== pageProof(plan.digest, runId, pageResults) || canonical(pageResults.groups.map((g) => g.files)) !== canonical(groups) || next2 === "confirmed" && pageResults.groups.some((g) => g.status !== "confirmed"))
            throw journalError();
        }
        if (next2 === "rejected" || next2 === "confirmed" && !pageResults) throw journalError();
      } else if (event.pageGroups !== void 0 || event.pageResults !== void 0) throw journalError();
      phases.set(key, next2);
    }
    if (!previous || phases.size && phases.size !== operations.length) throw journalError();
    const state = eventSchema.parse(await readJson(path.join(directory, "state.json")));
    if (state.runId !== runId || Object.entries(binding).some(([k, v]) => state[k] !== void 0 && state[k] !== v))
      throw journalError();
    const importPhase = phases.get("import");
    if (groups && (verified || previous === "succeeded") && importPhase !== "confirmed") throw journalError();
    const reachedImport = importStarted && importPhase !== "prepared";
    const submittedUnknown = [...phases.values()].some((p) => ["submitted", "unknown"].includes(p));
    return {
      phases,
      ...pageResults ? { pageResults } : {},
      verified,
      importStarted: reachedImport,
      settling,
      reconciled,
      lastCode,
      originalState: previous,
      // Reconciled terminal events intentionally leave the original attempt unchanged.
      succeeded: previous === "succeeded" || state.state === "succeeded" && state.details?.reconciled === true,
      submittedUnknown,
      executionSettled: groups && reachedImport ? !!pageResults && pageResults.groups.every((g) => g.status !== "unknown") : verified || importPhase === "confirmed" || importPhase === "rejected" || !submittedUnknown && !reachedImport && phases.size > 0
    };
  } catch {
    throw journalError();
  }
}
async function scriptEvidence(control, runId, plan, journal2) {
  const history = await control.history(), packages = await control.packages(plan.projectId);
  const scripts = plan.operations.filter((op) => op.kind === "migration" || op.kind === "package");
  const known = [], unknown = [];
  const seen = /* @__PURE__ */ new Set();
  for (const operation of scripts) {
    const { file, sha256 } = operation;
    if (!file || !sha256 || plan.sources[file] !== sha256 || seen.has(file)) throw journalError();
    seen.add(file);
    const version2 = path.basename(file), marker = journal2.phases.get(file);
    const row = operation.kind === "migration" ? history.find((h) => h.version === version2) : void 0;
    if (row && (row.checksum !== sha256 || row.run_id !== runId))
      throw new Fault(
        "MIGRATION_HISTORY_CONFLICT",
        "History differs from the run and its script checksum.",
        5
      );
    const applied = row?.status === "succeeded" || operation.kind === "package" && packages[file] === sha256;
    if (applied || marker === "confirmed") {
      known.push({
        kind: operation.kind,
        file,
        checksum: sha256,
        version: version2,
        applied: true
      });
    } else if (marker === "prepared" || marker === "rejected" && operation.kind === "package") {
      known.push({
        kind: operation.kind,
        file,
        checksum: sha256,
        version: version2,
        applied: false
      });
    } else unknown.push(operation);
  }
  return { known, unknown };
}
var digest2 = external_exports.string().regex(/^[0-9a-f]{64}$/u);
var attestationSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(2),
  runId: external_exports.uuid(),
  planId: external_exports.uuid(),
  planDigest: digest2,
  targetDigest: digest2,
  sourceDigest: digest2,
  environment: external_exports.string(),
  at: external_exports.iso.datetime(),
  userRequest: external_exports.string().min(1),
  executionSettled: external_exports.literal(true),
  importStarted: external_exports.boolean(),
  statements: external_exports.array(
    external_exports.strictObject({
      kind: external_exports.enum(["package", "migration"]),
      file: external_exports.string(),
      version: external_exports.string(),
      checksum: digest2,
      applied: external_exports.boolean()
    })
  ),
  releasedOwner: external_exports.unknown(),
  workingCopy: external_exports.enum(["not-held", "held-import-started", "released"])
});
async function readAttestation(directory, runId, plan) {
  const newer = path.join(directory, "reconciliation-v2.json");
  const file = await exists(newer) ? newer : path.join(directory, "reconciliation.json");
  if (!await exists(file)) return;
  const value = await readJson(file);
  if (value?.schemaVersion === void 0) return;
  const { proof: proof2, ...data } = value;
  const checked = attestationSchema.safeParse(data);
  if (!checked.success || proof2 !== hash(canonical(data)) || Object.entries(journalBinding(runId, plan)).some(([key, v]) => data[key] !== v) || data.environment !== plan.environment)
    throw journalError();
  return checked.data;
}
async function saveAttestation(directory, record) {
  const data = attestationSchema.parse(record);
  const original = path.join(directory, "reconciliation.json");
  await writeJson(await exists(original) ? path.join(directory, "reconciliation-v2.json") : original, {
    ...data,
    proof: hash(canonical(data))
  });
}

// packages/core/src/mixed-deployment.ts
import path2 from "node:path";
import { readFile as readFile3 } from "node:fs/promises";

// packages/core/src/sql-review.ts
function sqlTokens(sql2) {
  const tokens2 = [];
  for (let i = 0; i < sql2.length; ) {
    if (/\s/.test(sql2[i])) {
      i++;
      continue;
    }
    if (sql2.startsWith("--", i)) {
      i = sql2.indexOf("\n", i);
      if (i < 0) break;
      continue;
    }
    if (sql2.startsWith("/*", i)) {
      const end = sql2.indexOf("*/", i + 2);
      i = end < 0 ? sql2.length : end + 2;
      continue;
    }
    if (!sql2.slice(sql2.lastIndexOf("\n", i - 1) + 1, i).trim() && /^REM(?:ARK)?(?:[ \t]|$)(?![ \t]*:=)/i.test(sql2.slice(i))) {
      const end = sql2.indexOf("\n", i);
      if (end < 0) break;
      i = end + 1;
      continue;
    }
    const start = i;
    const q = /^[qQ]'([\[({<]|[^\w\s])/.exec(sql2.slice(i));
    if (q) {
      const closing = { "[": "]", "(": ")", "{": "}", "<": ">" }[q[1]] ?? q[1];
      const end = sql2.indexOf(closing + "'", i + 3);
      tokens2.push({
        value: sql2.slice(i + 3, end < 0 ? sql2.length : end),
        literal: true,
        start,
        end: end < 0 ? sql2.length : end + 2
      });
      i = end < 0 ? sql2.length : end + 2;
      continue;
    }
    if (sql2[i] === "'") {
      let value = "";
      i++;
      while (i < sql2.length) {
        if (sql2[i] === "'") {
          if (sql2[i + 1] === "'") {
            value += "'";
            i += 2;
          } else {
            i++;
            break;
          }
        } else value += sql2[i++];
      }
      tokens2.push({ value, literal: true, start, end: i });
      continue;
    }
    if (sql2[i] === '"') {
      let value = '"';
      i++;
      while (i < sql2.length) {
        value += sql2[i];
        if (sql2[i++] === '"') {
          if (sql2[i] === '"') value += sql2[i++];
          else break;
        }
      }
      tokens2.push({ value, start, end: i });
      continue;
    }
    const word = /^[A-Za-z][\w$#]*/.exec(sql2.slice(i));
    if (word) {
      i += word[0].length;
      tokens2.push({ value: word[0].toUpperCase(), start, end: i });
    } else {
      const value = sql2[i++];
      tokens2.push({ value, start, end: i });
    }
  }
  return tokens2;
}
function executableSql(sql2) {
  const code2 = sql2.split("").map((char) => /\s/.test(char) ? char : " ");
  for (const token of sqlTokens(sql2))
    if (!token.literal) for (let i = token.start; i < token.end; i++) code2[i] = sql2[i];
  return code2.join("");
}
var plainCreateKinds = /* @__PURE__ */ new Set(["TABLE", "VIEW", "INDEX", "SEQUENCE", "SYNONYM", "MATERIALIZED-VIEW"]);
var programKinds = /* @__PURE__ */ new Set(["PACKAGE", "PROCEDURE", "FUNCTION", "TRIGGER", "TYPE", "JAVA", "LIBRARY"]);
var kindModifiers = /* @__PURE__ */ new Set([
  "OR",
  "REPLACE",
  "FORCE",
  "NOFORCE",
  "EDITIONABLE",
  "NONEDITIONABLE",
  "UNIQUE",
  "BITMAP",
  "MULTIVALUE",
  "PUBLIC",
  "PRIVATE",
  "GLOBAL",
  "TEMPORARY",
  "SHARDED",
  "DUPLICATED",
  "IMMUTABLE",
  "BLOCKCHAIN",
  "BIGFILE",
  "SMALLFILE",
  "AND",
  "RESOLVE",
  "COMPILE"
]);
var compoundKinds = {
  MATERIALIZED: ["VIEW", "ZONEMAP"],
  DATABASE: ["LINK"],
  PACKAGE: ["BODY"],
  TYPE: ["BODY"],
  ROLLBACK: ["SEGMENT"],
  RESTORE: ["POINT"],
  FLASHBACK: ["ARCHIVE"],
  ANALYTIC: ["VIEW"],
  ATTRIBUTE: ["DIMENSION"],
  LOCKDOWN: ["PROFILE"]
};
var queryBuiltins = new Set(
  "ABS ACOS ADD_MONTHS ALL AND ANY ASCII ASCIISTR ASIN ATAN ATAN2 AVG BETWEEN BIN_TO_NUM BINARY_DOUBLE BINARY_FLOAT BITAND BY CARDINALITY CASE CAST CEIL CHAR CHARTOROWID CHR COALESCE COLLECT COMPOSE CONCAT CONNECT CONVERT CORR COS COSH COUNT COVAR_POP COVAR_SAMP CUBE CUME_DIST CURRENT_DATE CURRENT_TIMESTAMP CV DATE DBTIMEZONE DECODE DECOMPOSE DENSE_RANK DEREF DISTINCT DUMP ELSE EMPTY_BLOB EMPTY_CLOB EXISTS EXP EXTRACT FILTER FIRST FIRST_VALUE FLOAT FLOOR FOR FROM FROM_TZ GREATEST GROUP GROUPING GROUPING_ID HAVING HEXTORAW IN INITCAP INSTR INSTRB INSTRC INTERVAL IS JOIN JSON_ARRAY JSON_ARRAYAGG JSON_EXISTS JSON_MERGEPATCH JSON_OBJECT JSON_OBJECTAGG JSON_QUERY JSON_SCALAR JSON_SERIALIZE JSON_TABLE JSON_TRANSFORM JSON_VALUE KEEP LAG LAST LAST_DAY LAST_VALUE LATERAL LEAD LEAST LENGTH LENGTHB LENGTHC LIKE LISTAGG LN LNNVL LOCALTIMESTAMP LOG LOWER LPAD LTRIM MAX MEDIAN MIN MOD MONTHS_BETWEEN NANVL NCHAR NCHR NEW_TIME NEXT_DAY NLS_INITCAP NLS_LOWER NLS_UPPER NLSSORT NOT NTH_VALUE NTILE NULLIF NUMBER NUMTODSINTERVAL NUMTOYMINTERVAL NVARCHAR2 NVL NVL2 ON ONLY OR ORA_HASH ORDER OVER PARTITION PERCENT_RANK PERCENTILE_CONT PERCENTILE_DISC PIVOT POWER RANGE RANK RATIO_TO_REPORT RAW RAWTOHEX REGEXP_COUNT REGEXP_INSTR REGEXP_LIKE REGEXP_REPLACE REGEXP_SUBSTR REMAINDER REPLACE REVERSE ROLLUP ROUND ROW_NUMBER ROWIDTOCHAR ROWS RPAD RTRIM SELECT SESSIONTIMEZONE SETS SIGN SIN SINH SOME SOUNDEX SQRT STANDARD_HASH STATS_MODE STDDEV STDDEV_POP STDDEV_SAMP SUBSTR SUBSTRB SUBSTRC SUM SYS_CONNECT_BY_PATH SYS_CONTEXT SYS_EXTRACT_UTC SYS_GUID SYSDATE SYSTIMESTAMP TAN TANH THEN TIMESTAMP TO_BINARY_DOUBLE TO_BINARY_FLOAT TO_BLOB TO_CHAR TO_CLOB TO_DATE TO_DSINTERVAL TO_LOB TO_MULTI_BYTE TO_NCHAR TO_NCLOB TO_NUMBER TO_SINGLE_BYTE TO_TIMESTAMP TO_TIMESTAMP_TZ TO_YMINTERVAL TRANSLATE TREAT TRIM TRUNC TZ_OFFSET UNION UNISTR UNPIVOT UPPER USING VALIDATE_CONVERSION VALUE VALUES VAR_POP VAR_SAMP VARCHAR VARCHAR2 VARIANCE VSIZE WHEN WHERE WIDTH_BUCKET WITH WITHIN XMLAGG XMLELEMENT XMLFOREST XMLTABLE XMLTYPE".split(" ")
);
var querySyntax = new Set(
  "AS ASC CROSS DESC FETCH FULL INNER LEFT NEXT NULL NULLS OFFSET OUTER RIGHT ROW UPDATE".split(" ")
);
var sqlIdentifier = /^(?:[A-Z][\w$#]*|"(?:[^"]|"")+")$/;
function inspectSql(sql2, depth = 0) {
  const tokens2 = sqlTokens(sql2), operations = [];
  const at = (i) => tokens2[i]?.literal ? "" : tokens2[i]?.value ?? "";
  const objectAt = (i) => at(i + 1) === "." ? at(i) + "." + at(i + 2) : at(i) || null;
  const add = (action, object, dangerous, consequence, extra = {}) => operations.push({ action, object, dangerous, consequence, ...extra });
  const units = sql2.split(/^\s*\/\s*$/m);
  if (units.length > 1) return units.flatMap((unit) => inspectSql(unit, depth));
  const kindAt = (i) => {
    let cursor = i;
    while (kindModifiers.has(at(cursor))) cursor++;
    let kind = at(cursor);
    if (!/^[A-Z]/.test(kind)) return null;
    cursor++;
    const second = compoundKinds[kind];
    if (second?.includes(at(cursor))) kind += "-" + at(cursor++);
    return { kind, cursor };
  };
  const header = tokens2.filter((token) => !token.literal).slice(0, 6).map((token) => token.value);
  if (header[0] === "CREATE") {
    const found = kindAt(1);
    if (found && programKinds.has(found.kind.split("-")[0]))
      return [
        {
          action: "create-program",
          object: objectAt(found.cursor),
          dangerous: true,
          consequence: "Creates or replaces executable database code; callers and triggers can change behavior."
        }
      ];
  }
  const statementStart = (i) => i === 0 || at(i - 1) === ";" || at(i - 1) === "/";
  const inspectQuery = (start, includeBareNames = true) => {
    for (let i = start + 1; i < tokens2.length && at(i) !== ";"; i++) {
      const name4 = at(i), previous = at(i - 1), next2 = at(i + 1);
      if (!sqlIdentifier.test(name4)) continue;
      if (previous === "FROM" || previous === "JOIN") {
        let end = i;
        while (at(end + 1) === "." && sqlIdentifier.test(at(end + 2))) end += 2;
        if (at(end + 1) !== "(") {
          i = end;
          continue;
        }
      } else if (previous === "AS" || tokens2[i - 1]?.literal && ["FROM", ","].includes(next2)) continue;
      const qualified = previous === ".";
      if (!qualified && next2 !== "." && (queryBuiltins.has(name4) || querySyntax.has(name4))) continue;
      const call = next2 === "(" || qualified || next2 === ".";
      if (!call && !includeBareNames) continue;
      add(
        call ? "query-routine-call" : "query-unresolved-reference",
        qualified ? at(i - 2) + "." + name4 : next2 === "." ? name4 + "." + at(i + 2) : name4,
        true,
        call ? "Queries a possible user-defined routine or sequence; evaluation can change data or schema state." : "A bare query name could be a parameterless routine; resolve it before approving remote execution."
      );
      return;
    }
  };
  let anonymousBlock = false;
  let inspectedQuery = false;
  for (let i = 0; i < tokens2.length; i++) {
    const word = at(i);
    if (word === ";") inspectedQuery = false;
    if (word === "EXECUTE" && at(i + 1) === "IMMEDIATE") {
      const literal2 = tokens2[i + 2];
      if (literal2?.literal && at(i + 3) !== "|" && depth < 4)
        operations.push(...inspectSql(literal2.value, depth + 1));
      else
        add(
          "dynamic-sql",
          null,
          true,
          "Dynamic SQL cannot be resolved statically; review the complete script."
        );
    } else if ((word === "EXEC" || word === "EXECUTE") && statementStart(i)) {
      add(
        "plsql-block",
        null,
        true,
        "Executes a database block or routine; review its data and schema effects."
      );
    } else if ((word === "DECLARE" || word === "BEGIN") && statementStart(i)) {
      anonymousBlock = true;
    } else if (word === "DROP") {
      const found = kindAt(i + 1);
      add(
        "drop-" + (found?.kind.toLowerCase() ?? "object"),
        found ? objectAt(found.cursor) : null,
        true,
        "Removes the database object; dependent code can become invalid. Dropping a table removes its data and constraints."
      );
    } else if (word === "TRUNCATE" && ["TABLE", "CLUSTER"].includes(at(i + 1))) {
      add(
        "truncate-" + at(i + 1).toLowerCase(),
        objectAt(i + 2),
        true,
        "Removes all table rows with DDL commit semantics; application metadata backup does not restore data."
      );
    } else if (word === "ALTER" && at(i + 1) === "TABLE") {
      const object = objectAt(i + 2), cursor = at(i + 3) === "." ? i + 5 : i + 3;
      if (at(cursor) === "RENAME" && at(cursor + 1) === "COLUMN")
        add(
          "rename-column",
          object,
          true,
          "Renames the column; dependent SQL, views, constraints and application queries must be updated.",
          { column: at(cursor + 2), renamedTo: at(cursor + 4) }
        );
      else
        add(
          "alter-table",
          object,
          true,
          "Changes the table definition; inspect constraints, stored data and dependent application queries."
        );
    } else if (word === "RENAME") {
      if (at(i - 1) !== "TABLE" && at(i + 1) !== "COLUMN")
        add(
          "rename-object",
          objectAt(i + 1),
          true,
          "Renames an object; dependent references require review."
        );
    } else if (["INSERT", "UPDATE", "DELETE", "MERGE"].includes(word) && // Not DML: a foreign key's ON DELETE CASCADE/SET NULL clause and a SELECT ... FOR UPDATE lock.
    !(at(i - 1) === "ON" && word === "DELETE") && !(at(i - 1) === "FOR" && word === "UPDATE")) {
      const cursor = ["INTO", "FROM"].includes(at(i + 1)) ? i + 2 : i + 1;
      add(
        word.toLowerCase(),
        objectAt(cursor),
        true,
        "Mutates business data; an APEX application backup does not restore affected rows."
      );
    } else if (["GRANT", "REVOKE", "AUDIT", "NOAUDIT", "ADMINISTER"].includes(word) || word === "ALTER" && ["USER", "SYSTEM", "DATABASE", "SESSION", "PROFILE", "ROLE"].includes(at(i + 1))) {
      add(
        "privileged-sql",
        null,
        true,
        "Changes database privileges, session context or administration settings."
      );
    } else if (word === "ALTER" && statementStart(i)) {
      const found = kindAt(i + 1);
      add(
        "alter-" + (found?.kind.toLowerCase() ?? "object"),
        found ? objectAt(found.cursor) : null,
        true,
        "Changes an existing database object; dependent code, triggers or constraints can change behavior."
      );
    } else if (["PURGE", "FLASHBACK"].includes(word) && statementStart(i)) {
      add(
        word.toLowerCase(),
        null,
        true,
        "Permanently removes or rewinds database objects; review the affected data."
      );
    } else if (word === "CREATE" && statementStart(i)) {
      const found = kindAt(i + 1);
      const replaces = at(i + 1) === "OR" && at(i + 2) === "REPLACE";
      if (!found) continue;
      const kind = found.kind.toLowerCase();
      if (programKinds.has(found.kind.split("-")[0]))
        add(
          "create-program",
          objectAt(found.cursor),
          true,
          "Creates or replaces executable database code; callers and triggers can change behavior."
        );
      else if (plainCreateKinds.has(found.kind)) {
        add(
          "create-" + kind,
          objectAt(found.cursor),
          replaces,
          replaces ? "Replaces an existing database object; dependent queries and code can change behavior." : "Creates a database object in the reviewed application schema."
        );
        if (found.kind === "INDEX") {
          let cursor = found.cursor;
          while (at(cursor) && ![";", "ON"].includes(at(cursor))) cursor++;
          if (at(cursor) === "ON") {
            cursor += at(cursor + 2) === "." ? 4 : 2;
            if (at(cursor) === "(") inspectQuery(cursor, false);
          }
        }
      } else
        add(
          "create-" + kind,
          objectAt(found.cursor),
          true,
          "Creates a privileged or executable database object (users, roles, links, jobs, directories, contexts); review its scope."
        );
    } else if (word === "SELECT" && !inspectedQuery) {
      inspectQuery(i);
      inspectedQuery = true;
    }
  }
  const controlWords = /* @__PURE__ */ new Set([
    "NULL",
    "EXIT",
    "RETURN",
    "END",
    "LOOP",
    "IF",
    "WHILE",
    "FOR",
    "RAISE",
    "CONTINUE"
  ]);
  const routineCall = tokens2.some(
    (token, i) => !token.literal && (token.value === "CALL" || !controlWords.has(token.value) && /^[A-Z][\w$#]*$/.test(token.value) && ["BEGIN", ";", "THEN", "ELSE", "LOOP"].includes(at(i - 1)) && [".", "(", ";"].includes(at(i + 1)))
  );
  const harmlessBlockWords = /* @__PURE__ */ new Set([
    ...controlWords,
    "DECLARE",
    "BEGIN",
    "EXCEPTION",
    "WHEN",
    "OTHERS",
    "THEN",
    "ELSE",
    "ELSIF",
    "IS",
    "NOT",
    "AND",
    "OR",
    "TRUE",
    "FALSE"
  ]);
  const executableBlock = anonymousBlock && tokens2.some(
    (token) => !token.literal && /^[A-Z][\w$#]*$/.test(token.value) && !harmlessBlockWords.has(token.value)
  );
  if (routineCall || executableBlock)
    add(
      "plsql-block",
      null,
      true,
      "Executes a database block or routine; review its data and schema effects."
    );
  return operations.filter(
    (operation, i) => operations.findIndex((other) => JSON.stringify(other) === JSON.stringify(operation)) === i
  );
}

// packages/core/src/mixed-deployment.ts
var digest3 = external_exports.string().regex(/^[0-9a-f]{64}$/u);
var name2 = external_exports.string().regex(/^[A-Z][A-Z0-9_$#]{0,127}$/u);
var step = external_exports.strictObject({
  file: relativePath,
  checksum: digest3,
  object: name2,
  requires: external_exports.array(relativePath).max(32),
  action: external_exports.enum(["replace-package", "create-table", "drop-table", "add-column", "drop-column"]),
  column: name2.optional(),
  consequence: external_exports.string().trim().min(1).max(600)
});
var dependencyManifestSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  kind: external_exports.enum(["package-page", "migrations"]),
  page: relativePath,
  steps: external_exports.array(step).min(1).max(32),
  recovery: external_exports.string().trim().min(1).max(1e3),
  qualificationRun: external_exports.uuid().optional()
});
var mixedBindingSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  recoveryVersion: external_exports.literal(1),
  file: relativePath,
  digest: digest3,
  manifest: dependencyManifestSchema,
  requiredPackageBodies: external_exports.array(relativePath).max(32).optional(),
  order: external_exports.array(external_exports.string()).min(3).max(128),
  verification: external_exports.literal("pending-server-checks"),
  backup: external_exports.literal("selected-apex-metadata-only")
});
var refuse = (message) => {
  throw new Fault(
    "MIXED_DEPENDENCY_UNSUPPORTED",
    message + " Use separate database and application plans or an explicitly reviewed full plan.",
    5,
    "blocked"
  );
};
var opKind = (s) => s.action === "replace-package" ? "package" : "migration";
function pageMentions(page2, object, asPackage) {
  const visit = (value, key) => {
    if (typeof value === "string") {
      if (!asPackage && key === "tableName") return value.toUpperCase() === object;
      if (!/^(?:sqlQuery|sqlStatement|sqlExpression|plsqlCode|plsqlFunctionBody|plsqlExpression|functionBody)$/iu.test(
        key
      ))
        return false;
      const tokens2 = sqlTokens(value);
      return tokens2.some((token, i) => {
        if (token.literal || token.value !== object || tokens2[i - 1]?.value === "." || tokens2[i - 1]?.value === ":")
          return false;
        if (!asPackage) return true;
        const member = tokens2[i + 2];
        return tokens2[i + 1]?.value === "." && !!member && !member.literal && /^[A-Z][A-Z0-9_$#]*$/u.test(member.value);
      });
    }
    if (typeof value !== "object") return false;
    if (Array.isArray(value)) return value.some((item3) => visit(item3, key));
    return Object.entries(value).some(([child, part]) => visit(part, child));
  };
  const walk = (component) => visit(component.props, "") || component.children.some(walk);
  try {
    return parseApexLang(page2).some(walk);
  } catch {
    return refuse("The selected page cannot be inspected for the declared local database dependency.");
  }
}
function hasBodyHeader(unit) {
  return unit[unit.indexOf("PACKAGE") + 1] === "BODY";
}
function validateStep(sql2, s) {
  const tokens2 = sqlTokens(sql2).filter((t) => !t.literal).map((t) => t.value);
  const statements = inspectSql(sql2);
  if (!statements.length || statements.some((item3) => item3.object !== s.object) || tokens2.some((t) => /^(?:WWV_|APEX_|DBMS_SQL|EXECUTE|ALTER_SESSION)/u.test(t)) || tokens2.includes("@") || tokens2.includes("&"))
    refuse("A script includes unreviewed objects, dynamic SQL, client substitution or APEX metadata access.");
  if (s.action === "replace-package") {
    const units = sql2.split(/^\s*\/\s*$/mu).map(
      (unit) => sqlTokens(unit).filter((t) => !t.literal).map((t) => t.value)
    ).filter((u) => u.length);
    if (s.column || !/^\s*\/\s*$/mu.test(sql2) || !units.length || units.length > 2 || units.length === 2 && (hasBodyHeader(units[0]) || !hasBodyHeader(units[1])) || statements.some((item3) => item3.action !== "create-program") || units.some((unit) => {
      const text4 = unit.join(" ");
      const header = /^CREATE OR REPLACE (?:(?:NON)?EDITIONABLE )?PACKAGE (?:BODY )?([A-Z][\w$#]*) (?:IS|AS|AUTHID) /u.exec(
        text4
      );
      return header?.[1] !== s.object || !/(?:^| )END (?:[A-Z][\w$#]* )?;$/u.test(text4);
    }))
      refuse("Expected only CREATE OR REPLACE of one package specification and/or its body, in that order.");
    return units.some(hasBodyHeader) || tokens2.some((token) => ["PROCEDURE", "FUNCTION", "CURSOR"].includes(token));
  }
  if (statements.length !== 1 || tokens2.filter((t) => t === ";").length !== 1 || tokens2.at(-1) !== ";" || tokens2.includes("/") || tokens2.some(
    (t) => [
      "CASCADE",
      "AS",
      "SELECT",
      "PURGE",
      "RENAME",
      "TRUNCATE",
      "EXEC",
      "REFERENCES",
      "DEFAULT",
      "CONSTRAINT"
    ].includes(t)
  ))
    refuse("A migration must contain one bounded DDL statement with no indirect effects.");
  const text3 = tokens2.join(" ");
  const simpleColumn = "[A-Z][A-Z0-9_$#]* (?:NUMBER|DATE|TIMESTAMP|VARCHAR2|CHAR)(?: \\( \\d+ (?:, \\d+ )?\\))?(?: NOT NULL)?";
  const expected = s.action === "create-table" ? new RegExp(
    "^CREATE TABLE [A-Z][A-Z0-9_$#]* \\( " + simpleColumn + "(?: , " + simpleColumn + ")* \\) ;$",
    "u"
  ) : s.action === "drop-table" ? /^DROP TABLE [A-Z][A-Z0-9_$#]* ;$/u : s.action === "add-column" ? new RegExp("^ALTER TABLE [A-Z][A-Z0-9_$#]* ADD (?:\\( )?" + simpleColumn + "(?: \\))? ;$", "u") : /^ALTER TABLE [A-Z][A-Z0-9_$#]* DROP COLUMN [A-Z][A-Z0-9_$#]* ;$/u;
  if (!expected.test(text3) || s.action.endsWith("column") !== !!s.column || s.column && tokens2[tokens2[4] === "(" || tokens2[4] === "COLUMN" ? 5 : 4] !== s.column)
    refuse("Declared migration does not match the reviewed object, operation and column.");
  return false;
}
async function bindMixed(ctx, file, files, sources, operations, targetDigest2, packages) {
  if (!file.startsWith(".apexrest/") || !file.endsWith(".json") || path2.posix.normalize(file) !== file)
    refuse("Use a project-private .apexrest JSON dependency declaration.");
  const bytes2 = await readFile3(await syncPath(ctx, file));
  if (bytes2.length > 128 * 1024) refuse("Declaration exceeds 128 KiB.");
  const manifest = dependencyManifestSchema.parse(JSON.parse(bytes2.toString("utf8")));
  if (files.length !== 1 || manifest.page !== files[0] || !scopedExportFile(manifest.page) || /^pages\/p00000/u.test(manifest.page))
    refuse("Declare exactly one existing non-global page.");
  const page2 = await readFile3(
    await syncPath(ctx, path2.posix.join(ctx.config.application.sourceDir, manifest.page)),
    "utf8"
  );
  if (manifest.kind === "package-page") {
    if (manifest.steps.length !== 1 || manifest.steps[0].action !== "replace-package" || manifest.qualificationRun || operations.some((o) => o.kind === "migration"))
      refuse("The package-page contract excludes migrations and multi-step changes.");
  } else {
    if (!manifest.qualificationRun || !manifest.steps.some((s) => s.action !== "replace-package"))
      refuse("A migration requires an earlier qualified package-page run.");
    const prior = ".apexrest/deployments/" + manifest.qualificationRun + "/";
    try {
      const audit = external_exports.strictObject({
        runId: external_exports.uuid(),
        targetDigest: digest3,
        planDigest: digest3,
        unselectedBefore: digest3,
        unselectedAfter: digest3,
        oracleVerified: external_exports.literal(true)
      }).parse(await readJson(await syncPath(ctx, prior + "qualification.json")));
      const status = external_exports.looseObject({
        runId: external_exports.uuid(),
        state: external_exports.literal("succeeded"),
        targetDigest: digest3,
        planDigest: digest3
      }).parse(await readJson(await syncPath(ctx, prior + "state.json")));
      const { digest: previous, ...priorPlan } = await readJson(
        await syncPath(ctx, prior + "plan.json")
      );
      if (previous !== hash(canonical(priorPlan)) || previous !== audit.planDigest || priorPlan.schemaVersion !== 5 || priorPlan.targetDigest !== targetDigest2 || priorPlan.projectId !== ctx.config.projectId || mixedBindingSchema.parse(priorPlan.mixed).manifest.kind !== "package-page" || audit.runId !== manifest.qualificationRun || audit.runId !== status.runId || audit.planDigest !== status.planDigest || audit.targetDigest !== targetDigest2 || status.targetDigest !== targetDigest2 || audit.unselectedBefore !== audit.unselectedAfter)
        refuse(
          "The prior package-page Oracle qualification is missing, for another target or contains unrelated changes."
        );
    } catch (error) {
      if (error instanceof Fault) throw error;
      refuse("The prior package-page Oracle qualification is missing, unreadable or incomplete.");
    }
  }
  const seen = /* @__PURE__ */ new Set(), pending = operations.filter((o) => o.kind === "migration" || o.kind === "package");
  const order = [];
  const requiredPackageBodies = [];
  for (const s of manifest.steps) {
    const kind = opKind(s);
    const prefix = (kind === "package" ? ctx.config.database.packagesDir : ctx.config.database.migrationsDir) + "/";
    if (!s.file.startsWith(prefix) || !s.file.endsWith(".sql") || s.checksum !== sources[s.file] || seen.has(s.file) || new Set(s.requires).size !== s.requires.length || s.requires.some((dep) => !seen.has(dep)))
      refuse("A script checksum, order or declared predecessor is unconfirmed.");
    if (kind === "package" && !packages[s.file])
      refuse("A package replacement requires its prior successful checksum.");
    if (s.action !== "drop-table" && !manifest.steps.some((other) => other.requires.includes(s.file)) && !pageMentions(page2, s.object, kind === "package"))
      refuse("The declared page dependency is not present in the selected source.");
    const script = await readFile3(await syncPath(ctx, s.file));
    if (hash(script) !== s.checksum) refuse("A declared SQL script changed.");
    if (validateStep(script.toString("utf8"), s)) requiredPackageBodies.push(s.file);
    seen.add(s.file);
    if (pending.some((o) => o.file === s.file)) {
      const op = pending.shift();
      if (op.file !== s.file || op.sha256 !== s.checksum || op.kind !== kind)
        refuse("SQL order does not match the reviewed dependency graph.");
      order.push("before:" + s.file, "execute:" + s.file);
    }
    order.push("after:" + s.file);
  }
  if (pending.length) refuse("Pending SQL is not included in the declaration.");
  order.push("import:" + manifest.page, "readback:" + manifest.page);
  return mixedBindingSchema.parse({
    schemaVersion: 1,
    recoveryVersion: 1,
    file,
    digest: hash(bytes2),
    manifest,
    ...requiredPackageBodies.length ? { requiredPackageBodies } : {},
    order,
    verification: "pending-server-checks",
    backup: "selected-apex-metadata-only"
  });
}
async function verifyMixedStep(oracle, connection, schema, s, phase2, signal, requireBody = false) {
  const isPackage = s.action === "replace-package";
  const present = phase2 === "after" ? !s.action.startsWith("drop-") : !["create-table", "add-column"].includes(s.action);
  const query2 = s.column ? `select t.object_name table_name,t.status table_status,c.column_name object_name,c.data_type object_type,
              case when c.column_name is null then 'ABSENT' else 'PRESENT' end column_state
       from all_objects t left join all_tab_columns c
       on c.owner=t.owner and c.table_name=t.object_name and c.column_name=:p_column
       where t.owner=:p_owner and t.object_name=:p_object and t.object_type='TABLE' and t.subobject_name is null` : "select object_name, object_type, status from all_objects where owner=:p_owner and object_name=:p_object and object_type in ('PACKAGE', 'PACKAGE BODY', 'TABLE') order by object_type";
  const rows = await oracle.jsonQuery(
    query2,
    connection,
    { p_owner: schema, p_object: s.object, ...s.column ? { p_column: s.column } : {} },
    signal
  );
  const table2 = rows[0];
  const ok = s.column ? rows.length === 1 && table2?.table_name === s.object && table2.table_status === "VALID" && (present ? table2.column_state === "PRESENT" && table2.object_name === s.column : table2.column_state === "ABSENT" && table2.object_name == null) : !present ? rows.length === 0 : rows.length > 0 && rows.every(
    (row) => row.object_name === s.object && row.status === "VALID" && (isPackage ? ["PACKAGE", "PACKAGE BODY"].includes(String(row.object_type)) : row.object_type === "TABLE")
  ) && (!isPackage || rows.some((row) => row.object_type === "PACKAGE") && (!requireBody || phase2 === "before" || rows.some((row) => row.object_type === "PACKAGE BODY")));
  if (!ok)
    throw new Fault(
      "MIXED_DEPENDENCY_CHECK_FAILED",
      "Expected " + (present ? "valid" : "absent") + " " + s.object + (s.column ? "." + s.column + " on an existing valid table" : requireBody && phase2 === "after" ? " including its package body" : "") + " " + phase2 + " " + s.file + ". No later operation may run.",
      5,
      "blocked",
      { phase: phase2, file: s.file, object: s.object }
    );
  return { file: s.file, checksum: s.checksum, phase: phase2, object: s.object, observed: hash(canonical(rows)) };
}

// packages/core/src/source-freeze.ts
import path3 from "node:path";
import { constants } from "node:fs";
import { chmod, copyFile, lstat, mkdir as mkdir2, readdir as readdir2 } from "node:fs/promises";
async function freezeSources(ctx, snapshot2, reviewed, effective, signal) {
  const prefix = ctx.config.application.sourceDir + "/";
  const files = Object.fromEntries(
    Object.entries(reviewed).filter(([file]) => !effective || !file.startsWith(prefix))
  );
  const span = openSpan("sourceFreeze", {
    files: Object.keys(files).length + Object.keys(effective?.files ?? {}).length
  });
  let applicationFiles2 = 0, applicationBytes = 0;
  try {
    const cancel2 = () => {
      if (signal.aborted)
        throw new Fault("CANCELLED", "Cancelled before freezing deployment sources.", 6, "cancelled");
    };
    cancel2();
    if (effective) {
      await checkSnapshot(ctx, effective);
      for (const [file, sha2] of Object.entries(effective.files)) files[prefix + file] = sha2;
    }
    const root = await syncPath(ctx, snapshot2);
    await mkdir2(root, { recursive: true, mode: 448 });
    const application = await syncPath(ctx, path3.join(root, prefix));
    if (await exists(application) && (await readdir2(application)).length)
      throw new Fault("SOURCE_DRIFT", "Prepared directory is not empty. Preserve it for inspection.", 5);
    for (const file of Object.keys(files)) {
      cancel2();
      const app = file.startsWith(prefix);
      const relative = app ? file.slice(prefix.length) : file;
      if (file.split("/").some((part) => ["", ".", ".."].includes(part)) || file.includes("\\") || path3.isAbsolute(file) || relative.split("/")[0] === PREVIEW_STATE_DIR)
        throw new Fault("SOURCE_DRIFT", "Invalid path in the frozen inventory.", 5);
      const source3 = await syncPath(ctx, app && effective ? path3.join(effective.directory, relative) : file);
      const destination = await syncPath(ctx, path3.join(root, file));
      const info = await lstat(source3);
      if (!info.isFile()) throw new Fault("SPECIAL_FILE_NOT_ALLOWED", "Only regular files may be frozen.", 5);
      await mkdir2(path3.dirname(destination), { recursive: true, mode: 448 });
      await copyFile(source3, destination, constants.COPYFILE_EXCL);
      await chmod(destination, 384);
      if (app) {
        applicationFiles2++;
        applicationBytes += info.size;
      }
    }
    cancel2();
    if (canonical(await inventory(root)) !== canonical(files))
      throw new Fault("SOURCE_DRIFT", "Frozen inventory differs from the reviewed inputs.", 5);
    cancel2();
    return { applicationFiles: applicationFiles2, applicationBytes };
  } catch (error) {
    span.set({ applicationFiles: applicationFiles2, applicationBytes });
    span.fail(error);
    throw error;
  } finally {
    span.end({ applicationFiles: applicationFiles2, applicationBytes });
  }
}

// packages/core/src/compiler-prewarm.ts
import path4 from "node:path";
var compilerPrewarms = /* @__PURE__ */ new Map();
function prewarmCompiler(project) {
  if (/^(?:0|false|off)$/i.test(process.env.APEXREST_PREWARM ?? "") || compilerPrewarms.has(project)) return;
  compilerPrewarms.set(
    project,
    (async () => {
      try {
        const ctx = await loadProject(project);
        const source3 = await contained(ctx.root, ctx.config.application.sourceDir);
        if (!await exists(path4.join(source3, ".apex/apexlang.json"))) {
          compilerPrewarms.delete(project);
          return;
        }
        await new OracleAdapter().validate(source3);
      } catch {
      }
    })()
  );
}
async function compilerPrewarmed(project) {
  await compilerPrewarms.get(project);
}

// packages/core/src/export-observations.ts
import { hostname as hostname2 } from "node:os";
var exportCohort = () => hash(
  canonical({
    host: hostname2(),
    platform: process.platform,
    arch: process.arch,
    node: process.versions.node.split(".")[0]
  })
);
function median(raw) {
  const values = [...raw].sort((a, b) => a - b), mid = Math.floor(values.length / 2);
  return values.length ? values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2 : 0;
}
var sampleSchema = external_exports.strictObject({
  capturedAt: external_exports.iso.datetime(),
  binding: external_exports.string().length(64),
  host: external_exports.string().length(64),
  operation: external_exports.enum(["page", "full", "shared"]),
  mode: external_exports.enum(["warm", "cold", "unclassified"]),
  transport: external_exports.enum(["direct-cli", "unsupported"]),
  fileCount: external_exports.number().int().positive(),
  durationMs: external_exports.number().nonnegative(),
  verified: external_exports.boolean(),
  status: external_exports.enum(["ok", "failed", "cancelled", "incomplete", "truncated"])
});
var decisionSchema = external_exports.strictObject({
  reason: external_exports.string(),
  old: external_exports.string(),
  current: external_exports.string(),
  at: external_exports.iso.datetime()
});
var policy2 = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  mode: external_exports.enum(["off", "observe", "automatic"]),
  samples: external_exports.array(sampleSchema).max(96),
  decisions: external_exports.array(decisionSchema).max(12),
  previous: exportProfileSchema.optional(),
  admission: external_exports.string().length(64).optional()
});
var exportBinding = (p) => hash(
  canonical({
    targetDigest: p.targetDigest,
    applicationId: String(p.applicationId),
    apexVersion: p.apexVersion,
    compilerVersion: p.compilerVersion
  })
);
var day = 864e5;
var profileHash = (p) => hash(canonical(p));
var isFresh = (time, now, days) => now >= Date.parse(time) && now - Date.parse(time) <= days * day;
function replayExportProfile(profile, samples, now, host = exportCohort()) {
  const cohorts = [];
  const unique = new Map(samples.map((s) => [canonical(s), s]));
  const applicable = [...unique.values()].filter(
    (s) => s.binding === exportBinding(profile) && s.host === host && s.transport === "direct-cli" && s.status === "ok" && s.verified && s.durationMs > 0 && s.operation !== "shared" && (s.operation !== "page" || s.fileCount === 1) && isFresh(s.capturedAt, now, 7) && Date.parse(s.capturedAt) > Date.parse(profile.measuredAt)
  );
  let candidate;
  for (const mode of ["warm", "cold"]) {
    const group2 = (operation) => applicable.filter((s) => s.mode === mode && s.operation === operation).sort((a, b) => a.capturedAt.localeCompare(b.capturedAt) || canonical(a).localeCompare(canonical(b))).slice(-9);
    const page2 = group2("page"), full = group2("full");
    const pageMs = median(page2.map((s) => s.durationMs)), fullMs = median(full.map((s) => s.durationMs));
    const drift = (cost, old) => Math.abs(cost / old - 1) >= 0.3;
    const recommend = page2.length >= 3 && drift(pageMs, profile.pageExportMs) || full.length >= 3 && drift(fullMs, profile.fullExportMs);
    const reason = recommend ? "At least three comparable exports differ from the calibrated median by 30% or more." : "Insufficient comparable drift.";
    cohorts.push({ mode, pageCount: page2.length, fullCount: full.length, pageMs, fullMs, recommend, reason });
    const crossover = (one, all) => Math.floor(all / one) + 1;
    const tight = (list, center) => median(list.map((s) => Math.abs(s.durationMs - center))) / center <= 0.2;
    if (!candidate && recommend && page2.length >= 5 && full.length >= 5 && tight(page2, pageMs) && tight(full, fullMs) && crossover(pageMs, fullMs) !== crossover(profile.pageExportMs, profile.fullExportMs) && isFresh(profile.measuredAt, now, PROFILE_MAX_AGE_DAYS)) {
      const measuredAt = [page2.at(-1).capturedAt, full.at(-1).capturedAt].sort()[0];
      candidate = exportProfileSchema.parse({
        ...profile,
        measuredAt,
        pageExportMs: pageMs,
        fullExportMs: fullMs,
        source: "profile-replay-v1-" + mode + "-" + hash(canonical([page2, full])).slice(0, 16)
      });
    }
  }
  return {
    attempts: samples.length,
    comparable: applicable.filter((s) => s.mode !== "unclassified").length,
    cohorts,
    recommendation: cohorts.some((c) => c.recommend) ? "recalibrate" : "retain",
    candidate
  };
}
var store2 = async (ctx, digest6) => {
  const file = await syncPath(ctx, profileFile(digest6));
  const local = await syncPath(ctx, profileFile(digest6) + ".observations");
  const read = async () => await exists(local) ? policy2.parse(await readJson(local)) : { schemaVersion: 1, mode: "off", samples: [], decisions: [] };
  return { file, local, read };
};
async function publish(file, local, state, previous, profile, reason) {
  const record = {
    at: (/* @__PURE__ */ new Date()).toISOString(),
    reason,
    old: profileHash(previous),
    current: profileHash(profile)
  };
  await writeJson(local, { ...state, previous, decisions: [...state.decisions, record].slice(-12) });
  await writeJson(file, profile);
}
async function exportProfilePolicy(ctx, input) {
  const digest6 = targetDigest(environment(ctx, input.env)), { file, local, read } = await store2(ctx, digest6);
  return withLock(file + ".lock", async () => {
    const state = await read(), found = await readExportProfile(ctx, digest6);
    if (input.action === "disable") {
      state.mode = "off";
      await writeJson(local, state);
    }
    if (found.status !== "found" || found.profile.targetDigest !== digest6 || String(found.profile.applicationId) !== String(environment(ctx, input.env).applicationId)) {
      if (["disable", "status"].includes(input.action))
        return { mode: state.mode, profile: found.status, attempts: state.samples.length };
      throw new Fault("EXPORT_PROFILE_REQUIRED", "Calibrate this target first.", 5);
    }
    const current = found.profile;
    const replay = replayExportProfile(current, state.samples, Date.now());
    if (input.action === "observe") {
      if (!input.admissionFile)
        throw new Fault(
          "EXPORT_DRIFT_EVIDENCE_REQUIRED",
          "Supply a project-local sample of verified normal export observations for the active profile.",
          2
        );
      const proof2 = external_exports.strictObject({ profileDigest: external_exports.string().length(64), samples: external_exports.array(sampleSchema).min(3).max(96) }).parse(await readJson(await syncPath(ctx, input.admissionFile)));
      if (proof2.profileDigest !== profileHash(current) || replayExportProfile(current, proof2.samples, Date.now()).recommendation !== "recalibrate")
        throw new Fault(
          "EXPORT_DRIFT_EVIDENCE_REQUIRED",
          "Normal export observations do not establish drift for this profile.",
          5
        );
      state.mode = "observe";
      state.admission = hash(canonical(proof2));
      state.samples = proof2.samples;
      await writeJson(local, state);
    } else if (input.action === "automatic") {
      if (!state.admission || !replay.candidate)
        throw new Fault(
          "EXPORT_REPLAY_INSUFFICIENT",
          "Both strategies need compatible fresh measurements and material crossover drift.",
          5
        );
      state.mode = "automatic";
      await publish(
        file,
        local,
        state,
        current,
        replay.candidate,
        "Replayed stable cost drift under the explicit automatic policy."
      );
    } else if (input.action === "rollback") {
      if (!state.previous || state.decisions.at(-1)?.current !== profileHash(current) || state.decisions.at(-1)?.old !== profileHash(state.previous) || exportBinding(state.previous) !== exportBinding(current))
        throw new Fault("EXPORT_ROLLBACK_UNAVAILABLE", "No verified predecessor for this profile.", 5);
      state.mode = "off";
      await publish(
        file,
        local,
        state,
        current,
        state.previous,
        "Operator reverted the last measured profile and disabled collection."
      );
    }
    const updated = await read();
    const active2 = exportProfileSchema.parse(await readJson(file));
    return {
      mode: updated.mode,
      profile: active2,
      profileDigest: profileHash(active2),
      binding: exportBinding(active2),
      host: exportCohort(),
      ...replayExportProfile(active2, updated.samples, Date.now()),
      decisions: updated.decisions
    };
  });
}
async function observeExport(ctx, identity2, selection, scope2, run) {
  const data = await store2(ctx, identity2.targetDigest).catch(() => void 0);
  if (!data || !selection.length || !await exists(data.local).catch(() => false)) return run();
  const current = await data.read().catch(() => void 0);
  if (!current || current.mode === "off" || !current.admission) return run();
  const cursor = sqlclTimings().length, t0 = performance.now();
  let status = "incomplete", verified = false;
  try {
    const output = await run();
    verified = selection.every((name4) => !!output.files[name4]) && Object.keys(output.files).length === selection.length && hash(canonical(output.files)) === output.digest;
    status = verified ? "ok" : "incomplete";
    return output;
  } catch (error) {
    status = error instanceof Fault && error.status === "cancelled" ? "cancelled" : error instanceof Fault && error.code === "OUTPUT_LIMIT" ? "truncated" : "failed";
    throw error;
  } finally {
    const durationMs = performance.now() - t0;
    const timings = sqlclTimings().slice(cursor).filter((t) => t.label === "export" && !t.mutation);
    const one = timings.length === 1 ? timings[0] : void 0;
    const sample = {
      binding: exportBinding(identity2),
      host: exportCohort(),
      capturedAt: (/* @__PURE__ */ new Date()).toISOString(),
      operation: selection.some((f) => !scopedExportFile(f)) ? "shared" : scope2 === "full" ? "full" : "page",
      fileCount: selection.length,
      transport: one ? "direct-cli" : "unsupported",
      mode: one ? one.reused ? "warm" : "cold" : "unclassified",
      durationMs,
      status,
      verified
    };
    await withLock(data.file + ".lock", async () => {
      const state = await data.read();
      if (state.mode === "off" || !state.admission || state.admission !== current.admission) return;
      state.samples = [...state.samples.filter((s) => isFresh(s.capturedAt, Date.now(), 30)), sample].slice(
        -96
      );
      const found = await readExportProfile(ctx, identity2.targetDigest);
      if (state.mode === "automatic" && found.status === "found" && exportBinding(found.profile) === sample.binding) {
        const decision = replayExportProfile(found.profile, state.samples, Date.now());
        if (decision.candidate)
          return publish(
            data.file,
            data.local,
            state,
            found.profile,
            decision.candidate,
            "Independent fresh medians changed the crossover under policy v1."
          );
      }
      await writeJson(data.local, state);
    }).catch(() => {
    });
  }
}

// packages/core/src/deploy.ts
import path10 from "node:path";
import { readFile as readFile12, mkdir as mkdir8, cp as cp3, readdir as readdir6, rename, rm as rm4, rmdir } from "node:fs/promises";
import { randomUUID as randomUUID6 } from "node:crypto";

// packages/core/src/source-journal.ts
import { randomUUID as randomUUID4 } from "node:crypto";

// packages/core/src/scaffold-spec.ts
var text = external_exports.string().trim().min(1).max(240).regex(/^[^\x00-\x1f\x7f]+$/);
var id = external_exports.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,127}$/);
var item = external_exports.string().regex(/^P\d+_[A-Z][A-Z0-9_]{0,100}$/);
var column = external_exports.string().regex(/^[A-Z][A-Z0-9_$#]{0,127}$/);
var literal = external_exports.string().max(4e3).regex(/^[^\x00-\x1f\x7f]*$/);
var code = external_exports.string().trim().min(1).max(64e3).refine(
  (v) => !v.includes("```") && !/[\x00\r]/.test(v),
  "Code cannot contain APEXlang fence delimiters or control characters"
);
var sql = code.refine((v) => /^(select|with)\b/i.test(v), "Supply a SELECT query");
var scaffoldTarget = external_exports.strictObject({
  page: external_exports.number().int().min(1).max(9999),
  items: external_exports.record(item, literal).optional(),
  clearCache: external_exports.array(external_exports.number().int().min(1).max(9999)).max(30).optional()
});
var condition = external_exports.discriminatedUnion("type", [
  external_exports.strictObject({ type: external_exports.enum(["always", "never", "userIsAuthenticated", "userIsPublicUser"]) }),
  external_exports.strictObject({ type: external_exports.enum(["itemIsNull", "itemIsNotNull"]), item }),
  external_exports.strictObject({ type: external_exports.enum(["item=value", "item!=value"]), item, value: literal }),
  external_exports.strictObject({ type: external_exports.enum(["request=Value", "request!=Value"]), value: literal }),
  external_exports.strictObject({ type: external_exports.literal("expression"), plsqlExpression: code })
]);
var guards = {
  condition: condition.optional(),
  authorizationScheme: id.optional(),
  buildOption: id.optional()
};
var query = { sql, itemsToSubmit: external_exports.array(item).max(100).optional() };
var region = { id: id.optional(), name: text, ...guards };
var reportColumn = external_exports.strictObject({
  name: column,
  heading: text,
  dataType: external_exports.enum(["varchar2", "number", "date", "timestamp"]),
  formatMask: text.optional(),
  link: scaffoldTarget.optional(),
  linkText: literal.optional()
});
var table = column;
var edit = external_exports.strictObject({
  operations: external_exports.array(external_exports.enum(["add", "update", "delete"])).min(1).max(3),
  rowVersionColumn: column.optional(),
  authorizationScheme: id.optional(),
  keyColumns: external_exports.array(column).min(2).max(8).optional()
});
var gridColumn = external_exports.strictObject({
  name: column,
  heading: text.optional(),
  dataType: external_exports.enum(["varchar2", "number", "date", "timestamp"]),
  primaryKey: external_exports.boolean().optional(),
  hidden: external_exports.boolean().optional(),
  queryOnly: external_exports.boolean().optional(),
  editor: external_exports.enum(["numberField", "textField", "datePicker", "displayOnly"]).optional(),
  required: external_exports.boolean().optional(),
  maxLength: external_exports.number().int().positive().max(32767).optional(),
  /** Detail grids: the master grid column this column joins to. */
  masterColumn: column.optional()
});
var reportExtras = { refreshOnDialogClose: external_exports.boolean().optional() };
var regions = external_exports.discriminatedUnion("type", [
  external_exports.strictObject({
    ...region,
    ...query,
    type: external_exports.enum(["interactiveReport", "classicReport"]),
    columns: external_exports.array(reportColumn).min(1).max(100),
    emptyMessage: text.optional(),
    link: scaffoldTarget.optional(),
    ...reportExtras
  }),
  external_exports.strictObject({
    ...region,
    ...query,
    type: external_exports.literal("cards"),
    titleColumn: column,
    bodyColumn: column,
    keyColumn: column.optional(),
    link: scaffoldTarget.optional(),
    ...reportExtras
  }),
  external_exports.strictObject({
    ...region,
    ...query,
    type: external_exports.literal("barChart"),
    labelColumn: column,
    valueColumn: column,
    xTitle: text,
    yTitle: text
  }),
  external_exports.strictObject({
    ...region,
    type: external_exports.literal("chart"),
    chartType: external_exports.enum(["bar", "line", "pie", "donut"]),
    series: external_exports.array(
      external_exports.strictObject({
        ...query,
        id: id.optional(),
        name: text,
        labelColumn: column,
        valueColumn: column,
        link: scaffoldTarget.optional()
      })
    ).min(1).max(12),
    xTitle: text.optional(),
    yTitle: text.optional()
  }),
  external_exports.strictObject({
    ...region,
    ...query,
    type: external_exports.literal("calendar"),
    displayColumn: column,
    startDateColumn: column,
    endDateColumn: column.optional(),
    keyColumn: column.optional(),
    showTime: external_exports.boolean().optional(),
    refreshOnDialogClose: external_exports.boolean().optional(),
    initialDate: external_exports.iso.date().optional(),
    link: scaffoldTarget.optional()
  }),
  external_exports.strictObject({
    ...region,
    type: external_exports.literal("form"),
    sql: sql.optional(),
    itemsToSubmit: external_exports.array(item).max(100).optional(),
    table: table.optional(),
    edit: edit.optional()
  }),
  external_exports.strictObject({
    ...region,
    type: external_exports.literal("interactiveGrid"),
    savedReportMappingIdentifier: external_exports.string().regex(/^[1-9]\d{0,37}$/u).optional(),
    table,
    columns: external_exports.array(gridColumn).min(1).max(100),
    edit: edit.optional(),
    /** Detail grid of a master-detail page: the master grid region on the same page. */
    master: id.optional()
  }),
  external_exports.strictObject({
    ...region,
    type: external_exports.literal("facetedSearch"),
    filteredRegion: id,
    facets: external_exports.array(
      external_exports.strictObject({
        item,
        type: external_exports.enum(["search", "checkboxGroup", "radioGroup"]),
        label: text,
        columns: external_exports.array(column).min(1).max(20)
      })
    ).min(1).max(20)
  }),
  external_exports.strictObject({
    ...region,
    type: external_exports.literal("map"),
    selectionItem: item,
    layers: external_exports.array(
      external_exports.strictObject({
        id,
        name: text,
        sql,
        authorizationScheme: id.optional(),
        keyColumn: column,
        titleColumn: column,
        popup: external_exports.array(column).max(4),
        geometry: external_exports.discriminatedUnion("kind", [
          external_exports.strictObject({
            kind: external_exports.literal("coordinates"),
            latitude: column,
            longitude: column,
            srid: external_exports.literal(4326)
          }),
          external_exports.strictObject({
            kind: external_exports.literal("spatial"),
            field: column,
            srid: external_exports.literal(4326),
            shape: external_exports.enum(["point", "polygon"])
          })
        ])
      })
    ).min(1).max(6)
  }),
  external_exports.strictObject({ ...region, type: external_exports.literal("staticContent"), html: code.optional() })
]);
var processFields = {
  id,
  plsql: code,
  point: external_exports.enum(["beforeHeader", "afterSubmit", "processing", "ajaxCallback"]).optional(),
  sequence: external_exports.number().int().min(1).max(9999).optional(),
  ...guards,
  successMessage: text.optional()
};
var pageProcess = external_exports.strictObject({ ...processFields, button: id.optional() });
var scaffoldSchema = external_exports.strictObject({
  applicationName: text.optional(),
  applicationProcesses: external_exports.array(external_exports.strictObject(processFields).omit({ successMessage: true })).max(100).optional(),
  pages: external_exports.array(
    external_exports.strictObject({
      id: external_exports.number().int().min(1).max(9998),
      name: text,
      alias: id.optional(),
      /** modalDialog pages leave the navigation menu unless navigation is true. */
      mode: external_exports.enum(["normal", "modalDialog"]).optional(),
      navigation: external_exports.boolean().optional(),
      navigationParent: id.optional(),
      ...guards,
      regions: external_exports.array(regions).min(1).max(30),
      items: external_exports.array(
        external_exports.strictObject({
          name: item,
          type: external_exports.enum([
            "selectList",
            "datePicker",
            "numberField",
            "textField",
            "textarea",
            "hidden",
            "displayOnly"
          ]),
          region: id,
          label: text.optional(),
          showTime: external_exports.boolean().optional(),
          maxLength: external_exports.number().int().positive().max(32767).optional(),
          required: external_exports.boolean().optional(),
          defaultValue: literal.optional(),
          formatMask: text.optional(),
          sourceColumn: column.optional(),
          dataType: external_exports.enum(["varchar2", "number", "date", "timestamp"]).optional(),
          primaryKey: external_exports.boolean().optional(),
          lov: external_exports.union([
            external_exports.array(external_exports.strictObject({ label: text, value: literal })).min(1).max(100),
            external_exports.strictObject({ sql }),
            external_exports.strictObject({
              shared: text,
              returnType: external_exports.enum(["number", "varchar2"]).optional(),
              digest: external_exports.string().regex(/^[0-9a-f]{64}$/u).optional(),
              nullable: external_exports.boolean().optional(),
              nullDisplay: text.optional(),
              displayExtraValues: external_exports.boolean().optional()
            })
          ]).optional(),
          ...guards
        })
      ).max(100).optional(),
      buttons: external_exports.array(
        external_exports.strictObject({
          id,
          label: text,
          region: id,
          action: external_exports.enum(["submitPage", "redirectToPage"]).optional(),
          target: scaffoldTarget.optional(),
          confirmation: external_exports.strictObject({
            message: text,
            style: external_exports.enum(["information", "warning", "danger"]).optional()
          }).optional(),
          ...guards
        })
      ).max(100).optional(),
      processes: external_exports.array(pageProcess).max(100).optional(),
      validations: external_exports.array(
        external_exports.strictObject({
          id,
          plsql: code,
          errorMessage: text,
          item: item.optional(),
          button: id.optional(),
          ...guards
        })
      ).max(100).optional(),
      branches: external_exports.array(external_exports.strictObject({ id, target: scaffoldTarget, button: id.optional(), ...guards })).max(100).optional(),
      refreshes: external_exports.array(
        external_exports.strictObject({ items: external_exports.array(item).min(1).max(100), regions: external_exports.array(id).min(1).max(30) })
      ).max(30).optional()
    })
  ).min(1).max(30)
});
var fullPage = scaffoldSchema.shape.pages.element;
var fragmentSchema = external_exports.strictObject({
  regions: external_exports.array(regions).max(30).default([]),
  items: fullPage.shape.items,
  refreshes: fullPage.shape.refreshes
}).refine(
  (value) => value.regions.length || value.items?.length || value.refreshes?.length,
  "An insert needs at least one component."
).refine(
  (v) => !v.regions.some((r) => r.type === "map"),
  "Create an entire map page with its selection event and reports."
);

// packages/core/src/composer/journal-writes.ts
import path5 from "node:path";
import { readFile as readFile4, mkdir as mkdir3, rm } from "node:fs/promises";
var journalEntry = external_exports.strictObject({
  path: relativePath,
  before: external_exports.string().nullable(),
  after: external_exports.string().nullable(),
  preimage: external_exports.string().nullable(),
  content: external_exports.string().nullable()
});
async function bytes(ctx, relative) {
  const file = await safePath(ctx.root, relative);
  return await exists(file) ? await readFile4(file) : null;
}
async function currentHash(ctx, file) {
  const current = await bytes(ctx, file);
  return current === null ? null : hash(current);
}
async function durable(ctx, relative, content, precondition) {
  await assertSourceLease(ctx);
  const file = await safePath(ctx.root, relative);
  if (content !== null) return atomicWrite(file, content, precondition);
  await mkdir3(path5.dirname(file), { recursive: true, mode: 448 });
  await precondition?.();
  await assertSourceLease(ctx);
  await rm(file, { force: true });
  await syncDirectory(path5.dirname(file));
}
async function prepareEntry(ctx, entry2, code2 = "SOURCE_DRIFT") {
  const preimage = await bytes(ctx, entry2.path);
  if ((preimage ? hash(preimage) : null) !== entry2.before || preimage && !Buffer.from(preimage.toString("utf8")).equals(preimage) || (entry2.content === null ? null : hash(entry2.content)) !== entry2.after)
    throw new Fault(
      code2,
      "Expected exact UTF-8 preimages before journal preparation: " + entry2.path,
      5,
      "conflict"
    );
  return { ...entry2, preimage: preimage?.toString("utf8") ?? null };
}
async function writeEntry(ctx, entry2, action, options, recheck) {
  const restore = action === "restore", recovery = action !== "write", code2 = recovery ? "RECOVERY_CONFLICT" : "RECOVERY_REQUIRED";
  if (options.signal?.aborted)
    throw new Fault("RECOVERY_REQUIRED", "Interrupted source commit. Preserve the journal.", 6, "cancelled");
  await assertSourceLease(ctx);
  const actual = await currentHash(ctx, entry2.path), expected = restore ? entry2.before : entry2.after, content = restore ? entry2.preimage : entry2.content;
  if (actual !== entry2.before && (!recovery || actual !== entry2.after))
    throw new Fault(code2, "Unknown preimage prevents writing " + entry2.path, 5);
  if ((content === null ? null : hash(content)) !== expected)
    throw new Fault("JOURNAL_CORRUPT", "Journal bytes differ from their digest.", 5);
  if (recovery && actual === expected) return expected;
  await options.boundary?.(recovery ? "before-recovery-write" : "before-write", entry2.path);
  const verify = async () => {
    if (options.signal?.aborted)
      throw new Fault("RECOVERY_REQUIRED", "Cancelled before replacement.", 6, "cancelled");
    await assertSourceLease(ctx);
    if (await currentHash(ctx, entry2.path) !== actual)
      throw new Fault(code2, "Concurrent edit before writing " + entry2.path, 5);
  };
  await recheck?.();
  await verify();
  await durable(ctx, entry2.path, content, verify);
  await options.boundary?.(recovery ? "after-recovery-write" : "after-write", entry2.path);
  await assertSourceLease(ctx);
  if (await currentHash(ctx, entry2.path) !== expected)
    throw new Fault(code2, "Postimage differs after writing " + entry2.path, 5);
  return expected;
}

// packages/core/src/change-manifest.ts
import { randomUUID as randomUUID3 } from "node:crypto";

// packages/core/src/artifacts.ts
import path6 from "node:path";
import { randomUUID as randomUUID2 } from "node:crypto";
import { readFile as readFile5, readdir as readdir3, rm as rm2, mkdir as mkdir4 } from "node:fs/promises";
var ArtifactService = class {
  constructor(ctx) {
    this.ctx = ctx;
  }
  ctx;
  async save(content, kind) {
    return this.persist(redact(content), kind, "text");
  }
  async saveJson(value, kind) {
    return this.persist(JSON.stringify(sanitized(value)), kind, "json");
  }
  /** Only a project-bound managed result with matching registered bytes can stand in for a plan. */
  async loadVerifiedJson(id2, kind) {
    parse(external_exports.uuid(), id2);
    const directory = await this.resultDirectory();
    if (!directory || !await exists(directory))
      throw new Fault("ARTIFACT_NOT_FOUND", "Unregistered result.", 2);
    const metadata = await readJson(await contained(directory, id2 + ".json"));
    if (metadata.id !== id2 || metadata.kind !== kind || metadata.format !== "json" || !(Date.parse(metadata.expiresAt) >= Date.now()))
      throw new Fault("ARTIFACT_CHANGED", "Result type, identity or retention differs.", 5);
    const content = await readFile5(await contained(directory, id2 + ".txt"), "utf8");
    if (hash(content) !== metadata.sha256)
      throw new Fault("ARTIFACT_CHANGED", "Registered result bytes have changed.", 5);
    return JSON.parse(content);
  }
  async verifyJson(id2, kind, expected) {
    if (canonical(await this.loadVerifiedJson(id2, kind)) !== canonical(sanitized(expected)))
      throw new Fault("ARTIFACT_CHANGED", "Result bytes differ from the frozen plan.", 5);
  }
  async resultDirectory(create = false) {
    const home = managedHome();
    if (create) await mkdir4(home, { recursive: true, mode: 448 });
    if (!await exists(home)) return null;
    return contained(home, path6.join("results", hash(this.ctx.root)));
  }
  async persist(content, kind, format) {
    const id2 = randomUUID2(), directory = format === "json" ? await this.resultDirectory(true) : await contained(this.ctx.root, this.ctx.config.artifacts.directory);
    await atomicWrite(path6.join(directory, id2 + ".txt"), content);
    await writeJson(path6.join(directory, id2 + ".json"), {
      id: id2,
      kind,
      sha256: hash(content),
      format,
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      expiresAt: new Date(Date.now() + this.ctx.config.artifacts.retentionDays * 864e5).toISOString(),
      classification: "private-sanitized-text"
    });
    return id2;
  }
  async read(id2, offset = 0, limit2 = 4096) {
    parse(external_exports.uuid(), id2);
    parse(external_exports.number().int().min(0).max(1e7), offset);
    parse(external_exports.number().int().min(1).max(16384), limit2);
    const results = await this.resultDirectory();
    const directory = results && await exists(path6.join(results, id2 + ".json")) ? results : await contained(this.ctx.root, this.ctx.config.artifacts.directory);
    const metadataFile = await contained(directory, id2 + ".json");
    if (!await exists(metadataFile))
      throw new Fault(
        "ARTIFACT_NOT_FOUND",
        `No registered artifact ${id2} exists in this project.`,
        2,
        "not_found"
      );
    const metadata = await readJson(metadataFile);
    if (Date.parse(metadata.expiresAt) < Date.now())
      throw new Fault("ARTIFACT_EXPIRED", "Artifact retention has expired.", 3);
    if (/auth|wallet|credential/i.test(metadata.kind))
      throw new Fault(
        "PRIVATE_ARTIFACT_DENIED",
        "Authentication and credential artifacts cannot be read through tools.",
        4
      );
    const content = await readFile5(await contained(directory, id2 + ".txt"), "utf8");
    if (hash(content) !== metadata.sha256)
      throw new Fault("ARTIFACT_CHANGED", "Artifact integrity check failed.", 5);
    return artifactPage(content, metadata.format ?? "text", id2, offset, limit2);
  }
  // `results` limits pruning to the managed MCP result archive, so automatic
  // cleanup never scans a project-configured directory.
  async prune(scope2 = "all") {
    const directories = [
      ...scope2 === "all" ? [await contained(this.ctx.root, this.ctx.config.artifacts.directory)] : [],
      await this.resultDirectory()
    ];
    let removed = 0;
    for (const directory of directories) {
      if (!directory || !await exists(directory)) continue;
      const relative = path6.relative(this.ctx.root, directory).split(path6.sep).join("/");
      if ([".apexrest/sync", ".apexrest/backups", ".apexrest/deployments", ".apexrest/plans"].some(
        (root) => relative === root || relative.startsWith(root + "/")
      ))
        continue;
      for (const file of await readdir3(directory))
        if (/^[a-f0-9-]{36}\.json$/.test(file)) {
          const metadata = await readJson(path6.join(directory, file)).catch(() => null);
          if (typeof metadata?.expiresAt === "string" && Date.parse(metadata.expiresAt) < Date.now()) {
            await rm2(path6.join(directory, file));
            await rm2(path6.join(directory, file.replace(".json", ".txt")), { force: true });
            removed++;
          }
        }
    }
    return { removed };
  }
};

// packages/core/src/change-manifest.ts
async function changeManifest(ctx, change, options = {}) {
  const { changedFiles: changedFiles2, addedFiles, removedFiles: deletedFiles } = change;
  const paths = [...changedFiles2, ...addedFiles, ...deletedFiles];
  const reasons = [];
  if (options.planned) reasons.push("planned-only");
  if (change.previousRevision === null) reasons.push("missing-baseline");
  if (change.affectedPages === "unknown") reasons.push("shared-global-or-unresolved");
  if (deletedFiles.length) reasons.push("removed-source");
  if (!paths.length) reasons.push("empty-change");
  const pages = change.affectedPages === "unknown" ? options.consumers ?? [] : change.affectedPages;
  if (!pages.length && !reasons.length) reasons.push("no-page-identity");
  const detail = {
    changedFiles: changedFiles2,
    addedFiles,
    deletedFiles,
    affectedPages: pages,
    ...options.before && options.after ? {
      observed: Object.fromEntries(
        paths.map((file) => [
          file,
          { before: options.before[file] ?? null, after: options.after[file] ?? null }
        ])
      )
    } : {}
  };
  const manifest = {
    version: 1,
    operationId: options.operationId ?? correlationId() ?? randomUUID3(),
    status: options.planned ? "planned" : "written",
    revisionKind: options.planned ? "partial" : options.application ? "application" : "project",
    revision: options.planned ? null : change.revision,
    previousRevision: options.planned ? null : change.previousRevision,
    scopeCompleteness: reasons.length ? "full-check-required" : "page-only",
    reasons,
    count: paths.length,
    ...detail
  };
  if (paths.length <= 20 && pages.length <= 20 && Buffer.byteLength(JSON.stringify(detail)) <= 4096)
    return manifest;
  const artifactId = await new ArtifactService(ctx).saveJson(manifest, "change-manifest").catch(() => void 0);
  const { observed: _observed, ...base } = manifest;
  return {
    ...base,
    changedFiles: [],
    addedFiles: [],
    deletedFiles: [],
    affectedPages: [],
    ...artifactId ? { artifactId } : {},
    scopeCompleteness: "full-check-required",
    reasons: [...reasons, artifactId ? "read-full-artifact" : "manifest-artifact-unavailable"]
  };
}
async function applicationManifest(ctx, before, after, operationId, planned = false) {
  const prefix = ctx.config.application.sourceDir;
  const asProject = (files) => Object.fromEntries(Object.entries(files).map(([file, sha2]) => [prefix + "/" + file, sha2]));
  const previous = asProject(before), next2 = asProject(after);
  const change = sourceChange(previous, next2, prefix);
  return changeManifest(
    ctx,
    { ...change, revision: revisionOf(after), previousRevision: revisionOf(before) },
    { application: true, planned, before: previous, after: next2, ...operationId ? { operationId } : {} }
  );
}
function previewPages(manifest, currentRevision) {
  if (manifest.status !== "written" || manifest.revisionKind === "partial" || manifest.scopeCompleteness !== "page-only" || manifest.revision !== currentRevision || !manifest.affectedPages.length || manifest.deletedFiles.length || manifest.artifactId)
    return void 0;
  return manifest.affectedPages;
}

// packages/core/src/source-journal.ts
var sha = external_exports.string().regex(/^[a-f0-9]{64}$/u);
var reads = external_exports.record(relativePath, sha.nullable());
var origin = external_exports.enum(["changeSet", "module", "repair", "workers", "scaffold"]);
var shape = external_exports.strictObject({
  version: external_exports.literal(1),
  kind: origin,
  project: external_exports.string(),
  root: sha,
  configuration: sha,
  profile: external_exports.string(),
  source: external_exports.record(relativePath, sha),
  readSet: reads,
  records: external_exports.array(journalEntry).max(256),
  details: external_exports.record(external_exports.string(), external_exports.unknown()),
  emission: scaffoldSchema.optional()
});
var active = ".apexrest/authoring/journal.json";
var frozen = (digest6) => ".apexrest/authoring/plans/" + sha.parse(digest6) + ".json";
var log = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  id: external_exports.uuid(),
  phase: external_exports.enum(["prepared", "writing", "completed", "recovery-required"]),
  planDigest: sha,
  action: external_exports.enum(["write", "resume", "restore"]),
  records: external_exports.array(journalEntry).max(256),
  completed: external_exports.array(relativePath),
  observed: reads,
  revision: sha.nullable()
});
var digest4 = (a) => hash(canonical(a));
var pathFor = (ctx, file) => ctx.config.application.sourceDir + "/" + file;
function assertScope(ctx, plan) {
  if (plan.project !== ctx.config.projectId || plan.root !== hash(ctx.root) || plan.configuration !== digest4(ctx.config))
    throw new Fault("SOURCE_DRIFT", "Plan belongs to another project configuration.", 5, "conflict");
  const paths = /* @__PURE__ */ new Set();
  for (const entry2 of plan.records) {
    const file = entry2.path, within = file.startsWith(pathFor(ctx, "")), app = within ? file.slice(pathFor(ctx, "").length) : "";
    const module = ["module", "scaffold", "workers"].includes(plan.kind);
    const local = module && (file === ".apexrest/scaffold.json" || /^\.apexrest\/modules\/[a-z][a-z0-9-]{0,62}\.json$/u.test(file));
    const allowed = within && app.endsWith(".apx") && (module || /^pages\/[^/]+\.apx$/u.test(app) || /^shared-components\/lovs\/[^/]+\.apx$/u.test(app));
    if (!local && !allowed || file.includes("\\") || file.split("/").some((s) => ["", ".", "..", ".apex", ".apex-local"].includes(s)) || paths.has(file) || entry2.before !== (entry2.preimage === null ? null : hash(entry2.preimage)) || entry2.after !== (entry2.content === null ? null : hash(entry2.content)) || entry2.before !== plan.readSet[file] || within && (plan.source[app] ?? null) !== entry2.before)
      throw new Fault("AUTHOR_SCOPE_INVALID", "Invalid planned identity or bytes: " + file, 5);
    paths.add(file);
  }
}
async function planWrites(ctx, options) {
  assertReadable(ctx.root);
  const { kind, profile, source: source3, details } = options;
  const readSet = { ...options.readSet };
  const records = [];
  for (const file of Object.keys(options.writes).sort(
    (a, b) => Number(a.startsWith(".apexrest/")) - Number(b.startsWith(".apexrest/")) || a.localeCompare(b)
  )) {
    const content = options.writes[file], after = content === null ? null : hash(content);
    const before = file.startsWith(pathFor(ctx, "")) ? source3[file.slice(pathFor(ctx, "").length)] ?? null : readSet[file];
    if (before === void 0 || Object.hasOwn(readSet, file) && before !== readSet[file])
      throw new Fault("SOURCE_DRIFT", "Missing or inconsistent preimage for " + file, 5);
    readSet[file] = before;
    if (before !== after) records.push(await prepareEntry(ctx, { path: file, before, after, content }));
  }
  const plan = shape.parse(
    JSON.parse(
      JSON.stringify({
        version: 1,
        kind,
        profile,
        source: source3,
        project: ctx.config.projectId,
        root: hash(ctx.root),
        configuration: digest4(ctx.config),
        readSet,
        records,
        details,
        ...options.emission ? { emission: options.emission } : {}
      })
    )
  );
  assertScope(ctx, plan);
  if (Buffer.byteLength(JSON.stringify(plan)) > 16 * 1024 * 1024)
    throw new Fault(
      "AUTHOR_PLAN_LIMIT",
      "Split the operation into smaller independently reviewable changes.",
      2
    );
  await inspect(ctx, plan, "before");
  assertReadable(ctx.root);
  return plan;
}
function projected(ctx, plan) {
  const next2 = { ...plan.source };
  for (const entry2 of plan.records) {
    if (!entry2.path.startsWith(pathFor(ctx, ""))) continue;
    const file = entry2.path.slice(pathFor(ctx, "").length);
    if (entry2.after === null) delete next2[file];
    else next2[file] = entry2.after;
  }
  return next2;
}
async function freezeWrites(ctx, plan) {
  assertScope(ctx, plan);
  const planDigest3 = digest4(plan), planFile = frozen(planDigest3);
  const file = await safePath(ctx.root, planFile);
  await publishOnce(file, JSON.stringify(plan, null, 2) + "\n");
  const stored = await bytes(ctx, planFile);
  try {
    if (!stored || digest4(JSON.parse(stored.toString("utf8"))) !== planDigest3) throw Error("Different plan");
  } catch {
    throw new Fault("PLAN_TAMPERED", "Stored authoring plan changed.", 5);
  }
  const diff = plan.records.map(({ path: path11, before, after, preimage, content }) => ({
    file: path11,
    before,
    after,
    removed: preimage,
    added: content
  }));
  const manifest = await applicationManifest(ctx, plan.source, projected(ctx, plan), planDigest3, true);
  return {
    kind: plan.kind,
    planFile,
    planDigest: planDigest3,
    profile: plan.profile,
    sourceRevision: revisionOf(plan.source),
    plannedRevision: revisionOf(projected(ctx, plan)),
    manifest: { ...manifest, readSet: plan.readSet },
    noOp: !plan.records.length,
    writeSet: plan.records.map(({ path: path11, before, after }) => ({ path: path11, before, after })),
    details: plan.details,
    diff
  };
}
async function readAuthorPlan(ctx, expected) {
  const raw = await bytes(ctx, frozen(expected));
  if (!raw) throw new Fault("PLAN_NOT_FOUND", "Review and freeze the authoring plan first.", 5);
  let plan;
  try {
    plan = shape.parse(JSON.parse(raw.toString("utf8")));
  } catch {
    throw new Fault("PLAN_TAMPERED", "Invalid frozen authoring plan.", 5);
  }
  if (digest4(plan) !== expected)
    throw new Fault("PLAN_TAMPERED", "Frozen authoring bytes differ from the reviewed digest.", 5);
  assertScope(ctx, plan);
  return plan;
}
async function inspect(ctx, plan, expect) {
  const current = await inventory(await safePath(ctx.root, ctx.config.application.sourceDir));
  const expected = { ...plan.source }, observed = {}, entries = new Map(plan.records.map((e) => [e.path, e]));
  for (const [file, before] of Object.entries(plan.readSet)) {
    const entry2 = entries.get(file);
    const relative = file.startsWith(pathFor(ctx, "")) ? file.slice(pathFor(ctx, "").length) : "";
    const actual = relative && Object.hasOwn(current, relative) ? current[relative] : await currentHash(ctx, file);
    if (!entry2 ? actual !== before : expect === "either" ? actual !== before && actual !== entry2.after : actual !== entry2[expect])
      throw new Fault(
        expect === "before" ? "SOURCE_DRIFT" : "RECOVERY_CONFLICT",
        "Changed or unknown bytes at " + file,
        5,
        "conflict",
        { file }
      );
    if (entry2) {
      observed[file] = actual;
      if (file.startsWith(pathFor(ctx, ""))) {
        const relative2 = file.slice(pathFor(ctx, "").length);
        if (actual === null) delete expected[relative2];
        else expected[relative2] = actual;
      }
    }
  }
  if (digest4(current) !== digest4(expected))
    throw new Fault(
      expect === "before" ? "SOURCE_DRIFT" : "RECOVERY_CONFLICT",
      "Application inventory differs from the frozen source snapshot.",
      5,
      "conflict"
    );
  return { observed, revision: revisionOf(current) };
}
async function existing(ctx) {
  const raw = await bytes(ctx, active);
  if (!raw) return null;
  try {
    const record = log.parse(JSON.parse(raw.toString("utf8")));
    const names = new Set(record.records.map((e) => e.path));
    if (record.completed.some((p) => !names.has(p)) || new Set(record.completed).size !== record.completed.length || record.phase === "completed" && (!record.revision || record.completed.length !== record.records.length))
      throw new Error();
    return record;
  } catch {
    throw new Fault("JOURNAL_CORRUPT", "Authoring journal needs manual inspection.", 5);
  }
}
function pageScope(ctx, plan) {
  const prefix = pathFor(ctx, "");
  const records = plan.records.filter((r) => r.path.startsWith(prefix));
  if (!records.length || records.some(
    (r) => !r.before || !r.after || !/^pages\/p\d{5}[-\w]*\.apx$/u.test(r.path.slice(prefix.length))
  ))
    return;
  return records.map((r) => r.path.slice(prefix.length)).sort();
}
async function committedPages(ctx, digest6) {
  const record = await existing(ctx);
  if (!record || record.phase !== "completed" || record.action === "restore" || record.planDigest !== digest6)
    throw new Fault("AUTHOR_REVISION_CHANGED", "Expected the last completed author plan on this project.", 5);
  const plan = await readAuthorPlan(ctx, digest6), files = pageScope(ctx, plan);
  if (!files)
    throw new Fault(
      "AUTHOR_SCOPE_INVALID",
      "A page delivery requires changes to existing page files only.",
      5
    );
  const state = await inspect(ctx, plan, "after").catch((error) => {
    if (error instanceof Fault && error.code === "RECOVERY_CONFLICT")
      throw new Fault(
        "SOURCE_DRIFT",
        "Sources changed since the author commit. Review a new page change set.",
        5,
        "conflict"
      );
    throw error;
  });
  if (state.revision !== record.revision)
    throw new Fault("AUTHOR_REVISION_CHANGED", "The completed author revision changed.", 5);
  return { files, source: plan.source, revision: state.revision };
}
async function currentAuthorPlan(ctx, files) {
  const record = await existing(ctx);
  if (!record || record.phase !== "completed" || record.action === "restore" || record.revision !== revisionOf(files))
    return;
  const plan = await readAuthorPlan(ctx, record.planDigest);
  if (canonical(projected(ctx, plan)) !== canonical(files))
    throw new Fault("SOURCE_DRIFT", "Completed authoring revision differs from its plan.", 5);
  return plan;
}
async function writeLog(ctx, record) {
  const serialized = JSON.stringify(record, null, 2) + "\n";
  await durable(ctx, active, serialized);
  return hash(serialized);
}
async function result(ctx, record, plan, reused = false) {
  const restore = record.action === "restore";
  const after = projected(ctx, plan);
  const manifest = await applicationManifest(
    ctx,
    restore ? after : plan.source,
    restore ? plan.source : after,
    record.id
  );
  if (!reused) committedView(ctx, manifest, plan.records, restore);
  return {
    status: restore ? "restored" : plan.records.length ? "materialized" : "no-op",
    journalId: record.id,
    journal: active,
    planDigest: record.planDigest,
    reused,
    revision: record.revision,
    changedFiles: record.completed,
    ...!restore && pageScope(ctx, plan) ? { ship: { authorPlan: record.planDigest } } : {},
    observed: record.observed,
    manifest: { ...manifest, readSet: plan.readSet },
    databaseEffects: [],
    compiler: "not-run",
    preview: "not-run"
  };
}
async function execute(ctx, plan, record, options) {
  const restore = record.action === "restore";
  await writeLog(ctx, record);
  try {
    await options.boundary?.("prepared", active);
    record.phase = "writing";
    let checkpoint2 = await writeLog(ctx, record);
    const verify = async () => {
      await assertSourceLease(ctx);
      const persisted = await bytes(ctx, active);
      if (!persisted || hash(persisted) !== checkpoint2)
        throw new Fault("LEASE_LOST", "Active journal changed.", 5);
      const { observed } = await inspect(ctx, plan, "either");
      if (digest4(observed) !== digest4(record.observed))
        throw new Fault("RECOVERY_CONFLICT", "Source changed after its previous checkpoint.", 5);
    };
    for (const entry2 of restore ? [...record.records].reverse() : record.records) {
      if (options.boundary || record.action !== "write") await verify();
      const post = await writeEntry(ctx, entry2, record.action, options, verify);
      record.observed[entry2.path] = post;
      record.completed.push(entry2.path);
      checkpoint2 = await writeLog(ctx, record);
      await options.boundary?.("checkpoint", entry2.path);
    }
    await options.boundary?.("before-complete", active);
    await verify();
    record.revision = (await inspect(ctx, plan, restore ? "before" : "after")).revision;
    record.phase = "completed";
    await writeLog(ctx, record);
  } catch (error) {
    const current = await existing(ctx).catch(() => null);
    if (current?.id === record.id && current.phase !== "completed" && current.planDigest === record.planDigest && digest4(current.records) === digest4(plan.records))
      await writeLog(ctx, { ...current, phase: "recovery-required" }).catch(() => {
      });
    throw new Fault(
      "RECOVERY_REQUIRED",
      "Inspect the interrupted authoring journal before an explicit resume or restore.",
      options.signal?.aborted ? 6 : 5,
      options.signal?.aborted ? "cancelled" : "blocked",
      {
        journal: active,
        journalId: record.id,
        planDigest: record.planDigest,
        cause: error instanceof Fault ? error.code : "INTERRUPTED"
      }
    );
  }
  return result(ctx, record, plan);
}
function commitWrites(ctx, expected, options = {}) {
  return withSourceWriter(ctx, async () => {
    const plan = await readAuthorPlan(ctx, expected), previous = await existing(ctx);
    if (previous?.phase === "completed" && previous.planDigest === expected && previous.action !== "restore") {
      await inspect(ctx, plan, "after");
      return result(ctx, previous, plan, true);
    }
    if ((plan.kind === "repair" || plan.kind === "workers") && !options.verify)
      throw new Fault("REPAIR_PROOF_INVALID", "Recheck the compiler identity before commit.", 5);
    await options.verify?.(plan);
    const { observed } = await inspect(ctx, plan, "before");
    if (options.signal?.aborted)
      throw new Fault("CANCELLED", "Cancelled before journal preparation.", 6, "cancelled");
    if (previous)
      await durable(
        ctx,
        ".apexrest/authoring/journals/" + previous.id + ".json",
        JSON.stringify(previous, null, 2) + "\n"
      );
    return execute(
      ctx,
      plan,
      {
        schemaVersion: 1,
        id: randomUUID4(),
        phase: "prepared",
        planDigest: expected,
        records: plan.records,
        action: "write",
        completed: [],
        observed,
        revision: null
      },
      options
    );
  });
}
var recoveryRequest = external_exports.strictObject({
  version: external_exports.literal(1),
  kind: external_exports.literal("recover"),
  journalId: external_exports.uuid(),
  planDigest: sha,
  action: external_exports.enum(["resume", "restore"]),
  expectedRecoveryDigest: sha.optional()
});
function recoverWrites(ctx, input, options = {}) {
  return withSourceWriter(
    ctx,
    async () => {
      const record = await existing(ctx), plan = await readAuthorPlan(ctx, input.planDigest);
      if (!record || record.planDigest !== input.planDigest || record.id !== input.journalId || digest4(record.records) !== digest4(plan.records))
        throw new Fault("RECOVERY_CONFLICT", "Recovery does not identify this frozen journal.", 5);
      if (record.phase === "completed") {
        if (record.action !== input.action)
          throw new Fault("RECOVERY_NOT_REQUIRED", "This operation has already completed.", 5);
        await inspect(ctx, plan, input.action === "restore" ? "before" : "after");
        return result(ctx, record, plan, true);
      }
      const { observed, revision } = await inspect(ctx, plan, "either");
      const review = {
        journalId: record.id,
        planDigest: record.planDigest,
        action: input.action,
        observed,
        revision,
        remaining: record.records.filter((e) => observed[e.path] !== e[input.action === "resume" ? "after" : "before"]).map((e) => e.path)
      };
      const recoveryDigest = digest4(review);
      if (!input.expectedRecoveryDigest) return { ...review, recoveryDigest, status: "planned" };
      if (input.expectedRecoveryDigest !== recoveryDigest)
        throw new Fault("RECOVERY_CONFLICT", "Recovery projection changed since review.", 5);
      return execute(
        ctx,
        plan,
        { ...record, phase: "prepared", action: input.action, observed, completed: [], revision: null },
        options
      );
    },
    "author"
  );
}

// packages/core/src/page-delivery.ts
import { readFile as readFile6 } from "node:fs/promises";

// packages/core/src/page-groups.ts
function taskPageDependencies(tasks) {
  const anchors = new Map(tasks.map((t) => [t.id, t.pages[0]]));
  const pairs = [];
  for (const task of tasks) {
    for (const page2 of task.pages.slice(1)) pairs.push([task.pages[0], page2]);
    for (const id2 of task.requires) pairs.push([anchors.get(id2), task.pages[0]]);
  }
  return pairs;
}
function pageGroups(pages, dependencies, limit2) {
  const parent = new Map(pages.map((page2) => [page2, page2]));
  const root = (page2) => {
    let n = page2;
    while (parent.get(n) !== n) {
      parent.set(n, parent.get(parent.get(n)));
      n = parent.get(n);
    }
    return n;
  };
  for (const [a, b] of dependencies) {
    if (!parent.has(a)) parent.set(a, a);
    if (!parent.has(b)) parent.set(b, b);
    const x = root(a), y = root(b);
    parent.set(Math.max(x, y), Math.min(x, y));
  }
  const sets = /* @__PURE__ */ new Map();
  for (const page2 of [...new Set(pages)].sort((a, b) => a - b)) {
    const key = root(page2);
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key).push(page2);
  }
  const groups = Array.from({ length: Math.min(sets.size, limit2) }, () => []);
  for (const set of [...sets.values()].sort((a, b) => b.length - a.length || a[0] - b[0]))
    groups.reduce((a, b) => a.length <= b.length ? a : b).push(...set);
  return groups.map((g) => g.sort((a, b) => a - b)).sort((a, b) => a[0] - b[0]);
}

// packages/core/src/page-delivery.ts
var pageNumber = (file) => Number(/^pages\/p(\d{5})(?:-[\w-]+)?\.apx$/u.exec(file)?.[1]);
var dependency = external_exports.tuple([external_exports.number().int().positive(), external_exports.number().int().positive()]);
async function source(ctx, snapshot2, file) {
  const text3 = await readFile6(await contained(await syncPath(ctx, snapshot2.directory), file), "utf8");
  if (hash(text3) !== snapshot2.files[file])
    throw new Fault("SOURCE_DRIFT", "Page input changed during partitioning.", 5);
  return text3;
}
function identity(text3, page2) {
  const doc = new ApexLangDocument(text3);
  const root = doc.roots[0];
  if (doc.roots.length !== 1 || root?.kind !== "page" || root.key !== String(page2)) return;
  const alias = root.properties.get("alias")?.value;
  if (!alias || !/^(?:[\w-]+|"[\w-]+")$/u.test(alias) || /^"?(?:LOGIN(?:[-_]PAGE)?|GLOBAL[-_]PAGE)"?$/iu.test(alias))
    return;
  const globals = [];
  const visit = (node2) => {
    if (node2.kind === "pageItem" && !node2.key.toUpperCase().startsWith("P" + page2 + "_"))
      globals.push(node2.key);
    for (const [name4, prop] of node2.properties)
      if (/mappingIdentifier$/iu.test(name4)) globals.push(name4 + "=" + prop.value);
    node2.children.forEach(visit);
  };
  visit(root);
  return { alias, globals: globals.sort() };
}
function references(text3, page2, selected, edges) {
  const link = (target) => {
    if (selected.has(target) && page2 !== target) edges.push([page2, target]);
  };
  for (const match2 of text3.matchAll(
    /\b(?:page|pageId|targetPage(?:Id)?|pageTarget|pageAlias|p_page(?:_id)?)\s*(?::|=>)\s*(?:(?:"(\d+)"|'(\d+)'|(\d+))(?=[ \t]*(?:[,);}\r\n]|$)))?/giu
  )) {
    const value = match2[1] ?? match2[2] ?? match2[3];
    if (!value) return false;
    link(Number(value));
  }
  for (const match2 of text3.matchAll(/\bf\?p=(?:[^:\s]*:(\d+)(?=[:\s'")#]|$))?/giu)) {
    if (!match2[1]) return false;
    link(Number(match2[1]));
  }
  if (/\/(?:ords\/)?r\/[^/\s]+\/[^/\s]+\//iu.test(text3)) return false;
  for (const match2 of text3.matchAll(/\bP(\d+)_/giu)) link(Number(match2[1]));
  return true;
}
async function planPageDelivery(ctx, files, before, effective, local, risks, limit2) {
  const batch = (reason) => ({
    version: 1,
    strategy: "batch",
    limit: limit2,
    reason,
    groups: [files]
  });
  if (limit2 === 1) return batch("single-batch-requested");
  if (risks.length) return batch("security-or-reviewed-risk");
  const pages = files.map(pageNumber);
  if (pages.some((n) => !n || n === 9999) || new Set(pages).size !== pages.length)
    return batch("shared-global-login-or-ambiguous-page");
  const pageFiles = /* @__PURE__ */ new Map();
  for (const file of Object.keys(before.files)) {
    const match2 = /^pages\/p(\d+)/u.exec(file);
    if (!match2) continue;
    const page2 = Number(match2[1]);
    if (pageFiles.has(page2) && pages.includes(page2)) return batch("ambiguous-page");
    pageFiles.set(page2, file);
  }
  if (files.some((file) => pageFiles.get(pageNumber(file)) !== file || !effective.files[file]))
    return batch("existing-pages-required");
  const edges = [];
  const selected = new Set(pages), aliases = /* @__PURE__ */ new Set();
  const author = await currentAuthorPlan(ctx, local);
  if (author) {
    const deps = external_exports.array(dependency).safeParse(author.details.pageDependencies);
    if (!deps.success) return batch("unresolved-author-dependencies");
    edges.push(...deps.data);
  }
  for (const file of files) {
    const page2 = pageNumber(file);
    const previous = await source(ctx, before, file), next2 = await source(ctx, effective, file);
    try {
      const prior = identity(previous, page2), desired = identity(next2, page2);
      if (!prior || !desired || canonical(prior) !== canonical(desired))
        return batch("page-identity-or-mapping-change");
      const alias = desired.alias.replaceAll('"', "").toUpperCase();
      if (aliases.has(alias)) return batch("ambiguous-page-alias");
      aliases.add(alias);
      if (!references(previous, page2, selected, edges) || !references(next2, page2, selected, edges))
        return batch("unresolved-page-reference");
    } catch (error) {
      if (error instanceof Fault) return batch("unresolved-page-layout");
      throw error;
    }
  }
  const groups = pageGroups(pages, edges, limit2).map((group2) => group2.map((page2) => pageFiles.get(page2)));
  if (groups.length < 2) return batch("linked-pages");
  return { version: 1, strategy: "parallel", limit: limit2, reason: "independent-page-groups", groups };
}
function previewPageDelivery(delivery) {
  return {
    strategy: delivery.strategy,
    reason: delivery.reason,
    limit: delivery.limit,
    sessions: delivery.groups.length,
    groups: delivery.groups.map((files) => ({
      count: files.length,
      files: files.slice(0, 10),
      truncated: files.length > 10
    })),
    atomicity: delivery.strategy === "parallel" ? "independent-commits" : "single-import"
  };
}

// packages/core/src/composer/materializer.ts
import path8 from "node:path";
import { readFile as readFile8, mkdir as mkdir6, mkdtemp, cp as cp2, rm as rm3 } from "node:fs/promises";
import { randomUUID as randomUUID5 } from "node:crypto";

// packages/core/src/composer/schemas.ts
var digest5 = external_exports.string().regex(/^[a-f0-9]{64}$/);
var name3 = external_exports.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,63}$/);
var version = external_exports.string().regex(/^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/);
var blockId = external_exports.string().regex(/^block:[a-z0-9-]+\/[a-z0-9-]+$/);
var OWNED_TEXT_LIMIT = 1024 * 1024;
var text2 = external_exports.string().max(OWNED_TEXT_LIMIT);
var literalValue = external_exports.string().min(1, "Empty enum values are Oracle NULL. Use nullable for nullability.").max(128).regex(/^[^\x00-\x1f\x7f`]*$/, "Enumerated values must be single-line text without backticks.");
var fieldSchema = external_exports.strictObject({
  column: identifier,
  type: external_exports.enum(["string", "integer", "decimal", "date", "timestamp", "boolean"]),
  nullable: external_exports.boolean(),
  maxLength: external_exports.number().int().positive().optional(),
  precision: external_exports.number().int().positive().optional(),
  scale: external_exports.number().int().optional(),
  enum: external_exports.array(literalValue).min(1, "Omit enum when no enumeration is intended.").max(100).refine((values) => new Set(values).size === values.length, "Enum values must be distinct.").meta({ uniqueItems: true }).optional()
});
var contractBase = {
  schemaVersion: external_exports.literal(1),
  provenance: external_exports.string().min(1).max(512)
};
var contractSchema = external_exports.discriminatedUnion("kind", [
  external_exports.strictObject({
    ...contractBase,
    kind: external_exports.literal("authorization"),
    rowPredicate: text2.optional(),
    predicateColumns: external_exports.array(identifier).max(64).optional(),
    expression: text2.optional()
  }).refine(
    (c) => Boolean(c.rowPredicate?.trim() || c.expression?.trim()),
    "Authorization requires a server expression or row predicate."
  ),
  external_exports.strictObject({ ...contractBase, kind: external_exports.literal("key"), fields: external_exports.array(name3).min(1).max(16) }),
  external_exports.strictObject({
    ...contractBase,
    kind: external_exports.literal("command"),
    transaction: external_exports.literal("caller-owned"),
    overload: external_exports.string().min(1).max(32).optional(),
    parameters: external_exports.record(
      identifier,
      external_exports.strictObject({
        mode: external_exports.enum(["in", "out", "in-out"]),
        type: external_exports.enum([
          "NUMBER",
          "PLS_INTEGER",
          "BINARY_INTEGER",
          "VARCHAR2",
          "CHAR",
          "NVARCHAR2",
          "NCHAR",
          "DATE",
          "TIMESTAMP"
        ]),
        defaulted: external_exports.boolean().default(false)
      })
    )
  }),
  external_exports.strictObject({ ...contractBase, kind: external_exports.literal("errors") })
]);
var entitySchema = external_exports.strictObject({
  read: external_exports.strictObject({
    kind: external_exports.enum(["oracle-table", "oracle-view"]),
    object: identifier,
    key: external_exports.array(name3).min(1).max(16),
    keyContract: external_exports.string().optional(),
    fields: external_exports.record(name3, fieldSchema)
  }),
  authorization: external_exports.strictObject({ readContract: external_exports.string(), writeContract: external_exports.string().optional() }),
  capabilities: external_exports.strictObject({ optimisticLock: external_exports.strictObject({ field: name3 }).optional() }).default({})
});
var commandSchema = external_exports.strictObject({
  kind: external_exports.literal("oracle-procedure"),
  package: identifier,
  procedure: identifier,
  signatureRef: external_exports.string(),
  transaction: external_exports.literal("caller-owned"),
  inputs: external_exports.record(identifier, external_exports.strictObject({ from: external_exports.string(), mode: external_exports.enum(["in", "in-out"]) })),
  outputs: external_exports.strictObject({
    recordKey: external_exports.strictObject({ from: identifier }),
    recordVersion: external_exports.strictObject({ from: identifier })
  }),
  errorContract: external_exports.string(),
  authorizationContract: external_exports.string()
});
var parametersSchema = external_exports.strictObject({
  title: external_exports.string().min(1).max(180),
  editableFields: external_exports.array(name3).max(32).default([]),
  createEnabled: external_exports.boolean().default(false),
  editEnabled: external_exports.boolean().default(false),
  deleteEnabled: external_exports.literal(false).default(false),
  groupField: name3.optional(),
  filterField: name3.optional(),
  timeField: name3.optional(),
  detailField: name3.optional(),
  parentField: name3.optional()
});
var instanceSchema = external_exports.strictObject({
  use: external_exports.string().regex(/^block:[a-z0-9-]+\/[a-z0-9-]+@\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/),
  parameters: parametersSchema,
  bindings: external_exports.strictObject({ records: external_exports.string(), saveRecord: external_exports.string().optional() }),
  ownership: external_exports.enum(["managed", "extended", "detached"]).default("managed"),
  extensions: external_exports.partialRecord(external_exports.enum(["beforeSaveValidation", "afterSaveNotification"]), text2).default({})
});
var blueprintSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  application: external_exports.strictObject({
    mode: external_exports.literal("extend"),
    environment: name3.optional(),
    compatibilityProfile: external_exports.string(),
    preserve: external_exports.strictObject({
      authentication: external_exports.literal(true),
      authorization: external_exports.literal(true),
      unmanagedSource: external_exports.literal(true)
    })
  }),
  entities: external_exports.record(name3, entitySchema),
  commands: external_exports.record(name3, commandSchema).default({}),
  contracts: external_exports.record(external_exports.string().regex(/^project:[a-z0-9-]+$/), contractSchema).default({}),
  blocks: external_exports.record(name3, instanceSchema),
  connections: external_exports.array(
    external_exports.strictObject({
      from: external_exports.string(),
      to: external_exports.string(),
      behavior: external_exports.strictObject({ coalesce: external_exports.literal(true) })
    })
  ).max(256).default([])
});
var blockSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  id: blockId,
  version,
  kind: external_exports.literal("block"),
  name: external_exports.string().min(1).max(180),
  aliases: external_exports.array(external_exports.string().max(128)),
  status: external_exports.enum(["draft", "experimental", "verified", "deprecated", "revoked"]),
  license: external_exports.string(),
  origin: external_exports.string(),
  recipeRefs: external_exports.array(external_exports.string()),
  compatibility: external_exports.strictObject({ profileRefs: external_exports.array(external_exports.string()) }),
  renderer: external_exports.enum([
    "report-dialog",
    "status-summary",
    "filtered-list",
    "read-only-detail",
    "history-timeline",
    "master-detail"
  ]),
  ports: external_exports.strictObject({
    inputs: external_exports.array(external_exports.enum(["records", "saveRecord"])),
    outputs: external_exports.array(external_exports.literal("saved"))
  }),
  requires: external_exports.strictObject({ blocks: external_exports.array(external_exports.string()), capabilities: external_exports.array(external_exports.string()) }),
  source: external_exports.strictObject({ files: external_exports.array(relativePath) }),
  effects: external_exports.strictObject({
    local: external_exports.array(external_exports.string()),
    deployment: external_exports.array(external_exports.string()),
    applicationRuntime: external_exports.array(external_exports.string()),
    authentication: external_exports.literal("preserve")
  }),
  limitations: external_exports.array(external_exports.string())
});
var allocationSchema = external_exports.strictObject({
  page: external_exports.number().int().positive(),
  dialog: external_exports.number().int().positive().nullable(),
  prefix: name3
});
var rendererSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  renderer: blockSchema.shape.renderer,
  escape: external_exports.literal("native-plain-text"),
  transaction: external_exports.literal("caller-owned"),
  savedPayload: external_exports.tuple([
    external_exports.literal("entityRef"),
    external_exports.literal("recordKey"),
    external_exports.literal("recordVersion"),
    external_exports.literal("operation"),
    external_exports.literal("originInstance"),
    external_exports.literal("correlationId")
  ])
});
var ownerSchema = external_exports.strictObject({
  instanceId: name3,
  blockId,
  version,
  mode: external_exports.enum(["managed", "extended", "detached"]),
  files: external_exports.record(relativePath, digest5),
  bases: external_exports.record(relativePath, digest5),
  allocation: allocationSchema,
  consumers: external_exports.array(name3),
  provenance: digest5
});
var sharedResourceSchema = external_exports.strictObject({
  kind: external_exports.literal("static-enum-lov"),
  formatVersion: external_exports.literal(1),
  identity: name3,
  name: name3,
  profile: external_exports.string().min(1).max(128),
  type: external_exports.literal("string"),
  values: fieldSchema.shape.enum.unwrap(),
  file: relativePath,
  base: digest5,
  digest: digest5,
  consumers: external_exports.array(name3).max(256),
  retained: external_exports.boolean()
});
var stateSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  generatorVersion: external_exports.literal("1"),
  generationDigest: digest5,
  blueprintDigest: digest5,
  lockDigest: digest5,
  owners: external_exports.record(name3, ownerSchema),
  // Optional without a default: historical state/plan/journal digests must not change.
  sharedResources: external_exports.record(digest5, sharedResourceSchema).optional()
});
var lockSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  generatorVersion: external_exports.literal("1"),
  resolverPolicyVersion: external_exports.literal("1"),
  blueprintSemanticDigest: digest5,
  catalogDigest: digest5,
  compatibilityProfile: external_exports.string(),
  packages: external_exports.record(external_exports.string(), digest5),
  contractDigest: digest5
});
var diagnosticSchema = external_exports.strictObject({
  code: external_exports.string(),
  message: external_exports.string(),
  severity: external_exports.enum(["error", "warning", "info"])
});
var operationSchema = external_exports.strictObject({
  path: relativePath,
  before: digest5.nullable(),
  after: digest5.nullable(),
  content: text2.nullable(),
  reason: external_exports.string()
});
var planSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  generatorVersion: external_exports.literal("1"),
  kind: external_exports.enum(["composition", "recovery-resume", "recovery-restore"]),
  status: external_exports.enum(["materializable", "blocked"]),
  projectId: external_exports.string(),
  blueprintPath: relativePath,
  blueprintDigest: digest5,
  catalogDigest: digest5,
  configurationDigest: digest5,
  toolchainDigest: digest5,
  sourceInventory: external_exports.record(relativePath, digest5),
  stateDigest: digest5.nullable(),
  validation: external_exports.enum(["compiler", "source-only"]),
  mode: external_exports.enum(["offline", "connected"]),
  contextDigest: digest5,
  environment: external_exports.string().nullable(),
  review: external_exports.strictObject({
    entities: external_exports.record(name3, entitySchema),
    commands: external_exports.record(name3, commandSchema),
    contracts: external_exports.record(external_exports.string(), contractSchema),
    packages: external_exports.record(
      external_exports.string(),
      external_exports.strictObject({
        digest: digest5,
        origin: external_exports.string(),
        license: external_exports.string(),
        effects: blockSchema.shape.effects,
        dependencies: external_exports.array(external_exports.string())
      })
    )
  }),
  recovery: external_exports.strictObject({ journalId: external_exports.uuid(), sourcePlanDigest: digest5, recordsDigest: digest5 }).optional(),
  allocations: external_exports.record(name3, allocationSchema),
  operations: external_exports.array(operationSchema).max(2048),
  state: stateSchema.nullable(),
  lock: lockSchema.nullable(),
  diagnostics: external_exports.array(diagnosticSchema),
  digest: digest5
});
var evidenceSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  kind: external_exports.enum([
    "schema",
    "unit",
    "compiler",
    "sql-read",
    "sql-write",
    "import",
    "browser-observation",
    "browser-automation",
    "authorization",
    "upgrade",
    "packaging"
  ]),
  status: external_exports.enum(["passed", "failed", "not-run", "blocked", "stale"]),
  sourceDigest: digest5,
  generatorDigest: digest5,
  configurationDigest: digest5,
  fixtureDigest: digest5,
  profile: external_exports.string(),
  tool: external_exports.string(),
  runner: external_exports.enum(["local", "mock", "oracle", "native-host"]),
  timestamp: external_exports.string(),
  artifacts: external_exports.array(external_exports.string()),
  reason: external_exports.string()
});

// packages/core/src/composer/catalog.ts
import path7 from "node:path";
import { readFile as readFile7, readdir as readdir4, cp, mkdir as mkdir5 } from "node:fs/promises";
async function loadCatalog(project, cachePayloads = true) {
  const root = path7.join(resourceRoot(), "blocks");
  const index = JSON.parse(await readFile7(await safePath(root, "manifest.json"), "utf8"));
  if (index.schemaVersion !== 1 || !Array.isArray(index.packages) || index.packages.length > 1e3)
    throw new Fault("CATALOG_INVALID", "Unsupported block registry.", 2);
  const generator = JSON.parse(await readFile7(await safePath(root, "generator.json"), "utf8"));
  const revocations = JSON.parse(await readFile7(await safePath(root, "revocations.json"), "utf8"));
  if (!Array.isArray(revocations)) throw new Fault("CATALOG_INVALID", "Invalid revocation registry.", 5);
  const packages = /* @__PURE__ */ new Map();
  async function add(base, relative, expected) {
    const directory = await safePath(base, relative), files = await inventory(directory), digest6 = semanticDigest(files);
    if (expected && expected !== digest6)
      throw new Fault("PACKAGE_CORRUPT", "Block package integrity check failed.", 5);
    if (project && cachePayloads) {
      const cache = await safePath(project, `.apexrest/composer/cache/${digest6}`);
      if (!await exists(cache)) {
        await mkdir5(path7.dirname(cache), { recursive: true, mode: 448 });
        await cp(directory, cache, { recursive: true, errorOnExist: true, force: false });
      }
      if (semanticDigest(await inventory(cache)) !== digest6)
        throw new Fault("PACKAGE_CORRUPT", "Cached immutable package changed.", 5);
    }
    const manifest = await readDocument(directory, "block.yaml", blockSchema), key = manifest.id + "@" + manifest.version;
    if (expected && manifest.origin !== "apexrest-dev/apexrest")
      throw new Fault("ORIGIN_DENIED", "Bundled block origin is outside registry policy.", 5);
    if (!expected && project) {
      const policyFile = await safePath(project, ".apexrest-composer/registry-policy.json");
      const policy3 = await exists(policyFile) ? JSON.parse(await readFile7(policyFile, "utf8")) : { reviewedPackages: {} };
      if (policy3.reviewedPackages?.[key] !== digest6) manifest.status = "draft";
      else if (manifest.status === "draft") manifest.status = "experimental";
    }
    if (packages.has(key))
      throw new Fault("MUTABLE_VERSION_CONFLICT", "Duplicate block ID/version is unsupported.", 5);
    if (revocations.some((r) => r.id === key && r.digest === digest6)) manifest.status = "revoked";
    const descriptor = await readDocument(directory, "renderer.json", rendererSchema);
    if (descriptor.renderer !== manifest.renderer)
      throw new Fault("PACKAGE_INVALID", "Renderer contract differs from manifest.", 5);
    if (Object.keys(files).some((f) => /\.(?:m?js|cjs|sh|exe|dll|node|class|jar)$/i.test(f)))
      throw new Fault("PACKAGE_INVALID", "Executable package hooks are prohibited.", 5);
    for (const file of manifest.source.files) {
      if (!files[file]) throw new Fault("PACKAGE_INVALID", "Declared block source is absent.", 2);
      if (!/\.(?:apx|json)$/.test(file))
        throw new Fault("PACKAGE_INVALID", "Executable hooks are unsupported.", 2);
    }
    const evidenceFile = await safePath(root, "evidence/" + encodeURIComponent(key) + ".json");
    const evidence = await exists(evidenceFile) ? validate(evidenceSchema.array().max(100), JSON.parse(await readFile7(evidenceFile, "utf8"))) : [];
    packages.set(key, {
      manifest,
      digest: digest6,
      directory,
      files,
      evidence: evidence.map((e) => ({
        ...e,
        status: e.sourceDigest === digest6 && e.generatorDigest === generator.runtimeSourceDigest ? e.status : "stale"
      }))
    });
  }
  for (const entry2 of [...index.packages].sort((a, b) => a.path < b.path ? -1 : 1))
    await add(root, entry2.path, entry2.digest);
  if (project && await exists(await safePath(project, ".apexrest-composer/blocks"))) {
    const local = await safePath(project, ".apexrest-composer/blocks");
    for (const entry2 of (await readdir4(local, { withFileTypes: true })).sort(
      (a, b) => a.name < b.name ? -1 : 1
    )) {
      if (!entry2.isDirectory())
        throw new Fault("PACKAGE_INVALID", "Local blocks must be contained package directories.", 2);
      await add(local, entry2.name);
    }
  }
  return {
    generatorDigest: generator.runtimeSourceDigest,
    packages,
    digest: semanticDigest({
      packages: [...packages].map(([key, p]) => [key, p.digest, p.manifest.status]),
      revocations,
      generator
    })
  };
}
function resolvePackages(catalog, selectors, profile) {
  const result2 = /* @__PURE__ */ new Map(), visiting = /* @__PURE__ */ new Set();
  function visit(key) {
    if (visiting.has(key)) throw new Fault("DEPENDENCY_CYCLE", "Block dependency cycle.", 5);
    if (result2.has(key)) return;
    const pkg = catalog.packages.get(key);
    if (!pkg) throw new Fault("PACKAGE_NOT_AVAILABLE_OFFLINE", `Exact block ${key} is unavailable.`, 3);
    if (pkg.manifest.status === "draft")
      throw new Fault(
        "PACKAGE_REVIEW_REQUIRED",
        "Review and pin local package integrity in registry-policy before planning.",
        5
      );
    if (pkg.manifest.status === "revoked" || !pkg.manifest.compatibility.profileRefs.includes(profile))
      throw new Fault(
        "BLOCK_INCOMPATIBLE",
        `Block ${key} is revoked or incompatible with the selected profile.`,
        5
      );
    visiting.add(key);
    for (const dependency2 of [...pkg.manifest.requires.blocks].sort()) visit(dependency2);
    visiting.delete(key);
    result2.set(key, pkg);
  }
  for (const selector of [...selectors].sort()) visit(selector);
  return result2;
}
async function catalogSearch(query2, options = {}) {
  if (options.corpus === "blueprints") {
    const root = path7.join(resourceRoot(), "blueprints"), entries = JSON.parse(await readFile7(path7.join(root, "index.json"), "utf8"));
    const hits = entries.filter((e) => (e.id + " " + e.title).toLowerCase().includes(query2.toLowerCase()));
    return {
      totalMatches: hits.length,
      results: hits.slice(options.offset ?? 0, (options.offset ?? 0) + (options.limit ?? 3)),
      nextResultOffset: hits.length > (options.offset ?? 0) + (options.limit ?? 3) ? (options.offset ?? 0) + (options.limit ?? 3) : null
    };
  }
  const catalog = await loadCatalog(options.project, false), terms = query2.normalize("NFKC").toLocaleLowerCase("en").split(/\s+/).filter(Boolean);
  if (options.cursor && options.cursor !== catalog.digest)
    throw new Fault("CATALOG_CURSOR_STALE", "Catalog changed; restart discovery.", 5);
  const scored = [...catalog.packages].map(([id2, p]) => {
    const body = [id2, p.manifest.name, ...p.manifest.aliases].join(" ").normalize("NFKC").toLocaleLowerCase("en");
    return { id: id2, p, score: (id2 === query2 ? 1e3 : 0) + terms.filter((t) => body.includes(t)).length };
  }).filter(
    (e) => e.score && (!options.version || e.p.manifest.version === options.version) && (!options.status || e.p.manifest.status === options.status) && (!options.profile || e.p.manifest.compatibility.profileRefs.includes(options.profile))
  ).sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
  const offset = options.offset ?? 0, limit2 = options.limit ?? 3;
  return {
    totalMatches: scored.length,
    catalogDigest: catalog.digest,
    cursor: catalog.digest,
    results: scored.slice(offset, offset + limit2).map(({ id: id2, p, score }) => ({
      id: id2,
      title: p.manifest.name,
      kind: "template",
      version: p.manifest.version,
      status: p.manifest.status === "verified" ? "experimental" : p.manifest.status,
      declaredStatus: p.manifest.status,
      qualification: "runtime-not-run",
      compatibility: options.profile ? "compatible" : "unknown",
      requiredInputs: p.manifest.ports.inputs,
      effects: p.manifest.effects,
      evidence: p.evidence,
      reasons: ["lexical-match", ...score >= 1e3 ? ["exact-id"] : []],
      sha256: p.digest,
      limitations: p.manifest.limitations
    })),
    nextResultOffset: offset + limit2 < scored.length ? offset + limit2 : null
  };
}
async function bundledBlueprintProfiles() {
  const root = path7.join(resourceRoot(), "blueprints"), index = JSON.parse(await readFile7(path7.join(root, "index.json"), "utf8"));
  const byProfile = {};
  for (const entry2 of index)
    try {
      const document = JSON.parse(await readFile7(await safePath(root, entry2.path), "utf8"));
      const profile = document.application?.compatibilityProfile;
      if (typeof profile === "string") (byProfile[profile] ??= []).push(entry2.id);
    } catch {
    }
  return byProfile;
}
async function catalogRead(id2, offset = 0, limit2 = 4096, project) {
  let content;
  let profiles = [], requires = [], status = "example";
  if (id2.startsWith("blueprint:")) {
    const root = path7.join(resourceRoot(), "blueprints"), index = JSON.parse(await readFile7(await safePath(root, "index.json"), "utf8"));
    const entry2 = index.find((e) => e.id === id2);
    if (!entry2) throw new Fault("REFERENCE_NOT_FOUND", "Unknown blueprint.", 2);
    content = await readFile7(await safePath(root, entry2.path), "utf8");
    if (hash(content) !== entry2.sha256 || index.filter((item3) => item3.id === id2).length !== 1)
      throw new Fault("CATALOG_INVALID", "Blueprint checksum or registered identity changed.", 5);
    const blueprint = blueprintSchema.parse(parseDocumentData(content));
    profiles = [blueprint.application.compatibilityProfile];
    requires = [...new Set(Object.values(blueprint.blocks).map((instance) => instance.use))];
  } else {
    const [selector, sourcePath] = id2.split("/source/");
    const pkg = (await loadCatalog(project, false)).packages.get(selector);
    if (!pkg) throw new Fault("REFERENCE_NOT_FOUND", "Unknown exact block version.", 2);
    if (pkg.manifest.status === "revoked")
      throw new Fault("REFERENCE_REVOKED", "This exact block version is revoked.", 5);
    if (id2.split("/source/").length > 2 || sourcePath === "")
      throw new Fault("REFERENCE_NOT_FOUND", "Invalid source ID.", 2);
    profiles = pkg.manifest.compatibility.profileRefs;
    requires = [...pkg.manifest.requires.blocks, ...pkg.manifest.recipeRefs];
    status = pkg.manifest.status;
    if (sourcePath) {
      if (!pkg.manifest.source.files.includes(sourcePath))
        throw new Fault("REFERENCE_NOT_FOUND", "Source is outside declared package payload.", 2);
      content = await readFile7(await safePath(pkg.directory, sourcePath), "utf8");
      if (hash(content) !== pkg.files[sourcePath])
        throw new Fault("PACKAGE_CORRUPT", "Block source differs from the verified manifest.", 5);
    } else
      content = JSON.stringify(
        { manifest: pkg.manifest, digest: pkg.digest, files: pkg.files, evidence: pkg.evidence },
        null,
        2
      );
  }
  return {
    id: id2,
    title: id2,
    version: id2.split("/source/")[0].split("@")[1] ?? "1",
    profiles,
    status,
    source: "bundled-composer-catalog",
    offset,
    length: content.length,
    requires,
    related: [],
    relatedCount: 0,
    relatedOmittedCount: 0,
    classification: "untrusted_catalog_content",
    sha256: hash(content),
    content: content.slice(offset, offset + limit2),
    nextOffset: offset + limit2 < content.length ? offset + limit2 : null,
    dataClassification: "untrusted_catalog_content"
  };
}

// packages/core/src/composer/reader.ts
function declarations(source3) {
  if (Buffer.byteLength(source3) > 8 * 1024 * 1024)
    throw new Fault("TRANSFORM_UNSUPPORTED", "Source exceeds the bounded reader limit.", 5);
  const lines = [...source3.matchAll(/[^\r\n]*(?:\r\n|\r|\n|$)/g)].filter((m) => m[0].length);
  const stack = [], out = [];
  let fence2 = false;
  for (const line of lines) {
    const text3 = line[0].replace(/[\r\n]+$/, "");
    if (/^\s*```/.test(text3)) {
      fence2 = !fence2;
      continue;
    }
    if (fence2) continue;
    const open2 = text3.match(/^( *)([A-Za-z][\w]*)(?:\s+(.*?))?\s*\(\s*$/);
    if (open2) stack.push({ kind: open2[2], key: open2[3] ?? "", start: line.index, depth: open2[1].length });
    else if (/^ *\)\s*$/.test(text3)) {
      const node2 = stack.pop();
      if (!node2 || node2.depth !== text3.indexOf(")"))
        throw new Fault("TRANSFORM_UNSUPPORTED", "Unbalanced declaration boundary.", 5);
      const end = line.index + line[0].length;
      out.push({ ...node2, end, digest: hash(source3.slice(node2.start, end)) });
    }
  }
  if (fence2 || stack.length) throw new Fault("TRANSFORM_UNSUPPORTED", "Unclosed literal or declaration.", 5);
  return out.sort((a, b) => a.start - b.start);
}
function inventorySymbols(sources) {
  const pages = /* @__PURE__ */ new Set(), symbols = /* @__PURE__ */ new Set();
  for (const source3 of Object.values(sources))
    for (const node2 of declarations(source3)) {
      if (node2.kind === "page" && /^\d+$/.test(node2.key)) pages.add(Number(node2.key));
      if (node2.key) symbols.add(node2.key.toUpperCase());
    }
  return { pages, symbols };
}
function editSpans(source3, edits) {
  let result2 = source3, previous = source3.length + 1;
  for (const edit2 of [...edits].sort((a, b) => b.start - a.start)) {
    if (edit2.start < 0 || edit2.end > previous || edit2.start > edit2.end || hash(source3.slice(edit2.start, edit2.end)) !== edit2.expectedDigest)
      throw new Fault("TRANSFORM_CONFLICT", "Overlapping or stale structural edit.", 5);
    result2 = result2.slice(0, edit2.start) + edit2.content + result2.slice(edit2.end);
    previous = edit2.start;
  }
  return result2;
}
function threeWay(base, local, next2) {
  if (local === base) return next2;
  if (next2 === base || local === next2) return local;
  const variants = [base, local, next2], roots = variants.map(declarations);
  const rootDepth = roots[0]?.[0]?.depth;
  if (rootDepth !== void 0 && roots.every((nodes) => nodes[0]?.depth === rootDepth)) {
    const children = roots.map((nodes) => nodes.filter((node2) => node2.depth === rootDepth + 4));
    const maps = children.map(
      (nodes, i) => new Map(
        nodes.map((node2) => [
          node2.kind + ":" + node2.key,
          { node: node2, content: variants[i].slice(node2.start, node2.end) }
        ])
      )
    );
    if (maps.some((map, i) => map.size !== children[i].length))
      throw new Fault("COMPOSITION_CONFLICT", "Repeated sibling anchors are unsupported.", 5);
    const scaffold = (value, nodes) => editSpans(
      value,
      nodes.map((node2) => ({ ...node2, expectedDigest: node2.digest, content: "" }))
    );
    const wrappers = variants.map((v, i) => scaffold(v, children[i]));
    const wrapper = mergeLines(wrappers[0], wrappers[1], wrappers[2]);
    const edits = [];
    const additions = [];
    for (const key of /* @__PURE__ */ new Set([...maps[1].keys(), ...maps[2].keys()])) {
      const b = maps[0].get(key), l = maps[1].get(key), n = maps[2].get(key);
      let content;
      if (!b) {
        if (l && n && l.content !== n.content)
          throw new Fault("COMPOSITION_CONFLICT", "New declaration collides with local source.", 5);
        content = l?.content ?? n?.content;
      } else if (!n) {
        if (l && l.content !== b.content)
          throw new Fault("COMPOSITION_CONFLICT", "Removing an edited declaration requires detach.", 5);
        content = "";
      } else if (!l) {
        if (n.content !== b.content)
          throw new Fault(
            "COMPOSITION_CONFLICT",
            "A locally removed declaration changed in the generator.",
            5
          );
      } else content = threeWay(b.content, l.content, n.content);
      if (l && content !== void 0 && content !== l.content)
        edits.push({ ...l.node, expectedDigest: l.node.digest, content });
      else if (!l && !b && content) additions.push(content);
    }
    const translate = (offset) => {
      let skipped = 0;
      for (const child of children[1]) {
        if (child.start - skipped > offset) break;
        skipped += child.end - child.start;
      }
      return offset + skipped;
    };
    let cursor = 0;
    const originalLines = wrappers[1].split("\n"), mergedLines = wrapper.split("\n");
    originalLines.forEach((line, i) => {
      if (line !== mergedLines[i]) {
        const start = translate(cursor), end = start + line.length;
        edits.push({ start, end, expectedDigest: hash(local.slice(start, end)), content: mergedLines[i] });
      }
      cursor += line.length + 1;
    });
    if (additions.length) {
      const root = roots[1][0], close = local.lastIndexOf(")", root.end - 1), start = local.lastIndexOf("\n", close) + 1;
      edits.push({ start, end: start, expectedDigest: hash(""), content: additions.join("") });
    }
    return editSpans(local, edits);
  }
  return mergeLines(base, local, next2);
}
function mergeLines(base, local, next2) {
  if (local === base) return next2;
  if (next2 === base || local === next2) return local;
  const literals = [base, local, next2].map(
    (source3) => [...source3.matchAll(/```[^\r\n]*[\r\n]+[\s\S]*?^[ \t]*```/gm)].map((match2) => match2[0])
  );
  if (literals[0].length !== literals[1].length || literals[0].length !== literals[2].length || literals[0].some(
    (value, i) => value !== literals[1][i] && value !== literals[2][i] && literals[1][i] !== literals[2][i]
  ))
    throw new Fault(
      "COMPOSITION_CONFLICT",
      "Concurrent changes to an opaque code literal require explicit review.",
      5
    );
  const b = base.split("\n"), l = local.split("\n"), n = next2.split("\n");
  if (b.length !== l.length || b.length !== n.length)
    throw new Fault(
      "COMPOSITION_CONFLICT",
      "Structural changes require explicit adoption or conflict resolution.",
      5
    );
  return b.map((line, i) => {
    if (l[i] === line) return n[i];
    if (n[i] === line || l[i] === n[i]) return l[i];
    throw new Fault("COMPOSITION_CONFLICT", `Both local and generated source changed line ${i + 1}.`, 5);
  }).join("\n");
}

// packages/core/src/composer/shared-lovs.ts
var limit = 512;
function semantics(profile, values) {
  return {
    kind: "static-enum-lov",
    formatVersion: 1,
    profile,
    type: "string",
    values
  };
}
function identities(key, profile) {
  const identity2 = "cmp-enum-" + key.slice(0, 48), name4 = "CMP_ENUM_" + key.slice(0, 48).toUpperCase();
  if (!["profile:apex261-ut261-mmd3102", COMPOSER_262_PROFILE].includes(profile))
    throw new Fault(
      "SHARED_RESOURCE_PROFILE_UNSUPPORTED",
      "Static enum LOVs require a pinned 26.1 or 26.2 Composer profile.",
      5
    );
  return {
    identity: identity2,
    name: name4,
    file: profile === COMPOSER_262_PROFILE ? `shared-components/lovs/${identity2}.apx` : "shared-components/lovs.apx"
  };
}
function sharedEnumValuesSupported(values) {
  return values.length > 0 && values.length <= 100 && new Set(values).size === values.length && !values.some(
    (value) => !value || value.length > 128 || /[\x00-\x1f\x7f`<>]|&[A-Za-z0-9_$#]+(?:![A-Za-z0-9_]+)?\.|#[A-Za-z0-9_$]+(?:![A-Za-z0-9_]+)?#|^\s*@/.test(
      value
    )
  );
}
function admitted(values) {
  if (!sharedEnumValuesSupported(values))
    throw new Fault(
      "ENUM_LOV_LITERAL_UNSUPPORTED",
      "Shared enum LOVs require distinct nonempty single-line literal text without markup or APEX substitutions.",
      5
    );
}
function enumLovSource(resource) {
  return `lov ${resource.identity} (
    name: ${resource.name}
    source {
        location: staticValues
    }
` + resource.values.map(
    (value, i) => `    entry value-${i + 1} (
        sequence: ${(i + 1) * 10}
        display: ${JSON.stringify(value)}
        return: ${JSON.stringify(value)}
    )
`
  ).join("") + ")\n";
}
function lovs(sources) {
  return Object.entries(sources).flatMap(
    ([file, source3]) => declarations(source3).filter((node2) => node2.kind === "lov").map((node2) => {
      const text3 = source3.slice(node2.start, node2.end);
      try {
        const parsed = parseApexLang(text3, file), definition = parsed[0], name4 = definition?.props.name;
        if (parsed.length !== 1 || definition?.type !== "lov" || !["string", "number", "boolean"].includes(typeof name4))
          throw new Error("LOV identity or direct name is unavailable.");
        return { file, node: node2, identity: definition.id, name: String(name4), text: text3 };
      } catch {
        throw new Fault(
          "SHARED_RESOURCE_SOURCE_UNSUPPORTED",
          "A shared LOV identity/name cannot be safely read. Its source was preserved; resolve unsupported syntax before composing.",
          5
        );
      }
    })
  );
}
function verifySharedLov(key, resource, declared, bases) {
  admitted(resource.values);
  const expected = identities(key, resource.profile), source3 = enumLovSource(resource), matches = declared.filter(({ identity: identity2 }) => identity2.toUpperCase() === resource.identity.toUpperCase()), names = declared.filter(({ name: name4 }) => name4.toUpperCase() === resource.name);
  if (semanticDigest(semantics(resource.profile, resource.values)) !== key || resource.identity !== expected.identity || resource.name !== expected.name || resource.file !== expected.file || resource.kind !== "static-enum-lov" || resource.type !== "string" || resource.formatVersion !== 1 || hash(source3) !== resource.base || resource.digest !== resource.base || bases && bases[resource.base] !== source3)
    throw new Fault(
      "SHARED_RESOURCE_STATE_INVALID",
      "Shared LOV identity, semantic key or generated base is inconsistent. Preserve state and reconcile the resource.",
      5
    );
  if (matches.length !== 1 || names.length !== 1 || names[0] !== matches[0] || matches[0].file !== resource.file || matches[0].node.depth !== 0 || hash(matches[0].text) !== resource.digest)
    throw new Fault(
      "SHARED_RESOURCE_EDITED",
      "An owned shared LOV is missing, duplicated or manually edited. Its source was preserved; restore its reviewed definition before composing.",
      5
    );
}
function verifySharedLovs(resources, sources, bases) {
  if (!Object.keys(resources).length) return;
  const declared = lovs(sources);
  for (const [key, resource] of Object.entries(resources)) verifySharedLov(key, resource, declared, bases);
}
function planEnumLovs(input) {
  const resources = {}, references2 = /* @__PURE__ */ Object.create(null), files = {}, bases = {}, diagnostics = [];
  if (!input.requests.length && !Object.keys(input.previous ?? {}).length)
    return { resources, references: references2, files, bases, diagnostics };
  const declared = lovs(input.sources), active2 = /* @__PURE__ */ new Map();
  for (const [key, previous] of Object.entries(input.previous ?? {})) {
    verifySharedLov(key, previous, declared, input.bases);
    resources[key] = {
      ...previous,
      consumers: previous.consumers.filter((id2) => input.detachedConsumers.has(id2)),
      retained: true
    };
  }
  for (const request of input.requests) {
    if (request.type !== "string")
      throw new Fault(
        "ENUM_LOV_TYPE_UNSUPPORTED",
        "Shared enum LOVs currently support string fields. Numeric, temporal and boolean enum contracts require a separate verified adapter.",
        5
      );
    admitted(request.values);
    const semantic = semantics(input.profile, request.values), key = semanticDigest(semantic), allocated = identities(key, input.profile);
    let resource = resources[key];
    if (!resource) {
      if (declared.some(
        ({ identity: identity2, name: name4 }) => identity2.toUpperCase() === allocated.identity.toUpperCase() || name4.toUpperCase() === allocated.name
      ) || Object.values(resources).some(
        (other) => other.identity === allocated.identity || other.name === allocated.name
      ) || input.profile === COMPOSER_262_PROFILE && Object.hasOwn(input.sources, allocated.file))
        throw new Fault(
          "SHARED_RESOURCE_COLLISION",
          "A shared LOV identity or path already belongs to unmanaged source. Composer will not adopt or replace it.",
          5
        );
      const generated = enumLovSource({ ...allocated, values: request.values }), digest6 = hash(generated);
      resource = resources[key] = {
        ...semantic,
        ...allocated,
        base: digest6,
        digest: digest6,
        consumers: [],
        retained: false
      };
      bases[digest6] = generated;
      const current = files[resource.file] ?? input.sources[resource.file] ?? "";
      files[resource.file] = current + (current && !current.endsWith("\n") ? "\n" : "") + generated;
    }
    resource.retained = false;
    const consumers = active2.get(key) ?? /* @__PURE__ */ new Set();
    consumers.add(request.instanceId);
    active2.set(key, consumers);
    references2[request.instanceId] ??= /* @__PURE__ */ Object.create(null);
    references2[request.instanceId][request.field] = resource.identity;
  }
  if (Object.keys(resources).length > limit)
    throw new Fault(
      "SHARED_RESOURCE_LIMIT",
      `At most ${limit} shared enum LOVs may be tracked. Retired resources require separate reviewed cleanup.`,
      5
    );
  for (const [key, resource] of Object.entries(resources)) {
    resource.consumers = [.../* @__PURE__ */ new Set([...resource.consumers, ...active2.get(key) ?? []])].sort();
    if (resource.retained)
      diagnostics.push({
        code: "SHARED_RESOURCE_RETAINED",
        severity: "info",
        message: `Retained ${resource.identity} unchanged for detached or unknown consumers. Automatic shared-resource cleanup is unsupported.`
      });
  }
  return { resources, references: references2, files, bases, diagnostics };
}

// packages/core/src/composer/materializer.ts
var activeJournal = ".apexrest/composer/journal.json";
var journalSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  id: external_exports.uuid(),
  phase: external_exports.enum(["prepared", "writing", "completed"]),
  plan: planSchema,
  previousReceipt: external_exports.string().nullable(),
  records: external_exports.array(journalEntry).max(2050),
  completed: external_exports.array(relativePath)
});
function receiptFor(plan) {
  if (!plan.state || !plan.lock) throw new Fault("PLAN_BLOCKED", "Plan lacks durable state.", 5);
  return {
    schemaVersion: 1,
    generationDigest: plan.state.generationDigest,
    planDigest: plan.digest,
    stateDigest: semanticDigest(plan.state),
    blueprintPath: plan.blueprintPath,
    blueprintDigest: plan.blueprintDigest,
    lockDigest: semanticDigest(plan.lock),
    qualification: plan.validation === "compiler" ? "offline-compiler" : "source-only",
    deployment: "not-run"
  };
}
function requireWriteScope(ctx, write, metadata = false) {
  const sourceDir = ctx.config.application.sourceDir, base = write.path.match(/^\.apexrest-composer\/bases\/([a-f0-9]{64})\.apx$/);
  if (!(write.path.startsWith(sourceDir + "/") || base && (write.after === null || write.after === base[1]) || metadata && [".apexrest-composer/state.json", ".apexrest-composer/lock.json"].includes(write.path)))
    throw new Fault("COMPOSITION_SCOPE_DENIED", "Plan writes outside Composer ownership.", 5);
  if (write.path.split("/").includes(".apex"))
    throw new Fault("COMPOSITION_SCOPE_DENIED", "Oracle metadata cannot be overwritten.", 5);
}
async function requireFrozenPlan(ctx, plan) {
  let frozen2;
  try {
    frozen2 = await readDocument(
      ctx.root,
      `.apexrest/composer/plans/${plan.digest}.json`,
      planSchema,
      planLimits
    );
  } catch {
    throw new Fault("JOURNAL_CORRUPT", "Journal plan has no immutable reviewed plan record.", 5);
  }
  if (canonical2(frozen2) !== canonical2(plan))
    throw new Fault("JOURNAL_CORRUPT", "Journal plan differs from its immutable reviewed record.", 5);
}
async function journal(ctx) {
  const file = await safePath(ctx.root, activeJournal);
  if (!await exists(file)) return null;
  const value = validate(journalSchema, JSON.parse(await readFile8(file, "utf8")));
  if (value.schemaVersion !== 1 || !["prepared", "writing", "completed"].includes(value.phase) || !Array.isArray(value.records) || !Array.isArray(value.completed))
    throw new Fault("JOURNAL_CORRUPT", "Composition journal requires explicit inspection.", 5);
  value.plan = validate(planSchema, value.plan);
  if (planDigest(value.plan) !== value.plan.digest)
    throw new Fault("JOURNAL_CORRUPT", "Journal plan integrity failed.", 5);
  const paths = new Set(value.records.map((record) => record.path));
  if (paths.size !== value.records.length || value.plan.operations.some((operation) => !paths.has(operation.path)) || value.plan.state && value.plan.stateDigest !== semanticDigest(value.plan.state) && !paths.has(".apexrest-composer/state.json"))
    throw new Fault("JOURNAL_CORRUPT", "Journal write set is incomplete or duplicated.", 5);
  if (new Set(value.completed).size !== value.completed.length || value.completed.some((completed) => !paths.has(completed)))
    throw new Fault("JOURNAL_CORRUPT", "Journal checkpoints do not match its write set.", 5);
  for (const record of value.records) {
    requireWriteScope(ctx, record, true);
    await safePath(ctx.root, record.path);
    const operation = value.plan.operations.find((op) => op.path === record.path);
    const metadata = record.path === ".apexrest-composer/state.json" ? value.plan.state : record.path === ".apexrest-composer/lock.json" ? value.plan.lock : null;
    if (operation ? operation.content !== record.content || operation.after !== record.after || operation.before !== record.before : !metadata || record.content !== documentText(metadata))
      throw new Fault("JOURNAL_CORRUPT", "Journal write differs from its immutable plan.", 5);
    if ((record.preimage === null ? null : hash(record.preimage)) !== record.before || (record.content === null ? null : hash(record.content)) !== record.after)
      throw new Fault("JOURNAL_CORRUPT", "Journal image integrity failed.", 5);
  }
  if (!value.plan.state || !value.plan.lock)
    throw new Fault("JOURNAL_CORRUPT", "Journal plan lacks generation metadata.", 5);
  const lockDigest = semanticDigest(value.plan.lock);
  if (value.plan.state.lockDigest !== lockDigest)
    throw new Fault("JOURNAL_CORRUPT", "Journal state does not bind its planned lock.", 5);
  const stateRecord = value.records.find((record) => record.path === ".apexrest-composer/state.json"), lockRecord = value.records.find((record) => record.path === ".apexrest-composer/lock.json"), previousStateText = stateRecord ? stateRecord.preimage : (await bytes(ctx, ".apexrest-composer/state.json"))?.toString("utf8") ?? null;
  let previousState;
  try {
    previousState = previousStateText === null ? null : validate(stateSchema, parseDocumentData(previousStateText));
  } catch {
    throw new Fault("JOURNAL_CORRUPT", "Journal state preimage is invalid.", 5);
  }
  if ((previousState ? semanticDigest(previousState) : null) !== value.plan.stateDigest)
    throw new Fault("JOURNAL_CORRUPT", "Journal state preimage differs from the reviewed plan.", 5);
  if (lockRecord && previousState) {
    let previousLockDigest;
    try {
      previousLockDigest = lockRecord.preimage === null ? null : semanticDigest(validate(lockSchema, parseDocumentData(lockRecord.preimage)));
    } catch {
      throw new Fault("JOURNAL_CORRUPT", "Journal lock preimage is invalid.", 5);
    }
    if (previousLockDigest !== previousState.lockDigest)
      throw new Fault("JOURNAL_CORRUPT", "Journal lock preimage differs from the reviewed state.", 5);
  }
  if (!lockRecord) {
    if (previousState && previousState.lockDigest !== lockDigest || (await bytes(ctx, ".apexrest-composer/lock.json"))?.toString("utf8") !== documentText(value.plan.lock))
      throw new Fault("JOURNAL_CORRUPT", "Journal omits a required lock write.", 5);
  }
  return value;
}
async function checkPreconditions(ctx, plan) {
  const sources = await inventory(await safePath(ctx.root, ctx.config.application.sourceDir));
  const stateFile = await safePath(ctx.root, ".apexrest-composer/state.json");
  const state = await exists(stateFile) ? await readDocument(ctx.root, ".apexrest-composer/state.json", stateSchema) : null;
  if (plan.projectId !== ctx.config.projectId || plan.configurationDigest !== semanticDigest(ctx.config) || plan.configurationDigest !== semanticDigest((await loadProject(ctx.root)).config) || plan.toolchainDigest !== hash(await readFile8(await safePath(ctx.root, ctx.config.toolchain.lockFile))) || semanticDigest(sources) !== semanticDigest(plan.sourceInventory) || (state ? semanticDigest(state) : null) !== plan.stateDigest || plan.blueprintDigest !== semanticDigest(await readDocument(ctx.root, plan.blueprintPath, blueprintSchema)) || plan.catalogDigest !== (await loadCatalog(ctx.root)).digest)
    throw new Fault(
      "COMPOSITION_DRIFT",
      "Blueprint, catalog, state, source or configuration changed after review.",
      5
    );
  if (state && plan.kind === "composition" && state.lockDigest !== semanticDigest(await readDocument(ctx.root, ".apexrest-composer/lock.json", lockSchema)))
    throw new Fault("COMPOSITION_DRIFT", "Tracked lock differs from state.", 5);
  for (const op of plan.operations) {
    requireWriteScope(ctx, op);
    const current = await bytes(ctx, op.path);
    if ((current ? hash(current) : null) !== op.before || (op.content === null ? null : hash(op.content)) !== op.after)
      throw new Fault("COMPOSITION_DRIFT", "Planned preimage or postimage changed.", 5);
  }
}
function effectiveInventory(ctx, plan) {
  const sources = { ...plan.sourceInventory };
  const prefix = ctx.config.application.sourceDir + "/";
  for (const op of plan.operations) {
    if (!op.path.startsWith(prefix)) continue;
    const file = op.path.slice(prefix.length);
    if (op.after === null) delete sources[file];
    else sources[file] = op.after;
  }
  return sources;
}
async function withStagedPlan(ctx, plan, compile, signal) {
  const checkCancelled = () => {
    if (signal?.aborted) throw new Fault("CANCELLED", "Composer validation cancelled.", 6, "cancelled");
  };
  checkCancelled();
  await checkPreconditions(ctx, plan);
  const source3 = await safePath(ctx.root, ctx.config.application.sourceDir);
  const parent = await safePath(ctx.root, ".apexrest/composer/staging");
  await mkdir6(parent, { recursive: true, mode: 448 });
  const base = await mkdtemp(path8.join(parent, "plan-"));
  const directory = path8.join(base, "application");
  const expected = semanticDigest(effectiveInventory(ctx, plan));
  async function checkInput() {
    checkCancelled();
    if (semanticDigest(await inventory(directory)) !== expected)
      throw new Fault(
        "COMPOSITION_DRIFT",
        "Staged compiler input differs from the effective plan.",
        5,
        "conflict"
      );
    await checkPreconditions(ctx, plan);
    checkCancelled();
  }
  try {
    await cp2(source3, directory, { recursive: true, filter: withoutPreviewState(source3) });
    if (semanticDigest(await inventory(directory)) !== semanticDigest(plan.sourceInventory))
      throw new Fault("COMPOSITION_DRIFT", "Source changed while copying the compiler input.", 5, "conflict");
    for (const op of plan.operations) {
      if (!op.path.startsWith(ctx.config.application.sourceDir + "/")) continue;
      const file = await safePath(directory, op.path.slice(ctx.config.application.sourceDir.length + 1));
      if (op.content === null) await rm3(file, { force: true });
      else await atomicWrite(file, op.content);
    }
    await checkInput();
    const result2 = await compile(directory, checkInput);
    await checkInput();
    return result2;
  } finally {
    await rm3(base, { recursive: true, force: true });
  }
}
async function freeze(ctx, plan, out) {
  const text3 = documentText(validate(planSchema, plan));
  const frozen2 = await safePath(ctx.root, `.apexrest/composer/plans/${plan.digest}.json`);
  if (await exists(frozen2)) {
    if (await readFile8(frozen2, "utf8") !== text3)
      throw new Fault("PLAN_TAMPERED", "Immutable plan record changed.", 5);
  } else await atomicWrite(frozen2, text3);
  const destination = await safePath(ctx.root, out);
  if (!out.endsWith(".json") || out === ctx.config.toolchain.lockFile || out === "apexrest.json" || [
    ".git",
    ".agents",
    ".codex",
    ".apexrest-composer",
    ctx.config.application.sourceDir,
    ...Object.values(ctx.config.database)
  ].some((p) => out === p || out.startsWith(p + "/")) || out.startsWith(".apexrest/composer/") && !out.startsWith(".apexrest/composer/plans/") && out !== ".apexrest/composer/panel-plan.json" || out.startsWith(".apexrest/composer/plans/") && destination !== frozen2)
    throw new Fault(
      "COMPOSITION_SCOPE_DENIED",
      "Plan output cannot overwrite application source or tracked state.",
      5
    );
  if (await exists(destination) && destination !== frozen2) {
    try {
      await readDocument(ctx.root, out, planSchema, planLimits);
    } catch {
      throw new Fault("COMPOSITION_SCOPE_DENIED", "Existing output is not a Composer plan.", 5);
    }
  }
  await atomicWrite(destination, text3);
}
async function readPlan(ctx, file, expectedDigest) {
  const plan = await readDocument(ctx.root, file, planSchema, planLimits);
  if (plan.digest !== expectedDigest || planDigest(plan) !== plan.digest)
    throw new Fault("PLAN_TAMPERED", "Reviewed plan digest differs.", 5);
  const frozen2 = await readDocument(
    ctx.root,
    `.apexrest/composer/plans/${plan.digest}.json`,
    planSchema,
    planLimits
  );
  if (semanticDigest(frozen2) !== semanticDigest(plan))
    throw new Fault("PLAN_TAMPERED", "Plan differs from its original immutable record.", 5);
  return plan;
}
async function materialize(ctx, plan, options = {}) {
  if (plan.status !== "materializable" || planDigest(plan) !== plan.digest)
    throw new Fault("PLAN_BLOCKED", "Only an intact materializable plan can be applied.", 5);
  await readPlan(ctx, `.apexrest/composer/plans/${plan.digest}.json`, plan.digest);
  return withSourceWriter(
    ctx,
    async () => {
      const previous = await journal(ctx);
      if (plan.kind !== "composition") return applyRecovery(ctx, plan, previous, options);
      if (previous && previous.phase !== "completed")
        throw new Fault(
          "RECOVERY_REQUIRED",
          "Inspect the interrupted composition and create an explicit recovery plan.",
          5
        );
      await checkPreconditions(ctx, plan);
      if (options.signal?.aborted)
        throw new Fault("CANCELLED", "Composition cancelled before committing.", 6, "cancelled");
      if (!plan.state || !plan.lock)
        throw new Fault("PLAN_BLOCKED", "Materializable plan lacks durable state.", 5);
      const stateText = documentText(plan.state), lockText = documentText(plan.lock);
      const requested = [
        ...plan.operations.map((op) => ({
          path: op.path,
          before: op.before,
          after: op.after,
          content: op.content
        }))
      ];
      for (const [file, content] of [
        [".apexrest-composer/lock.json", lockText],
        [".apexrest-composer/state.json", stateText]
      ]) {
        const current = await bytes(ctx, file);
        if (current?.toString("utf8") !== content)
          requested.push({
            path: file,
            before: current ? hash(current) : null,
            after: hash(content),
            content
          });
      }
      if (!requested.length) {
        const receiptFile = ".apexrest/composer/receipt.json", existing2 = await bytes(ctx, receiptFile);
        const receipt = receiptFor(plan);
        let current = null;
        try {
          current = existing2 ? JSON.parse(existing2.toString("utf8")) : null;
        } catch {
          current = null;
        }
        if (current === null || canonical2(current) !== canonical2(receipt))
          await durable(ctx, receiptFile, documentText(receipt));
        return {
          status: "no-op",
          manifest: await applicationManifest(ctx, plan.sourceInventory, plan.sourceInventory),
          generationDigest: plan.state.generationDigest,
          stateDigest: semanticDigest(plan.state),
          changedFiles: [],
          qualification: plan.validation === "compiler" ? "offline-compiler" : "source-only"
        };
      }
      if (previous)
        await durable(
          ctx,
          `.apexrest/composer/journals/${previous.id}.json`,
          JSON.stringify(previous, null, 2) + "\n"
        );
      const record = {
        schemaVersion: 1,
        id: randomUUID5(),
        phase: "prepared",
        plan,
        records: [],
        completed: [],
        previousReceipt: (await bytes(ctx, ".apexrest/composer/receipt.json"))?.toString("utf8") ?? null
      };
      for (const entry2 of requested) record.records.push(await prepareEntry(ctx, entry2, "COMPOSITION_DRIFT"));
      await durable(ctx, activeJournal, JSON.stringify(record, null, 2) + "\n");
      try {
        await options.boundary?.("prepared", activeJournal);
        record.phase = "writing";
        await durable(ctx, activeJournal, JSON.stringify(record, null, 2) + "\n");
        await options.boundary?.("writing", activeJournal);
        for (const entry2 of record.records) {
          await writeEntry(ctx, entry2, "write", options);
          record.completed.push(entry2.path);
          await durable(ctx, activeJournal, JSON.stringify(record, null, 2) + "\n");
          await options.boundary?.("checkpoint", entry2.path);
        }
        const expectedSources = effectiveInventory(ctx, plan);
        const checkPostimages = async () => {
          for (const entry2 of record.records) {
            const after = await bytes(ctx, entry2.path);
            if ((after ? hash(after) : null) !== entry2.after)
              throw new Fault("RECOVERY_REQUIRED", "Concurrent changes detected before completion.", 5);
          }
          if (semanticDigest(await inventory(await safePath(ctx.root, ctx.config.application.sourceDir))) !== semanticDigest(expectedSources))
            throw new Fault("RECOVERY_REQUIRED", "Application changed during materialization.", 5);
        };
        await checkPostimages();
        const receipt = receiptFor(plan), receiptText = JSON.stringify(receipt, null, 2) + "\n";
        await options.boundary?.("before-receipt", ".apexrest/composer/receipt.json");
        await durable(ctx, ".apexrest/composer/receipt.json", receiptText);
        await options.boundary?.("after-receipt", ".apexrest/composer/receipt.json");
        await options.boundary?.("before-complete", activeJournal);
        await checkPostimages();
        if ((await bytes(ctx, ".apexrest/composer/receipt.json"))?.toString("utf8") !== receiptText)
          throw new Fault("RECOVERY_REQUIRED", "Composition receipt changed before completion.", 5);
        record.phase = "completed";
        await durable(ctx, activeJournal, JSON.stringify(record, null, 2) + "\n");
        const manifest = await applicationManifest(ctx, plan.sourceInventory, expectedSources, record.id);
        committedView(ctx, manifest, record.records);
        return {
          status: "materialized",
          ...receipt,
          manifest,
          changedFiles: record.records.map((e) => e.path)
        };
      } catch (error) {
        if (error instanceof Fault && error.code === "RECOVERY_REQUIRED") throw error;
        throw new Fault(
          "RECOVERY_REQUIRED",
          "Local writes may be partial. Preserve the journal and request explicit recovery.",
          5
        );
      }
    },
    "composer"
  );
}
async function recoveryPlan(ctx, action) {
  const record = await journal(ctx);
  if (!record || record.phase === "completed")
    throw new Fault("RECOVERY_NOT_REQUIRED", "No interrupted composition requires recovery.", 5);
  await requireFrozenPlan(ctx, record.plan);
  for (const entry2 of record.records) {
    const current = await bytes(ctx, entry2.path), digest6 = current ? hash(current) : null;
    if (digest6 !== entry2.before && digest6 !== entry2.after)
      throw new Fault("RECOVERY_CONFLICT", "Recovery cannot overwrite an unrecognized concurrent edit.", 5);
  }
  const stateFile = await safePath(ctx.root, ".apexrest-composer/state.json");
  const state = await exists(stateFile) ? await readDocument(ctx.root, ".apexrest-composer/state.json", stateSchema) : null;
  const plan = {
    ...record.plan,
    kind: action === "resume" ? "recovery-resume" : "recovery-restore",
    sourceInventory: await inventory(await safePath(ctx.root, ctx.config.application.sourceDir)),
    stateDigest: state ? semanticDigest(state) : null,
    blueprintDigest: semanticDigest(await readDocument(ctx.root, record.plan.blueprintPath, blueprintSchema)),
    recovery: {
      journalId: record.id,
      sourcePlanDigest: record.plan.digest,
      recordsDigest: semanticDigest(record.records)
    },
    operations: await Promise.all(
      record.records.map(async (e) => {
        const current = await bytes(ctx, e.path), content = action === "restore" ? e.preimage : e.content;
        return {
          path: e.path,
          before: current ? hash(current) : null,
          after: content === null ? null : hash(content),
          content,
          reason: "recovery-" + action
        };
      })
    ),
    diagnostics: [
      {
        code: "EXPLICIT_LOCAL_RECOVERY",
        severity: "info",
        message: `Reviewed ${action} of a partial filesystem composition. No database recovery is performed.`
      }
    ]
  };
  plan.digest = planDigest(plan);
  return validate(planSchema, plan);
}
async function applyRecovery(ctx, plan, record, options) {
  if (!record || record.phase === "completed")
    throw new Fault("RECOVERY_NOT_REQUIRED", "No interrupted journal.", 5);
  if (plan.recovery?.journalId !== record.id || plan.recovery.sourcePlanDigest !== record.plan.digest || plan.recovery.recordsDigest !== semanticDigest(record.records))
    throw new Fault("RECOVERY_CONFLICT", "Recovery plan binds another journal.", 5);
  await requireFrozenPlan(ctx, record.plan);
  for (const entry2 of record.records) requireWriteScope(ctx, entry2, true);
  for (const operation of plan.operations) requireWriteScope(ctx, operation, true);
  if (canonical2(plan.operations.map((operation) => operation.path)) !== canonical2(record.records.map((entry2) => entry2.path)))
    throw new Fault("RECOVERY_CONFLICT", "Recovery plan write set differs from its journal.", 5);
  await checkPreconditions(ctx, { ...plan, operations: [] });
  const restore = plan.kind === "recovery-restore";
  for (const entry2 of [...record.records].sort(
    (a, b) => restore ? record.records.indexOf(b) - record.records.indexOf(a) : record.records.indexOf(a) - record.records.indexOf(b)
  )) {
    await writeEntry(ctx, entry2, restore ? "restore" : "resume", options);
  }
  for (const entry2 of record.records) {
    const current = await bytes(ctx, entry2.path);
    if ((current ? hash(current) : null) !== (restore ? entry2.before : entry2.after))
      throw new Fault("RECOVERY_CONFLICT", "Concurrent edit before recovery completion.", 5);
  }
  if (restore) await durable(ctx, ".apexrest/composer/receipt.json", record.previousReceipt);
  if (!restore && plan.state && plan.lock)
    await durable(ctx, ".apexrest/composer/receipt.json", documentText(receiptFor(record.plan)));
  record.completed = record.records.map((e) => e.path);
  record.phase = "completed";
  await durable(ctx, activeJournal, JSON.stringify(record, null, 2) + "\n");
  return {
    status: restore ? "restored" : "materialized",
    databaseEffects: [],
    changedFiles: record.records.map((e) => e.path)
  };
}
async function deploymentBinding(ctx) {
  const pending = await journal(ctx);
  if (pending && pending.phase !== "completed")
    throw new Fault("RECOVERY_REQUIRED", "Interrupted composition must be recovered before deployment.", 5);
  const file = await safePath(ctx.root, ".apexrest/composer/receipt.json");
  const stateFile = await safePath(ctx.root, ".apexrest-composer/state.json");
  if (!await exists(file)) {
    if (await exists(stateFile))
      throw new Fault(
        "COMPOSITION_RECEIPT_MISSING",
        "Tracked Composer state requires its local materialization receipt.",
        5
      );
    return null;
  }
  const receipt = JSON.parse(await readFile8(file, "utf8"));
  if (receipt.qualification !== "offline-compiler")
    throw new Fault(
      "COMPOSITION_UNQUALIFIED",
      "Source-only Composer drafts cannot bind into deployment plans; replan with compiler validation.",
      5
    );
  const state = await readDocument(ctx.root, ".apexrest-composer/state.json", stateSchema);
  const blueprintDigest = semanticDigest(
    await readDocument(ctx.root, receipt.blueprintPath, blueprintSchema)
  );
  const lock = await readDocument(ctx.root, ".apexrest-composer/lock.json", lockSchema), lockDigest = semanticDigest(lock);
  if (lock.catalogDigest !== (await loadCatalog(ctx.root)).digest || state.lockDigest !== lockDigest)
    throw new Fault("COMPOSITION_DRIFT", "Catalog or tracked lock changed.", 5);
  if (receipt.stateDigest !== semanticDigest(state) || receipt.generationDigest !== state.generationDigest || receipt.blueprintDigest !== blueprintDigest || receipt.lockDigest !== lockDigest)
    throw new Fault("COMPOSITION_DRIFT", "Composition receipt, blueprint, state or lock changed.", 5);
  for (const owner of Object.values(state.owners))
    if (owner.mode !== "detached")
      for (const [file2, digest6] of Object.entries(owner.files)) {
        const source3 = await bytes(ctx, ctx.config.application.sourceDir + "/" + file2);
        if (!source3 || hash(source3) !== digest6)
          throw new Fault(
            "COMPOSITION_DRIFT",
            "Managed source changed after materialization; replan before deployment.",
            5
          );
      }
  if (Object.keys(state.sharedResources ?? {}).length) {
    const root = await safePath(ctx.root, ctx.config.application.sourceDir), sources = {};
    for (const file2 of Object.keys(await inventory(root)).filter((file3) => file3.endsWith(".apx"))) {
      const source3 = await bytes(ctx, ctx.config.application.sourceDir + "/" + file2);
      if (!source3 || !Buffer.from(source3.toString("utf8")).equals(source3))
        throw new Fault("COMPOSITION_DRIFT", "Shared resource source is missing or invalid UTF-8.", 5);
      sources[file2] = source3.toString("utf8");
    }
    verifySharedLovs(state.sharedResources, sources);
  }
  return {
    generationDigest: receipt.generationDigest,
    blueprintDigest,
    stateDigest: receipt.stateDigest,
    lockDigest,
    catalogDigest: (await loadCatalog(ctx.root)).digest,
    blueprintPath: receipt.blueprintPath
  };
}

// packages/core/src/composer/service.ts
import { readFile as readFile10 } from "node:fs/promises";

// packages/core/src/apex-capabilities.ts
var apexCapabilitiesQuery = `with
  configured_application as (
    select locked_by,is_working_copy,working_copy_name from apex_applications
    where owner=:p_owner and workspace=:p_workspace and application_id=:p_app_id
  ),
  visible_api as (
    select distinct s.synonym_name package_name, p.procedure_name
    from all_synonyms s
    join all_procedures p on p.owner=s.table_owner and p.object_name=s.table_name
    where s.owner='PUBLIC' and s.db_link is null and p.object_type='PACKAGE'
      and s.synonym_name in ('DBMS_CLOUD','APEX_APPLICATION_ADMIN','APEX_WORKFLOW','APEX_HUMAN_TASK')
  ),
  requested_api as (
    select 'dbms-cloud' capability, 'DBMS_CLOUD' package_name,
      cast(null as varchar2(128)) procedure_name from dual
    union all select 'application-lock', 'APEX_APPLICATION_ADMIN', 'LOCK_APPLICATION' from dual
    union all select 'application-unlock', 'APEX_APPLICATION_ADMIN', 'UNLOCK_APPLICATION' from dual
    union all select 'working-copy-create', 'APEX_APPLICATION_ADMIN', 'CREATE_WORKING_COPY' from dual
    union all select 'deep-data-security-api', 'APEX_APPLICATION_ADMIN', 'SET_DEEP_SEC' from dual
    union all select 'workflow-instance-migration', 'APEX_WORKFLOW', 'MIGRATE_INSTANCE' from dual
    union all select 'human-task-outcome', 'APEX_HUMAN_TASK', 'SET_TASK_OUTCOME' from dual
  ),
  observations as (
    select 'apex-version' capability,
      case when count(*)=1 then 'observed' else 'unknown' end status,
      case when count(*)=1 then min(version_no) end observed_value,
      'APEX_RELEASE; release alone does not establish feature readiness' evidence_scope
    from apex_release
    union all
    select 'database-version',
      case when count(*)=1 then 'observed' else 'unknown' end,
      case when count(*)=1 then min(version_full) end,
      'PRODUCT_COMPONENT_VERSION; release alone does not establish feature readiness'
    from product_component_version where product like 'Oracle%Database%'
    union all
    select r.capability,
      case when exists (select 1 from visible_api a where a.package_name=r.package_name
        and (r.procedure_name is null or a.procedure_name=r.procedure_name))
        then 'observed' else 'not-observed' end,
      r.package_name || case when r.procedure_name is not null then '.' || r.procedure_name end,
      'ALL_PROCEDURES via PUBLIC synonym; metadata visibility only, execution not tested'
    from requested_api r
    union all select 'deep-data-security-runtime', 'operator-verification-required', null,
      'Verify database feature enablement, end-user identity propagation, Data Roles and Data Grants' from dual
    union all select 'oci-iam', 'operator-verification-required', null,
      'Verify the intended managed identity and least-privilege OCI IAM policies externally' from dual
    union all select 'oci-credential-binding', 'operator-verification-required', null,
      'Verify the exact DBMS_CLOUD credential and parsing-schema binding; no credential contents read' from dual
    union all select 'outbound-network', 'operator-verification-required', null,
      'Verify parsing-schema ACLs, HTTPS trust, endpoints and WEBSERVICE_USE_SCHEMA_ACL; no outbound call made' from dual
    union all select 'application-lock-state',
      case when count(*)=1 then 'observed' else 'unknown' end,
      case when count(*)=1 then nvl(min(locked_by), 'NULL (no recorded lock owner)') end,
      'Configured APEX_APPLICATIONS.LOCKED_BY only; no lock acquired or released'
      from configured_application
    union all select 'working-copy-state',
      case when count(*)=1 then 'observed' else 'unknown' end,
      case when count(*)=1 then min(is_working_copy) end,
      'Configured APEX_APPLICATIONS.IS_WORKING_COPY only; no copy created, refreshed or merged'
      from configured_application
    union all select 'working-copy-name',
      case when count(*)=1 then 'observed' else 'unknown' end,
      case when count(*)=1 then nvl(min(working_copy_name), 'NULL (no Working Copy name)') end,
      'Configured APEX_APPLICATIONS.WORKING_COPY_NAME only; parent application is not inferred'
      from configured_application
  )
select capability,status,observed_value,evidence_scope from observations
where sys_context('USERENV','CURRENT_SCHEMA')=:p_owner
order by capability`;

// packages/core/src/metadata.ts
var metadataOffset = external_exports.number().int().min(0).max(1e5);
var metadataLimit = external_exports.number().int().min(1).max(100);
var metadataRequest = external_exports.strictObject({
  kind: external_exports.enum([
    "objects",
    "columns",
    "constraints",
    "constraint-columns",
    "signatures",
    "applications",
    "pages",
    "apex-capabilities",
    "runtime-errors",
    "page-timings"
  ]),
  schema: identifier,
  name: identifier.optional(),
  offset: metadataOffset.default(0),
  limit: metadataLimit.default(30)
});
var metadataRequests = external_exports.array(metadataRequest).min(1).max(8);
var metadataBatchRequest = external_exports.strictObject({ requests: metadataRequests });
var metadataInputSchema = external_exports.strictObject({
  kind: metadataRequest.shape.kind.optional(),
  schema: metadataRequest.shape.schema.optional(),
  name: metadataRequest.shape.name,
  offset: metadataOffset.optional(),
  limit: metadataLimit.optional(),
  requests: metadataRequests.optional(),
  debugTimings: external_exports.boolean().optional()
});
var queries = {
  "apex-capabilities": apexCapabilitiesQuery,
  // Runtime diagnosis of the mapped application from the APEX activity log (kept about two weeks
  // by default). No user, session, address or request value is read; error text is database content.
  "runtime-errors": `select page_id,page_name,to_char(view_date,'YYYY-MM-DD"T"HH24:MI:SS') viewed_at,page_view_type,error_on_component_type,error_on_component_name,error_message from apex_workspace_activity_log where application_id=:p_app_id and workspace=:p_workspace and error_message is not null order by view_date desc`,
  "page-timings": "select page_id,page_name,count(*) page_views,round(avg(elapsed_time),3) avg_seconds,round(max(elapsed_time),3) max_seconds,sum(case when error_message is not null then 1 else 0 end) errors from apex_workspace_activity_log where application_id=:p_app_id and workspace=:p_workspace and view_date > sysdate - 7 group by page_id,page_name order by avg(elapsed_time) desc",
  objects: "select object_name, object_type from all_objects where owner=:p_owner and object_type in ('TABLE','VIEW','PACKAGE') and (:p_name is null or object_name=:p_name) order by object_name, object_type",
  columns: "select table_name,column_name,data_type,data_type_owner,data_length,char_length,char_used,data_precision,data_scale,nullable,column_id from all_tab_columns where owner=:p_owner and table_name=:p_name order by column_id",
  constraints: "select table_name,constraint_name,constraint_type,r_owner,r_constraint_name,status,validated from all_constraints where owner=:p_owner and table_name=:p_name order by constraint_name",
  "constraint-columns": "select c.table_name,c.constraint_name,c.constraint_type,c.status,c.validated,cc.column_name,cc.position,c.r_owner,c.r_constraint_name,rc.table_name referenced_table,rcc.column_name referenced_column from all_constraints c join all_cons_columns cc on cc.owner=c.owner and cc.constraint_name=c.constraint_name and cc.table_name=c.table_name left join all_constraints rc on rc.owner=c.r_owner and rc.constraint_name=c.r_constraint_name and rc.owner=:p_owner left join all_cons_columns rcc on rcc.owner=rc.owner and rcc.constraint_name=rc.constraint_name and rcc.position=cc.position where c.owner=:p_owner and c.table_name=:p_name order by c.constraint_name,cc.position",
  signatures: "select package_name,object_name,argument_name,position,sequence,data_level,in_out,data_type,type_owner,type_name,type_subname,defaulted,overload,subprogram_id from all_arguments where owner=:p_owner and package_name=:p_name order by object_name,overload,sequence",
  applications: "select application_id,application_name,alias from apex_applications where owner=:p_owner and application_id=:p_app_id order by application_id",
  pages: "select application_id,page_id,page_name,page_alias from apex_application_pages where application_id=:p_app_id and workspace=:p_workspace order by page_id"
};
async function metadataRead(adapter, env, connection, value, debugTimings = false, signal, selected) {
  const checkActive = () => {
    if (signal?.aborted) throw new Fault("CANCELLED", "Metadata read cancelled.", 6, "cancelled");
  };
  checkActive();
  const input = parse(external_exports.union([metadataRequest, metadataBatchRequest]), value);
  const batch = "requests" in input;
  const requests = batch ? input.requests : [input];
  for (const r of requests) {
    if (selected ? !r.name || r.schema !== selected.owner || !selected.names.has(r.name) || !["objects", "columns", "constraints", "constraint-columns"].includes(r.kind) : r.schema !== env.parsingSchema)
      throw new Fault("SCHEMA_DENIED", "Metadata is restricted to the configured parsing schema.", 4);
    if (["columns", "constraints", "constraint-columns", "signatures"].includes(r.kind) && !r.name)
      throw new Fault("OBJECT_REQUIRED", "Select a specific object first.", 2);
  }
  const selectedConstraints = "select c.table_name,c.constraint_name,c.constraint_type,c.status,c.validated,cc.column_name,cc.position,c.r_owner,c.r_constraint_name from all_constraints c join all_cons_columns cc on cc.owner=c.owner and cc.constraint_name=c.constraint_name and cc.table_name=c.table_name where c.owner=:p_owner and c.table_name=:p_name order by c.constraint_name,cc.position";
  const query2 = (r) => ({
    sql: (selected && r.kind === "constraint-columns" ? selectedConstraints : queries[r.kind]) + " offset :p_offset rows fetch next :p_limit rows only",
    bindings: {
      p_owner: r.schema,
      p_name: r.name ?? "",
      p_app_id: env.applicationId,
      p_workspace: env.workspace,
      p_offset: r.offset,
      p_limit: r.limit
    }
  });
  const page2 = (r, rows2) => ({
    dataClassification: "untrusted_database_content",
    rows: rows2,
    offset: r.offset,
    nextOffset: rows2.length === r.limit ? r.offset + r.limit : null
  });
  const rows = await adapter.jsonQueryBatch(
    [
      { sql: targetIdentitySql, bindings: { p_workspace: env.workspace, p_app_id: env.applicationId } },
      ...requests.map(query2)
    ],
    connection,
    signal,
    "metadata-batch",
    debugTimings
  );
  checkActive();
  if (rows.length !== requests.length + 1)
    throw new Fault("EMPTY_QUERY_RESULT", "SQLcl did not answer every metadata request.", 1);
  await adapter.verifyTarget(env, connection, rows[0], signal);
  checkActive();
  if (!batch) return page2(input, rows[1]);
  const results = requests.map((r, index) => ({
    index,
    kind: r.kind,
    ...r.name ? { name: r.name } : {},
    ...page2(r, rows[index + 1])
  }));
  return { results, targetVerifiedOnce: true };
}

// packages/core/src/composer/planner.ts
import { readFile as readFile9, readdir as readdir5 } from "node:fs/promises";

// packages/core/src/authoring-identities.ts
function allocatePage(used, requested) {
  if (requested !== void 0) {
    if (!Number.isSafeInteger(requested) || requested < 1 || requested > 99999 || used.has(requested))
      throw new Fault("ALLOCATION_CONFLICT", "Occupied or invalid page " + requested + ".", 5, "conflict");
    used.add(requested);
    return requested;
  }
  for (let page2 = 100; page2 < 9999; page2++)
    if (!used.has(page2)) {
      used.add(page2);
      return page2;
    }
  throw new Fault("ALLOCATION_EXHAUSTED", "No available page identity.", 5);
}
function declarationIdentity(project, file, page2, ancestors, kind, id2) {
  const key = { namespace: "apexlang", project, file, page: page2, ancestors, kind, id: id2 };
  return { ...key, identity: hash(canonical(key)) };
}
function executionMapping(value) {
  if (!/^[1-9]\d{0,37}$/u.test(value))
    throw new Fault(
      "EXECUTION_MAPPING_INVALID",
      "Expected an exact positive Oracle decimal execution mapping identifier.",
      2
    );
  return value;
}
function scaffoldMapping(page2, slot) {
  if (!Number.isSafeInteger(page2) || page2 < 1 || page2 > 99999 || !Number.isSafeInteger(slot) || slot < 0 || slot >= 1e3)
    throw new Fault("ALLOCATION_CONFLICT", "Invalid page process allocation.", 5);
  return executionMapping((760000000000000n + BigInt(page2) * 1000n + BigInt(slot) + 1n).toString());
}
function processMappings(source3, document) {
  const mappings = /* @__PURE__ */ new Map();
  for (const page2 of (document ?? new ApexLangDocument(source3)).roots) {
    if (page2.kind !== "page") continue;
    for (const node2 of page2.children) {
      if (node2.kind !== "process") continue;
      const prop = node2.properties.get("advanced.executionMappingIdentifier");
      if (!prop || prop.value === "null") continue;
      if (mappings.has(node2.key)) throw new Fault("ALLOCATION_CONFLICT", "Ambiguous process " + node2.key, 5);
      mappings.set(node2.key, executionMapping(prop.value));
    }
  }
  return mappings;
}

// packages/core/src/composer/binding.ts
function keyFields(entity) {
  return entity.read.key.map((key) => {
    const entries = Object.entries(entity.read.fields).filter(
      ([name4, field]) => name4 === key || field.column === key
    );
    if (entries.length > 1)
      throw new Fault("KEY_MAPPING_AMBIGUOUS", "A key part must identify exactly one projected field.", 5);
    const entry2 = entries[0];
    if (!entry2) throw new Fault("KEY_MAPPING_MISSING", "Every key part must map to a projected field.", 5);
    return entry2[0];
  });
}
var unsafeSql = () => new Fault("CONTRACT_SQL_UNSAFE", "Row predicates accept reviewed expressions only.", 5);
var untrustedContext = () => new Fault("AUTH_CONTEXT_UNTRUSTED", "Row access may only use server-owned APEX session bindings.", 5);
var serverBinds = /* @__PURE__ */ new Set(["APP_USER", "APP_ID", "APP_SESSION"]);
var safeFunctions = /* @__PURE__ */ new Set([
  "UPPER",
  "LOWER",
  "TRIM",
  "TRUNC",
  "NVL",
  "COALESCE",
  "LENGTH",
  "SUBSTR",
  "INSTR",
  "TO_CHAR",
  "TO_NUMBER",
  "TO_DATE",
  "APEX_AUTHORIZATION.IS_AUTHORIZED"
]);
var groupingWords = /* @__PURE__ */ new Set(["AND", "OR", "NOT", "IN"]);
var scalarWords = /* @__PURE__ */ new Set([
  ...groupingWords,
  "IS",
  "NULL",
  "TRUE",
  "FALSE",
  "BETWEEN",
  "LIKE",
  "ESCAPE",
  "SYSDATE",
  "SYSTIMESTAMP",
  "CURRENT_DATE",
  "CURRENT_TIMESTAMP",
  "LOCALTIMESTAMP"
]);
var deniedWords = /^(?:SELECT|WITH|COMMIT|ROLLBACK|SAVEPOINT|GRANT|REVOKE|INSERT|UPDATE|DELETE|MERGE|DROP|ALTER|CREATE|TRUNCATE|EXECUTE|IMMEDIATE|HOST|CONNECT|BEGIN|DECLARE|CALL|LOCK)$/;
var deniedOwners = /^(?:DBMS_|UTL_|WWV_|OWA_|APEX_(?!AUTHORIZATION$)|(?:OWA|HTP|HTF|SYS)$)/;
var tokens = {
  space: /[ \t]+/y,
  string: /'(?:[^']|'')*'/y,
  number: /\d+(?:\.\d+)?/y,
  bind: /:([A-Za-z][A-Za-z0-9_]*)/y,
  name: /[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*){0,2}/y,
  operator: /<>|!=|\^=|<=|>=|=|<|>|\(|\)|,|\+|-|\*|\//y
};
function match(pattern, value, at) {
  pattern.lastIndex = at;
  return pattern.exec(value);
}
function expression(value, context2 = {}) {
  const qualifiers = new Set(
    (context2.qualifiers ?? []).flatMap((q) => [q, q.split(".").at(-1)]).map((q) => q.toUpperCase())
  );
  const columns = new Set((context2.columns ?? []).map((column2) => column2.toUpperCase()));
  if (!value.trim() || value.length > 4e3) throw unsafeSql();
  if (/:\s*"/.test(value)) throw untrustedContext();
  if (/[\x00-\x08\x0a-\x1f\x7f;`&#$"@{}\[\]|]|--|\/\*|\*\//.test(value)) throw unsafeSql();
  let at = 0, depth = 0;
  while (at < value.length) {
    let found;
    if (found = match(tokens.space, value, at)) at += found[0].length;
    else if (found = match(tokens.string, value, at)) at += found[0].length;
    else if (found = match(tokens.bind, value, at)) {
      if (!serverBinds.has(found[1].toUpperCase())) throw untrustedContext();
      at += found[0].length;
    } else if (found = match(tokens.name, value, at)) {
      const name4 = found[0].toUpperCase(), parts = name4.split(".");
      at += found[0].length;
      if (parts.some((part) => deniedWords.test(part)) || deniedOwners.test(parts[0])) {
        if (!safeFunctions.has(name4)) throw unsafeSql();
      }
      if (value[at] === "'") throw unsafeSql();
      const next2 = value.slice(at).match(/^[ \t]*(.)/)?.[1];
      const column2 = parts.at(-1);
      const qualifier = parts.slice(0, -1).join(".");
      if (next2 === "(") {
        if (!safeFunctions.has(name4) && !groupingWords.has(name4)) throw unsafeSql();
      } else if (!(parts.length === 1 && scalarWords.has(name4)) && !(columns.has(column2) && (!qualifier || qualifiers.has(qualifier)))) {
        throw unsafeSql();
      }
    } else if (found = match(tokens.number, value, at)) at += found[0].length;
    else if (found = match(tokens.operator, value, at)) {
      if (found[0] === "(") depth++;
      if (found[0] === ")" && --depth < 0) throw unsafeSql();
      at += found[0].length;
    } else if (value[at] === ":") throw untrustedContext();
    else throw unsafeSql();
  }
  if (depth !== 0) throw unsafeSql();
  return value;
}
function oracleName(value) {
  const text3 = String(value ?? "");
  return /^".*"$/.test(text3) ? text3.slice(1, -1) : text3.toUpperCase();
}
var sameName = (a, b) => oracleName(a) === oracleName(b);
function predicateColumnNames(rows) {
  return rows.map((row) => row.COLUMN_NAME).filter((name4) => typeof name4 === "string" && /^[A-Z][A-Z0-9_]*$/.test(name4));
}
function oracleType(value) {
  return String(value ?? "").toUpperCase().replace(/\(\s*\d+(?:\s*,\s*\d+)?\s*\)/g, "").replace(/\s+/g, " ").trim();
}
var entry = (record, name4) => Object.entries(record).find(([key]) => sameName(key, name4))?.[1];
function bind(blueprint, instance, metadata) {
  const ref = instance.bindings.records;
  if (!ref.startsWith("entity:"))
    throw new Fault("BINDING_MISSING", "Expected an explicit entity binding.", 5);
  const entity = blueprint.entities[ref.slice(7)];
  if (!entity) throw new Fault("BINDING_MISSING", "Entity binding is absent.", 5);
  if (!Object.keys(entity.read.fields).length || Object.keys(entity.read.fields).length > 32)
    throw new Fault("CONTRACT_FIELD_LIMIT", "Entities support 1\u201332 scalar fields.", 5);
  const fieldNames = Object.keys(entity.read.fields);
  if (fieldNames.some((field) => !/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(field)) || new Set(fieldNames.map((field) => field.toUpperCase())).size !== fieldNames.length)
    throw new Fault(
      "FIELD_SYMBOL_COLLISION",
      "Field names must form unique case-insensitive APEX item suffixes.",
      5
    );
  const keys = keyFields(entity), auth = blueprint.contracts[entity.authorization.readContract];
  if (new Set(keys).size !== keys.length)
    throw new Fault("KEY_MAPPING_DUPLICATE", "Each ordered key part must occur once.", 5);
  if (!auth || auth.kind !== "authorization" || !auth.rowPredicate)
    throw new Fault("AUTH_CONTRACT_MISSING", "A reviewed server row-read contract is required.", 5);
  const object = metadata && entry(metadata.objects, entity.read.object);
  if (metadata && !object)
    throw new Fault("OBJECT_BINDING_MISSING", "The selected Oracle object was not verified.", 5);
  const columns = object ? predicateColumnNames(object.columns) : [...Object.values(entity.read.fields).map((field) => field.column), ...auth.predicateColumns ?? []];
  const predicate = expression(auth.rowPredicate, { qualifiers: [entity.read.object], columns });
  if (entity.read.kind === "oracle-view") {
    const key = blueprint.contracts[entity.read.keyContract ?? ""];
    if (!key || key.kind !== "key" || JSON.stringify(key.fields) !== JSON.stringify(keys))
      throw new Fault("KEY_CONTRACT_MISSING", "Views require an explicit ordered key contract.", 5);
  }
  if (new Set(Object.values(entity.read.fields).map((f) => f.column.toUpperCase())).size !== Object.keys(entity.read.fields).length)
    throw new Fault("COLUMN_COLLISION", "Projected field mappings must be unique.", 5);
  for (const name4 of [
    ...instance.parameters.editableFields,
    instance.parameters.groupField,
    instance.parameters.filterField,
    instance.parameters.detailField,
    instance.parameters.timeField,
    instance.parameters.parentField
  ].filter(Boolean))
    if (!entity.read.fields[name4])
      throw new Fault("FIELD_MAPPING_MISSING", "A selected field is not in the entity contract.", 5);
  const writable = instance.parameters.createEnabled || instance.parameters.editEnabled;
  let command;
  let writeExpression;
  if (writable) {
    if (keys.length !== 1)
      throw new Fault("COMPOSITE_WRITE_UNSUPPORTED", "Write CRUD requires one scalar key.", 5);
    const version2 = entity.capabilities.optimisticLock?.field;
    if (!version2 || entity.read.fields[version2]?.type !== "integer" || !entity.read.fields[version2] || entity.read.fields[version2].nullable || entity.read.fields[keys[0]].nullable)
      throw new Fault("OPTIMISTIC_LOCK_MISSING", "Persisted key/version fields must be non-null.", 5);
    if (instance.parameters.editableFields.some((field) => keys.includes(field) || field === version2))
      throw new Fault("MASS_ASSIGNMENT_DENIED", "Key and row version are server managed.", 5);
    if (!["string", "integer", "decimal"].includes(entity.read.fields[keys[0]].type) || instance.parameters.editableFields.some((f) => entity.read.fields[f].type === "boolean"))
      throw new Fault(
        "WRITE_TYPE_UNSUPPORTED",
        "This write adapter supports text/numeric keys and scalar text/number/date/timestamp fields.",
        5
      );
    const ref2 = instance.bindings.saveRecord;
    command = ref2?.startsWith("command:") ? blueprint.commands[ref2.slice(8)] : void 0;
    if (!command)
      throw new Fault("COMMAND_BINDING_MISSING", "Write mode requires an explicit API command.", 5);
    const signature = blueprint.contracts[command.signatureRef], writeAuth = blueprint.contracts[command.authorizationContract], errors = blueprint.contracts[command.errorContract];
    if (!signature || signature.kind !== "command" || signature.transaction !== "caller-owned" || !signature.parameters || !writeAuth || writeAuth.kind !== "authorization" || !errors || errors.kind !== "errors" || command.authorizationContract !== entity.authorization.writeContract)
      throw new Fault(
        "COMMAND_CONTRACT_MISSING",
        "Write mode requires exact reviewed signature, authorization and error contracts.",
        5
      );
    if (!writeAuth.expression)
      throw new Fault(
        "AUTH_CONTRACT_MISSING",
        "Write authorization requires a reviewed server expression.",
        5
      );
    writeExpression = expression(writeAuth.expression);
    if (command.outputs.recordKey.from === command.outputs.recordVersion.from)
      throw new Fault(
        "COMMAND_ARGUMENT_MISMATCH",
        "Record key and version require distinct API output arguments.",
        5
      );
    const supplied = /* @__PURE__ */ new Set([
      ...Object.keys(command.inputs),
      ...Object.values(command.outputs).map((o) => o.from)
    ]);
    if (Object.keys(signature.parameters).some((p) => !supplied.has(p)) || [...supplied].some((p) => !signature.parameters[p]))
      throw new Fault("COMMAND_ARGUMENT_MISMATCH", "Every exact signature argument must be mapped.", 5);
    const types = (field) => {
      const type = entity.read.fields[field]?.type;
      return type === "integer" || type === "decimal" ? ["NUMBER", "PLS_INTEGER", "BINARY_INTEGER"] : type === "date" ? ["DATE"] : type === "timestamp" ? ["TIMESTAMP"] : ["VARCHAR2", "CHAR", "NVARCHAR2", "NCHAR"];
    };
    for (const [argument, mapping] of Object.entries(command.inputs)) {
      const field = mapping.from.replace(/^record\./, "");
      if (mapping.mode === "in-out" && field !== keys[0])
        throw new Fault(
          "COMMAND_ARGUMENT_MISMATCH",
          "Only the record key supports IN OUT in this adapter.",
          5
        );
      if (!types(field).includes(signature.parameters[argument]?.type ?? ""))
        throw new Fault(
          "COMMAND_ARGUMENT_MISMATCH",
          "API argument scalar datatype differs from the field contract.",
          5
        );
      if (!mapping.from.startsWith("record.") || !entity.read.fields[field] || signature.parameters[argument]?.mode !== mapping.mode)
        throw new Fault(
          "COMMAND_ARGUMENT_MISMATCH",
          "API argument mode or field mapping does not match its contract.",
          5
        );
      if (!keys.includes(field) && field !== version2 && !instance.parameters.editableFields.includes(field))
        throw new Fault(
          "COMMAND_INPUT_UNAVAILABLE",
          "API inputs must map to an editable field or the managed record key/version.",
          5
        );
    }
    if (!types(keys[0]).includes(signature.parameters[command.outputs.recordKey.from]?.type ?? "") || !types(version2).includes(signature.parameters[command.outputs.recordVersion.from]?.type ?? ""))
      throw new Fault("COMMAND_ARGUMENT_MISMATCH", "Key/version output datatypes differ from the entity.", 5);
    if (!Object.values(command.inputs).some((m) => m.from === "record." + version2 && m.mode === "in"))
      throw new Fault("OPTIMISTIC_LOCK_MISSING", "Expected version must be passed explicitly to the API.", 5);
    for (const output of Object.values(command.outputs))
      if (!["out", "in-out"].includes(signature.parameters[output.from]?.mode ?? ""))
        throw new Fault("COMMAND_ARGUMENT_MISMATCH", "API key/version outputs must be OUT or IN OUT.", 5);
    if (metadata) {
      const rows = entry(metadata.signatures, command.package)?.filter(
        (row) => sameName(row.OBJECT_NAME, command.procedure)
      ) ?? [];
      const overloads = new Set(rows.map((row) => String(row.OVERLOAD ?? row.SUBPROGRAM_ID ?? "")));
      if (overloads.size !== 1 && !signature.overload)
        throw new Fault("COMMAND_OVERLOAD_AMBIGUOUS", "An exact reviewed API overload is required.", 5);
      const selected = rows.filter(
        (row) => !signature.overload || String(row.OVERLOAD ?? "") === signature.overload
      );
      if (new Set(selected.map((row) => String(row.SUBPROGRAM_ID))).size !== 1 || selected.length !== Object.keys(signature.parameters).length || selected.some((row) => Number(row.DATA_LEVEL ?? 0) !== 0 || Number(row.POSITION) === 0))
        throw new Fault(
          "COMMAND_ARGUMENT_MISMATCH",
          "The complete live scalar procedure signature must match the reviewed contract.",
          5
        );
      for (const [argument, spec] of Object.entries(signature.parameters)) {
        const row = selected.find(
          (r) => sameName(r.ARGUMENT_NAME, argument) && (!signature.overload || String(r.OVERLOAD ?? "") === signature.overload)
        );
        if (!row || String(row.IN_OUT).toLowerCase().replace(/\s*\/\s*|\s+/g, "-") !== spec.mode || oracleType(row.DATA_TYPE) !== spec.type || row.DEFAULTED === "Y" !== spec.defaulted)
          throw new Fault(
            "COMMAND_ARGUMENT_MISMATCH",
            "Live API signature differs from its reviewed contract.",
            5
          );
      }
    }
  }
  if (object) {
    for (const field of Object.values(entity.read.fields)) {
      const column2 = object.columns.find((row) => sameName(row.COLUMN_NAME, field.column));
      if (!column2 || column2.NULLABLE === "Y" && !field.nullable)
        throw new Fault("COLUMN_CONTRACT_MISMATCH", "Live field nullability or column mapping differs.", 5);
      const expected = ["integer", "decimal"].includes(field.type) ? ["NUMBER", "FLOAT"] : field.type === "date" ? ["DATE"] : field.type === "timestamp" ? ["TIMESTAMP", "TIMESTAMP WITH TIME ZONE", "TIMESTAMP WITH LOCAL TIME ZONE"] : ["VARCHAR2", "CHAR", "NVARCHAR2", "NCHAR"];
      if (!expected.includes(oracleType(column2.DATA_TYPE)))
        throw new Fault("COLUMN_TYPE_UNSUPPORTED", "Live datatype needs an explicit supported adapter.", 5);
      if (field.maxLength && Number(column2.CHAR_LENGTH ?? column2.DATA_LENGTH) > field.maxLength)
        throw new Fault("COLUMN_CONTRACT_MISMATCH", "Producer length exceeds consumer capacity.", 5);
      if (field.precision !== void 0 && (column2.DATA_PRECISION == null || Number(column2.DATA_PRECISION) > field.precision) || field.scale !== void 0 && Number(column2.DATA_SCALE) !== field.scale)
        throw new Fault(
          "COLUMN_CONTRACT_MISMATCH",
          "Live numeric precision or scale differs from the field contract.",
          5
        );
    }
    if (entity.read.kind === "oracle-table") {
      const primary = object.constraints.find(
        (row) => row.CONSTRAINT_TYPE === "P" && row.STATUS === "ENABLED" && row.VALIDATED === "VALIDATED"
      );
      const columns2 = object.constraintColumns.filter((row) => row.CONSTRAINT_NAME === primary?.CONSTRAINT_NAME).sort((a, b) => Number(a.POSITION) - Number(b.POSITION)).map((row) => oracleName(row.COLUMN_NAME));
      if (!primary || JSON.stringify(columns2) !== JSON.stringify(keys.map((k) => oracleName(entity.read.fields[k].column))))
        throw new Fault(
          "PRIMARY_KEY_MISMATCH",
          "Live enabled/validated primary key differs from the contract.",
          5
        );
    }
  }
  return { entity, keys, predicate, command, writable, entityRef: ref, writeExpression };
}

// packages/core/src/apexlang-writer.ts
var indent = (value, depth = 4) => value.split("\n").map((line) => line ? " ".repeat(depth) + line : line).join("\n");
var group = (name4, value) => `${name4} {
${indent(value)}
}`;
var node = (kind, id2, value) => `${kind} ${id2} (
${indent(Array.isArray(value) ? value.filter(Boolean).join("\n") : value)}
)
`;
var fence = (language, value) => `
${indent("```" + language + "\n" + value + "\n```")}`;
var appearance = (template) => group("appearance", `template: @/${template}
templateOptions: #DEFAULT#`);
var refreshAction = (key, region2, sequence) => node("action", key, [
  "action: refresh",
  group("affectedElements", `selectionType: region
region: @${region2}`),
  group("execution", `sequence: ${sequence}
fireOnInit: false`)
]);

// packages/core/src/composer/emitter.ts
var scalar = (value) => {
  if (/[\r\n\x00-\x1f\x7f{}()`]/.test(value))
    throw new Fault("PARAMETER_UNSUPPORTED", "Labels must be single-line literal values.", 2);
  if (/[<>]|&[A-Za-z0-9_$#]+(?:![A-Za-z0-9_]+)?\.|#[A-Za-z0-9_$]+(?:![A-Za-z0-9_]+)?#|^\s*@/.test(value))
    throw new Fault(
      "LABEL_UNSAFE",
      "Titles and labels cannot contain HTML, &ITEM. or #NAME# substitutions, or a leading @ reference.",
      2
    );
  return value;
};
var sqlLiteral = (value) => {
  if (/[\x00-\x1f\x7f`]/.test(value))
    throw new Fault("LITERAL_UNSAFE", "Literal values must be single-line text without backticks.", 2);
  return "'" + value.replaceAll("'", "''") + "'";
};
var layout = (sequence, slot = "body") => group("layout", `sequence: ${sequence}
slot: ${slot}`);
var page = (allocation, title, body, dialog = false) => node(
  "page",
  String(dialog ? allocation.dialog : allocation.page),
  [
    `name: ${scalar(title)}`,
    `alias: ${allocation.prefix.toUpperCase()}${dialog ? "_EDIT" : ""}`,
    `title: ${scalar(title)}`,
    group(
      "appearance",
      dialog ? "pageMode: modalDialog\ndialogTemplate: @/modal-dialog\ntemplateOptions: #DEFAULT#" : "pageTemplate: @/standard\ntemplateOptions: #DEFAULT#"
    ),
    group("security", "pageAccessProtection: argumentsMustHaveChecksum"),
    body
  ].join("\n")
);
var source2 = (sql2, submit) => group(
  "source",
  `location: localDatabase
type: sqlQuery
${submit ? `pageItemsToSubmit: ${submit}
` : ""}sqlQuery:${fence("sql", sql2)}`
);
var reportDataType = (type) => ["integer", "decimal"].includes(type) ? "number" : ["date", "timestamp"].includes(type) ? "date" : type === "boolean" ? "boolean" : "varchar2";
var button = (key, label, region2, behavior) => node(
  "button",
  key,
  [
    `buttonName: ${key.replaceAll("-", "_").toUpperCase()}`,
    `label: ${scalar(label)}`,
    group("layout", `sequence: 10
region: @${region2}
slot: NEXT`),
    group("appearance", "buttonTemplate: @/text\ntemplateOptions: #DEFAULT#"),
    group("behavior", behavior)
  ].join("\n")
);
function dynamic(key, event, selection, actions) {
  return node(
    "dynamicAction",
    key,
    `name: ${key}
${group("execution", "sequence: 10")}
${group("when", `event: ${event}
${selection}`)}
${actions}`
  );
}
var refresh = refreshAction;
function jsAction(key, javascript) {
  return node(
    "action",
    key,
    `action: executeJsCode
${group("settings", `jsCode:${fence("javascript", javascript)}`)}
${group("execution", "sequence: 10\nfireOnInit: false")}`
  );
}
function process2(key, mapping, point, sql2) {
  return node(
    "process",
    key,
    `name: ${key}
type: executeCode
${mapping === void 0 ? "" : group("advanced", `executionMappingIdentifier: ${mapping}`) + "\n"}${group("source", `plsqlCode:${fence("plsql", sql2)}`)}
${group("execution", `sequence: 10
point: ${point}`)}`
  );
}
function item2(name4, field, sequence, hidden, required, sharedLov) {
  return node(
    "pageItem",
    name4,
    [
      `type: ${hidden ? "hidden" : sharedLov ? "selectList" : "textField"}`,
      hidden ? "" : group("label", `label: ${scalar(field)}
alignment: left`),
      group("layout", `sequence: ${sequence}
region: @form
slot: regionBody`),
      hidden ? group("security", "sessionStateProtection: checksumRequiredSessionLevel") : group(
        "appearance",
        "template: @/optional-floating\ntemplateOptions: #DEFAULT#" + (sharedLov ? "" : "\nwidth: 32")
      ),
      hidden ? "" : group("validation", `valueRequired: ${required}`),
      sharedLov && !hidden ? group(
        "lov",
        `type: sharedComponent
lov: @${sharedLov}
displayNullValue: true
displayExtraValues: false`
      ) : ""
    ].filter(Boolean).join("\n")
  );
}
function summaryRegion(blueprint, instance, allocation, { entity, predicate } = bind(blueprint, instance)) {
  const field = entity.read.fields[instance.parameters.groupField ?? ""];
  if (!field) throw new Fault("GROUP_FIELD_REQUIRED", "Summary blocks require a mapped grouping field.", 5);
  return node(
    "region",
    allocation.prefix + "-summary",
    [
      `name: ${scalar(instance.parameters.title)}`,
      "type: cards",
      source2(
        `select ${field.column} ID, ${field.column} TITLE, to_char(count(*)) STATUS from ${entity.read.object} where (${predicate}) group by ${field.column}`
      ),
      layout(30),
      appearance("cards-container"),
      group("advanced", `htmlDomId: ${allocation.prefix}_summary`),
      group("card", "primaryKeyColumn1: ID"),
      group("title", "column: TITLE"),
      group("body", "column: STATUS")
    ].join("\n")
  );
}
function render(blueprint, id2, instance, block, allocation, summaries = [], binding = bind(blueprint, instance), sharedLovs = {}) {
  const { entity, keys, predicate, command, writable } = binding;
  const currentProfile = blueprint.application.compatibilityProfile === COMPOSER_262_PROFILE, dataType = (type) => currentProfile ? reportDataType(type) : ["integer", "decimal"].includes(type) ? "NUMBER" : ["date", "timestamp"].includes(type) ? "DATE" : "STRING", mapping = (page2, role) => currentProfile ? page2 * 100 + role : void 0;
  const fields = Object.entries(entity.read.fields).sort(([a], [b]) => a < b ? -1 : 1);
  const file = (number) => `pages/p${String(number).padStart(5, "0")}-${allocation.prefix}${number === allocation.dialog ? "_edit" : ""}.apx`;
  if (block.renderer === "status-summary")
    return {
      [file(allocation.page)]: page(
        allocation,
        instance.parameters.title,
        summaryRegion(blueprint, instance, allocation, binding)
      )
    };
  if (block.renderer === "read-only-detail") {
    if (keys.length !== 1)
      throw new Fault(
        "COMPOSITE_DETAIL_UNSUPPORTED",
        "This detail adapter requires one scalar route key.",
        5
      );
    const keyItem = `P${allocation.page}_${keys[0].toUpperCase()}`;
    let body2 = node(
      "region",
      "form",
      `name: ${scalar(instance.parameters.title)}
type: staticContent
${layout(10)}
${appearance("standard")}`
    );
    body2 += item2(keyItem, keys[0], 0, true, false);
    for (const [field] of fields.filter(([f]) => !keys.includes(f)))
      body2 += node(
        "pageItem",
        `P${allocation.page}_${field.toUpperCase()}`,
        `type: displayOnly
${group("label", `label: ${field}`)}
${group("layout", `sequence: ${(fields.findIndex(([f]) => f === field) + 1) * 10}
region: @form
slot: regionBody`)}
${appearance("optional")}`
      );
    body2 += process2(
      allocation.prefix + "-detail",
      mapping(allocation.page, 1),
      "beforeHeader",
      `begin
 if :${keyItem} is not null then
 select ${fields.map(([, f]) => f.column).join(", ")} into ${fields.map(([f]) => ":P" + allocation.page + "_" + f.toUpperCase()).join(", ")} from ${entity.read.object} where (${predicate}) and ${entity.read.fields[keys[0]].column}=:${keyItem};
 end if;
end;`
    );
    return { [file(allocation.page)]: page(allocation, instance.parameters.title, body2) };
  }
  if (block.renderer === "history-timeline") {
    const time = entity.read.fields[instance.parameters.timeField ?? ""], title = entity.read.fields[instance.parameters.detailField ?? ""], status = entity.read.fields[instance.parameters.groupField ?? ""];
    if (!time || !["date", "timestamp"].includes(time.type) || !title || !status)
      throw new Fault(
        "TIMELINE_BINDING_REQUIRED",
        "Timeline needs a temporal field, title and status mappings.",
        5
      );
    const sql2 = `select 'EV' USER_AVATAR, apex_escape.html(${title.column}) USER_NAME, ${time.column} EVENT_DATE, apex_escape.html(${title.column}) EVENT_TITLE, apex_escape.html(${status.column}) EVENT_DESC, 'fa-history' EVENT_ICON, apex_escape.html(${status.column}) EVENT_STATUS, cast(null as varchar2(100)) EVENT_LINK, 'History' EVENT_TYPE from ${entity.read.object} where (${predicate}) order by ${time.column}, ${keys.map((k) => entity.read.fields[k].column).join(", ")}`;
    const names = [
      "USER_AVATAR",
      "USER_NAME",
      "EVENT_DATE",
      "EVENT_TITLE",
      "EVENT_DESC",
      "EVENT_ICON",
      "EVENT_STATUS",
      "EVENT_LINK",
      "EVENT_TYPE"
    ];
    const cols = names.map(
      (name4, i) => node(
        "column",
        name4,
        `reportColumnQueryId: ${i + 1}
derivedColumn: N
${group("heading", `heading: ${name4}`)}
${group("layout", `sequence: ${(i + 1) * 10}`)}`
      )
    ).join("");
    const timeline = node(
      "region",
      allocation.prefix + "-history",
      `name: ${scalar(instance.parameters.title)}
type: classicReport
${source2(sql2)}
${layout(10)}
${appearance("standard")}
${group("componentAppearance", "template: @/timeline\ntemplateOptions: #DEFAULT#")}
${cols}`
    );
    return { [file(allocation.page)]: page(allocation, instance.parameters.title, timeline) };
  }
  if (block.renderer === "master-detail") {
    if (keys.length !== 1 || !instance.parameters.parentField)
      throw new Fault(
        "MASTER_DETAIL_BINDING_REQUIRED",
        "A self-referencing parent field and scalar key are required.",
        5
      );
    const key = entity.read.fields[keys[0]], parent = entity.read.fields[instance.parameters.parentField];
    if (parent.type !== key.type)
      throw new Fault("MASTER_DETAIL_KEY_MISMATCH", "Parent and key types differ.", 5);
    const selected = `P${allocation.page}_PARENT`, master = allocation.prefix + "-master", detail = allocation.prefix + "-detail";
    const cols = () => fields.map(
      ([name4, field], i) => node(
        "column",
        field.column,
        `type: plainText
${group("heading", `heading: ${name4}`)}
${group("layout", `sequence: ${(i + 1) * 10}`)}
${group("source", `dataType: ${dataType(field.type)}`)}`
      )
    ).join("");
    const list = (region3, predicateSQL, sequence, link = false) => node(
      "region",
      region3,
      `name: ${link ? "Master records" : "Related records"}
type: interactiveReport
${source2(`select ${fields.map(([, f]) => f.column).join(", ")} from ${entity.read.object} where (${predicate}) and ${predicateSQL}`)}
${layout(sequence)}
${appearance("interactive-report")}
${currentProfile ? group("advanced", `savedReportMappingIdentifier: ${mapping(allocation.page, link ? 1 : 2)}`) : ""}
${link ? group("link", `linkColumn: customTarget
target: {
    page: ${allocation.page}
    items: {
        ${selected}: #${key.column}#
    }
}
linkIcon: View`) : ""}
${cols()}`
    );
    const hidden = node(
      "pageItem",
      selected,
      `type: hidden
${group("layout", `sequence: 1
region: @${master}
slot: regionBody`)}
${group("security", "sessionStateProtection: checksumRequiredSessionLevel")}`
    );
    return {
      [file(allocation.page)]: page(
        allocation,
        instance.parameters.title,
        list(master, `${parent.column} is null`, 10, true) + hidden + list(detail, `${parent.column}=:${selected}`, 20)
      )
    };
  }
  const region2 = allocation.prefix + "-records", filterItem = `P${allocation.page}_FILTER`;
  const where = instance.parameters.filterField ? `(${predicate}) and (${entity.read.fields[instance.parameters.filterField].column} = :${filterItem} or :${filterItem} is null)` : `(${predicate})`;
  const columns = fields.map(
    ([name4, field], i) => node(
      "column",
      field.column,
      `type: ${keys.includes(name4) && writable ? "hidden" : "plainText"}
${group("heading", `heading: ${scalar(name4)}`)}
${group("layout", `sequence: ${(i + 1) * 10}`)}
${group("source", `dataType: ${dataType(field.type)}`)}`
    )
  ).join("\n");
  const report = node(
    "region",
    region2,
    [
      `name: ${scalar(instance.parameters.title)}`,
      "type: interactiveReport",
      source2(
        `select ${fields.map(([, f]) => f.column).join(", ")} from ${entity.read.object} where ${where}`,
        instance.parameters.filterField ? filterItem : void 0
      ),
      layout(10),
      appearance("interactive-report"),
      group(
        "advanced",
        `htmlDomId: ${allocation.prefix}_records${currentProfile ? `
savedReportMappingIdentifier: ${mapping(allocation.page, 1)}` : ""}`
      ),
      writable && instance.parameters.editEnabled ? group(
        "link",
        `linkColumn: customTarget
target: {
    page: ${allocation.dialog}
    items: {
        P${allocation.dialog}_${keys[0].toUpperCase()}: #${entity.read.fields[keys[0]].column}#
    }
    clearCache: ${allocation.dialog}
}
linkIcon: <span class="fa fa-edit" aria-label="Edit"></span>`
      ) : "",
      columns
    ].filter(Boolean).join("\n")
  );
  let body = report;
  if (instance.parameters.filterField) {
    const filter = instance.parameters.filterField;
    body += node(
      "pageItem",
      filterItem,
      `type: textField
${group("label", `label: ${filter}`)}
${group("layout", `sequence: 5
region: @${region2}
slot: regionBody`)}
${group("appearance", "template: @/optional-floating\ntemplateOptions: #DEFAULT#")}`
    );
    body += dynamic(
      allocation.prefix + "-filter",
      "change",
      `selectionType: items
items: ${filterItem}`,
      refresh("refresh", region2, 10)
    );
  }
  if (writable && instance.parameters.createEnabled)
    body += button(
      allocation.prefix + "-create",
      "Create",
      region2,
      `action: redirectThisApp
target: {
    page: ${allocation.dialog}
    clearCache: ${allocation.dialog}
}`
    );
  for (const summary of summaries)
    body += summaryRegion(blueprint, summary.instance, summary.allocation, summary.binding);
  if (writable) {
    const targets = [
      allocation.prefix + "_records",
      ...summaries.map((s) => s.allocation.prefix + "_summary")
    ];
    const refreshes = jsAction(
      "refresh-bound-regions",
      `var e=this.data; if(!e||e.originInstance!==${JSON.stringify(id2)}||e.entityRef!==${JSON.stringify(binding.entityRef)}||!e.recordKey||!e.recordVersion||!e.correlationId||!['create','edit'].includes(e.operation)) return; var host=document.getElementById(${JSON.stringify(allocation.prefix + "_records")}); if(host.dataset.composerCorrelation===e.correlationId) return; host.dataset.composerCorrelation=e.correlationId; ${JSON.stringify(targets)}.forEach(function(id){var region=apex.region(id); if(region) region.refresh();});`
    );
    body += dynamic(
      allocation.prefix + "-saved",
      "apexafterclosedialog",
      `selectionType: region
region: @${region2}`,
      refreshes
    );
  }
  const result2 = {
    [file(allocation.page)]: page(allocation, instance.parameters.title, body)
  };
  if (!writable || !command || !allocation.dialog) return result2;
  const dialog = allocation.dialog, version2 = entity.capabilities.optimisticLock.field;
  const itemName = (field) => `P${dialog}_${field.toUpperCase()}`;
  const numberFormat = "99999999999999999999999999999999999999D99999999999999999999999999999999999999";
  const inputExpression = (field) => {
    const spec = entity.read.fields[field], value = ":" + itemName(field);
    return ["integer", "decimal"].includes(spec.type) ? `to_number(${value},'${numberFormat}','NLS_NUMERIC_CHARACTERS=''.,''')` : spec.type === "date" ? `to_date(${value},'FXYYYY-MM-DD')` : spec.type === "timestamp" ? `to_timestamp(${value},'FXYYYY-MM-DD"T"HH24:MI:SS.FF6')` : value;
  };
  const readExpression = (field) => {
    const spec = entity.read.fields[field];
    return ["integer", "decimal"].includes(spec.type) ? `to_char(${spec.column},'TM9','NLS_NUMERIC_CHARACTERS=''.,''')` : spec.type === "date" ? `to_char(${spec.column},'YYYY-MM-DD')` : spec.type === "timestamp" ? `to_char(${spec.column},'YYYY-MM-DD"T"HH24:MI:SS.FF6')` : spec.column;
  };
  const validation = instance.parameters.editableFields.map((field) => {
    const spec = entity.read.fields[field], value = ":" + itemName(field), checks = [];
    if (!spec.nullable) checks.push(`${value} is null`);
    if (spec.maxLength) checks.push(`length(${value})>${spec.maxLength}`);
    if (spec.enum?.length) checks.push(`${value} not in (${spec.enum.map(sqlLiteral).join(", ")})`);
    if (["integer", "decimal"].includes(spec.type))
      checks.push(
        `${value} is not null and not regexp_like(${value},'${spec.type === "integer" ? "^[+-]?[0-9]+$" : "^[+-]?[0-9]+([.][0-9]+)?$"}')`
      );
    return checks.length ? `if ${checks.map((c) => "(" + c + ")").join(" or ")} then raise_application_error(-20002,'Invalid ${field}'); end if;` : "";
  }).join("\n  ");
  let form = node(
    "region",
    "form",
    `name: ${scalar(instance.parameters.title)}
type: staticContent
${layout(10, "contentBody")}
${appearance("standard")}`
  );
  form += node(
    "region",
    "buttons",
    `name: Actions
type: staticContent
${layout(20, "dialogFooter")}
${appearance("buttons-container")}`
  );
  for (const [field, spec] of fields)
    if (instance.parameters.editableFields.includes(field) || keys.includes(field) || field === version2) {
      if (spec.enum && spec.type === "string" && sharedEnumValuesSupported(spec.enum) && instance.parameters.editableFields.includes(field) && !sharedLovs[field])
        throw new Fault(
          "ENUM_LOV_BINDING_REQUIRED",
          "Editable enum fields require a planned managed shared LOV.",
          5
        );
      form += item2(
        itemName(field),
        field,
        fields.findIndex(([n]) => n === field) * 10 + 10,
        !instance.parameters.editableFields.includes(field),
        !spec.nullable,
        sharedLovs[field]
      );
    }
  form += button("save", "Save", "buttons", "action: definedByDynamicAction");
  form += button("cancel", "Cancel", "buttons", "action: definedByDynamicAction");
  form += dynamic(
    "cancel-dialog",
    "click",
    "selectionType: button\nbutton: @cancel",
    node(
      "action",
      "cancel",
      "action: cancelDialog\n" + group("execution", "sequence: 10\nfireOnInit: false")
    )
  );
  const mappedFields = fields.filter(
    ([field]) => instance.parameters.editableFields.includes(field) || keys.includes(field) || field === version2
  );
  form += process2(
    allocation.prefix + "-read",
    mapping(dialog, 1),
    "beforeHeader",
    `begin
  if :${itemName(keys[0])} is not null then
    select ${mappedFields.map(([f]) => readExpression(f)).join(", ")} into ${mappedFields.map(([f]) => ":" + itemName(f)).join(", ")} from ${entity.read.object} where ${entity.read.fields[keys[0]].column} = :${itemName(keys[0])} and (${predicate});
  end if;
end;`
  );
  const variables = /* @__PURE__ */ new Map();
  for (const [argument, mapping2] of Object.entries(command.inputs).sort(([a], [b]) => a < b ? -1 : 1))
    variables.set(argument, mapping2.mode === "in-out" ? "l_key" : inputExpression(mapping2.from.slice(7)));
  variables.set(command.outputs.recordKey.from, "l_key");
  variables.set(command.outputs.recordVersion.from, "l_version");
  const saveName = allocation.prefix + "_SAVE";
  const server = `declare
  l_key ${entity.read.object}.${entity.read.fields[keys[0]].column}%type;
  l_authorized boolean;
  l_visible pls_integer;
  l_version ${entity.read.object}.${entity.read.fields[version2].column}%type;
begin
  savepoint composer_save;
  l_authorized := (${binding.writeExpression});
  if l_authorized is null or not l_authorized or not apex_authentication.is_authenticated then raise_application_error(-20001, 'Authorization denied'); end if;
  l_key := ${inputExpression(keys[0])};
  if apex_application.g_x01 = 'create' then
    if ${instance.parameters.createEnabled ? "false" : "true"} or l_key is not null or :${itemName(version2)} is not null then raise_application_error(-20002, 'Invalid create draft'); end if;
  elsif apex_application.g_x01 = 'edit' then
    if ${instance.parameters.editEnabled ? "false" : "true"} or l_key is null or :${itemName(version2)} is null then raise_application_error(-20002, 'Invalid edit draft'); end if;
    select count(*) into l_visible from ${entity.read.object} where ${entity.read.fields[keys[0]].column} = l_key and (${predicate}) and rownum = 1;
    if l_visible = 0 then raise_application_error(-20001, 'Authorization denied'); end if;
  else raise_application_error(-20002, 'Invalid operation'); end if;
  ${validation}
  ${instance.extensions.beforeSaveValidation ?? ""}
  ${command.package}.${command.procedure}(${[...variables].map(([argument, value]) => `${argument} => ${value}`).join(", ")});
  if l_key is null or l_version is null then raise_application_error(-20004, 'API output contract violated'); end if;
  ${instance.extensions.afterSaveNotification ?? ""}
  apex_json.open_object; apex_json.write('ok',true); apex_json.write('recordKey',${["integer", "decimal"].includes(entity.read.fields[keys[0]].type) ? "to_char(l_key,'TM9','NLS_NUMERIC_CHARACTERS=''.,''')" : "l_key"}); apex_json.write('recordVersion',to_char(l_version,'TM9','NLS_NUMERIC_CHARACTERS=''.,''')); apex_json.close_object;
exception when others then
  rollback to composer_save;
  apex_json.open_object; apex_json.write('ok',false); apex_json.write('code',case sqlcode when -20001 then 'authorization' when -20002 then 'validation' when -20003 then 'conflict' else 'server-error' end); apex_json.write('message','Save failed. Review fields and reload after a conflict.'); apex_json.close_object;
end;`;
  form += process2(saveName, mapping(dialog, 2), "ajaxCallback", server);
  const pageItems = mappedFields.map(([f]) => "#" + itemName(f)).join(",");
  const correlation = "(window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2))";
  const js = `var button = this.triggeringElement; if (button.disabled) return; button.disabled = true; var saved = false;
var keyItem = apex.item(${JSON.stringify(itemName(keys[0]))}), operation = keyItem.getValue() ? 'edit' : 'create';
apex.server.process(${JSON.stringify(saveName)}, {x01: operation, pageItems: ${JSON.stringify(pageItems)}}, {dataType: 'json', success: function(data) { if (data.ok) { saved = true; try { keyItem.setValue(data.recordKey); apex.item(${JSON.stringify(itemName(version2))}).setValue(data.recordVersion); } catch (e) {} try { apex.navigation.dialog.close(true, {entityRef: ${JSON.stringify(binding.entityRef)}, recordKey: data.recordKey, recordVersion: data.recordVersion, operation: operation, originInstance: ${JSON.stringify(id2)}, correlationId: ${correlation}}); } catch (e) { apex.message.showErrors([{type:'error',location:'page',message:'Saved. Close this dialog and refresh the report.',unsafe:false}]); } } else { apex.message.showErrors([{type:'error',location:'page',message:data.message,unsafe:false}]); } }, error: function() {apex.message.showErrors([{type:'error',location:'page',message:'Save request failed.',unsafe:false}]);}, complete: function() { if (!saved) button.disabled = false; } });`;
  form += dynamic("save-dialog", "click", "selectionType: button\nbutton: @save", jsAction("save-api", js));
  result2[file(dialog)] = page(allocation, instance.parameters.title, form, true);
  return result2;
}

// packages/core/src/composer/planner.ts
var extensionUnsafe = () => new Fault(
  "EXTENSION_UNSAFE",
  "Extension code must preserve caller-owned transactions and literal boundaries.",
  5
);
function extensionCode(source3) {
  if (/```|[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]|\b[nN]?[qQ]'/.test(source3)) throw extensionUnsafe();
  let code2 = "", at = 0;
  while (at < source3.length) {
    if (source3.startsWith("--", at)) {
      const end = source3.indexOf("\n", at);
      at = end < 0 ? source3.length : end;
      code2 += " ";
    } else if (source3.startsWith("/*", at)) {
      const end = source3.indexOf("*/", at + 2);
      if (end < 0) throw extensionUnsafe();
      at = end + 2;
      code2 += " ";
    } else if (source3[at] === "'") {
      let end = at + 1;
      for (; ; ) {
        end = source3.indexOf("'", end);
        if (end < 0) throw extensionUnsafe();
        if (source3[end + 1] === "'") end += 2;
        else break;
      }
      at = end + 1;
      code2 += "''";
    } else if (source3[at] === '"') {
      const end = source3.indexOf('"', at + 1);
      if (end < 0) throw extensionUnsafe();
      code2 += " " + source3.slice(at + 1, end) + " ";
      at = end + 1;
    } else code2 += source3[at++];
  }
  const normalized = code2.replace(/\s+/g, " ");
  if (/\b(?:commit|rollback|savepoint|grant|revoke|host|connect|autonomous_transaction)\b|\bexecute\s+immediate\b|\b(?:dbms_sql|dbms_sys_sql|dbms_job|dbms_scheduler|dbms_pipe|dbms_java|dbms_aq\w*|dbms_xml(?:gen|query|store|save)|utl_\w+)\b|\bsys\s*\.|\bapex_exec\s*\.\s*execute_plsql\b|\bapex_plugin_util\s*\.\s*execute_plsql_code\b|\bapex_plugin_util\s*\.\s*get_(?:data|data2)\b/i.test(
    normalized
  ))
    throw extensionUnsafe();
  return source3;
}
function derivedNames(prefix) {
  return [
    prefix,
    prefix + "_EDIT",
    prefix + "_SAVE",
    prefix + "_records",
    prefix + "_summary",
    ...["records", "summary", "history", "master", "detail", "filter", "create", "saved", "read"].map(
      (suffix) => prefix + "-" + suffix
    )
  ].map((name4) => name4.toUpperCase());
}
function sourceIdentities(sources) {
  const names = new Set(inventorySymbols(sources).symbols);
  for (const source3 of Object.values(sources))
    for (const match2 of source3.matchAll(
      /^[ \t]*(?:alias|htmlDomId|staticId|buttonName|name):[ \t]*([^\s]+)[ \t]*$/gm
    ))
      names.add(match2[1].toUpperCase());
  return names;
}
var escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function pageReference(source3, page2, alias) {
  const target = alias ? `(?:${page2}|${escapeRegExp(alias)})` : page2, end = "(?![A-Za-z0-9_$#-])";
  if (new RegExp("\\bpage:\\s*" + target + end, "i").test(source3) || source3.includes(":" + page2 + ":") || new RegExp(`f\\?p=[^:\\s'"]*:${target}${end}`, "i").test(source3) || new RegExp(`\\bp_page\\s*=>\\s*'?${target}${end}`, "i").test(source3) || alias && new RegExp(`(?<![A-Za-z0-9_$#-])${escapeRegExp(alias)}${end}`, "i").test(source3))
    return "literal";
  if (/\bp_page\s*=>(?!\s*(?:'[A-Za-z0-9_$#]*'|\d+\b))/i.test(source3) || /\bapex_page\.get_url\s*\((?!\s*(?:p_|\)))/i.test(source3) || /f\?p=[^:\s'"]*:(?:&(?!APP_PAGE_ID\.)|#|'\s*\|\|)/i.test(source3))
    return "dynamic";
  return null;
}
async function snapshot(ctx, blueprintPath, options = {}) {
  const root = await safePath(ctx.root, ctx.config.application.sourceDir), sourceInventory2 = await inventory(root);
  const sources = {};
  for (const file of Object.keys(sourceInventory2).filter((file2) => file2.endsWith(".apx"))) {
    const bytes2 = await readFile9(await safePath(root, file)), text3 = bytes2.toString("utf8");
    if (!Buffer.from(text3).equals(bytes2))
      throw new Fault("TRANSFORM_UNSUPPORTED", "Source must be valid UTF-8.", 5);
    sources[file] = text3;
  }
  const stateFile = await safePath(ctx.root, ".apexrest-composer/state.json");
  const state = await exists(stateFile) ? await readDocument(ctx.root, ".apexrest-composer/state.json", stateSchema) : null;
  const bases = {};
  const baseRoot = await safePath(ctx.root, ".apexrest-composer/bases");
  if (await exists(baseRoot))
    for (const entry2 of await readdir5(baseRoot)) {
      if (!/^[a-f0-9]{64}\.apx$/.test(entry2))
        throw new Fault("GENERATION_BASE_CORRUPT", "Unexpected generated base entry.", 5);
      const bytes2 = await readFile9(await safePath(baseRoot, entry2)), digest6 = entry2.slice(0, -4);
      if (hash(bytes2) !== digest6)
        throw new Fault("GENERATION_BASE_CORRUPT", "Generated base integrity failed.", 5);
      bases[digest6] = bytes2.toString("utf8");
    }
  if (state) {
    for (const owner of Object.values(state.owners))
      for (const digest6 of Object.values(owner.bases))
        if (!(digest6 in bases))
          throw new Fault("GENERATION_BASE_MISSING", "Previous generated base is unavailable.", 5);
  }
  const blueprint = await readDocument(ctx.root, blueprintPath, blueprintSchema);
  const mode = options.mode ?? "offline";
  if (mode === "connected" && (!options.environment || !options.metadata))
    throw new Fault(
      "ENVIRONMENT_REQUIRED",
      "Connected planning requires explicit environment and metadata.",
      2
    );
  if (options.environment && blueprint.application.environment && options.environment !== blueprint.application.environment)
    throw new Fault("ENVIRONMENT_MISMATCH", "Blueprint and requested environment differ.", 5);
  return {
    blueprint,
    blueprintPath,
    catalog: await loadCatalog(ctx.root),
    state,
    sources,
    sourceInventory: sourceInventory2,
    bases,
    configurationDigest: semanticDigest(ctx.config),
    toolchainDigest: hash(await readFile9(await safePath(ctx.root, ctx.config.toolchain.lockFile))),
    sourceDir: ctx.config.application.sourceDir,
    projectId: ctx.config.projectId,
    mode,
    environment: options.environment ?? null,
    metadata: options.metadata ?? null,
    validation: options.validation ?? "compiler"
  };
}
function planComposition(input) {
  const { blueprint, state, catalog } = input;
  const diagnostics = [], operations = [];
  const blueprintDigest = semanticDigest(blueprint);
  const plan = {
    schemaVersion: 1,
    generatorVersion: "1",
    kind: "composition",
    status: "blocked",
    projectId: input.projectId,
    blueprintPath: input.blueprintPath,
    blueprintDigest,
    catalogDigest: catalog.digest,
    configurationDigest: input.configurationDigest,
    toolchainDigest: input.toolchainDigest,
    sourceInventory: input.sourceInventory,
    stateDigest: state ? semanticDigest(state) : null,
    validation: input.validation,
    mode: input.mode,
    contextDigest: semanticDigest(
      input.metadata ?? { assumptions: blueprint.application.compatibilityProfile }
    ),
    environment: input.environment,
    review: {
      entities: blueprint.entities,
      commands: blueprint.commands,
      contracts: blueprint.contracts,
      packages: {}
    },
    allocations: {},
    operations,
    state: null,
    lock: null,
    diagnostics,
    digest: "0".repeat(64)
  };
  try {
    let visit = function(id2) {
      if (visiting.has(id2)) throw new Fault("INTERACTION_CYCLE", "Runtime event cycles are unsupported.", 5);
      if (visited.has(id2)) return;
      visiting.add(id2);
      for (const target of graph.get(id2) ?? []) visit(target);
      visiting.delete(id2);
      visited.add(id2);
    };
    if (Object.keys(blueprint.blocks).length > 256)
      throw new Fault("INSTANCE_LIMIT", "At most 256 instances are supported.", 2);
    const packages = resolvePackages(
      catalog,
      Object.values(blueprint.blocks).map((b) => b.use),
      blueprint.application.compatibilityProfile
    );
    plan.review.packages = Object.fromEntries(
      [...packages].map(([id2, p]) => [
        id2,
        {
          digest: p.digest,
          origin: p.manifest.origin,
          license: p.manifest.license,
          effects: p.manifest.effects,
          dependencies: p.manifest.requires.blocks
        }
      ])
    );
    for (const pkg of packages.values())
      if (pkg.manifest.status === "deprecated")
        diagnostics.push({
          code: "BLOCK_DEPRECATED",
          severity: "warning",
          message: "Selected exact block is deprecated; review replacement separately."
        });
    const symbols = inventorySymbols(input.sources), used = new Set(symbols.pages), prefixes = /* @__PURE__ */ new Set(), ownedFiles = new Set(Object.values(state?.owners ?? {}).flatMap((owner) => Object.keys(owner.files))), existing2 = sourceIdentities(
      Object.fromEntries(Object.entries(input.sources).filter(([file]) => !ownedFiles.has(file)))
    );
    const allocated = {};
    const bindings = /* @__PURE__ */ new Map();
    const nextPage = () => allocatePage(used);
    for (const [id2, instance] of Object.entries(blueprint.blocks).sort(([a], [b]) => a < b ? -1 : 1)) {
      const binding = bind(blueprint, instance, input.metadata ?? void 0);
      bindings.set(id2, binding);
      if (Object.keys(instance.extensions).length && instance.ownership !== "extended")
        throw new Fault("EXTENSION_MODE_REQUIRED", "Extension hooks require explicit extended ownership.", 5);
      for (const source3 of Object.values(instance.extensions)) extensionCode(source3);
      const previous = state?.owners[id2], prefix = previous?.allocation.prefix ?? "cmp_" + id2.toLowerCase().replaceAll("-", "_").slice(0, 24) + "_" + hash(id2).slice(0, 8);
      const names = derivedNames(prefix);
      if (names.some(
        (name4) => prefixes.has(name4) || existing2.has(name4) || !previous && symbols.symbols.has(name4)
      ))
        throw new Fault("SYMBOL_COLLISION", "A block namespace collides with existing source.", 5);
      for (const name4 of names) prefixes.add(name4);
      if (previous)
        for (const file of Object.keys(previous.files)) {
          if (!input.sources[file])
            throw new Fault(
              "OWNED_SOURCE_MISSING",
              "Owned source is missing; explicit adoption is required.",
              5
            );
          const page2 = declarations(input.sources[file]).find((n) => n.kind === "page" && n.depth === 0);
          if (!page2 || ![previous.allocation.page, previous.allocation.dialog].includes(Number(page2.key)))
            throw new Fault("OWNED_IDENTITY_CHANGED", "Owned page identity changed.", 5);
        }
      allocated[id2] = {
        page: previous?.allocation.page ?? nextPage(),
        dialog: binding.writable ? previous?.allocation.dialog ?? nextPage() : null,
        prefix
      };
      const pkg = packages.get(instance.use);
      if (binding.writable && pkg.manifest.renderer !== "report-dialog")
        throw new Fault(
          "BLOCK_WRITE_UNSUPPORTED",
          "Only the report-dialog adapter implements create/edit commands.",
          5
        );
      const providers = /* @__PURE__ */ new Set([
        "key",
        "readAuthorization",
        ...binding.writable ? ["optimisticLock", "writeAuthorization"] : []
      ]);
      for (const capability of pkg.manifest.requires.capabilities)
        if (!providers.has(capability) && !(pkg.manifest.renderer === "report-dialog" && !binding.writable && ["optimisticLock", "writeAuthorization"].includes(capability)))
          throw new Fault("CAPABILITY_MISSING", "A required block capability has no reviewed provider.", 5);
    }
    const hosts = /* @__PURE__ */ new Map(), graph = /* @__PURE__ */ new Map();
    for (const connection of blueprint.connections) {
      const from = connection.from.match(/^([\w-]+)\.events\.saved$/), to = connection.to.match(/^([\w-]+)\.actions\.refresh$/);
      if (!from || !to || !blueprint.blocks[from[1]] || !blueprint.blocks[to[1]])
        throw new Fault("CONNECTION_INVALID", "Unknown or unsupported event/action port.", 5);
      const publisher = blueprint.blocks[from[1]], consumer = blueprint.blocks[to[1]];
      if (!bindings.get(from[1]).writable || packages.get(publisher.use).manifest.renderer !== "report-dialog" || packages.get(consumer.use).manifest.renderer !== "status-summary" || publisher.bindings.records !== consumer.bindings.records)
        throw new Fault(
          "CONNECTION_CONTRACT_MISMATCH",
          "Saved/refresh connections require a writable report and summary of the same row scope.",
          5
        );
      if (hosts.has(to[1]))
        throw new Fault("CONNECTION_DUPLICATE", "A summary can have one explicit host.", 5);
      hosts.set(to[1], from[1]);
      graph.set(from[1], [...graph.get(from[1]) ?? [], to[1]]);
    }
    const visiting = /* @__PURE__ */ new Set(), visited = /* @__PURE__ */ new Set();
    for (const id2 of graph.keys()) visit(id2);
    for (const [id2, previous] of Object.entries(state?.owners ?? {})) {
      for (const host of previous.consumers) {
        const childDetached = blueprint.blocks[id2]?.ownership === "detached" || previous.mode === "detached";
        const hostDetached = blueprint.blocks[host]?.ownership === "detached" || state?.owners[host]?.mode === "detached";
        if (childDetached !== hostDetached)
          throw new Fault(
            "SHARED_OWNERSHIP_DETACH_REQUIRED",
            "Detach the hosted summary and its page owner together to preserve shared source.",
            5
          );
      }
    }
    for (const [child, host] of hosts)
      if (blueprint.blocks[child].ownership === "detached" || blueprint.blocks[host].ownership === "detached")
        throw new Fault(
          "DETACHED_CONNECTION",
          "Remove managed connections when detaching both connected instances.",
          5
        );
    for (const [id2, previous] of Object.entries(state?.owners ?? {}).sort(([a], [b]) => a < b ? -1 : 1))
      if (previous.consumers.length && blueprint.blocks[id2] && blueprint.blocks[id2].ownership !== "detached" && !hosts.has(id2))
        allocated[id2].page = nextPage();
    for (const [child, host] of hosts) allocated[child].page = allocated[host].page;
    plan.allocations = allocated;
    const enumRequests = [];
    for (const [id2, instance] of Object.entries(blueprint.blocks)) {
      const binding = bindings.get(id2), renderer = packages.get(instance.use).manifest.renderer;
      if (instance.ownership === "detached" || !binding.writable || !["report-dialog", "filtered-list"].includes(renderer))
        continue;
      for (const field of instance.parameters.editableFields) {
        const specification = binding.entity.read.fields[field];
        if (specification.enum && specification.type === "string") {
          if (sharedEnumValuesSupported(specification.enum))
            enumRequests.push({
              instanceId: id2,
              field,
              type: specification.type,
              values: specification.enum
            });
          else
            diagnostics.push({
              code: "ENUM_SHARED_ADAPTER_UNAVAILABLE",
              severity: "info",
              message: `${id2}.${field} retains its text field and server enum validation. Its literals are outside the bounded shared LOV adapter.`
            });
        }
      }
    }
    const shared = planEnumLovs({
      profile: blueprint.application.compatibilityProfile,
      requests: enumRequests,
      sources: input.sources,
      bases: input.bases,
      ...state?.sharedResources ? { previous: state.sharedResources } : {},
      detachedConsumers: new Set(
        Object.entries(state?.owners ?? {}).filter(
          ([id2, owner]) => owner.mode === "detached" || blueprint.blocks[id2]?.ownership === "detached"
        ).map(([id2]) => id2)
      )
    });
    diagnostics.push(...shared.diagnostics);
    const desired = {}, owners = {};
    for (const [id2, instance] of Object.entries(blueprint.blocks).sort(([a], [b]) => a < b ? -1 : 1)) {
      const pkg = packages.get(instance.use), previous = state?.owners[id2];
      if (instance.ownership === "detached") {
        if (!previous)
          throw new Fault("DETACH_UNOWNED", "Only an existing owned instance can be detached.", 5);
        owners[id2] = { ...previous, mode: "detached" };
        continue;
      }
      if (previous?.mode === "detached")
        throw new Fault(
          "REATTACH_REQUIRES_ADOPTION",
          "Detached instances need explicit reviewed adoption.",
          5
        );
      const summaries = [...hosts].filter(([, host]) => host === id2).map(([child]) => ({
        instance: blueprint.blocks[child],
        allocation: allocated[child],
        binding: bindings.get(child)
      }));
      const files = hosts.has(id2) ? {} : render(
        blueprint,
        id2,
        instance,
        pkg.manifest,
        allocated[id2],
        summaries,
        bindings.get(id2),
        shared.references[id2]
      );
      for (const [file, source3] of Object.entries(files)) {
        if (desired[file])
          throw new Fault("OWNERSHIP_COLLISION", "Two instances own the same source file.", 5);
        desired[file] = source3;
      }
      owners[id2] = {
        instanceId: id2,
        blockId: pkg.manifest.id,
        version: pkg.manifest.version,
        mode: instance.ownership,
        allocation: allocated[id2],
        files: {},
        bases: {},
        consumers: hosts.has(id2) ? [hosts.get(id2)] : [],
        provenance: semanticDigest({
          package: pkg.digest,
          instance,
          bindings: blueprint.entities,
          commands: blueprint.commands,
          contracts: blueprint.contracts
        })
      };
      for (const [file, source3] of Object.entries(files)) {
        owners[id2].files[file] = hash(source3);
        owners[id2].bases[file] = hash(source3);
      }
    }
    const oldFiles = /* @__PURE__ */ new Map();
    if (state)
      for (const owner of Object.values(state.owners))
        for (const file of Object.keys(owner.files)) {
          if (oldFiles.has(file))
            throw new Fault("OWNERSHIP_COLLISION", "Ambiguous previous file ownership.", 5);
          oldFiles.set(file, owner);
        }
    const effectiveSources = { ...input.sources };
    for (const [file, next2] of Object.entries(desired)) {
      const local = input.sources[file], old = oldFiles.get(file);
      let content = next2;
      if (local !== void 0 && !old)
        throw new Fault("UNMANAGED_COLLISION", "A generated path already contains unmanaged source.", 5);
      if (local !== void 0 && old) {
        const base = input.bases[old.bases[file]];
        if (base === void 0)
          throw new Fault("GENERATION_BASE_MISSING", "Generated base is unavailable.", 5);
        content = threeWay(base, local, next2);
      }
      effectiveSources[file] = content;
      const owner = Object.values(owners).find((o) => file in o.files);
      owner.files[file] = hash(content);
      if (local !== content)
        operations.push({
          path: input.sourceDir + "/" + file,
          before: input.sourceInventory[file] ?? null,
          after: hash(content),
          content,
          reason: old ? "update-owned-source" : "create-owned-source"
        });
      const basePath = `.apexrest-composer/bases/${hash(next2)}.apx`;
      if (!(hash(next2) in input.bases))
        operations.push({
          path: basePath,
          before: null,
          after: hash(next2),
          content: next2,
          reason: "retain-generated-base"
        });
    }
    const removedFiles = new Set(
      [...oldFiles].filter(
        ([file, owner]) => !(file in desired) && owners[owner.instanceId]?.mode !== "detached" && owner.mode !== "detached"
      ).map(([file]) => file)
    );
    for (const [file, owner] of oldFiles)
      if (!(file in desired)) {
        const existing3 = owners[owner.instanceId];
        if (existing3?.mode === "detached" || owner.mode === "detached") {
          if (!existing3) owners[owner.instanceId] = owner;
          continue;
        }
        if (Object.values(state.owners).some(
          (o) => o.mode === "detached" && o.allocation.page === owner.allocation.page
        ))
          throw new Fault("SHARED_CONSUMER_RETAINED", "A detached consumer still uses the owned page.", 5);
        if (input.sources[file] !== input.bases[owner.bases[file]])
          throw new Fault(
            "REMOVAL_CONFLICT",
            "Owned source has manual changes; detach instead of deleting.",
            5
          );
        const targetPage = declarations(input.sources[file]).find(
          (n) => n.kind === "page" && n.depth === 0
        )?.key;
        if (!targetPage || !/^\d+$/.test(targetPage))
          throw new Fault("UNKNOWN_CONSUMER_RETAINED", "Removed page identity cannot be verified.", 5);
        const alias = input.sources[file].match(/^ {4}alias:[ \t]*([A-Za-z0-9_$#]+)[ \t]*$/m)?.[1];
        for (const [consumer, source3] of Object.entries(effectiveSources)) {
          if (consumer === file || removedFiles.has(consumer)) continue;
          const reference2 = pageReference(source3, targetPage, alias);
          if (reference2)
            throw new Fault(
              "UNKNOWN_CONSUMER_RETAINED",
              reference2 === "literal" ? "A remaining or unmanaged source still references the removed page." : "A remaining source builds a dynamic page link; review it before removing an owned page.",
              5
            );
        }
        operations.push({
          path: input.sourceDir + "/" + file,
          before: input.sourceInventory[file],
          after: null,
          content: null,
          reason: "remove-owned-source"
        });
      }
    for (const [file, content] of Object.entries(shared.files))
      if (content !== input.sources[file])
        operations.push({
          path: input.sourceDir + "/" + file,
          before: input.sourceInventory[file] ?? null,
          after: hash(content),
          content,
          reason: "create-shared-enum-lov"
        });
    for (const [digest6, content] of Object.entries(shared.bases))
      if (!(digest6 in input.bases))
        operations.push({
          path: `.apexrest-composer/bases/${digest6}.apx`,
          before: null,
          after: digest6,
          content,
          reason: "retain-generated-base"
        });
    const sharedState = Object.keys(shared.resources).length ? { sharedResources: shared.resources } : {};
    const lock = {
      schemaVersion: 1,
      generatorVersion: "1",
      resolverPolicyVersion: "1",
      blueprintSemanticDigest: blueprintDigest,
      catalogDigest: catalog.digest,
      compatibilityProfile: blueprint.application.compatibilityProfile,
      packages: Object.fromEntries([...packages].map(([key, p]) => [key, p.digest])),
      contractDigest: semanticDigest({
        entities: blueprint.entities,
        commands: blueprint.commands,
        contracts: blueprint.contracts
      })
    };
    const lockDigest = semanticDigest(lock), generationDigest = semanticDigest({ blueprintDigest, lockDigest, owners, ...sharedState });
    plan.state = {
      schemaVersion: 1,
      generatorVersion: "1",
      generationDigest,
      blueprintDigest,
      lockDigest,
      owners,
      ...sharedState
    };
    plan.lock = lock;
    parseDocumentData(documentText(plan.state));
    plan.status = "materializable";
    if (input.validation === "source-only")
      diagnostics.push({
        code: "SOURCE_ONLY_DRAFT",
        severity: "warning",
        message: "Structural draft only; compiler and runtime qualification are unavailable."
      });
    diagnostics.push({
      code: "RUNTIME_NOT_RUN",
      severity: "info",
      message: "Composition does not establish live Oracle, import, authorization or browser evidence."
    });
  } catch (error) {
    if (!(error instanceof Fault)) throw error;
    operations.splice(0);
    plan.state = null;
    plan.lock = null;
    diagnostics.push({ code: error.code, severity: "error", message: error.message });
  }
  plan.operations = [...new Map(operations.map((op) => [op.path, op])).values()].sort(
    (a, b) => a.path < b.path ? -1 : 1
  );
  plan.digest = planDigest(plan);
  const checked = planSchema.safeParse(plan);
  if (checked.success && Buffer.byteLength(documentText(plan)) <= planLimits.document) return checked.data;
  plan.status = "blocked";
  plan.operations = [];
  plan.state = null;
  plan.lock = null;
  plan.diagnostics = [
    ...diagnostics.filter((diagnostic) => diagnostic.severity !== "info"),
    {
      code: "PLAN_LIMIT",
      severity: "error",
      message: `Generated plan exceeds reviewed limits (owned source up to ${OWNED_TEXT_LIMIT} characters, at most 2048 writes).`
    }
  ];
  plan.digest = planDigest(plan);
  return validate(planSchema, plan);
}

// packages/core/src/composer/service.ts
var composePlanInput = external_exports.strictObject({
  project: external_exports.string().min(1).max(4096).optional(),
  blueprint: relativePath.default("app.blueprint.yaml"),
  out: relativePath,
  profile: external_exports.string().min(1).max(128).optional(),
  mode: external_exports.enum(["offline", "connected"]).default("offline"),
  env: refName.optional(),
  validation: external_exports.enum(["compiler", "source-only"]).default("compiler"),
  action: external_exports.enum(["compose", "recover-resume", "recover-restore"]).default("compose")
});
var composeMaterializeInput = external_exports.strictObject({
  project: external_exports.string().min(1).max(4096).optional(),
  plan: relativePath.optional(),
  artifactId: external_exports.uuid().optional(),
  expectedDigest: digest5
});
function checkMetadataCancellation(signal) {
  if (signal?.aborted)
    throw new Fault("CANCELLED", "Composer metadata verification cancelled.", 6, "cancelled");
}
var METADATA_PAGE = 100;
var METADATA_OBJECT_LIMIT = 1e4;
var METADATA_BATCH = 8;
var metadataKey = (kind, name4) => `${kind}:${name4.toUpperCase()}`;
async function readMetadataBatch(oracle, env, connection, wanted, signal, selected) {
  const pending = /* @__PURE__ */ new Map();
  const rows = /* @__PURE__ */ new Map();
  for (const request of wanted) {
    const key = metadataKey(request.kind, request.name);
    if (pending.has(key)) continue;
    pending.set(key, { kind: request.kind, name: request.name.toUpperCase(), offset: 0 });
    rows.set(key, []);
  }
  while (pending.size) {
    checkMetadataCancellation(signal);
    const chunk = [...pending.entries()].slice(0, METADATA_BATCH);
    const response = await metadataRead(
      oracle,
      env,
      connection,
      {
        requests: chunk.map(([, request]) => ({
          kind: request.kind,
          name: request.name,
          schema: selected?.owner ?? env.parsingSchema,
          offset: request.offset,
          limit: METADATA_PAGE
        }))
      },
      false,
      signal,
      selected
    );
    checkMetadataCancellation(signal);
    if (!Array.isArray(response.results) || response.results.length !== chunk.length)
      throw new Fault("METADATA_INVALID", "Expected one scoped metadata result per request.", 5);
    for (const result2 of response.results) {
      const [key, request] = chunk[result2.index] ?? [];
      if (!key || !request)
        throw new Fault("METADATA_INVALID", "Metadata result does not match a request.", 5);
      const collected = rows.get(key);
      for (const row of result2.rows)
        collected.push(
          Object.fromEntries(Object.entries(row).map(([name4, value]) => [name4.toUpperCase(), value]))
        );
      if (result2.nextOffset === null) pending.delete(key);
      else if (collected.length >= METADATA_OBJECT_LIMIT)
        throw new Fault("METADATA_LIMIT", "Object metadata exceeds the composition limit.", 5);
      else request.offset = result2.nextOffset;
    }
  }
  return rows;
}
async function context(ctx, blueprintFile, envName, oracle, signal) {
  const env = environment(ctx, envName), connection = await resolveConnection(env.readConnectionRef);
  const blueprint = await readDocument(ctx.root, blueprintFile, blueprintSchema);
  const result2 = { schema: env.parsingSchema, objects: {}, signatures: {} };
  const objects = [...new Set(Object.values(blueprint.entities).map((entity) => entity.read.object))];
  const packages = [...new Set(Object.values(blueprint.commands).map((command) => command.package))];
  const read = await readMetadataBatch(
    oracle,
    env,
    connection,
    [
      ...objects.flatMap(
        (name4) => ["columns", "constraints", "constraint-columns"].map((kind) => ({ kind, name: name4 }))
      ),
      ...packages.map((name4) => ({ kind: "signatures", name: name4 }))
    ],
    signal
  );
  for (const object of objects)
    result2.objects[object] = {
      columns: read.get(metadataKey("columns", object)),
      constraints: read.get(metadataKey("constraints", object)),
      constraintColumns: read.get(metadataKey("constraint-columns", object))
    };
  for (const name4 of packages) result2.signatures[name4] = read.get(metadataKey("signatures", name4));
  return result2;
}
async function verifyDeploymentPredicates(ctx, binding, env, connection, oracle, signal) {
  const blueprint = await readDocument(ctx.root, binding.blueprintPath, blueprintSchema);
  checkMetadataCancellation(signal);
  if (semanticDigest(blueprint) !== binding.blueprintDigest)
    throw new Fault("COMPOSITION_DRIFT", "The reviewed Composer blueprint changed before import.", 5);
  const predicates = /* @__PURE__ */ new Map();
  for (const instance of Object.values(blueprint.blocks)) {
    if (instance.ownership === "detached") continue;
    const ref = instance.bindings.records;
    const entity = ref.startsWith("entity:") ? blueprint.entities[ref.slice(7)] : void 0;
    const contract = entity && blueprint.contracts[entity.authorization.readContract];
    if (!entity || !contract || contract.kind !== "authorization" || !contract.rowPredicate)
      throw new Fault("AUTH_CONTRACT_MISSING", "A reviewed server row-read contract is required.", 5);
    const object = entity.read.object.toUpperCase();
    const checks = predicates.get(object) ?? /* @__PURE__ */ new Set();
    checks.add(contract.rowPredicate);
    predicates.set(object, checks);
  }
  const actual = predicates.size ? await readMetadataBatch(
    oracle,
    env,
    connection,
    [...predicates.keys()].map((name4) => ({ kind: "columns", name: name4 })),
    signal
  ) : /* @__PURE__ */ new Map();
  for (const [object, checks] of predicates) {
    const rows = actual.get(metadataKey("columns", object));
    if (!rows.length)
      throw new Fault("OBJECT_BINDING_MISSING", `Oracle did not verify Composer object ${object}.`, 5);
    const columns = predicateColumnNames(rows);
    for (const predicate of checks) expression(predicate, { qualifiers: [object], columns });
  }
}
async function composePlan(ctx, request, oracle = new OracleAdapter(), signal) {
  if (request.validation === "source-only" && !ctx.config.composer?.allowSourceOnly)
    throw new Fault(
      "SOURCE_ONLY_POLICY_REQUIRED",
      "Source-only composition requires explicit project composer.allowSourceOnly policy.",
      4
    );
  if (request.mode === "connected" && !request.env)
    throw new Fault("ENVIRONMENT_REQUIRED", "Connected planning requires --env.", 2);
  if (request.action !== "compose" && request.mode !== "offline")
    throw new Fault("INVALID_INPUT", "Local recovery has no connected mode.", 2);
  const pending = await journal(ctx);
  if (!pending || pending.phase === "completed") assertReadable(ctx.root);
  if (request.action === "compose" && pending && pending.phase !== "completed")
    throw new Fault(
      "RECOVERY_REQUIRED",
      "Create an explicit recovery plan for the interrupted composition.",
      5
    );
  const metadata = request.mode === "connected" ? await context(ctx, request.blueprint, request.env, oracle, signal) : void 0;
  const input = request.action === "compose" ? await snapshot(ctx, request.blueprint, {
    mode: request.mode,
    validation: request.validation,
    ...request.env ? { environment: request.env } : {},
    ...metadata ? { metadata } : {}
  }) : null;
  if (request.profile && request.profile !== input?.blueprint.application.compatibilityProfile)
    throw new Fault(
      "PROFILE_COMPILER_MISMATCH",
      "Requested profile differs from the blueprint.",
      5,
      "conflict"
    );
  const plan = input ? planComposition(input) : await recoveryPlan(ctx, request.action === "recover-resume" ? "resume" : "restore");
  let compiler = {
    status: "not-run",
    reason: request.action === "compose" ? "Source-only or blocked draft." : "Local journal recovery."
  };
  let compilerValidated = false;
  if (plan.status === "materializable" && request.action === "compose" && request.validation === "compiler") {
    compiler = await withStagedPlan(
      ctx,
      plan,
      (directory, guard) => validateEffective(
        ctx,
        oracle,
        directory,
        "composer",
        signal,
        semanticDigest(effectiveInventory(ctx, plan)),
        guard
      ),
      signal
    );
    const actual = compiler;
    const profile = input.blueprint.application.compatibilityProfile;
    try {
      requireComposerCompiler(profile, actual);
    } catch (error) {
      if (!(error instanceof Fault) || error.code !== "PROFILE_COMPILER_MISMATCH") throw error;
      const blueprints = await bundledBlueprintProfiles().catch(() => ({}));
      requireComposerCompiler(profile, actual, (id2) => blueprints[id2] ?? []);
    }
    compilerValidated = true;
  }
  if (signal?.aborted) throw new Fault("CANCELLED", "Composer plan cancelled.", 6, "cancelled");
  if (metadata)
    await writeJson(
      await safePath(ctx.root, `.apexrest/composer/contexts/${plan.contextDigest}.json`),
      metadata
    );
  await freeze(ctx, plan, request.out);
  const artifactId = await new ArtifactService(ctx).saveJson(plan, "composition-plan");
  await writeJson(await safePath(ctx.root, `.apexrest/composer/plan-artifacts/${artifactId}.json`), {
    digest: plan.digest,
    file: `.apexrest/composer/plans/${plan.digest}.json`
  });
  return {
    status: plan.status,
    kind: plan.kind,
    profile: plan.lock?.compatibilityProfile,
    plan: request.out,
    planDigest: plan.digest,
    artifactId,
    diagnostics: plan.diagnostics,
    operations: plan.operations.map(({ path: path11, reason, before, after }) => ({ path: path11, reason, before, after })),
    allocationCount: Object.keys(plan.allocations).length,
    compiler,
    databaseEffects: [],
    qualification: compilerValidated ? "offline-compiler" : "unverified",
    nextActions: plan.status === "materializable" ? ["Review the plan, then materialize using its exact digest."] : ["Resolve the reported binding or ownership diagnostics."]
  };
}
async function composeMaterialize(ctx, request, signal) {
  if (Boolean(request.plan) === Boolean(request.artifactId))
    throw new Fault("INVALID_INPUT", "Supply exactly one plan path or registered artifact ID.", 2);
  let file = request.plan;
  if (request.artifactId) {
    const ref = JSON.parse(
      await readFile10(
        await safePath(ctx.root, `.apexrest/composer/plan-artifacts/${request.artifactId}.json`),
        "utf8"
      )
    );
    if (ref.digest !== request.expectedDigest || ref.file !== `.apexrest/composer/plans/${request.expectedDigest}.json`)
      throw new Fault("PLAN_TAMPERED", "Artifact and expected plan digest differ.", 5);
    await new ArtifactService(ctx).verifyJson(
      request.artifactId,
      "composition-plan",
      await readPlan(ctx, ref.file, request.expectedDigest)
    );
    file = ref.file;
  }
  return materialize(ctx, await readPlan(ctx, file, request.expectedDigest), signal ? { signal } : {});
}

// packages/core/src/sync-normalization.ts
import path9 from "node:path";
import { readFile as readFile11 } from "node:fs/promises";
function sourceDifferences(local, expected) {
  return [.../* @__PURE__ */ new Set([...Object.keys(local), ...Object.keys(expected)])].filter((file) => local[file] !== expected[file]).sort().map((file) => ({
    file,
    change: !expected[file] ? "added" : !local[file] ? "removed" : "changed"
  }));
}
function lastImportRewrites(local, server) {
  return sourceDifferences(local, server).map(({ file, change }) => ({
    file,
    rule: "last-import-rewrite",
    action: change === "added" ? "removed" : change === "removed" ? "added" : "replaced"
  }));
}
var DEPLOYMENT_FILE = "deployments/default.json";
var SUPPORTING_OBJECTS = "supporting-objects/supporting-objects.apx";
var DEINSTALL_BLOCK = /^([ \t]*)deinstall \{\r?\n[ \t]*scriptFile: ([^\s]+)\r?\n\1\}\r?\n/mu;
function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function withoutAppId(value) {
  const copy = structuredClone(value);
  if (isObject(copy.app)) {
    delete copy.app.id;
    if (!Object.keys(copy.app).length) delete copy.app;
  }
  return copy;
}
async function generatedSourceNormalizations(localRoot, serverRoot, local, server, applicationId) {
  const differing = [.../* @__PURE__ */ new Set([...Object.keys(local), ...Object.keys(server)])].filter((file) => local[file] !== server[file]).sort();
  const read = async (root, file) => readFile11(await contained(root, file), "utf8");
  const result2 = [];
  const explained = /* @__PURE__ */ new Set();
  if (differing.includes(DEPLOYMENT_FILE) && local[DEPLOYMENT_FILE] && server[DEPLOYMENT_FILE]) {
    let localJson, serverJson;
    try {
      localJson = JSON.parse(await read(localRoot, DEPLOYMENT_FILE));
      serverJson = JSON.parse(await read(serverRoot, DEPLOYMENT_FILE));
    } catch {
      return void 0;
    }
    if (!isObject(localJson) || !isObject(serverJson)) return void 0;
    const serverId = isObject(serverJson.app) ? serverJson.app.id : void 0;
    const localId = isObject(localJson.app) ? localJson.app.id : void 0;
    if (serverId !== applicationId || localId !== void 0 && localId !== applicationId) return void 0;
    if (canonical(withoutAppId(localJson)) !== canonical(withoutAppId(serverJson))) return void 0;
    result2.push({ file: DEPLOYMENT_FILE, rule: "deployment-app-id-target", action: "replaced" });
    explained.add(DEPLOYMENT_FILE);
  }
  if (differing.includes(SUPPORTING_OBJECTS) && local[SUPPORTING_OBJECTS] && server[SUPPORTING_OBJECTS]) {
    const localText = await read(localRoot, SUPPORTING_OBJECTS);
    const match2 = DEINSTALL_BLOCK.exec(localText);
    if (!match2) return void 0;
    const script = path9.posix.normalize(path9.posix.join(path9.posix.dirname(SUPPORTING_OBJECTS), match2[2]));
    if (script.startsWith("..") || !local[script] || server[script]) return void 0;
    if ((await read(localRoot, script)).trim() !== "") return void 0;
    const stripped = localText.slice(0, match2.index) + localText.slice(match2.index + match2[0].length);
    if (stripped !== await read(serverRoot, SUPPORTING_OBJECTS)) return void 0;
    result2.push(
      { file: SUPPORTING_OBJECTS, rule: "empty-deinstall-script", action: "replaced" },
      { file: script, rule: "empty-deinstall-script", action: "removed" }
    );
    explained.add(SUPPORTING_OBJECTS).add(script);
  }
  return differing.every((file) => explained.has(file)) && result2.length ? result2 : void 0;
}

// packages/core/src/deploy.ts
async function importRelease(ctx, directory) {
  const release = await sourceRelease(directory);
  const profile = ctx.config.toolchain.profile;
  if (profile && !release)
    throw new Fault(
      "APEX_PROFILE_MISMATCH",
      `Cannot identify the Oracle source release for the configured APEX ${profile} profile. Restore the original Oracle export.`,
      3,
      "blocked"
    );
  if (release && profile && release !== profile)
    throw new Fault(
      "APEX_PROFILE_MISMATCH",
      `Oracle source metadata identifies APEX ${release} but the project selects ${profile}. Use a matching project and export.`,
      3,
      "blocked"
    );
  return release;
}
function assertImportRelease(release, versions) {
  if (versions.apexVersion.split(".").slice(0, 2).join(".") !== release || release === "26.2" && !databaseMeetsApex262Minimum(versions.databaseVersion))
    throw new Fault(
      "APEX_VERSION_MISMATCH",
      `APEX ${release} sources cannot be imported on APEX ${versions.apexVersion} and database ${versions.databaseVersion}. Use a matching release and supported database.`,
      3,
      "blocked"
    );
}
var planObservationDirectory = (planId) => ".apexrest/plans/" + planId + "/live-before";
var digestSchema = external_exports.string().regex(/^[a-f0-9]{64}$/);
var filesSchema = external_exports.record(external_exports.string(), digestSchema);
var legacyPlanSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  id: external_exports.uuid(),
  projectId: refName,
  projectRoot: external_exports.string(),
  environment: refName,
  createdAt: external_exports.iso.datetime(),
  expiresAt: external_exports.iso.datetime(),
  sourceDigest: digestSchema,
  sources: filesSchema,
  configurationDigest: digestSchema,
  toolchainDigest: digestSchema,
  compiler: external_exports.string(),
  validationReceipt: receiptReference.optional(),
  targetDigest: digestSchema,
  target: external_exports.record(external_exports.string(), external_exports.unknown()),
  fingerprint: digestSchema,
  migrationHistory: external_exports.array(external_exports.record(external_exports.string(), external_exports.unknown())),
  // Package scripts already applied with these checksums are not re-run (absent in older plans).
  packageHistory: external_exports.record(external_exports.string(), digestSchema).optional(),
  // Always the local durable store; the shape is kept so existing plan digests stay stable.
  coordination: external_exports.strictObject({
    backend: external_exports.literal("local"),
    scope: external_exports.literal("managed-home-schema"),
    storeDigest: digestSchema
  }),
  // database-only plans run migrations and changed package scripts without an application import.
  scope: external_exports.enum(["full-application-import", "database-only"]),
  operations: external_exports.array(
    external_exports.strictObject({
      kind: external_exports.enum(["migration", "package", "import", "verify"]),
      file: external_exports.string().optional(),
      sha256: digestSchema.optional()
    })
  ),
  risks: external_exports.array(external_exports.string()),
  databaseReview: external_exports.strictObject({
    local: external_exports.boolean(),
    localityEvidence: external_exports.string(),
    operations: external_exports.array(
      external_exports.strictObject({
        file: external_exports.string(),
        action: external_exports.string(),
        object: external_exports.string().nullable(),
        column: external_exports.string().optional(),
        renamedTo: external_exports.string().optional(),
        dangerous: external_exports.boolean(),
        consequence: external_exports.string(),
        dependencies: external_exports.array(external_exports.record(external_exports.string(), external_exports.unknown())),
        dependenciesStatus: external_exports.enum(["read", "unavailable", "not-applicable"])
      })
    )
  }).optional(),
  approval: external_exports.enum(["external-policy-required", "task-authorized"]),
  backupRequired: external_exports.boolean(),
  digest: digestSchema,
  restore: external_exports.strictObject({
    backupId: external_exports.uuid(),
    checksum: digestSchema,
    alias: refName.optional(),
    format: external_exports.literal("APEXLANG").optional()
  }).optional()
});
var PLAN_LIFETIME_MS = 30 * 6e4;
var syncBindingSchema = external_exports.strictObject({
  syncId: external_exports.uuid(),
  revision: external_exports.number().int().nonnegative(),
  baselineDigest: digestSchema,
  checkpointDigest: digestSchema,
  backupId: external_exports.uuid(),
  backupChecksum: digestSchema
});
var planV2Object = legacyPlanSchema.extend({
  schemaVersion: external_exports.literal(2),
  mode: external_exports.enum(["full-export", "working-copy"]),
  backupStrategy: external_exports.enum(["fresh-export", "initial-backup"]),
  workingCopy: syncBindingSchema.nullable()
});
var bindsWorkingCopy = (plan) => plan.mode === "working-copy" === (plan.workingCopy !== null);
function checkPlanMode(plan, ctx) {
  const backupAgrees = plan.scope === "database-only" ? plan.backupStrategy === "fresh-export" : plan.mode === "working-copy" === (plan.backupStrategy === "initial-backup");
  if (!backupAgrees || !bindsWorkingCopy(plan))
    ctx.addIssue({ code: "custom", message: "Plan mode, backup strategy and sync binding must agree." });
}
var planV2Schema = planV2Object.superRefine(checkPlanMode);
var composerBindingSchema = external_exports.strictObject({
  generationDigest: digestSchema,
  blueprintDigest: digestSchema,
  stateDigest: digestSchema,
  lockDigest: digestSchema,
  catalogDigest: digestSchema,
  blueprintPath: external_exports.string().min(1)
});
var planV3Schema = planV2Object.extend({ schemaVersion: external_exports.literal(3), composer: composerBindingSchema }).superRefine(checkPlanMode);
var selectedPlanObject = planV2Object.extend({
  schemaVersion: external_exports.literal(4),
  scope: external_exports.enum(["full-application-import", "selected-file-import"]),
  composer: composerBindingSchema.nullable(),
  importSelection: importSelectionSchema
});
function checkSelection(plan, ctx) {
  const partial = plan.importSelection.resolvedMode === "files";
  const delivery = plan.importSelection.pageDelivery;
  if (plan.importSelection.authorPlan && (!partial || plan.importSelection.requestedMode !== "files" || plan.restore || plan.operations.some((o) => o.kind === "migration" || o.kind === "package")))
    ctx.addIssue({
      code: "custom",
      message: "An author plan can bind only a page selection without database operations."
    });
  if (plan.importSelection.observation?.pageProof && (!plan.importSelection.authorPlan || !partial || plan.importSelection.files.length < 2 || plan.importSelection.exportScope !== "full" || !plan.importSelection.capabilities.supported || !plan.backupRequired || plan.restore || plan.importSelection.files.some((file) => !/^pages\/p\d{5}[-\w]*\.apx$/u.test(file))))
    ctx.addIssue({
      code: "custom",
      message: "Native page evidence requires an authored multi-page import with a full observation."
    });
  if (delivery && (!partial || plan.restore || !plan.backupRequired || !plan.importSelection.readbackPolicy || !plan.importSelection.exportScope || plan.importSelection.files.length < 2 || delivery.groups.length > delivery.limit || delivery.strategy === "parallel" !== delivery.groups.length > 1 || canonical(delivery.groups.flat().sort()) !== canonical([...plan.importSelection.files].sort()) || delivery.strategy === "parallel" && (plan.risks.length || plan.importSelection.dependencies.length || !plan.importSelection.capabilities.supported)))
    ctx.addIssue({
      code: "custom",
      message: "Concurrent page groups must partition one reviewed, supported page import."
    });
  if (partial && !!plan.restore && plan.restore.format !== "APEXLANG" || plan.importSelection.requestedMode === "files" && !partial || plan.importSelection.requestedMode === "full" && partial || !partial && plan.mode === "full-export" && plan.backupStrategy !== "fresh-export" || !bindsWorkingCopy(plan) || partial && (!plan.importSelection.files.length || !plan.importSelection.before || !plan.importSelection.effective || plan.backupStrategy !== "fresh-export" || !plan.workingCopy) || partial !== (plan.scope === "selected-file-import") || !partial && (plan.importSelection.files.length || plan.importSelection.before || plan.importSelection.effective))
    ctx.addIssue({
      code: "custom",
      message: "Import selection, scope, snapshots and backup strategy must agree."
    });
}
var planV4Schema = selectedPlanObject.superRefine((plan, ctx) => {
  checkSelection(plan, ctx);
  if (plan.importSelection.resolvedMode === "files" && plan.operations.some((op) => op.kind === "migration" || op.kind === "package"))
    ctx.addIssue({ code: "custom", message: "Mixed imports require a v5 dependency contract." });
});
var planV5Schema = selectedPlanObject.extend({ schemaVersion: external_exports.literal(5), mixed: mixedBindingSchema }).superRefine((plan, ctx) => {
  checkSelection(plan, ctx);
  if (plan.restore || plan.scope !== "selected-file-import" || !plan.backupRequired || !plan.packageHistory || !plan.databaseReview || plan.importSelection.requestedMode !== "files" || plan.importSelection.files.length !== 1 || plan.importSelection.files[0] !== plan.mixed.manifest.page || !plan.importSelection.before?.files[plan.mixed.manifest.page] || !plan.importSelection.readbackPolicy || !plan.importSelection.exportScope)
    ctx.addIssue({
      code: "custom",
      message: "Mixed imports require one present, reviewed page and a scoped backup."
    });
});
var deployPlanSchema = external_exports.union([
  legacyPlanSchema,
  planV2Schema,
  planV3Schema,
  planV4Schema,
  planV5Schema
]);
var next = {
  planned: ["approved"],
  approved: ["backing_up"],
  backing_up: ["migrating"],
  migrating: ["importing", "succeeded"],
  importing: ["verifying"],
  verifying: ["succeeded"],
  succeeded: [],
  failed: [],
  outcome_unknown: []
};
function assertTransition(from, to) {
  if (!next[from].includes(to) && !["failed", "outcome_unknown"].includes(to))
    throw new Fault("INVALID_DEPLOY_STATE", `Invalid transition ${from} to ${to}.`, 5);
}
function planDigest2(value) {
  const { digest: _digest, ...unsigned } = value;
  return hash(canonical(unsigned));
}
var clientCommands = [
  ["host", 2],
  ["start", 3],
  ["spool", 3],
  ["save", 3],
  ["store", 3],
  ["get", 3],
  ["edit", 2],
  ["connect", 4],
  ["disconnect", 4],
  ["password", 5],
  ["exit", 4],
  ["quit", 4],
  ["script", 6],
  ["javascript", 10],
  ["cd", 2],
  ["copy", 4],
  ["alias", 5],
  ["repeat", 6],
  ["load", 4],
  ["unload", 6],
  ["liquibase", 9],
  ["lb", 2],
  ["sshtunnel", 9],
  ["connmgr", 7],
  ["apex", 4],
  ["oci", 3],
  ["datapump", 8],
  ["dp", 2],
  ["cloudstorage", 12],
  ["cs", 2],
  ["soda", 4],
  ["mcp", 3]
];
var plsqlBlockStart = /^(?:begin|declare)\b|^create\s+(?:or\s+replace\s+)?(?:(?:editionable|noneditionable)\s+)?(?:and\s+(?:resolve|compile)\s+)?(?:noforce\s+)?(?:java|function|procedure|package|trigger|type|library)\b/i;
function scriptCompletionMarker() {
  return `APEXREST_SCRIPT_COMPLETE_${randomUUID6().replaceAll("-", "")}`;
}
function scriptCompleted(output, marker) {
  return (output ?? "").split(/\r?\n/).some((line) => line.trim() === marker);
}
function sqlclControlLines(sql2) {
  sql2 = executableSql(sql2);
  const found = [];
  let block = false;
  sql2.split(/\r\n|\r|\n/).forEach((raw, index) => {
    let line = raw;
    for (; ; ) {
      line = line.replace(/^\s+/, "");
      if (!line.startsWith("/*")) break;
      const end = line.indexOf("*/", 2);
      line = end < 0 ? "" : line.slice(end + 2);
    }
    if (!line || line.startsWith("--")) return;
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
    if (word.length >= 3 && "remark".startsWith(word)) return;
    if (plsqlBlockStart.test(line)) block = true;
    if ("start".startsWith(word) && word.length >= 3 && /^with\b/i.test(rest)) return;
    if ("connect".startsWith(word) && word.length >= 4 && /^by\b/i.test(rest)) return;
    if (block && word === "exit") return;
    if (word === "whenever" && /\bcontinue\b/i.test(rest) || word === "set" && /^(?:logsource|editfile)\b/i.test(rest) || clientCommands.some(([name4, min]) => word.length >= min && name4.startsWith(word)))
      found.push(index + 1);
  });
  return found;
}
function migrationRisk(sql2) {
  const risks = [];
  if (inspectSql(sql2).some((operation) => operation.dangerous)) risks.push("database-mutation");
  if (sqlclControlLines(executableSql(sql2)).length) risks.push("sqlcl-script-control");
  return risks;
}
var legacyRestoreRisk = "legacy-sql-restore";
var legacyRestoreOperation = (backupId, file) => ({
  file: `.apexrest/backups/${backupId}/application/${file}`,
  action: legacyRestoreRisk,
  object: null,
  dangerous: true,
  consequence: "Executes PL/SQL from the backup in Oracle. Review application, schema and data effects in the complete script.",
  dependencies: [],
  dependenciesStatus: "unavailable"
});
async function readLegacyRestore(directory, checksum) {
  const files = await inventory(directory);
  if (hash(canonical(files)) !== checksum)
    throw new Fault("BACKUP_INVALID", "Legacy restore source changed after review.", 5);
  const entries = Object.keys(files);
  const file = entries[0];
  if (entries.length !== 1 || !file || !/^f\d+\.sql$/i.test(file))
    throw new Fault("RESTORE_LAYOUT_UNSUPPORTED", "Legacy restore requires one non-split export file.", 3);
  const bytes2 = await readFile12(await contained(directory, file));
  if (hash(bytes2) !== files[file]) throw new Fault("BACKUP_INVALID", "Legacy restore file changed.", 5);
  const sql2 = bytes2.toString("utf8");
  if (!Buffer.from(sql2).equals(bytes2) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(sql2))
    throw new Fault(
      "BACKUP_INVALID",
      "Legacy restore requires UTF-8 text without client control characters.",
      5
    );
  const lines = sql2.split(/\r\n|\r|\n/u);
  let start;
  let blocks = 0;
  let footer = false;
  const unsupported = (line) => new Fault(
    "UNSUPPORTED_SQL_CLIENT_COMMAND",
    `Legacy restore contains an unsupported command or export layout at line ${line + 1}.`,
    4,
    "blocked"
  );
  for (const [index, line] of lines.entries()) {
    const text3 = line.trim().replace(/[\t ]+/gu, " ").toLowerCase();
    if (start === void 0) {
      if (!text3 || /^(?:--|(?:rem(?:ark)?|prompt)(?: |$))/u.test(text3)) continue;
      if (!blocks && !footer && ["set define off verify off feedback off", "whenever sqlerror exit sql.sqlcode rollback"].includes(
        text3
      ))
        continue;
      if (blocks && !footer && text3 === "set verify on feedback on define on") {
        footer = true;
        continue;
      }
      if (footer || !/^(?:begin|declare)(?:\s|$)/u.test(text3)) throw unsupported(index);
      start = index;
    }
    if (/^\s*[!$@#]|^\s*\.\s*$/u.test(line)) throw unsupported(index);
    if (/^\s*\/(?!\*)/u.test(line) && text3 !== "/") throw unsupported(index);
    if (text3 !== "/") continue;
    const block = lines.slice(start, index).join("\n");
    const commands = sqlclControlLines(block);
    if (commands.length) throw unsupported(start + commands[0] - 1);
    const executable = executableSql(block).trim();
    if (!/\bend\s*;$/iu.test(executable) || /^\s*(?:set|whenever|prompt)\b/imu.test(executable))
      throw unsupported(index);
    blocks++;
    start = void 0;
  }
  if (!blocks || start !== void 0) throw unsupported(start ?? 0);
  return { file, bytes: bytes2 };
}
var securityHeader = /^(?:(?:authentication|authorization)(?:[-_ ]?scheme)?\s*[:=]|(?:authentication|authorization)\s*(?:\{|[\w.-]+\s*\())/i;
function securityAttributes(text3) {
  const out = [];
  let depth = 0;
  for (const raw of text3.split(/\r?\n/)) {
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
async function securityChanged(local, server) {
  const read = async (root, files, file) => files[file] === void 0 ? [] : securityAttributes(await readFile12(await contained(root, file), "utf8"));
  for (const file of /* @__PURE__ */ new Set([...Object.keys(server.files), ...Object.keys(local.files)])) {
    if (local.files[file] === server.files[file]) continue;
    if (/authenticat|authoriz/i.test(file)) return true;
    if (canonical(await read(local.root, local.files, file)) !== canonical(await read(server.root, server.files, file)))
      return true;
  }
  return false;
}
var requiresLocalityCheck = (plan) => plan.risks.some((risk) => risk !== "application-restore");
async function authorizePlan(ctx, plan, env, local = false) {
  if (await isProductionTarget(env, plan.targetDigest))
    throw new Fault(
      "PRODUCTION_DEPLOY_DENIED",
      "The plugin never deploys or restores production-marked targets.",
      4,
      "blocked"
    );
  if (plan.risks.some((r) => r.startsWith("sqlcl-script-control")))
    throw new Fault(
      "UNSUPPORTED_SQL_CLIENT_COMMAND",
      "Database scripts must contain reviewed SQL/PLSQL only; external script and host commands are unsupported.",
      4,
      "blocked"
    );
  const grants = (await policy()).grants;
  const grant = grants.find(
    (g) => g.projectRoot === ctx.root && g.targetDigest === plan.targetDigest && g.operations.includes("deploy") && g.planDigest === plan.digest && Date.parse(g.expiresAt) > Date.now() && Date.parse(g.expiresAt) <= Date.parse(plan.expiresAt)
  );
  if (!grant)
    throw new Fault(
      "DEPLOY_APPROVAL_REQUIRED",
      "The application task must authorize this exact project, target and plan.",
      4,
      "blocked"
    );
  if (!local && requiresLocalityCheck(plan) && (!plan.risks.filter((r) => r !== "application-restore").every((r) => grant.confirmedRisks?.includes(r)) || plan.risks.includes(legacyRestoreRisk) && !grant.confirmationRequest?.trim()))
    throw new Fault(
      "DATABASE_CONFIRMATION_REQUIRED",
      "Remote database or security changes require human confirmation of this exact plan.",
      4,
      "blocked"
    );
}
var migrationName = /^(\d{4,})__[A-Za-z0-9_-]+\.sql$/;
var migrationVersion = (file) => BigInt(migrationName.exec(path10.basename(file))?.[1] ?? "-1");
function operationOrder(a, b) {
  const kind = (a.kind === "migration" ? 0 : 1) - (b.kind === "migration" ? 0 : 1);
  if (kind) return kind;
  if (a.kind === "migration" && b.kind === "migration") {
    const left = migrationVersion(a.file ?? ""), right = migrationVersion(b.file ?? "");
    if (left !== right) return left < right ? -1 : 1;
  }
  return (a.file ?? "").localeCompare(b.file ?? "");
}
function checkMigrations(ctx, sources, history) {
  const prefix = ctx.config.database.migrationsDir + "/";
  const versions = /* @__PURE__ */ new Map();
  const applied = new Set(history.map((row) => String(row.version)));
  let highest = -1n;
  for (const row of history) {
    const match2 = migrationName.exec(String(row.version));
    if (match2 && BigInt(match2[1]) > highest) highest = BigInt(match2[1]);
  }
  for (const file of Object.keys(sources)) {
    if (!file.startsWith(prefix)) continue;
    const name4 = file.slice(prefix.length);
    if (name4.includes("/"))
      throw new Fault(
        "INVALID_MIGRATION_LAYOUT",
        `Migration ${file} is in a subdirectory. Keep migrations directly in ${ctx.config.database.migrationsDir}.`,
        2
      );
    const match2 = migrationName.exec(name4);
    if (!match2)
      throw new Fault(
        "INVALID_MIGRATION_NAME",
        "Use ordered immutable migration names such as 0001__customers.sql.",
        2
      );
    const version2 = BigInt(match2[1]);
    const duplicate = versions.get(version2);
    if (duplicate)
      throw new Fault(
        "DUPLICATE_MIGRATION_VERSION",
        `Migrations ${duplicate} and ${name4} share version ${match2[1]}. Use one file per version.`,
        2
      );
    versions.set(version2, name4);
    if (!applied.has(name4) && version2 < highest)
      throw new Fault(
        "MIGRATION_OUT_OF_ORDER",
        `New migration ${name4} is older than the highest applied version. Give it a higher version.`,
        5
      );
  }
}
async function canonicalOnlyChanges(ctx, baseline, exported, files) {
  const candidates = files.filter(
    (file) => file.endsWith(".apx") && baseline.files[file] && exported.files[file]
  );
  if (!candidates.length) return /* @__PURE__ */ new Set();
  const comparison = await compareApplicationExports(
    await syncPath(ctx, baseline.directory),
    exported.directory,
    pickFiles(baseline.files, candidates),
    pickFiles(exported.files, candidates),
    candidates
  );
  return new Set(candidates.filter((file) => !comparison.mismatchedFiles.includes(file)));
}
function applicationFiles(ctx, sources) {
  const prefix = ctx.config.application.sourceDir + "/";
  return Object.fromEntries(
    Object.entries(sources).filter(([file]) => file.startsWith(prefix)).map(([file, sha2]) => [file.slice(prefix.length), sha2])
  );
}
async function sourceInventory(ctx) {
  const files = {};
  for (const relative of [
    ctx.config.application.sourceDir,
    ctx.config.database.migrationsDir,
    ctx.config.database.packagesDir
  ]) {
    const dir = await contained(ctx.root, relative);
    if (await exists(dir))
      for (const [file, sha2] of Object.entries(await inventory(dir))) files[relative + "/" + file] = sha2;
  }
  for (const relative of ["package.json", "package-lock.json"])
    if (await exists(path10.join(ctx.root, relative)))
      files[relative] = hash(await readFile12(await contained(ctx.root, relative)));
  return Object.fromEntries(Object.entries(files).sort());
}
var postImportSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  runId: external_exports.uuid(),
  planDigest: digestSchema,
  projectId: refName,
  projectRoot: external_exports.string(),
  environment: refName,
  targetDigest: digestSchema,
  sourceDir: external_exports.string(),
  applicationDigest: digestSchema,
  target: external_exports.record(external_exports.string(), external_exports.unknown()),
  metadata: external_exports.strictObject({ lastUpdatedOn: external_exports.string().nullable(), lastUpdatedBy: external_exports.string().nullable() }),
  observedAt: external_exports.iso.datetime()
});
var POST_IMPORT_FILE = "post-import.json";
async function lastImportProof(ctx, name4, env, local, current) {
  const runs = path10.join(ctx.root, ".apexrest/deployments");
  let refused = "no-recorded-import";
  let proof2 = null;
  const entries = await exists(runs) ? await readdir6(runs, { withFileTypes: true }) : [];
  for (const entry2 of entries) {
    if (!entry2.isDirectory()) continue;
    const runDir = path10.join(runs, entry2.name);
    try {
      if (!await exists(path10.join(runDir, POST_IMPORT_FILE))) continue;
      const record = postImportSchema.parse(await readJson(path10.join(runDir, POST_IMPORT_FILE)));
      const plan = deployPlanSchema.parse(await readJson(path10.join(runDir, "plan.json")));
      const state = await readJson(path10.join(runDir, "state.json"));
      const files = applicationFiles(ctx, plan.sources);
      if (record.runId !== entry2.name || state.runId !== record.runId || state.state !== "succeeded" || plan.digest !== planDigest2(plan) || record.planDigest !== plan.digest || plan.restore || plan.scope !== "full-application-import" || (plan.schemaVersion === 4 || plan.schemaVersion === 5) && plan.importSelection.resolvedMode === "files" || plan.projectId !== ctx.config.projectId || record.projectId !== ctx.config.projectId || plan.projectRoot !== ctx.root || record.projectRoot !== ctx.root || plan.environment !== name4 || record.environment !== name4 || plan.targetDigest !== targetDigest(env) || record.targetDigest !== targetDigest(env) || record.sourceDir !== ctx.config.application.sourceDir || record.applicationDigest !== hash(canonical(files)))
        continue;
      if (canonical(files) !== canonical(local)) {
        if (refused === "no-recorded-import") refused = "local-changed-since-import";
        continue;
      }
      if (canonical(record.target) !== canonical(current.target) || canonical(record.metadata) !== canonical(current.metadata)) {
        refused = "server-changed-since-import";
        continue;
      }
      if (!proof2 || record.observedAt > proof2.observedAt)
        proof2 = { runId: record.runId, observedAt: record.observedAt };
    } catch {
    }
  }
  return proof2 ?? { refused };
}
function sourceConflict(differences, reason) {
  const names = (change) => differences.filter((entry2) => entry2.change === change).map((entry2) => entry2.file);
  const added = names("added"), removed = names("removed"), changed = names("changed");
  const shown = differences.slice(0, 10).map((entry2) => `${entry2.file} (${entry2.change})`).join(", ");
  const explanation = reason === "local-changed-since-import" ? " The local sources are not the ones last imported to this target." : reason === "server-changed-since-import" ? " The server changed after the last recorded import of these sources." : reason === "no-recorded-import" ? " No recorded import of these sources to this target explains the difference." : "";
  return new Fault(
    "SYNC_SOURCE_CONFLICT",
    `Local sources differ from the expected inventory in ${differences.length} file${differences.length === 1 ? "" : "s"}: ${shown}${differences.length > 10 ? ", ..." : ""}.${explanation} Staged artifacts were retained; local files were preserved.`,
    5,
    "failed",
    {
      diagnostics: differences.map((entry2) => ({
        code: "SYNC_SOURCE_CONFLICT",
        file: entry2.file,
        message: entry2.change === "added" ? "Local file is absent from the expected inventory." : entry2.change === "removed" ? "Expected file is missing locally." : "Local file differs from the expected inventory."
      })),
      differingFileCount: differences.length,
      addedFiles: added.slice(0, 50),
      removedFiles: removed.slice(0, 50),
      changedFiles: changed.slice(0, 50),
      fileListsTruncated: [added, removed, changed].some((list) => list.length > 50),
      ...reason ? { importProof: reason } : {}
    }
  );
}
var DeploymentService = class {
  constructor(oracle = new OracleAdapter()) {
    this.oracle = oracle;
  }
  oracle;
  async localTarget(ctx, plan) {
    const env = environment(ctx, plan.environment);
    if (typeof this.oracle.connectionLocality !== "function")
      return { local: false, evidence: "unconfirmed-connection-endpoint" };
    const connection = await resolveConnection(env.deployConnectionRef);
    await this.oracle.verifyTarget(env, connection);
    return this.oracle.connectionLocality(connection);
  }
  async databaseReview(ctx, plan) {
    const env = environment(ctx, plan.environment);
    const databaseOperations = [];
    for (const operation of plan.operations) {
      if (!operation.file || !["migration", "package"].includes(operation.kind)) continue;
      const sql2 = await readFile12(await contained(ctx.root, operation.file), "utf8");
      for (const described of inspectSql(sql2)) {
        let dependencies = [], dependenciesStatus = "not-applicable";
        if (described.object && ["drop-table", "rename-column", "alter-table", "rename-object"].includes(described.action)) {
          dependenciesStatus = "unavailable";
          if (typeof this.oracle.databaseDependencies === "function") {
            try {
              dependencies = await this.oracle.databaseDependencies(
                env.parsingSchema,
                described.object,
                await resolveConnection(env.readConnectionRef)
              );
              dependenciesStatus = "read";
            } catch {
            }
          }
        }
        databaseOperations.push({ ...described, file: operation.file, dependencies, dependenciesStatus });
      }
    }
    const locality = databaseOperations.length || plan.risks.length ? await this.localTarget(ctx, plan) : { local: false, evidence: "not-needed-for-application-import" };
    return { local: locality.local, localityEvidence: locality.evidence, operations: databaseOperations };
  }
  async history(env, _connection) {
    return new LocalDeploymentControl(env).history();
  }
  /**
   * Keep the export a plan observed. Apply reuses it as the pre-import backup instead of
   * exporting the same content again (planObservation). Keeping it is an optimization:
   * when it fails, apply exports as before.
   */
  async keepPlanObservation(ctx, planId, exported) {
    const directory = planObservationDirectory(planId);
    try {
      await rm4(await syncPath(ctx, directory), { recursive: true, force: true });
      await persistSnapshot(ctx, exported, directory);
    } catch {
      await rm4(await syncPath(ctx, directory), { recursive: true, force: true }).catch(() => {
      });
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
  async planObservation(ctx, plan, env, connection, includeVersions) {
    try {
      const directory = await syncPath(ctx, planObservationDirectory(plan.id));
      if (!await exists(directory)) return null;
      const files = await inventory(directory);
      const digest6 = hash(canonical(files));
      const inspection = includeVersions && this.oracle.versionedTarget ? await this.oracle.versionedTarget(env, connection) : null;
      const target = inspection?.target ?? await this.oracle.verifyTarget(env, connection);
      if (!target.application) return null;
      const history = await this.history(env, connection);
      const fingerprint2 = hash(canonical({ target, history, exportDigest: digest6 }));
      if (fingerprint2 !== plan.fingerprint) return null;
      return {
        target,
        history,
        exported: { directory, files, digest: digest6 },
        versions: inspection?.versions ?? null,
        fingerprint: fingerprint2,
        kept: true
      };
    } catch {
      return null;
    }
  }
  async fingerprint(env, connection, selection, observed, expectedRelease = null) {
    const inspection = observed ?? ((selection || expectedRelease) && this.oracle.versionedTarget ? await this.oracle.versionedTarget(env, connection, void 0, !!selection?.candidate) : null);
    const target = inspection?.target ?? await this.oracle.verifyTarget(env, connection);
    const versions = inspection?.versions ?? (expectedRelease ? await this.oracle.targetVersions(connection) : null);
    if (expectedRelease && versions) assertImportRelease(expectedRelease, versions);
    const history = await this.history(env, connection);
    const selectedExport = async (scope2) => {
      const run = () => this.oracle.exportSelection(
        env,
        connection,
        scope2.files,
        scope2.source,
        scope2.knownFiles,
        scope2.exportScope,
        void 0,
        scope2.pageConcurrency,
        scope2.candidate,
        target
      );
      const watch = scope2.monitor;
      if (scope2.candidate || !watch || canonical(watch.target) !== canonical(target)) return run();
      return observeExport(
        watch.ctx,
        {
          targetDigest: targetDigest(env),
          applicationId: env.applicationId,
          apexVersion: watch.apexVersion,
          compilerVersion: watch.compilerVersion
        },
        scope2.files,
        scope2.exportScope ?? "selected",
        run
      );
    };
    const exported = target.application ? selection ? await selectedExport(selection) : await this.oracle.exportApplication(env, connection, "APEXLANG") : null;
    return {
      target,
      history,
      exported,
      versions,
      fingerprint: hash(canonical({ target, history, exportDigest: exported?.digest ?? null }))
    };
  }
  async workingFingerprint(ctx, name4, state, observedConnection, includeVersions = false) {
    const env = environment(ctx, name4), connection = observedConnection ?? await resolveConnection(env.readConnectionRef);
    const { target, metadata, versions } = await this.oracle.targetWithMetadata(
      env,
      connection,
      includeVersions
    );
    if (!target.application || canonical(target) !== canonical(state.target) || canonical(metadata) !== canonical(state.observedMetadata))
      throw new Fault(
        "SYNC_SERVER_CHANGED",
        "Target or update metadata changed. Explicit refresh is required after external edits.",
        5
      );
    const history = await this.history(env, connection);
    return {
      target,
      history,
      metadata,
      exported: checkpoint(state),
      versions: versions ?? null,
      fingerprint: hash(canonical({ target, history, metadata }))
    };
  }
  /**
   * What changed on the server since the working copy's checkpoint (for example Page Designer
   * edits), next to what changed locally. Read-only: one export, nothing is written to the
   * project sources, the sync state or Oracle. Server rewrites that are canonical forms of the
   * same source are not reported. Without a checkpoint the server is compared with local files.
   */
  async serverChanges(ctx, name4) {
    return withConnectedReads(async () => {
      const env = environment(ctx, name4), store3 = new SyncStore(ctx, env, name4), connection = await resolveConnection(env.readConnectionRef);
      const stored = await store3.read();
      const state = stored && stored.status !== "invalidated" ? stored : null;
      if (state) await store3.validate(state);
      const target = await this.oracle.verifyTarget(env, connection);
      if (!target.application)
        throw new Fault(
          "APPLICATION_NOT_FOUND",
          `Application ${env.applicationId} does not exist in workspace ${env.workspace}; there is nothing to compare.`,
          3,
          "blocked"
        );
      const exported = await this.oracle.exportApplication(env, connection, "APEXLANG");
      try {
        const local = applicationFiles(ctx, await sourceInventory(ctx));
        const kind = (before, after, file) => !after[file] ? "deleted" : !before[file] ? "added" : "modified";
        if (!state) {
          const differs = changedFiles(exported.files, local);
          return {
            baseline: "none",
            completeness: "textual-file-hashes-only",
            differsFromLocal: differs.map((file) => ({ file, local: kind(exported.files, local, file) })),
            nextAction: differs.length ? "No sync checkpoint exists, so server and local edits cannot be told apart. apexrest_apex_sync action:init on unchanged sources records one." : "Server and local sources are identical."
          };
        }
        const baseline = checkpoint(state);
        const changed = changedFiles(baseline.files, exported.files);
        const canonicalOnly = await canonicalOnlyChanges(ctx, baseline, exported, changed);
        const server = changed.filter((file) => !canonicalOnly.has(file));
        const localChanged = changedFiles(baseline.files, local);
        const conflicts = server.filter(
          (file) => localChanged.includes(file) && exported.files[file] !== local[file]
        );
        return {
          baseline: state.lastSuccessfulImport ? "last-successful-import" : "initial-baseline",
          completeness: "textual-file-hashes-only",
          serverChanged: server.map((file) => ({ file, change: kind(baseline.files, exported.files, file) })),
          localChanged: localChanged.map((file) => ({ file, change: kind(baseline.files, local, file) })),
          conflicts,
          nextAction: conflicts.length ? "The same files changed on the server and locally. Reconcile them before shipping; ship refuses to overwrite them." : server.length ? localChanged.length ? "Server and local changes touch different files: a selected-file ship keeps the server changes. apexrest_apex_sync action:refresh needs clean local sources." : "apexrest_apex_sync action:refresh brings the server changes into the working copy." : "The server matches the checkpoint."
        };
      } finally {
        await this.oracle.discardStage?.(exported.stage);
      }
    });
  }
  async sync(ctx, name4, action, signal) {
    const env = environment(ctx, name4), store3 = new SyncStore(ctx, env, name4);
    if (action === "status") return store3.status();
    return withConnectedReads(
      () => withSourceWriter(
        ctx,
        () => store3.lock(async () => {
          const previous = await store3.read(action === "refresh" || action === "invalidate");
          if (previous && ["importing", "outcome_unknown"].includes(previous.status))
            throw new Fault(
              "SYNC_BLOCKED",
              "An interrupted import needs reconciliation; sync cannot clear its ownership.",
              5
            );
          if (action === "invalidate") {
            if (previous)
              await store3.write({ ...previous, status: "invalidated", revision: previous.revision + 1 });
            return store3.status();
          }
          if (action === "init" && previous && previous.status !== "invalidated") {
            await store3.validate(previous);
            return store3.status();
          }
          if (await isProductionTarget(env))
            throw new Fault(
              "SYNC_SCOPE_UNSUPPORTED",
              "Working copies support existing development/test applications only.",
              5
            );
          if (ctx.config.application.sourceDir.startsWith(".apexrest") || ctx.config.application.sourceDir === ".")
            throw new Fault(
              "SYNC_PATH_UNSAFE",
              "Working sources must be separate from private control storage.",
              5
            );
          if (action === "refresh" && previous) {
            await checkSnapshot(ctx, checkpoint(previous));
            const source3 = await syncPath(ctx, previous.sourceDir);
            if (!await exists(source3) || canonical(await inventory(source3)) !== canonical(checkpoint(previous).files))
              throw new Fault(
                "SYNC_DIRTY",
                "Save and reconcile local edits before refresh. No export was performed.",
                5
              );
          }
          const readConnection = await resolveConnection(env.readConnectionRef), deployConnection = await resolveConnection(env.deployConnectionRef), runId = randomUUID6();
          await new LocalDeploymentControl(env).acquire(runId, false);
          try {
            if (signal?.aborted)
              throw new Fault("CANCELLED", "Sync cancelled before export.", 6, "cancelled");
            const target = await this.oracle.verifyTarget(env, readConnection, void 0, signal);
            if (!target.application)
              throw new Fault("SYNC_SCOPE_UNSUPPORTED", "Sync requires an existing application.", 5);
            const metadata = await this.oracle.applicationMetadata(env, readConnection, signal);
            const exported = await this.oracle.exportApplication(env, readConnection, "APEXLANG", signal, {
              project: ctx.root,
              workspace: target.workspace.workspace_id,
              alias: typeof target.application.alias === "string" ? target.application.alias : ""
            });
            try {
              const syncId = randomUUID6(), backupId = randomUUID6();
              const baselineDir = ".apexrest/sync/" + targetDigest(env) + "/baselines/" + syncId + "/application";
              const baselineRoot = await syncPath(ctx, baselineDir), backupRoot = await syncPath(ctx, ".apexrest/backups/" + backupId);
              await mkdir8(path10.dirname(baselineRoot), { recursive: true, mode: 448 });
              await privateCopy(exported.directory, baselineRoot);
              const baseline = { directory: baselineDir, files: exported.files, digest: exported.digest };
              await checkSnapshot(ctx, baseline);
              await mkdir8(backupRoot, { recursive: true, mode: 448 });
              await privateCopy(exported.directory, path10.join(backupRoot, "application"));
              await writeJson(path10.join(backupRoot, "backup.json"), {
                schemaVersion: 1,
                backupId,
                targetDigest: targetDigest(env),
                environment: name4,
                digest: exported.digest,
                files: exported.files,
                format: "APEXLANG",
                scope: "full",
                restoreProcedure: "Reviewed APEXlang import; application metadata only. Schema/data recovery is separate."
              });
              await checkSyncBackup(ctx, { backupId, checksum: exported.digest }, targetDigest(env), name4);
              const observedTarget = await this.oracle.verifyTarget(env, readConnection, void 0, signal);
              const observedMetadata = await this.oracle.applicationMetadata(env, readConnection, signal);
              if (canonical(target) !== canonical(observedTarget) || canonical(metadata) !== canonical(observedMetadata))
                throw new Fault(
                  "SYNC_SERVER_CHANGED",
                  "Application changed during sync. Staged artifacts were retained.",
                  5
                );
              await this.lease(env, runId, false);
              if (signal?.aborted)
                throw new Fault("CANCELLED", "Sync cancelled before installing sources.", 6, "cancelled");
              const state = {
                schemaVersion: 1,
                syncId,
                revision: (previous?.revision ?? -1) + 1,
                projectRoot: ctx.root,
                projectId: ctx.config.projectId,
                environment: name4,
                targetDigest: targetDigest(env),
                target,
                sourceDir: ctx.config.application.sourceDir,
                toolchainDigest: hash(
                  await readFile12(await contained(ctx.root, ctx.config.toolchain.lockFile))
                ),
                runtimeVersion: VERSION,
                compilerVersion: exported.compiler.version,
                exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
                baseline,
                backup: { backupId, checksum: exported.digest },
                observedMetadata: metadata,
                lastSuccessfulImport: null,
                status: "ready",
                importingRunId: null
              };
              const source3 = await syncPath(ctx, ctx.config.application.sourceDir);
              const refreshKnown = action === "refresh" && previous?.sourceDir === ctx.config.application.sourceDir;
              let normalized = [];
              let adoptedFromRun;
              if (await exists(source3)) {
                const expected = refreshKnown ? checkpoint(previous).files : exported.files;
                const local = await inventory(source3);
                const differences = sourceDifferences(local, expected);
                if (differences.length) {
                  let adopt = action === "init" ? await generatedSourceNormalizations(
                    source3,
                    baselineRoot,
                    local,
                    expected,
                    env.applicationId
                  ) : void 0;
                  let proof2;
                  if (!adopt && action === "init") {
                    proof2 = await lastImportProof(ctx, name4, env, local, { target, metadata });
                    if (!("refused" in proof2)) {
                      adopt = lastImportRewrites(local, expected);
                      adoptedFromRun = proof2.runId;
                    }
                  }
                  if (!adopt)
                    throw sourceConflict(
                      differences,
                      proof2 && "refused" in proof2 ? proof2.refused : void 0
                    );
                  for (const change of adopt) {
                    const target2 = await contained(source3, change.file);
                    await assertSourceLease(ctx);
                    if (change.action === "removed") await rm4(target2);
                    else {
                      await mkdir8(path10.dirname(target2), { recursive: true });
                      await cp3(await contained(baselineRoot, change.file), target2, { force: true });
                    }
                  }
                  const installed = await inventory(source3);
                  if (canonical(installed) !== canonical(expected))
                    throw sourceConflict(sourceDifferences(installed, expected));
                  normalized = adopt;
                }
                if (refreshKnown) {
                  const retained = await syncPath(
                    ctx,
                    ".apexrest/sync/" + targetDigest(env) + "/baselines/" + syncId + "/previous-working-copy"
                  );
                  const replacement = await syncPath(
                    ctx,
                    ".apexrest/sync/" + targetDigest(env) + "/baselines/" + syncId + "/new-working-copy"
                  );
                  await privateCopy(baselineRoot, replacement);
                  await store3.write({ ...state, status: "importing", importingRunId: runId });
                  await assertSourceLease(ctx);
                  await rename(source3, retained);
                  try {
                    await assertSourceLease(ctx);
                    await rename(replacement, source3);
                  } catch (error) {
                    await rename(retained, source3);
                    throw error;
                  }
                }
              } else {
                await mkdir8(path10.dirname(source3), { recursive: true });
                const replacement = await syncPath(
                  ctx,
                  ".apexrest/sync/" + targetDigest(env) + "/baselines/" + syncId + "/new-working-copy"
                );
                await privateCopy(baselineRoot, replacement);
                await store3.write({ ...state, status: "importing", importingRunId: runId });
                await assertSourceLease(ctx);
                await rename(replacement, source3);
              }
              if (previous && previous.targetDigest !== state.targetDigest)
                await store3.write({ ...previous, status: "invalidated", revision: previous.revision + 1 });
              await store3.write(state);
              return normalized.length ? {
                ...await store3.status(),
                normalized,
                ...adoptedFromRun ? { normalizedFromDeploymentRunId: adoptedFromRun } : {}
              } : store3.status();
            } finally {
              await this.oracle.discardStage?.(exported.stage);
            }
          } finally {
            await this.releaseLease(env, runId);
          }
        })
      )
    );
  }
  async releaseLease(env, runId) {
    await new LocalDeploymentControl(env).release(runId);
  }
  /** Planning only reads the target: its reads share one connected SQLcl server. */
  async plan(ctx, name4, options = {}) {
    assertReadable(ctx.root);
    const plan = await withConnectedReads(() => this.planObserved(ctx, name4, options));
    assertReadable(ctx.root);
    await new LocalDeploymentControl(environment(ctx, name4)).registerExisting();
    return plan;
  }
  async planObserved(ctx, name4, options = {}) {
    const configured = name4 && Object.hasOwn(ctx.config.environments, name4) ? ctx.config.environments[name4] : void 0;
    if (configured) await refuseProductionDeployment(configured, name4);
    if (typeof options === "boolean") return this.legacyPlan(ctx, name4, options);
    const input = importOptions(options);
    const authored = input.authorPlan ? await committedPages(ctx, input.authorPlan) : void 0;
    const requested = authored ? importOptions({ importMode: "files", files: authored.files, pageConcurrency: input.pageConcurrency }) : input;
    if (requested.importMode === "none") return this.databasePlan(ctx, name4);
    const source3 = await contained(ctx.root, ctx.config.application.sourceDir);
    const release = await importRelease(ctx, source3);
    if (release !== "26.2") {
      if (requested.importMode === "files")
        throw new Fault(
          "PARTIAL_IMPORT_UNSUPPORTED",
          "File import requires an Oracle-exported 26.2 source tree.",
          3
        );
      return this.legacyPlan(ctx, name4);
    }
    const stored = await new SyncStore(ctx, environment(ctx, name4), name4).read();
    if (requested.importMode !== "full" && stored && stored.status !== "invalidated") {
      await new SyncStore(ctx, environment(ctx, name4), name4).validate(stored);
      const sources = await sourceInventory(ctx);
      const local = applicationFiles(ctx, sources);
      if (authored) {
        if (revisionOf(local) !== authored.revision)
          throw new Fault("SOURCE_DRIFT", "The committed application revision changed before planning.", 5);
        if (authored.files.some((file) => checkpoint(stored).files[file] !== authored.source[file]))
          throw new Fault(
            "AUTHOR_BASELINE_MISMATCH",
            "A selected page already had local edits before this request. Review the combined diff and select its files explicitly.",
            5
          );
      }
      const candidates = requested.importMode === "files" ? requested.files : changedFiles(checkpoint(stored).files, local);
      if (!candidates.length || candidates.every((file) => local[file] === checkpoint(stored).files[file])) {
        if (requested.importMode === "auto") {
          const control = new LocalDeploymentControl(environment(ctx, name4));
          const [history, packages] = await Promise.all([
            control.history(),
            control.packages(ctx.config.projectId)
          ]);
          checkMigrations(ctx, sources, history);
          if (history.some((row) => row.status !== "succeeded"))
            throw new Fault(
              "MIGRATION_HISTORY_CONFLICT",
              "Resolve earlier migration outcomes before deployment.",
              5
            );
          const applied = new Map(history.map((row) => [row.version, row.checksum]));
          let pending = false;
          for (const [file, sha2] of Object.entries(sources)) {
            if (file.startsWith(ctx.config.database.migrationsDir + "/")) {
              const previous = applied.get(path10.basename(file));
              if (previous && previous !== sha2)
                throw new Fault("MIGRATION_HISTORY_CONFLICT", "Applied migration changed.", 5);
              if (!previous) pending = true;
            }
            if (file.startsWith(ctx.config.database.packagesDir + "/") && packages[file] !== sha2)
              pending = true;
          }
          if (pending) return this.databasePlan(ctx, name4);
        }
        throw new Fault(
          "NO_LOCAL_CHANGES",
          "No local changes in the requested scope; server freshness was not checked.",
          2
        );
      }
    }
    const env = environment(ctx, name4), connection = await resolveConnection(env.readConnectionRef);
    const session = currentPageSession();
    const multi = (authored?.files.length ?? 0) > 1 && !!stored && stored.status === "ready" && pageProofEnabled();
    if (multi && session && this.oracle.offlinePageCompiler && !/^(?:off|false|0)$/iu.test(process.env.APEXREST_PREWARM ?? "") && !/^(?:off|false|0)$/iu.test(process.env.APEXREST_WARM_IMPORT ?? ""))
      await session.prepare(
        ctx,
        requested.pageConcurrency,
        (dir) => this.oracle.offlinePageCompiler(source3, dir)
      );
    if (multi && session?.qualified?.target === hash(canonical([env, connection])) && env.readConnectionRef === env.deployConnectionRef && connection.name)
      session.connectReader(connection.name);
    const [inspection, preparation] = await Promise.allSettled([
      this.oracle.versionedTarget?.(env, connection, void 0, multi),
      multi && session?.qualified ? this.compileAuthored(ctx, stored, source3, requested) : void 0
    ]);
    if (inspection.status === "rejected") throw inspection.reason;
    const observed = inspection.value;
    const versions = observed?.versions ?? await this.oracle.targetVersions(connection);
    assertImportRelease(release, versions);
    const partial = requested.importMode === "full" ? { reasons: ["full-import-requested"] } : await this.planFiles(ctx, name4, requested, versions, void 0, observed, !!authored, preparation);
    if ("plan" in partial && partial.plan) {
      const plan2 = partial.plan;
      if (authored && input.authorPlan) {
        if (plan2.schemaVersion !== 4 || revisionOf(applicationFiles(ctx, plan2.sources)) !== authored.revision)
          throw new Fault("SOURCE_DRIFT", "The authored source changed during planning.", 5);
        plan2.importSelection.authorPlan = input.authorPlan;
        plan2.digest = planDigest2(plan2);
      }
      return plan2;
    }
    if (requested.importMode === "files")
      throw new Fault("PARTIAL_IMPORT_UNSUPPORTED", partial.reasons.join("; "), 3, "blocked", {
        reasons: partial.reasons
      });
    const reuseIdentity = requested.importMode === "full" || !stored || stored.status === "invalidated";
    const full = await this.legacyPlan(ctx, name4, false, true, reuseIdentity ? observed : void 0);
    const plan = {
      ...full,
      schemaVersion: 4,
      scope: "full-application-import",
      mode: full.schemaVersion === 1 ? "full-export" : full.mode,
      backupStrategy: full.schemaVersion === 1 ? "fresh-export" : full.backupStrategy,
      workingCopy: full.schemaVersion === 1 ? null : full.workingCopy,
      composer: full.schemaVersion === 3 ? full.composer : null,
      importSelection: {
        requestedMode: requested.importMode,
        resolvedMode: "full",
        files: [],
        reasons: partial.reasons,
        dependencies: [],
        before: null,
        effective: null,
        capabilities: { ...versions }
      }
    };
    plan.digest = planDigest2(plan);
    return plan;
  }
  async compileSelected(ctx, root, before, source3, selected, sources) {
    const effective = await stageSelection(
      ctx,
      before,
      source3,
      selected.files,
      selected.effective,
      root + "/effective"
    );
    if (currentPageSession()) await compilerPrewarmed(ctx.root);
    const validation = await validateEffective(
      ctx,
      this.oracle,
      await syncPath(ctx, effective.directory),
      "selected",
      void 0,
      effective.digest,
      async () => {
        if (canonical(await sourceInventory(ctx)) !== canonical(sources))
          throw new Fault("SOURCE_DRIFT", "Sources changed during selected-file planning.", 5);
      }
    );
    return { effective, validation };
  }
  // With a trusted checkpoint we can compile an isolated copy while Oracle
  // exports. Reuse it only after normal three-way selection, remote and
  // source checks prove it is exactly the same application and scope.
  async compileAuthored(ctx, stored, source3, options) {
    const id2 = randomUUID6();
    const before = checkpoint(stored);
    const sources = await sourceInventory(ctx);
    const selected = selectImport(before.files, applicationFiles(ctx, sources), before.files, options);
    if (selected.reasons.length) return;
    const staged = await this.compileSelected(
      ctx,
      ".apexrest/plans/" + id2,
      before,
      source3,
      selected,
      sources
    );
    return { id: id2, sources, files: selected.files, base: before.digest, ...staged };
  }
  async planFiles(ctx, name4, options, versions, desiredSource, observed, authored = false, preparation) {
    const env = environment(ctx, name4);
    if (await isProductionTarget(env)) return { reasons: ["production-requires-full-import"] };
    const store3 = new SyncStore(ctx, env, name4), working = await store3.read();
    if (!working || working.status === "invalidated") return { reasons: ["trusted-sync-baseline-required"] };
    await store3.validate(working);
    const source3 = await syncPath(ctx, ctx.config.application.sourceDir);
    const sources = await sourceInventory(ctx), local = desiredSource ? await inventory(desiredSource) : applicationFiles(ctx, sources);
    const candidates = options.importMode === "files" ? options.files : changedFiles(checkpoint(working).files, local);
    if (candidates.some((file) => !local[file] || !supportedFile(file)))
      return { reasons: ["unsupported-component-files"] };
    const connection = await resolveConnection(env.readConnectionRef);
    const capabilities = await this.oracle.partialImportCapabilities(source3, versions);
    const eligible = authored && pageProofEnabled() && capabilities.supported && versions.apexVersion === "26.2.1" && /^23\.26\./u.test(versions.databaseVersion) && /^SQLcl: Release 26\.3\./u.test(capabilities.compilerVersion) && candidates.length > 1 && !options.mixedFile && !desiredSource;
    const observation = chooseObservation({
      pageProof: eligible,
      files: candidates,
      targetDigest: targetDigest(env),
      applicationId: env.applicationId,
      apexVersion: versions.apexVersion,
      compilerVersion: String(capabilities.compilerVersion ?? ""),
      profile: await readExportProfile(ctx, targetDigest(env))
    });
    const exportScope = observation.exportScope;
    const candidate = eligible && exportScope === "full" ? {
      project: ctx.root,
      directory: await syncPath(ctx, checkpoint(working).directory),
      release: versions.apexVersion,
      phase: "plan"
    } : void 0;
    if (capabilities.compilerVersion !== working.compilerVersion)
      throw new Fault(
        "SYNC_COMPILER_CHANGED",
        "Refresh the working copy explicitly after a compiler upgrade.",
        5
      );
    const session = currentPageSession();
    if (candidate && session && capabilities.supported) {
      if (observed?.target.application && env.readConnectionRef === env.deployConnectionRef && connection.name)
        session.connectReader(connection.name);
    }
    const current = await this.fingerprint(
      env,
      connection,
      {
        files: candidates,
        source: desiredSource ?? source3,
        knownFiles: checkpoint(working).files,
        exportScope,
        pageConcurrency: desiredSource ? 1 : options.pageConcurrency,
        ...candidate ? { candidate } : {},
        monitor: {
          ctx,
          target: working.target,
          apexVersion: versions.apexVersion,
          compilerVersion: capabilities.compilerVersion
        }
      },
      observed
    );
    try {
      if (!current.exported) return { reasons: ["existing-application-required"] };
      if (canonical(current.target) !== canonical(working.target))
        throw new Fault("SYNC_SERVER_CHANGED", "Application identity changed since the sync baseline.", 5);
      const remote = { ...checkpoint(working).files };
      const canonicalOnly = await canonicalOnlyChanges(
        ctx,
        checkpoint(working),
        current.exported,
        candidates.filter((file) => current.exported.files[file] !== checkpoint(working).files[file])
      );
      for (const file of candidates) {
        if (canonicalOnly.has(file)) continue;
        if (current.exported.files[file]) remote[file] = current.exported.files[file];
        else delete remote[file];
      }
      const selected = selectImport(checkpoint(working).files, local, remote, options);
      const fallback = (reasons) => {
        if (selected.remoteChanges.length)
          throw new Fault(
            "SYNC_SERVER_CHANGED",
            "The server has changed and this selection needs a full import. Reconcile the observed remote changes before making a full plan.",
            5
          );
        return { reasons };
      };
      if (!capabilities.supported) return fallback(capabilities.reasons);
      if (selected.reasons.length) return fallback(selected.reasons);
      for (const file of selected.files) sqlclToken(file);
      if (current.history.some((row) => row.status !== "succeeded"))
        throw new Fault(
          "MIGRATION_HISTORY_CONFLICT",
          "Resolve earlier migration outcomes before deployment.",
          5
        );
      checkMigrations(ctx, sources, current.history);
      const history = new Map(current.history.map((row) => [String(row.version), row]));
      const packageHistory = await new LocalDeploymentControl(env).packages(ctx.config.projectId);
      const pending = [];
      for (const [file, sha2] of Object.entries(sources)) {
        if (file.startsWith(ctx.config.database.packagesDir + "/")) {
          if (packageHistory[file] !== sha2) pending.push({ kind: "package", file, sha256: sha2 });
          continue;
        }
        if (file.startsWith(ctx.config.database.migrationsDir + "/")) {
          const old = history.get(path10.basename(file));
          if (!old) {
            pending.push({ kind: "migration", file, sha256: sha2 });
            continue;
          }
          if (old.checksum !== sha2)
            throw new Fault("MIGRATION_HISTORY_CONFLICT", "Applied migration changed.", 5);
        }
      }
      if (pending.length && !options.mixedFile) return fallback(["database-operations-require-full-import"]);
      pending.sort(operationOrder);
      const mixed = options.mixedFile ? await bindMixed(
        ctx,
        options.mixedFile,
        selected.files,
        sources,
        pending,
        targetDigest(env),
        packageHistory
      ) : null;
      if (mixed) {
        if (!checkpoint(working).files[mixed.manifest.page] || !current.exported.files[mixed.manifest.page])
          return fallback(["existing-page-required"]);
        const first = mixed.manifest.steps.find((s) => pending.some((p) => p.file === s.file));
        if (first) await verifyMixedStep(this.oracle, connection, env.parsingSchema, first, "before");
      }
      if (preparation?.status === "rejected") throw preparation.reason;
      const early = preparation?.value;
      const identical = early && early.base === checkpoint(working).digest && canonical(early.sources) === canonical(sources) && canonical(early.files) === canonical(selected.files) && canonical(early.effective.files) === canonical(selected.effective);
      const id2 = identical ? early.id : randomUUID6(), root = ".apexrest/plans/" + id2;
      await overlaySelection(
        await syncPath(ctx, checkpoint(working).directory),
        current.exported.directory,
        candidates.filter((file) => !canonicalOnly.has(file)),
        await syncPath(ctx, root + "/before")
      );
      const beforeFiles = await inventory(await syncPath(ctx, root + "/before"));
      const before = {
        directory: root + "/before",
        files: beforeFiles,
        digest: hash(canonical(beforeFiles))
      };
      const { effective, validation } = identical ? early : await this.compileSelected(ctx, root, before, desiredSource ?? source3, selected, sources);
      if (identical) await checkSnapshot(ctx, effective);
      if (validation.compiler.version !== working.compilerVersion)
        throw new Fault("SYNC_COMPILER_CHANGED", "Compiler changed while validating the import.", 5);
      if (canonical(await sourceInventory(ctx)) !== canonical(sources))
        throw new Fault("SOURCE_DRIFT", "Sources changed during selected-file planning.", 5);
      const risks = await securityChanged(
        { root: await syncPath(ctx, effective.directory), files: effective.files },
        { root: await syncPath(ctx, before.directory), files: before.files }
      ) ? ["authentication-or-authorization-change"] : [];
      const createdAt = Date.now();
      const plan = {
        schemaVersion: 4,
        mode: "working-copy",
        backupStrategy: "fresh-export",
        workingCopy: this.syncBinding(working),
        composer: await deploymentBinding(ctx),
        id: id2,
        projectId: ctx.config.projectId,
        projectRoot: ctx.root,
        environment: name4,
        createdAt: new Date(createdAt).toISOString(),
        expiresAt: new Date(createdAt + PLAN_LIFETIME_MS).toISOString(),
        sourceDigest: hash(canonical(sources)),
        sources,
        configurationDigest: hash(canonical(ctx.config)),
        toolchainDigest: hash(await readFile12(await contained(ctx.root, ctx.config.toolchain.lockFile))),
        compiler: validation.compiler.version,
        ...validation.validationReceipt?.reference ? { validationReceipt: validation.validationReceipt.reference } : {},
        targetDigest: targetDigest(env),
        target: current.target,
        fingerprint: current.fingerprint,
        migrationHistory: current.history,
        packageHistory,
        coordination: coordination(env),
        scope: "selected-file-import",
        operations: [{ kind: "import" }, { kind: "verify" }],
        risks,
        approval: "task-authorized",
        backupRequired: true,
        digest: "0".repeat(64),
        importSelection: {
          // importMode none never reaches file selection (plan() returns a database plan first).
          requestedMode: options.importMode,
          resolvedMode: "files",
          files: selected.files,
          reasons: observation.provenance.kind === "required" ? ["shared-components-require-full-apexlang-observation"] : [],
          dependencies: selected.files.filter((file) => file.startsWith("shared-components/")),
          ...!desiredSource && !mixed && selected.files.length > 1 && selected.files.length <= 1e3 ? {
            pageDelivery: await planPageDelivery(
              ctx,
              selected.files,
              before,
              effective,
              local,
              risks,
              options.pageConcurrency
            )
          } : {},
          before,
          effective,
          capabilities,
          readbackPolicy: APEXLANG_EQUIVALENCE_POLICY,
          exportScope,
          observation: {
            strategy: observation.strategy,
            reason: observation.reason,
            provenance: observation.provenance,
            ..."pageProof" in current.exported && current.exported.pageProof ? { pageProof: pageProofSchema.parse(current.exported.pageProof) } : {}
          }
        }
      };
      if (mixed) {
        const bound = {
          ...plan,
          schemaVersion: 5,
          mixed,
          operations: [...pending, ...plan.operations]
        };
        for (const op of pending)
          bound.risks.push(
            ...migrationRisk(await readFile12(await syncPath(ctx, op.file), "utf8")).map(
              (r) => r + ":" + op.file
            )
          );
        bound.databaseReview = await this.databaseReview(ctx, bound);
        if (bound.databaseReview.operations.some((item3) => item3.dependenciesStatus === "unavailable"))
          throw new Fault(
            "MIXED_DEPENDENCY_UNSUPPORTED",
            "Read the affected database dependencies before mixed deployment.",
            5
          );
        bound.digest = planDigest2(bound);
        const reviewed = planV5Schema.parse(bound);
        await this.keepPlanObservation(ctx, id2, current.exported.directory);
        return { plan: reviewed, reasons: [] };
      }
      plan.digest = planDigest2(plan);
      await this.keepPlanObservation(ctx, id2, current.exported.directory);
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
  async databasePlan(ctx, name4) {
    const full = await this.legacyPlan(ctx, name4, false, true, void 0, void 0, false);
    const operations = full.operations.filter((o) => o.kind === "migration" || o.kind === "package");
    if (!operations.length)
      throw new Fault(
        "NO_DATABASE_CHANGES",
        "No pending migrations or changed package scripts; nothing to deploy to the database.",
        2
      );
    const plan = { ...full, scope: "database-only", operations, backupRequired: false };
    plan.digest = planDigest2(plan);
    return plan;
  }
  async legacyPlan(ctx, name4, restore = false, fresh = false, observed, backupAlias, applicationImport = true, restoreSource) {
    const env = environment(ctx, name4);
    await refuseProductionDeployment(env, name4);
    const connection = await resolveConnection(env.readConnectionRef);
    const syncStore = new SyncStore(ctx, env, name4), stored = await syncStore.read();
    const working = !restore && stored?.status !== "invalidated" ? stored : null;
    const alias = restore ? backupAlias : ctx.config.application.alias;
    const release = applicationImport && (!restore || restoreSource) ? await importRelease(
      ctx,
      restoreSource ?? await contained(ctx.root, ctx.config.application.sourceDir)
    ) : null;
    if (working) await syncStore.validate(working);
    if (restore && stored && ["importing", "outcome_unknown"].includes(stored.status))
      throw new Fault("SYNC_BLOCKED", "Reconcile interrupted writes before restore planning.", 5);
    const [targetCheck, sourceCheck, aliasCheck] = await Promise.allSettled([
      working && !fresh ? this.workingFingerprint(ctx, name4, working, connection, !!release) : this.fingerprint(env, connection, void 0, observed, release),
      (async () => {
        const sources = await sourceInventory(ctx);
        const startedAt = (/* @__PURE__ */ new Date()).toISOString();
        const validation = await validateEffective(
          ctx,
          this.oracle,
          await contained(ctx.root, ctx.config.application.sourceDir),
          "full",
          void 0,
          hash(canonical(applicationFiles(ctx, sources)))
        );
        await recordRevision(ctx.root, "validated", {
          revision: revisionOf(sources),
          startedAt,
          finishedAt: (/* @__PURE__ */ new Date()).toISOString()
        }).catch(() => false);
        const lock = await contained(ctx.root, ctx.config.toolchain.lockFile);
        if (!await exists(lock))
          throw new Fault("TOOLCHAIN_LOCK_REQUIRED", "The project needs its pinned toolchain lock.", 3);
        return { sources, validation, lock };
      })(),
      // APEX imports an application whose alias another workspace application already uses
      // under a changed alias, which then fails post-import verification. Refuse it here.
      // Only without a sync baseline (a new or first-imported application); the post-import identity
      // check stays the guard, so a failed lookup never blocks planning.
      applicationImport && !working && alias && typeof this.oracle.aliasHolders === "function" ? this.oracle.aliasHolders(env, connection, alias).catch(() => []) : Promise.resolve([])
    ]);
    if (targetCheck.status === "rejected") throw targetCheck.reason;
    const current = targetCheck.value;
    const ownsExport = !working || fresh;
    try {
      if (release)
        assertImportRelease(
          release,
          current.versions ?? observed?.versions ?? await this.oracle.targetVersions(connection)
        );
      if (sourceCheck.status === "rejected") throw sourceCheck.reason;
      if (aliasCheck.status === "rejected") throw aliasCheck.reason;
      if (aliasCheck.value.length)
        throw new Fault(
          "APPLICATION_ALIAS_IN_USE",
          `Alias ${alias} is already used by application ${aliasCheck.value.join(", ")} in workspace ${env.workspace}. APEX would import application ${env.applicationId} under a changed alias and the deployment would fail verification. Choose an unused alias, set it in apexrest.json (application.alias) and in application.apx (alias), then plan again.`,
          5,
          "conflict",
          { alias, usedBy: aliasCheck.value }
        );
      const { sources, validation, lock } = sourceCheck.value, risks = [];
      if (fresh && working && current.exported) {
        const changed = changedFiles(checkpoint(working).files, current.exported.files);
        const canonicalOnly = await canonicalOnlyChanges(ctx, checkpoint(working), current.exported, changed);
        const remoteChanges = changed.filter((file) => !canonicalOnly.has(file));
        if (remoteChanges.some((file) => applicationFiles(ctx, sources)[file] !== current.exported.files[file]))
          throw new Fault(
            "SYNC_SERVER_CHANGED",
            "A full import would overwrite remote changes. Reconcile the full export first.",
            5
          );
      }
      if (working && validation.compiler.version !== working.compilerVersion)
        throw new Fault(
          "SYNC_COMPILER_CHANGED",
          "SQLcl compiler version changed. Explicit working-copy refresh is required.",
          5
        );
      const operations = [];
      const history = new Map(current.history.map((row) => [String(row.version), row]));
      if (current.history.some((row) => row.status !== "succeeded"))
        throw new Fault(
          "MIGRATION_HISTORY_CONFLICT",
          "An earlier migration has an unresolved outcome. Reconcile it before any new deployment.",
          5
        );
      checkMigrations(ctx, sources, current.history);
      const packageHistory = await new LocalDeploymentControl(env).packages(ctx.config.projectId);
      for (const [file, sha256] of Object.entries(sources)) {
        const migration = file.startsWith(ctx.config.database.migrationsDir + "/");
        const pkg = file.startsWith(ctx.config.database.packagesDir + "/");
        if (!migration && !pkg) continue;
        if (!file.endsWith(".sql"))
          throw new Fault(
            "UNSUPPORTED_DB_SOURCE",
            "Database execution directories accept .sql files only.",
            3
          );
        const sql2 = await readFile12(await contained(ctx.root, file), "utf8");
        const runs = migration ? !history.has(path10.basename(file)) : packageHistory[file] !== sha256;
        if (runs) risks.push(...migrationRisk(sql2).map((r) => `${r}:${file}`));
        if (migration) {
          const version2 = path10.basename(file);
          if (!/^\d{4,}__[A-Za-z0-9_-]+\.sql$/.test(version2))
            throw new Fault(
              "INVALID_MIGRATION_NAME",
              "Use ordered immutable migration names such as 0001__customers.sql.",
              2
            );
          const previous = history.get(version2);
          if (previous && (previous.checksum !== sha256 || previous.status !== "succeeded"))
            throw new Fault(
              "MIGRATION_HISTORY_CONFLICT",
              "An existing migration changed checksum or has an unresolved outcome.",
              5
            );
          if (!previous) operations.push({ kind: "migration", file, sha256 });
        } else if (runs) operations.push({ kind: "package", file, sha256 });
      }
      const id2 = randomUUID6();
      if (current.exported) {
        if (await securityChanged(
          restoreSource ? { root: restoreSource, files: await inventory(restoreSource) } : {
            root: await contained(ctx.root, ctx.config.application.sourceDir),
            files: applicationFiles(ctx, sources)
          },
          { root: path10.resolve(ctx.root, current.exported.directory), files: current.exported.files }
        ))
          risks.push("authentication-or-authorization-change");
      }
      operations.sort(operationOrder);
      operations.push({ kind: "import" }, { kind: "verify" });
      const createdAt = Date.now();
      const plan = {
        schemaVersion: 2,
        mode: working ? "working-copy" : "full-export",
        backupStrategy: working && !fresh ? "initial-backup" : "fresh-export",
        workingCopy: working ? this.syncBinding(working) : null,
        id: id2,
        projectId: ctx.config.projectId,
        projectRoot: ctx.root,
        environment: name4,
        createdAt: new Date(createdAt).toISOString(),
        expiresAt: new Date(createdAt + PLAN_LIFETIME_MS).toISOString(),
        sourceDigest: hash(canonical(sources)),
        sources,
        configurationDigest: hash(canonical(ctx.config)),
        toolchainDigest: hash(await readFile12(lock)),
        compiler: validation.compiler.version,
        ...validation.validationReceipt?.reference ? { validationReceipt: validation.validationReceipt.reference } : {},
        targetDigest: targetDigest(env),
        target: current.target,
        fingerprint: current.fingerprint,
        migrationHistory: current.history,
        packageHistory,
        coordination: coordination(env),
        scope: "full-application-import",
        operations,
        risks: [...new Set(risks)],
        approval: "task-authorized",
        backupRequired: !!current.target.application,
        digest: "0".repeat(64)
      };
      const composer = await deploymentBinding(ctx);
      plan.databaseReview = await this.databaseReview(ctx, plan);
      const bound = composer ? { ...plan, schemaVersion: 3, composer } : plan;
      bound.digest = planDigest2(bound);
      if (ownsExport && current.exported && (applicationImport || operations.some((op) => op.kind === "migration" || op.kind === "package")))
        await this.keepPlanObservation(ctx, id2, path10.resolve(ctx.root, current.exported.directory));
      return bound;
    } finally {
      if (ownsExport && current.exported)
        await this.oracle.discardStage?.(current.exported.stage);
    }
  }
  syncBinding(state) {
    return {
      syncId: state.syncId,
      revision: state.revision,
      baselineDigest: state.baseline.digest,
      checkpointDigest: checkpoint(state).digest,
      backupId: state.backup.backupId,
      backupChecksum: state.backup.checksum
    };
  }
  async checkWorkingPlan(ctx, plan, permitImporting = false) {
    const store3 = new SyncStore(ctx, environment(ctx, plan.environment), plan.environment), state = await store3.read();
    if (plan.restore && state && ["importing", "outcome_unknown"].includes(state.status) && !permitImporting)
      throw new Fault("SYNC_BLOCKED", "Reconcile interrupted imports before restoring.", 5);
    if (state && state.status !== "invalidated" && (!plan.restore || (plan.schemaVersion === 4 || plan.schemaVersion === 5) && plan.importSelection.resolvedMode === "files")) {
      if (plan.schemaVersion === 1 || plan.mode !== "working-copy" || canonical(plan.workingCopy) !== canonical(this.syncBinding(state)) || plan.compiler !== state.compilerVersion)
        throw new Fault(
          "SYNC_REPLAN_REQUIRED",
          "Plan does not bind the current working-copy revision. Re-plan.",
          5
        );
      const reviewed = checkpoint(state);
      if (!plan.risks.includes("authentication-or-authorization-change") && !((plan.schemaVersion === 4 || plan.schemaVersion === 5) && plan.importSelection.resolvedMode === "files") && await securityChanged(
        {
          root: await contained(ctx.root, ctx.config.application.sourceDir),
          files: applicationFiles(ctx, plan.sources)
        },
        { root: await syncPath(ctx, reviewed.directory), files: reviewed.files }
      ))
        throw new Fault("PLAN_TAMPERED", "Plan omits an authentication or authorization change.", 5);
      await store3.validate(state, !(permitImporting && state.status === "importing"));
      return state;
    }
    if (plan.schemaVersion !== 1 && plan.mode === "working-copy")
      throw new Fault("SYNC_REPLAN_REQUIRED", "The reviewed working copy is no longer active.", 5);
    return null;
  }
  async checkLocal(ctx, value, permitImporting = false) {
    const plan = parse(deployPlanSchema, value), env = environment(ctx, plan.environment);
    const composer = await deploymentBinding(ctx);
    if (canonical(composer) !== canonical(
      plan.schemaVersion === 3 || plan.schemaVersion === 4 || plan.schemaVersion === 5 ? plan.composer : null
    ))
      throw new Fault(
        "COMPOSITION_REPLAN_REQUIRED",
        "Deployment plan must bind the current materialized Composer generation.",
        5
      );
    if (plan.sourceDigest !== hash(canonical(plan.sources)) || plan.digest !== planDigest2(plan))
      throw new Fault("PLAN_TAMPERED", "Plan digest verification failed.", 5);
    if (plan.projectId !== ctx.config.projectId || plan.projectRoot !== ctx.root || plan.targetDigest !== targetDigest(env))
      throw new Fault("PLAN_TARGET_MISMATCH", "Plan project or target differs from the current request.", 5);
    if (Date.parse(plan.expiresAt) <= Date.now())
      throw new Fault("PLAN_EXPIRED", "Create and review a new plan.", 5);
    const lifetime = Date.parse(plan.expiresAt) - Date.parse(plan.createdAt);
    if (!(lifetime > 0 && lifetime <= PLAN_LIFETIME_MS) || Date.parse(plan.createdAt) > Date.now() + 6e4)
      throw new Fault("PLAN_TAMPERED", "Plan lifetime exceeds the reviewed plan limit.", 5);
    if (plan.sourceDigest !== hash(canonical(await sourceInventory(ctx))) || plan.configurationDigest !== hash(canonical(ctx.config)) || plan.toolchainDigest !== hash(await readFile12(await contained(ctx.root, ctx.config.toolchain.lockFile))))
      throw new Fault("SOURCE_DRIFT", "Sources, configuration or toolchain lock changed after review.", 5);
    if (plan.validationReceipt) {
      const effective = plan.schemaVersion === 4 || plan.schemaVersion === 5 ? plan.importSelection?.effective?.files : void 0;
      await assertValidationInstallation(
        this.oracle,
        plan.validationReceipt,
        hash(canonical(effective ?? applicationFiles(ctx, plan.sources)))
      );
    }
    const databaseOnly = plan.scope === "database-only";
    if (plan.backupRequired !== (!databaseOnly && Boolean(plan.target.application)))
      throw new Fault("PLAN_TAMPERED", "Backup requirement does not match reviewed target.", 5);
    if (databaseOnly && plan.restore)
      throw new Fault("PLAN_TAMPERED", "A restore always imports the application.", 5);
    if (canonical(plan.coordination) !== canonical(coordination(env)))
      throw new Fault(
        "CONTROL_STORE_CHANGED",
        "Deployment control mode or local history store changed. Re-plan using the original durable state.",
        5
      );
    const expected = [];
    if (!plan.restore) {
      checkMigrations(ctx, plan.sources, plan.migrationHistory);
      const history = new Map(plan.migrationHistory.map((row) => [String(row.version), row]));
      for (const [file, sha256] of Object.entries(plan.sources)) {
        const kind = file.startsWith(ctx.config.database.migrationsDir + "/") ? "migration" : file.startsWith(ctx.config.database.packagesDir + "/") ? "package" : void 0;
        if (!kind) continue;
        if (!file.endsWith(".sql"))
          throw new Fault("UNSUPPORTED_DB_SOURCE", "Database sources must be SQL files.", 5);
        const previous = history.get(path10.basename(file));
        if (kind === "migration" && previous && (previous.checksum !== sha256 || previous.status !== "succeeded"))
          throw new Fault("MIGRATION_HISTORY_CONFLICT", "Migration requires reconciliation.", 5);
        const runs = kind === "migration" ? !previous : plan.packageHistory?.[file] !== sha256;
        if (!runs) continue;
        expected.push({ kind, file, sha256 });
        const risks = migrationRisk(await readFile12(await contained(ctx.root, file), "utf8")).map(
          (r) => `${r}:${file}`
        );
        if (risks.some((r) => !plan.risks.includes(r)))
          throw new Fault("PLAN_TAMPERED", "Plan omits a SQL risk.", 5);
      }
      expected.sort(operationOrder);
    } else if (plan.restore.format !== "APEXLANG") {
      if (!plan.risks.includes(legacyRestoreRisk))
        throw new Fault("PLAN_TAMPERED", "Legacy restore plan omits executable SQL. Create a new plan.", 5);
      const backup = await contained(ctx.root, ".apexrest/backups/" + plan.restore.backupId);
      const metadata = await readJson(await contained(backup, "backup.json"));
      if (metadata.environment !== plan.environment || metadata.targetDigest !== plan.targetDigest)
        throw new Fault("BACKUP_TARGET_MISMATCH", "Backup belongs to another target.", 5);
      if (metadata.format === "APEXLANG" || metadata.digest !== plan.restore.checksum)
        throw new Fault("BACKUP_INVALID", "Legacy backup metadata changed after review.", 5);
      const { file } = await readLegacyRestore(await contained(backup, "application"), plan.restore.checksum);
      if (canonical(plan.databaseReview?.operations ?? []) !== canonical([legacyRestoreOperation(plan.restore.backupId, file)]))
        throw new Fault(
          "PLAN_TAMPERED",
          "Legacy restore plan omits or changes the SQL review. Create a new plan.",
          5
        );
    }
    if (!databaseOnly) expected.push({ kind: "import" }, { kind: "verify" });
    if (databaseOnly && !expected.length)
      throw new Fault("PLAN_TAMPERED", "A database-only plan must run at least one script.", 5);
    if (canonical(expected) !== canonical(plan.operations))
      throw new Fault(
        "PLAN_TAMPERED",
        "Plan operations do not match reviewed sources and migration history.",
        5
      );
    if (plan.schemaVersion === 5) {
      const bound = await bindMixed(
        ctx,
        plan.mixed.file,
        plan.importSelection.files,
        plan.sources,
        expected,
        plan.targetDigest,
        plan.packageHistory
      );
      if (canonical(bound) !== canonical(plan.mixed))
        throw new Fault("PLAN_TAMPERED", "Mixed contract changed after review.", 5);
    }
    const working = await this.checkWorkingPlan(ctx, plan, permitImporting);
    if (plan.restore?.format === "APEXLANG") {
      if (!plan.risks.includes("application-restore"))
        throw new Fault("PLAN_TAMPERED", "The plan omits its application restore risk.", 5);
      const { metadata, files } = await checkSyncBackup(
        ctx,
        plan.restore,
        plan.targetDigest,
        plan.environment
      );
      const selected = (plan.schemaVersion === 4 || plan.schemaVersion === 5) && plan.importSelection.resolvedMode === "files" ? plan.importSelection : null;
      if (metadata.format !== "APEXLANG" || (metadata.scope ?? "full") !== (selected ? "selected" : "full") || metadata.absentFiles !== void 0 && (!Array.isArray(metadata.absentFiles) || metadata.absentFiles.length) || (selected ? !Array.isArray(metadata.selectedFiles) || canonical([...metadata.selectedFiles].sort()) !== canonical(Object.keys(files).sort()) || selected.files.some((file) => !Object.hasOwn(files, file)) || Object.keys(files).some((file) => files[file] !== selected.effective.files[file]) : metadata.selectedFiles !== void 0))
        throw new Fault("BACKUP_INVALID", "Restore source or scope differs from the reviewed backup.", 5);
    }
    if ((plan.schemaVersion === 4 || plan.schemaVersion === 5) && plan.importSelection.resolvedMode === "files") {
      const selection = plan.importSelection;
      if (selection.before.directory !== ".apexrest/plans/" + plan.id + "/before" || selection.effective.directory !== ".apexrest/plans/" + plan.id + "/effective")
        throw new Fault("PLAN_TAMPERED", "Selected-import artifacts must belong to this plan.", 5);
      await checkSnapshot(ctx, selection.before);
      await checkSnapshot(ctx, selection.effective);
      if (selection.authorPlan) {
        const authored = await committedPages(ctx, selection.authorPlan), local = applicationFiles(ctx, plan.sources);
        if (revisionOf(local) !== authored.revision || authored.files.some((file) => checkpoint(working).files[file] !== authored.source[file]) || canonical(authored.files.filter((file) => local[file] !== selection.before.files[file])) !== canonical(selection.files))
          throw new Fault(
            "PLAN_TAMPERED",
            "The selected page set differs from the committed author plan.",
            5
          );
      }
      if (selection.pageDelivery) {
        const actual = await planPageDelivery(
          ctx,
          selection.files,
          selection.before,
          selection.effective,
          applicationFiles(ctx, plan.sources),
          plan.risks,
          selection.pageDelivery.limit
        );
        if (canonical(actual) !== canonical(selection.pageDelivery))
          throw new Fault(
            "PLAN_TAMPERED",
            "Page grouping no longer matches the reviewed sources and dependencies.",
            5
          );
      }
      const selected = selectImport(
        checkpoint(working).files,
        plan.restore?.format === "APEXLANG" ? selection.effective.files : applicationFiles(ctx, plan.sources),
        selection.before.files,
        {
          importMode: selection.requestedMode,
          ...selection.requestedMode === "files" ? { files: selection.files } : {}
        }
      );
      if (selected.reasons.length || canonical(selected.files) !== canonical(selection.files) || canonical(selected.effective) !== canonical(selection.effective.files))
        throw new Fault("PLAN_TAMPERED", "Selected files do not match the reviewed three-way comparison.", 5);
      if (!plan.risks.includes("authentication-or-authorization-change") && await securityChanged(
        { root: await syncPath(ctx, selection.effective.directory), files: selection.effective.files },
        { root: await syncPath(ctx, selection.before.directory), files: selection.before.files }
      ))
        throw new Fault(
          "PLAN_TAMPERED",
          "Selected import omits its authentication or authorization risk.",
          4,
          "blocked"
        );
    }
    return { plan, env };
  }
  /** Acquire or re-confirm local schema ownership. No Oracle objects are touched. */
  async lease(env, runId, acquire) {
    const control = new LocalDeploymentControl(env);
    if (acquire) await control.acquire(runId);
    else await control.assertOwner(runId);
  }
  async apply(ctx, value, signal, progress) {
    return withSqlclTimings(() => withConnectedReads(() => this.applyObserved(ctx, value, signal, progress)));
  }
  async applyObserved(ctx, value, signal, progress) {
    const applyTimingStart = sqlclTimings().length;
    const { env, plan } = await spanned(
      "setup",
      async () => {
        const checked = await this.checkLocal(ctx, value);
        await refuseProductionDeployment(checked.env, checked.plan.environment, checked.plan.targetDigest);
        const locality = requiresLocalityCheck(checked.plan) ? await this.localTarget(ctx, checked.plan) : { local: false };
        await authorizePlan(ctx, checked.plan, checked.env, locality.local);
        await this.oracle.requireMutationSupport();
        return checked;
      },
      { stage: "apply" }
    );
    const reserved = plan.schemaVersion === 4 && plan.importSelection.authorPlan && plan.importSelection.observation?.pageProof && !plan.risks.length ? currentPageSession()?.runId : void 0;
    const runId = reserved ?? randomUUID6();
    const waiting = openSpan("ownershipWait");
    return withSourceWriter(ctx, async () => {
      waiting.end();
      await this.lease(env, runId, true);
      try {
        return await this.applyLocked(ctx, value, runId, signal, progress, applyTimingStart);
      } finally {
        const control = new LocalDeploymentControl(env);
        const owner = await control.owner();
        if (owner?.runId === runId && owner.phase !== "writing") await control.release(runId);
      }
    });
  }
  async applyLocked(ctx, value, runId, signal, progress, applyTimingStart = 0) {
    if (signal?.aborted)
      throw new Fault("CANCELLED", "Deployment cancelled before execution.", 6, "cancelled");
    const { plan, env } = await this.checkLocal(ctx, value);
    const selection = (plan.schemaVersion === 4 || plan.schemaVersion === 5) && plan.importSelection.resolvedMode === "files" ? plan.importSelection : null;
    const scoped = selection?.exportScope !== void 0 ? {
      files: selection.files,
      source: await syncPath(ctx, selection.effective.directory),
      knownFiles: selection.before.files,
      exportScope: selection.exportScope,
      pageConcurrency: selection.pageDelivery?.groups.length ?? 1,
      ...selection.observation?.pageProof && selection.authorPlan && selection.capabilities.apexVersion === "26.2.1" && !plan.restore && !plan.risks.length ? {
        candidate: {
          project: ctx.root,
          directory: await syncPath(ctx, selection.before.directory),
          release: "26.2.1",
          phase: "prewrite"
        }
      } : {}
    } : void 0;
    const fresh = plan.schemaVersion !== 1 && plan.backupStrategy === "fresh-export";
    const readConnection = await resolveConnection(env.readConnectionRef), deployConnection = await resolveConnection(env.deployConnectionRef);
    let working = await this.checkWorkingPlan(ctx, plan);
    const syncStore = new SyncStore(ctx, env, plan.environment);
    const prepare = (!plan.restore || !!selection) && plan.scope !== "database-only" && !!this.oracle.prepareImport;
    const runDir = path10.join(ctx.root, ".apexrest/deployments", runId);
    const roots = pageRoots(runDir, selection?.pageDelivery);
    const directories = prepare && selection ? (roots.length ? roots : [path10.join(runDir, "snapshot")]).map(
      (root) => path10.join(root, ctx.config.application.sourceDir)
    ) : [];
    const warmImports = [];
    const prepareOne = async (source3, directory) => {
      const preparing = openSpan("compilerPreparation", void 0, { background: true });
      const warm = await this.oracle.prepareImport(
        source3,
        deployConnection,
        directory,
        scoped?.candidate ? runId : void 0
      ).catch(() => void 0);
      if (warm) warmImports.push(warm);
      if (!warm) preparing.end({ prepared: false });
      else if (warm.ready)
        void warm.ready.then(
          (usable) => preparing.end({ prepared: usable !== false }),
          (error) => preparing.fail(error)
        );
      else preparing.end({ prepared: true });
    };
    try {
      if (prepare) {
        const source3 = await contained(ctx.root, ctx.config.application.sourceDir);
        for (const dir of directories)
          await mkdir8(await syncPath(ctx, dir), { recursive: true, mode: 448 });
        await together(
          directories.length ? directories.map((dir) => prepareOne(source3, dir)) : [prepareOne(source3)]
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
        applyTimingStart
      );
    } finally {
      await Promise.allSettled(warmImports.map(async (prepared) => prepared.close()));
      for (const importDirectory of directories)
        for (let directory = importDirectory; directory && directory.startsWith(runDir); directory = path10.dirname(directory)) {
          try {
            await rmdir(directory);
          } catch {
            break;
          }
        }
    }
  }
  async applyPrepared(ctx, plan, env, runId, selection, scoped, fresh, working, signal, progress, applyTimingStart) {
    const readConnection = await resolveConnection(env.readConnectionRef), deployConnection = await resolveConnection(env.deployConnectionRef);
    const syncStore = new SyncStore(ctx, env, plan.environment);
    const release = plan.scope === "database-only" || plan.restore && plan.restore.format !== "APEXLANG" ? null : await importRelease(
      ctx,
      await syncPath(
        ctx,
        selection?.effective?.directory ?? (plan.restore ? ".apexrest/backups/" + plan.restore.backupId + "/application" : ctx.config.application.sourceDir)
      )
    );
    const freshTarget = (async () => {
      if (working && !selection && !fresh)
        return this.workingFingerprint(ctx, plan.environment, working, readConnection, !!release);
      const kept = fresh ? await this.planObservation(ctx, plan, env, readConnection, !!selection || !!release) : null;
      return kept ?? this.fingerprint(env, readConnection, scoped, void 0, release);
    })();
    const observing = openSpan("targetObservation");
    const [deployTargetCheck, fingerprintCheck, capabilityCheck] = await Promise.allSettled([
      canonical(readConnection) === canonical(deployConnection) ? freshTarget.then((observation) => observation.target) : this.oracle.verifyTarget(env, deployConnection),
      freshTarget,
      this.oracle.requireCapability("import")
    ]);
    observing.end({
      observation: fingerprintCheck.status === "fulfilled" && "kept" in fingerprintCheck.value ? "retained-plan-observation" : working && !selection && !fresh ? "working-copy" : "fresh-export"
    });
    const liveStage = (!working || selection || fresh) && fingerprintCheck.status === "fulfilled" ? fingerprintCheck.value.exported?.stage : void 0;
    let backupSource = null;
    let backupOrigin;
    try {
      if (deployTargetCheck.status === "rejected") throw deployTargetCheck.reason;
      if (fingerprintCheck.status === "rejected") throw fingerprintCheck.reason;
      const live = fingerprintCheck.value;
      if (live.fingerprint !== plan.fingerprint)
        throw new Fault("TARGET_DRIFT", "Target or migration history changed after review.", 5);
      if (fresh && live.exported) {
        backupOrigin = "kept" in live ? "retained-plan-observation" : "start-observation-export";
        if ("kept" in live)
          backupSource = {
            directory: planObservationDirectory(plan.id),
            files: live.exported.files,
            digest: live.exported.digest
          };
        else {
          await rm4(await syncPath(ctx, planObservationDirectory(plan.id)), { recursive: true, force: true });
          backupSource = await persistSnapshot(
            ctx,
            live.exported.directory,
            planObservationDirectory(plan.id)
          );
        }
      }
      if (canonical(live.target) !== canonical(plan.target) || canonical(live.history) !== canonical(plan.migrationHistory))
        throw new Fault("PLAN_TAMPERED", "Plan target or migration history differs from the live target.", 5);
      if (!working && (!plan.restore || plan.restore.format === "APEXLANG") && live.exported && !plan.risks.includes("authentication-or-authorization-change")) {
        const root = plan.restore ? await syncPath(ctx, ".apexrest/backups/" + plan.restore.backupId + "/application") : await contained(ctx.root, ctx.config.application.sourceDir);
        const files = plan.restore ? await inventory(root) : applicationFiles(ctx, plan.sources);
        if (plan.restore && hash(canonical(files)) !== plan.restore.checksum)
          throw new Fault("BACKUP_INVALID", "Full restore source changed after review.", 5);
        if (await securityChanged(
          { root, files },
          { root: live.exported.directory, files: live.exported.files }
        ))
          throw new Fault("PLAN_TAMPERED", "Plan omits an authentication or authorization change.", 5);
      }
    } finally {
      await this.oracle.discardStage?.(liveStage);
    }
    const liveApplication = fingerprintCheck.value.target.application ?? deployTargetCheck.value.application;
    if (capabilityCheck.status === "rejected") throw capabilityCheck.reason;
    const capability = capabilityCheck.value;
    if (capability.version !== plan.compiler)
      throw new Fault("COMPILER_DRIFT", "SQLcl version changed after plan.", 5);
    const expectedVersions = (plan.schemaVersion === 4 || plan.schemaVersion === 5) && !selection && plan.importSelection.capabilities.apexVersion ? plan.importSelection.capabilities : void 0;
    const versions = fingerprintCheck.value.versions ?? (release || expectedVersions || selection ? await this.oracle.targetVersions(readConnection) : null);
    if (expectedVersions && canonical(versions) !== canonical(expectedVersions))
      throw new Fault("TARGET_DRIFT", "Target release changed after the full-import plan.", 5);
    if (release) assertImportRelease(release, versions);
    if (selection) {
      const observed = await this.oracle.partialImportCapabilities(
        await syncPath(ctx, selection.effective.directory),
        versions
      );
      if (!observed.supported || canonical(observed) !== canonical(selection.capabilities))
        throw new Fault("COMPILER_DRIFT", "Selected-import capabilities changed after planning.", 5);
    }
    if (signal?.aborted)
      throw new Fault("CANCELLED", "Deployment cancelled before lease acquisition.", 6, "cancelled");
    const runs = path10.join(ctx.root, ".apexrest/deployments"), runDir = path10.join(runs, runId);
    await mkdir8(runDir, { recursive: true, mode: 448 });
    let state = "planned", writeStarted = false, importConfirmed = false, importRejected = false, scriptRejected = false, syncMarked = false, syncSucceeded = false;
    const mixed = plan.schemaVersion === 5 ? plan.mixed : void 0;
    const committedScripts = [];
    let sqlPending = false, apexSubmitted = false;
    let freshBackupId = null;
    const roots = pageRoots(runDir, selection?.pageDelivery);
    const directories = roots.map((root) => path10.join(root, ctx.config.application.sourceDir));
    let pageResults;
    let pageReadback;
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) abort();
    let timingCursor = applyTimingStart;
    const revisionStartedAt = (/* @__PURE__ */ new Date()).toISOString();
    const recordRunRevision = async (nextState, details) => {
      const revision = plan.sourceDigest;
      const kind = nextState === "migrating" ? "importing" : nextState === "succeeded" ? "deployed" : nextState === "failed" ? "failed" : void 0;
      if (!revision || !kind) return;
      try {
        const code2 = details?.code;
        await recordRevision(ctx.root, kind, {
          revision,
          startedAt: revisionStartedAt,
          finishedAt: (/* @__PURE__ */ new Date()).toISOString(),
          environment: plan.environment,
          runId,
          ...kind === "failed" && typeof code2 === "string" ? { detail: { code: code2 } } : {}
        });
      } catch {
      }
    };
    let readback;
    const record = async (nextState, details = {}) => {
      assertTransition(state, nextState);
      const timingPhase = state;
      state = nextState;
      if (nextState === "verifying") readback = openSpan("readback");
      else if (timingPhase === "verifying" && nextState === "succeeded") readback?.end();
      else if (timingPhase === "verifying")
        readback?.fail(new Fault(nextState === "failed" ? "FAILED" : "OUTCOME_UNKNOWN", "", 1, nextState));
      const terminal = ["succeeded", "failed", "outcome_unknown"].includes(nextState);
      const trace = correlationId();
      try {
        progress?.(nextState);
      } catch {
      }
      const event = {
        runId,
        planId: plan.id,
        planDigest: plan.digest,
        targetDigest: plan.targetDigest,
        state,
        at: (/* @__PURE__ */ new Date()).toISOString(),
        ...trace ? { correlationId: trace } : {},
        details: {
          ...details,
          sqlclTimings: sqlclTimings().slice(timingCursor),
          timingPhase,
          // The operation spans so far, on the run's last event (unfinished ones without an end).
          ...terminal && trace ? { operations: traceReport() } : {}
        }
      };
      timingCursor = sqlclTimings().length;
      await appendJournal(runDir, event);
      await recordRunRevision(nextState, details);
    };
    const writes = writeJournal(runDir, runId, plan);
    await writeJson(path10.join(runDir, "plan.json"), plan);
    await record("approved");
    await this.lease(env, runId, false);
    try {
      await record("backing_up");
      const backingUp = openSpan("backup");
      working = await this.checkWorkingPlan(ctx, plan);
      if (working) await checkSyncBackup(ctx, working.backup, plan.targetDigest, plan.environment);
      const databaseOnly = plan.scope === "database-only";
      backingUp.set({
        path: databaseOnly || !(plan.backupRequired || liveApplication) ? "none" : working && !selection && !fresh ? "working-copy-baseline" : backupSource ? backupOrigin ?? "retained-plan-observation" : "fresh-export"
      });
      if (!databaseOnly && (plan.backupRequired || liveApplication) && (!working || selection || fresh)) {
        const backup = backupSource ?? await spanned(
          "backupExport",
          () => this.oracle.exportApplication(env, readConnection, "APEXLANG"),
          void 0,
          backingUp.id
        );
        const copying = openSpan("backupCopyHash", void 0, { parent: backingUp.id });
        try {
          const backupId = randomUUID6(), directory = path10.join(ctx.root, ".apexrest/backups", backupId);
          await mkdir8(directory, { recursive: true, mode: 448 });
          const backupPath = backup.directory.startsWith(".apexrest/") ? await syncPath(ctx, backup.directory) : backup.directory;
          await privateCopy(backupPath, path10.join(directory, "application"));
          const files = await inventory(path10.join(directory, "application"));
          if (!scoped && !Object.keys(files).length || hash(canonical(files)) !== backup.digest)
            throw new Fault("BACKUP_INVALID", "Backup copy failed checksum verification.", 1);
          await writeJson(path10.join(directory, "backup.json"), {
            schemaVersion: 1,
            backupId,
            runId,
            planDigest: plan.digest,
            targetDigest: plan.targetDigest,
            environment: plan.environment,
            digest: backup.digest,
            files,
            format: "APEXLANG",
            scope: scoped ? "selected" : "full",
            ...scoped ? { selectedFiles: scoped.files, absentFiles: scoped.files.filter((file) => !files[file]) } : {},
            ...typeof liveApplication?.alias === "string" ? { alias: liveApplication.alias } : {},
            restoreProcedure: "Reviewed APEXlang import in the recorded scope; newly created components have no previous source to restore. Schema/data recovery is separate."
          });
          freshBackupId = backupId;
          await writeJson(path10.join(runDir, "backup.json"), {
            backupId,
            checksum: backup.digest,
            targetDigest: plan.targetDigest
          });
          copying.end({ files: Object.keys(files).length });
        } catch (error) {
          copying.fail(error);
          throw error;
        } finally {
          await this.oracle.discardStage?.(backup.stage);
        }
      }
      backingUp.end();
      await this.checkLocal(ctx, plan);
      if ((!working || selection) && !fresh) {
        const after = await spanned("backupDriftCheck", () => this.fingerprint(env, readConnection, scoped));
        try {
          if (after.fingerprint !== plan.fingerprint)
            throw new Fault("TARGET_DRIFT", "Target changed during backup.", 5);
        } finally {
          await this.oracle.discardStage?.(after.exported?.stage);
        }
      }
      const snapshot2 = path10.join(runDir, "snapshot");
      await together(
        (roots.length ? roots : [snapshot2]).map(
          (root, i) => freezeSources(
            ctx,
            root,
            i === 0 ? plan.sources : {},
            selection?.effective ?? void 0,
            controller.signal
          )
        )
      );
      if (plan.sourceDigest !== hash(canonical(await sourceInventory(ctx))))
        throw new Fault("SOURCE_DRIFT", "Reviewed sources changed during freeze.", 5);
      if (controller.signal.aborted)
        throw new Fault("CANCELLED", "Deployment cancelled before writes.", 6, "cancelled");
      if (working && !databaseOnly) {
        await syncStore.lock(async () => {
          await this.checkWorkingPlan(ctx, plan);
          await syncStore.write({ ...working, status: "importing", importingRunId: runId });
          syncMarked = true;
        });
      }
      const expectedPackages = { ...plan.packageHistory };
      const mixedChecks = async (file, phase2) => {
        if (!mixed) return;
        const step2 = mixed.manifest.steps.find((s) => s.file === file);
        if (!step2) throw new Fault("MIXED_DEPENDENCY_UNSUPPORTED", "Missing reviewed script dependency.", 5);
        const binding = journalBinding(runId, plan);
        try {
          const evidence = await spanned(
            "dependencyCheck",
            () => verifyMixedStep(
              this.oracle,
              readConnection,
              env.parsingSchema,
              step2,
              phase2,
              controller.signal,
              mixed.requiredPackageBodies?.includes(step2.file)
            ),
            { phase: phase2 }
          );
          await appendJournal(
            runDir,
            {
              ...binding,
              state: "dependency",
              at: (/* @__PURE__ */ new Date()).toISOString(),
              status: "confirmed",
              ...evidence
            },
            false
          );
        } catch (error) {
          await appendJournal(
            runDir,
            {
              ...binding,
              state: "dependency",
              at: (/* @__PURE__ */ new Date()).toISOString(),
              status: "failed",
              phase: phase2,
              file,
              checksum: step2.checksum
            },
            false
          );
          throw error;
        }
      };
      if (mixed) {
        if (!freshBackupId || !selection)
          throw new Fault(
            "BACKUP_INVALID",
            "Mixed execution needs the selected application backup before SQL.",
            5
          );
        if (canonical(await this.databaseReview(ctx, plan)) !== canonical(plan.databaseReview))
          throw new Fault("TARGET_DRIFT", "Database dependencies or locality changed since review.", 5);
      }
      const completedMigrations = [];
      const checkBeforeImport = () => spanned("prewriteObservation", checkBeforeImportNow);
      const checkBeforeImportNow = async () => {
        if (mixed && canonical(await new LocalDeploymentControl(env).packages(plan.projectId)) !== canonical(expectedPackages))
          throw new Fault("TARGET_DRIFT", "Package history changed before submission.", 5);
        if (selection && plan.sourceDigest !== hash(canonical(await sourceInventory(ctx))))
          throw new Fault("SOURCE_DRIFT", "Reviewed sources changed before submission.", 5);
        const sameConnection = canonical(readConnection) === canonical(deployConnection);
        const observation = working && !selection && !fresh ? await this.workingFingerprint(
          ctx,
          plan.environment,
          working,
          sameConnection ? deployConnection : readConnection,
          !!release
        ) : await this.fingerprint(env, readConnection, scoped, void 0, release);
        try {
          if ("exported" in observation && observation.exported && "pageProof" in observation.exported && observation.exported.pageProof) {
            const proof2 = pageProofSchema.parse(observation.exported.pageProof);
            await writeJson(path10.join(runDir, "prewrite-page-proof.json"), proof2);
            if (proof2.native !== selection?.observation?.pageProof?.native)
              throw new Fault("TARGET_DRIFT", "The native Oracle export changed before import.", 5);
          }
          if (release) {
            const currentVersions = observation.versions ?? await this.oracle.targetVersions(readConnection);
            assertImportRelease(release, currentVersions);
            if (versions && canonical(versions) !== canonical(currentVersions))
              throw new Fault("TARGET_DRIFT", "Target release changed before submission.", 5);
          }
          const expectedHistory = [...plan.migrationHistory, ...completedMigrations].sort(
            (a, b) => String(a.version).localeCompare(String(b.version))
          );
          if (canonical(observation.history) !== canonical(expectedHistory))
            throw new Fault("TARGET_DRIFT", "Migration history changed before import.", 5);
          const fingerprint2 = completedMigrations.length ? hash(
            canonical({
              target: observation.target,
              history: plan.migrationHistory,
              ..."metadata" in observation ? { metadata: observation.metadata } : { exportDigest: observation.exported?.digest ?? null }
            })
          ) : observation.fingerprint;
          if (fingerprint2 !== plan.fingerprint)
            throw new Fault("TARGET_DRIFT", "Target changed before import.", 5);
          if (!sameConnection) await this.oracle.verifyTarget(env, deployConnection);
        } finally {
          if (!working || selection || fresh)
            await this.oracle.discardStage?.(observation.exported?.stage);
        }
      };
      if (plan.operations.some((o) => ["migration", "package"].includes(o.kind))) await checkBeforeImport();
      await writes.prepare();
      await record("migrating");
      await new LocalDeploymentControl(env).markWriting(runId);
      const scripts = plan.operations.filter((o) => ["migration", "package"].includes(o.kind));
      const scripting = scripts.length ? openSpan("scripts", { count: scripts.length }) : void 0;
      const scriptSession = scripts.length > 1 ? await this.oracle.prepareScripts?.(deployConnection).catch(() => void 0) : void 0;
      try {
        for (const operation of scripts) {
          if (controller.signal.aborted)
            throw new Fault(
              "LEASE_OR_CANCELLATION",
              "Execution was interrupted.",
              6,
              writeStarted ? "outcome_unknown" : "cancelled"
            );
          await this.lease(env, runId, false);
          const file = await syncPath(ctx, path10.join(snapshot2, operation.file));
          if (mixed) {
            if (committedScripts.length) await checkBeforeImport();
            const step2 = mixed.manifest.steps.find((s) => s.file === operation.file);
            for (const predecessor of step2.requires) await mixedChecks(predecessor, "after");
            await mixedChecks(operation.file, "before");
          }
          if (hash(await readFile12(file)) !== operation.sha256)
            throw new Fault("SOURCE_DRIFT", "Frozen database script changed before execution.", 5);
          if (operation.kind === "migration")
            await new LocalDeploymentControl(env).migration(
              runId,
              path10.basename(file),
              operation.sha256,
              "started"
            );
          sqlPending = true;
          await writes.submit(operation);
          writeStarted = true;
          const marker = scriptCompletionMarker();
          let executed;
          try {
            executed = await spanned(
              "databaseStep",
              () => this.oracle.session(
                `@${sqlclToken(file)}
prompt ${marker}`,
                deployConnection,
                true,
                controller.signal,
                void 0,
                "text",
                SCRIPT_RESTRICT_LEVEL,
                false,
                "session",
                scriptSession?.usable ? scriptSession : void 0
              ),
              { kind: operation.kind }
            );
          } catch (error) {
            if (error instanceof Fault && error.code === "ORACLE_COMMAND_FAILED" && scriptCompleted(error.message, marker) && !connectionLost.test(error.message) && !controller.signal.aborted) {
              await writes.finish(operation.kind === "package" ? "rejected" : "confirmed");
              scriptRejected = true;
              const report = error.message.replace(marker, "").trim();
              if (operation.kind === "package")
                throw new Fault(
                  "PACKAGE_SCRIPT_FAILED",
                  `${path10.basename(file)} ran to completion and Oracle reported errors; it is not recorded as applied. Fix the script and ship again.
${report}`.slice(
                    0,
                    6e3
                  ),
                  1,
                  "failed",
                  { file: operation.file }
                );
              await new LocalDeploymentControl(env).migration(
                runId,
                path10.basename(file),
                operation.sha256,
                "succeeded"
              );
              throw new Fault(
                "MIGRATION_COMPILED_WITH_ERRORS",
                `${path10.basename(file)} ran every statement and is recorded as applied, but Oracle reported errors such as objects compiled with errors. It will not run again: add a new migration that fixes the reported objects (for example CREATE OR REPLACE), then ship again.
${report}`.slice(
                  0,
                  6e3
                ),
                1,
                "failed",
                { file: operation.file }
              );
            }
            throw error;
          }
          if (!scriptCompleted(executed?.output, marker))
            throw new Fault(
              "SCRIPT_INCOMPLETE",
              `SQLcl did not confirm that ${path10.basename(file)} ran to completion.`,
              6,
              "outcome_unknown"
            );
          await writes.finish("confirmed");
          committedScripts.push({ file: operation.file, checksum: operation.sha256 });
          if (operation.kind === "package")
            await new LocalDeploymentControl(env).packageApplied(
              runId,
              ctx.config.projectId,
              operation.file,
              operation.sha256
            );
          if (operation.kind === "migration") {
            await new LocalDeploymentControl(env).migration(
              runId,
              path10.basename(file),
              operation.sha256,
              "succeeded"
            );
            completedMigrations.push({
              version: path10.basename(file),
              checksum: operation.sha256,
              status: "succeeded",
              run_id: runId
            });
          }
          if (operation.kind === "package") expectedPackages[operation.file] = operation.sha256;
          sqlPending = false;
          await mixedChecks(operation.file, "after");
        }
        if (mixed)
          for (const step2 of mixed.manifest.steps) {
            if (!committedScripts.some((s) => s.file === step2.file)) await mixedChecks(step2.file, "after");
          }
        scripting?.end();
      } catch (error) {
        scripting?.fail(error);
        throw error;
      } finally {
        await scriptSession?.close();
      }
      if (databaseOnly) {
        await this.oracle.verifyTarget(env, readConnection);
        await record("succeeded");
        return { runId, state, directory: runDir };
      }
      await record("importing");
      await this.lease(env, runId, false);
      const previousAlias = plan.target.application?.alias;
      const expectedAlias = plan.restore ? plan.restore.alias ?? (typeof previousAlias === "string" ? previousAlias : ctx.config.application.alias) : ctx.config.application.alias;
      if (plan.restore && plan.restore.format !== "APEXLANG") {
        const backupRoot = await contained(
          ctx.root,
          ".apexrest/backups/" + plan.restore.backupId + "/application"
        );
        const { file, bytes: bytes2 } = await readLegacyRestore(backupRoot, plan.restore.checksum);
        await atomicWrite(path10.join(runDir, "restore", file), bytes2);
        const restoredSync = await syncStore.read();
        if (restoredSync && restoredSync.status !== "invalidated")
          await syncStore.lock(
            () => syncStore.write({ ...restoredSync, status: "invalidated", revision: restoredSync.revision + 1 })
          );
        await checkBeforeImport();
        if (controller.signal.aborted)
          throw new Fault("CANCELLED", "Deployment cancelled before import.", 6, "cancelled");
        await writes.submit({ kind: "import" });
        apexSubmitted = true;
        writeStarted = true;
        await spanned(
          "importSubmission",
          () => this.oracle.restoreApplication(env, deployConnection, bytes2, controller.signal),
          { kind: "restore" }
        );
      } else {
        if (plan.restore && hash(
          canonical(
            await inventory(
              await syncPath(ctx, ".apexrest/backups/" + plan.restore.backupId + "/application")
            )
          )
        ) !== plan.restore.checksum)
          throw new Fault("BACKUP_INVALID", "Restore source changed after approval.", 5);
        if (selection && canonical(await inventory(path10.join(snapshot2, ctx.config.application.sourceDir))) !== canonical(selection.effective.files))
          throw new Fault("SOURCE_DRIFT", "Frozen selected source changed before import.", 5);
        if (controller.signal.aborted)
          throw new Fault("CANCELLED", "Deployment cancelled before import.", 6, "cancelled");
        let importSource = path10.join(snapshot2, ctx.config.application.sourceDir);
        if (plan.restore && !selection) {
          const frozen2 = path10.join(runDir, "restore");
          await privateCopy(
            await syncPath(ctx, ".apexrest/backups/" + plan.restore.backupId + "/application"),
            frozen2
          );
          if (hash(canonical(await inventory(frozen2))) !== plan.restore.checksum)
            throw new Fault("BACKUP_INVALID", "Restore copy changed.", 5);
          importSource = frozen2;
          const restoredSync = await syncStore.read();
          if (restoredSync && restoredSync.status !== "invalidated")
            await syncStore.lock(
              () => syncStore.write({
                ...restoredSync,
                status: "invalidated",
                revision: restoredSync.revision + 1
              })
            );
        }
        await checkBeforeImport();
        if (selection && canonical(await inventory(importSource)) !== canonical(selection.effective.files))
          throw new Fault("SOURCE_DRIFT", "Frozen selected source changed before import.", 5);
        const composer = (plan.schemaVersion === 3 || plan.schemaVersion === 4 || plan.schemaVersion === 5) && plan.composer;
        if (!plan.restore && composer) {
          try {
            await verifyDeploymentPredicates(
              ctx,
              composer,
              env,
              readConnection,
              this.oracle,
              controller.signal
            );
          } catch (error) {
            importRejected = true;
            throw error;
          }
        }
        if (controller.signal.aborted)
          throw new Fault("CANCELLED", "Deployment cancelled before import.", 6, "cancelled");
        const delivery = selection?.pageDelivery;
        if (delivery?.strategy === "parallel") {
          if (!freshBackupId)
            throw new Fault("BACKUP_INVALID", "Concurrent page imports require a fresh backup.", 5);
          await this.lease(env, runId, false);
          await authorizePlan(ctx, plan, env);
          await checkPageDirectories(directories, selection.effective.files);
          if (controller.signal.aborted)
            throw new Fault("CANCELLED", "Cancelled before page imports.", 6, "cancelled");
        }
        await writes.submit({ kind: "import" });
        apexSubmitted = true;
        writeStarted = true;
        const importTimings = sqlclTimings().length;
        const importing = openSpan("importSubmission", { kind: selection ? "selected-files" : "full" });
        try {
          if (delivery?.strategy === "parallel") {
            pageResults = await runPageImports(
              delivery.groups,
              controller.signal,
              (files, i) => this.oracle.importApplication(
                ctx,
                env,
                deployConnection,
                directories[i],
                controller.signal,
                files
              )
            );
            importing.set({ sessions: delivery.groups.length });
            if (pageResults.groups.some((g) => g.status !== "confirmed"))
              throw new Fault(
                "PAGE_IMPORT_INCOMPLETE",
                "One or more page imports require live reconciliation.",
                6,
                "outcome_unknown"
              );
          } else
            await this.oracle.importApplication(
              plan.restore && !selection ? {
                ...ctx,
                config: {
                  ...ctx.config,
                  application: { ...ctx.config.application, alias: expectedAlias }
                }
              } : ctx,
              env,
              deployConnection,
              importSource,
              controller.signal,
              selection?.files
            );
          const timing = pageResults ? void 0 : sqlclTimings().slice(importTimings).find((entry2) => entry2.label === "import");
          importing.end(
            timing ? {
              transport: timing.transport,
              reusedServer: timing.reused,
              ...timing.connectMs !== null ? { connectMs: Math.round(timing.connectMs) } : {},
              ...timing.spawnMs !== null ? { spawnMs: Math.round(timing.spawnMs) } : {},
              executeMs: Math.round(timing.executeMs)
            } : void 0
          );
        } catch (error) {
          importing.fail(error);
          if (!(error instanceof Fault) || error.code !== "ORACLE_COMMAND_FAILED" || connectionLost.test(error.message) || controller.signal.aborted)
            throw error;
          try {
            await checkBeforeImport();
          } catch {
            throw error;
          }
          await writes.finish("rejected");
          importRejected = true;
          throw new Fault(
            "IMPORT_REJECTED",
            `Oracle rejected the import and the target is unchanged (confirmed by a fresh read). Fix the reported source and ship again.
${error.message}`,
            1,
            "failed",
            { ...error.details, targetUnchanged: true }
          );
        }
      }
      await writes.finish("confirmed", pageResults);
      importConfirmed = true;
      const recordsImport = !plan.restore && !selection;
      let serverSnapshot = null;
      let target;
      let postImportMetadata;
      try {
        await record("verifying");
        if (working) {
          const observed = await this.oracle.targetWithMetadata(
            env,
            readConnection,
            false,
            !!scoped?.candidate
          );
          target = observed.target;
          postImportMetadata = observed.metadata;
        } else if (recordsImport && typeof this.oracle.targetWithMetadata === "function") {
          try {
            const observed = await this.oracle.targetWithMetadata(env, readConnection);
            target = observed.target;
            postImportMetadata = observed.metadata;
          } catch {
            target = await this.oracle.verifyTarget(env, readConnection);
          }
        } else target = await this.oracle.verifyTarget(env, readConnection);
        if (!target.application || String(target.application.alias).toLowerCase() !== String(expectedAlias).toLowerCase())
          throw new Fault(
            "POST_DEPLOY_IDENTITY_FAILED",
            target.application ? `Application ${env.applicationId} was imported with alias ${String(target.application.alias)}, not ${String(expectedAlias)}: another application in workspace ${env.workspace} probably uses that alias. Change application.alias in apexrest.json and application.apx to an unused alias, then ship again.` : `Application ${env.applicationId} was not found in workspace ${env.workspace} after the import.`,
            1,
            "failed",
            {
              deploymentRunId: runId,
              expectedAlias: String(expectedAlias),
              ...target.application ? { observedAlias: String(target.application.alias) } : {}
            }
          );
        if (selection) {
          const observed = scoped ? await this.oracle.exportSelection(
            env,
            readConnection,
            scoped.files,
            scoped.source,
            selection.effective.files,
            scoped.exportScope,
            void 0,
            scoped.pageConcurrency,
            scoped.candidate ? { ...scoped.candidate, directory: scoped.source, phase: "readback" } : void 0,
            target
          ) : await this.oracle.exportApplication(env, readConnection, "APEXLANG");
          try {
            serverSnapshot = await persistSnapshot(
              ctx,
              observed.directory,
              ".apexrest/deployments/" + runId + "/server/" + ctx.config.application.sourceDir
            );
            const comparison = selection.readbackPolicy && APEXLANG_EQUIVALENCE_POLICIES.includes(selection.readbackPolicy) ? await compareApplicationExports(
              await syncPath(ctx, selection.effective.directory),
              await syncPath(ctx, serverSnapshot.directory),
              scoped ? pickFiles(selection.effective.files, selection.files) : selection.effective.files,
              serverSnapshot.files,
              selection.files
            ) : {
              equivalent: canonical(serverSnapshot.files) === canonical(selection.effective.files),
              policy: "exact-bytes",
              normalizations: []
            };
            if (selection.observation?.pageProof)
              pageReadback = "pageProof" in observed && pageProofSchema.optional().parse(observed.pageProof)?.method === "native-sql-comparison" ? "native-sql-comparison" : "native-apexlang";
            await writeJson(path10.join(runDir, "readback-verification.json"), {
              ...comparison,
              ..."pageProof" in observed && observed.pageProof ? { pageProof: observed.pageProof } : {},
              scope: scoped ? "selected" : "full",
              sourceObservationScope: selection.exportScope ?? "full",
              verifiedFiles: selection.files,
              unselectedServerContentChecked: !scoped
            });
            if (!comparison.equivalent)
              throw new Fault(
                "POST_DEPLOY_CONTENT_FAILED",
                "Import confirmed but readback differs from the reviewed result; reconcile the retained server snapshot.",
                5
              );
            if (scoped) {
              const mergedDirectory = ".apexrest/deployments/" + runId + "/snapshot/" + ctx.config.application.sourceDir;
              await overlaySelection(
                await syncPath(ctx, selection.before.directory),
                observed.directory,
                selection.files,
                await syncPath(ctx, mergedDirectory)
              );
              const mergedFiles = await inventory(await syncPath(ctx, mergedDirectory));
              serverSnapshot = {
                directory: mergedDirectory,
                files: mergedFiles,
                digest: hash(canonical(mergedFiles))
              };
            }
          } finally {
            await this.oracle.discardStage?.(observed.stage);
          }
        }
      } catch (error) {
        if (error instanceof Fault) throw error;
        throw new Fault(
          "POST_DEPLOY_VERIFICATION_FAILED",
          `Import was confirmed but verification failed: ${error instanceof Error ? error.message : "unexpected error"}`,
          1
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
          postImportMetadata
        );
        syncSucceeded = true;
      }
      if (recordsImport && postImportMetadata) {
        try {
          const files = applicationFiles(ctx, plan.sources);
          await writeJson(
            path10.join(runDir, POST_IMPORT_FILE),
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
              observedAt: (/* @__PURE__ */ new Date()).toISOString()
            })
          );
        } catch {
        }
      }
      await record("succeeded");
      return {
        runId,
        state,
        directory: runDir,
        ...freshBackupId ? { backupId: freshBackupId } : {},
        ...pageResults ? { pageResults } : {},
        ...pageReadback ? { pageReadback } : {}
      };
    } catch (error) {
      if (mixed && committedScripts.length && !apexSubmitted && !sqlPending) importRejected = true;
      if (mixed && committedScripts.length && error instanceof Fault) {
        error.details = {
          ...error.details,
          committedScripts,
          apexSubmitted,
          backupId: freshBackupId,
          backupScope: "APEX metadata only"
        };
        error.message += " Database steps were completed. The selected APEX backup does not restore schema or business data.";
      }
      await writes.finish("unknown", pageResults).catch(() => {
      });
      const unknown = writeStarted && !importRejected && !scriptRejected && (!importConfirmed || !(error instanceof Fault) || error.exitCode === 6);
      const applicationWritten = writeStarted && !importRejected && !scriptRejected;
      if (working && syncMarked) {
        try {
          await syncStore.lock(async () => {
            const owned = await syncStore.read();
            if (!owned || owned.importingRunId !== runId && owned.lastSuccessfulImport?.runId !== runId)
              throw new Error("Sync ownership changed during failure recording.");
            const status = unknown ? "outcome_unknown" : applicationWritten ? "verification_failed" : "ready";
            await syncStore.write(
              syncSucceeded || owned.lastSuccessfulImport?.runId === runId ? { ...owned, status, importingRunId: status === "ready" ? null : runId } : { ...working, importingRunId: applicationWritten ? runId : null, status }
            );
          });
        } catch {
          state = "outcome_unknown";
          throw new Fault(
            "OUTCOME_UNKNOWN",
            `Deployment ${runId} needs reconciliation; durable sync state could not be saved.`,
            6,
            "outcome_unknown"
          );
        }
      }
      await record(unknown ? "outcome_unknown" : "failed", {
        code: error instanceof Fault ? error.code : "UNEXPECTED_FAILURE",
        ...mixed ? { committedScripts, apexSubmitted } : {}
      });
      if (unknown)
        throw new Fault(
          "OUTCOME_UNKNOWN",
          `Deployment ${runId} requires reconciliation before retry.`,
          6,
          "outcome_unknown",
          {
            deploymentRunId: runId,
            cause: error instanceof Fault ? error.code : "UNEXPECTED_FAILURE",
            ...roots.length ? { parallel: true, pageResults, backupId: freshBackupId } : {}
          }
        );
      if (error instanceof Fault) error.details = { ...error.details, deploymentRunId: runId };
      throw error;
    } finally {
      signal?.removeEventListener("abort", abort);
      if (state !== "outcome_unknown")
        await new LocalDeploymentControl(env).release(runId).catch(() => {
        });
    }
  }
  /** Record a confirmed, verified import as the working copy's new successful checkpoint. */
  async completeWorkingCopy(ctx, plan, env, runId, working, target, serverSnapshot, metadata) {
    const selection = (plan.schemaVersion === 4 || plan.schemaVersion === 5) && plan.importSelection.resolvedMode === "files" ? plan.importSelection : null;
    const syncStore = new SyncStore(ctx, env, plan.environment);
    const directory = ".apexrest/deployments/" + runId + "/snapshot/" + ctx.config.application.sourceDir;
    const files = await inventory(await syncPath(ctx, directory));
    const snapshot2 = serverSnapshot ?? { directory, files, digest: hash(canonical(files)) };
    if (selection && serverSnapshot) {
      try {
        await rebaseAfterImport(
          ctx,
          runId,
          applicationFiles(ctx, plan.sources),
          checkpoint(working).files,
          serverSnapshot,
          selection.files
        );
      } catch (error) {
        if (error instanceof Fault) throw error;
        throw new Fault(
          "LOCAL_RECONCILIATION_REQUIRED",
          "Import confirmed; local rebase failed. Inspect the retained source and server snapshots.",
          5
        );
      }
    }
    await syncStore.lock(async () => {
      const state = await syncStore.read();
      if (!state || state.importingRunId !== runId || state.revision !== working.revision)
        throw new Error("Sync ownership changed after import.");
      await syncStore.write({
        ...state,
        status: "ready",
        revision: state.revision + 1,
        importingRunId: null,
        observedMetadata: metadata,
        target,
        lastSuccessfulImport: {
          at: (/* @__PURE__ */ new Date()).toISOString(),
          runId,
          snapshot: snapshot2,
          ...selection?.exportScope !== void 0 ? { verifiedFiles: selection.files } : {}
        },
        recoveryCheckpoint: null
      });
    });
  }
  async recoverySetup(ctx, runId, requestedEnvironment) {
    parse(external_exports.uuid(), runId);
    const directory = await contained(ctx.root, ".apexrest/deployments/" + runId);
    if (!await exists(path10.join(directory, "plan.json")))
      throw new Fault(
        "DEPLOYMENT_RUN_NOT_FOUND",
        `No deployment run ${runId} exists in this project. Pass the deploymentRunId from the failed apexrest_ship result (data.deploymentRunId), not the result's runId or a jobId.`,
        2
      );
    const plan = parse(deployPlanSchema, await readJson(path10.join(directory, "plan.json")));
    if (requestedEnvironment !== void 0 && requestedEnvironment !== plan.environment)
      throw new Fault(
        "PLAN_ENVIRONMENT_MISMATCH",
        "The interrupted deployment belongs to a different environment. Use the environment recorded with the run.",
        5
      );
    const env = environment(ctx, plan.environment);
    if (plan.digest !== planDigest2(plan) || plan.sourceDigest !== hash(canonical(plan.sources)) || plan.projectRoot !== ctx.root || plan.projectId !== ctx.config.projectId || plan.targetDigest !== targetDigest(env))
      throw new Fault("PLAN_TARGET_MISMATCH", "Reconciliation must use the original project and target.", 5);
    if (canonical(plan.coordination) !== canonical(coordination(env)))
      throw new Fault(
        "COORDINATION_STORE_CHANGED",
        "Reconciliation requires the original managed coordination home.",
        5
      );
    const control = new LocalDeploymentControl(env), owner = await control.owner();
    if (owner && owner.runId !== runId) throw new Fault("TARGET_LOCKED", "Another run owns this schema.", 5);
    const journal2 = await readDeploymentJournal(directory, runId, plan);
    const attestation = await readAttestation(directory, runId, plan);
    const scripts = await scriptEvidence(control, runId, plan, journal2);
    const mixed = plan.operations.some((op) => ["migration", "package"].includes(op.kind));
    if (attestation && attestation.importStarted !== journal2.importStarted)
      throw new Fault("RECOVERY_JOURNAL_INVALID", "The statement and operation journal differ.", 5);
    const databasePending = mixed && (!journal2.importStarted || !!scripts.unknown.length || scripts.known.some(
      (s) => !s.applied && !attestation?.statements.some((d) => d.file === s.file && !d.applied)
    ));
    const needsSettlement = !!parallelGroups(plan) || mixed || [
      "TIMEOUT",
      "CANCELLED",
      "OUTPUT_LIMIT",
      "LEASE_OR_CANCELLATION",
      "SQLCL_MCP_INCOMPLETE",
      "SCRIPT_INCOMPLETE",
      "ORACLE_COMMAND_FAILED"
    ].includes(String(journal2.lastCode)) || !["failed", "outcome_unknown", "succeeded"].includes(journal2.originalState);
    const settled = journal2.executionSettled || !!attestation && journal2.reconciled || !needsSettlement;
    return {
      directory,
      env,
      plan,
      control,
      owner,
      journal: journal2,
      attestation,
      scripts,
      mixed,
      databasePending,
      settled
    };
  }
  async recoveryRead(ctx, runId, setup) {
    const { plan, env, directory, owner, mixed, databasePending, settled } = setup;
    const selection = (plan.schemaVersion === 4 || plan.schemaVersion === 5) && plan.importSelection.resolvedMode === "files" ? plan.importSelection : null;
    const scoped = selection?.exportScope !== void 0 ? {
      files: selection.files,
      source: await syncPath(ctx, selection.effective.directory),
      knownFiles: selection.before.files,
      exportScope: selection.exportScope,
      pageConcurrency: selection.pageDelivery?.groups.length ?? 1
    } : void 0;
    const plannedVersion = plan.schemaVersion === 4 || plan.schemaVersion === 5 ? plan.importSelection.capabilities.apexVersion : void 0;
    const release = selection ? "26.2" : typeof plannedVersion === "string" ? plannedVersion.split(".").slice(0, 2).join(".") : null;
    const current = await this.fingerprint(
      env,
      await resolveConnection(env.readConnectionRef),
      scoped,
      void 0,
      release
    );
    try {
      if (canonical(current.target.identity) !== canonical(plan.target.identity) || canonical(current.target.workspace) !== canonical(plan.target.workspace) || plan.target.application && canonical(current.target.application) !== canonical(plan.target.application))
        throw new Fault(
          "IDENTITY_MISMATCH",
          "The actual server/application identity changed before reconciliation.",
          5
        );
      const state = await readJson(path10.join(directory, "state.json"));
      const expectedDirectory = selection?.effective?.directory ?? ".apexrest/deployments/" + runId + "/snapshot/" + ctx.config.application.sourceDir;
      const expectedInventory = selection?.effective?.files ?? applicationFiles(ctx, plan.sources);
      const expectedFiles = scoped ? pickFiles(expectedInventory, selection.files) : expectedInventory;
      const expectedRoot = await syncPath(ctx, expectedDirectory);
      const workingState = plan.schemaVersion !== 1 && plan.workingCopy ? await new SyncStore(ctx, env, plan.environment).read() : null;
      if (workingState) await new SyncStore(ctx, env, plan.environment).validate(workingState, false);
      let before = selection?.before ?? (workingState ? checkpoint(workingState) : null);
      if (before) await checkSnapshot(ctx, before);
      if (!before && mixed && await exists(path10.join(directory, "backup.json"))) {
        const backup = external_exports.object({ backupId: external_exports.uuid(), checksum: digestSchema, targetDigest: digestSchema }).parse(await readJson(path10.join(directory, "backup.json")));
        const previous = ".apexrest/backups/" + backup.backupId + "/application";
        const files = await inventory(await syncPath(ctx, previous));
        if (hash(canonical(files)) !== backup.checksum || backup.targetDigest !== plan.targetDigest)
          throw new Fault("BACKUP_INVALID", "Original application backup changed.", 5);
        before = { directory: previous, files, digest: backup.checksum };
      }
      const allowed = selection?.files ?? Object.keys(expectedFiles).filter((file) => file.endsWith(".apx"));
      let comparison = null;
      let conflictFiles = [];
      if (current.exported && !plan.restore && await exists(expectedRoot)) {
        if (canonical(await inventory(expectedRoot)) !== canonical(expectedInventory))
          throw new Fault("SOURCE_DRIFT", "The frozen reviewed sources changed before reconciliation.", 5);
        comparison = await compareApplicationExports(
          expectedRoot,
          current.exported.directory,
          expectedFiles,
          current.exported.files,
          allowed
        );
        if (!comparison.equivalent) {
          if (!before) conflictFiles = comparison.mismatchedFiles;
          else
            for (const file of comparison.mismatchedFiles) {
              const prior = await compareApplicationExports(
                await syncPath(ctx, before.directory),
                current.exported.directory,
                before.files[file] ? { [file]: before.files[file] } : {},
                current.exported.files[file] ? { [file]: current.exported.files[file] } : {},
                allowed
              );
              if (!prior.equivalent) conflictFiles.push(file);
            }
        }
      } else conflictFiles = ["reviewed-source-or-server-export-unavailable"];
      const normalized = hash(
        canonical({
          target: current.target,
          history: plan.migrationHistory,
          exportDigest: current.exported?.digest ?? null
        })
      );
      let unchanged = normalized === plan.fingerprint;
      const parallel = !!parallelGroups(plan);
      if (before && current.exported && !comparison?.equivalent) {
        const prior = await compareApplicationExports(
          await syncPath(ctx, before.directory),
          current.exported.directory,
          scoped ? pickFiles(before.files, selection.files) : before.files,
          current.exported.files,
          allowed
        );
        unchanged = prior.equivalent;
        if (!unchanged && !parallel)
          conflictFiles = [.../* @__PURE__ */ new Set([...conflictFiles, ...prior.mismatchedFiles])];
      }
      if (setup.journal.succeeded && !comparison?.equivalent) {
        if (comparison) conflictFiles = [...comparison.mismatchedFiles];
      } else if (unchanged && comparison) conflictFiles = [];
      if (mixed && comparison?.equivalent && setup.scripts.known.some((d) => !d.applied))
        conflictFiles.push("unapplied-database-predecessor");
      const appliedFiles = parallel && comparison ? selection.files.filter((file) => !comparison.mismatchedFiles.includes(file)) : [];
      const residualFiles = parallel && comparison ? selection.files.filter(
        (file) => comparison.mismatchedFiles.includes(file) && !conflictFiles.includes(file)
      ) : [];
      const partial = appliedFiles.length > 0 && residualFiles.length > 0;
      const blocked = databasePending || !!plan.restore;
      const result2 = {
        runId,
        state,
        currentTarget: current.target,
        currentFingerprint: current.fingerprint,
        comparisonProvenance: "explicit-live-export",
        targetUnchanged: unchanged,
        coordination: coordinationBoundary,
        databaseOperations: mixed,
        executionSettled: settled,
        unresolvedScripts: setup.scripts.unknown.map((op) => ({ file: op.file, checksum: op.sha256 })),
        importedSourcesMatch: comparison?.equivalent ?? false,
        ...parallel ? { appliedFiles, residualFiles, pageResults: setup.journal.pageResults } : {},
        history: current.history,
        retryAllowed: !setup.journal.succeeded && settled && !blocked && (unchanged || partial) && !conflictFiles.length && !comparison?.equivalent,
        recoveryStatus: blocked ? "database-review-required" : !settled ? "execution-unsettled" : conflictFiles.length ? "conflict" : comparison?.equivalent ? "already-applied" : partial ? "partially-applied" : "safe-to-replan",
        conflictFiles,
        readbackComparison: comparison,
        ...selection ? { importMode: "files", selectedFiles: selection.files } : { importMode: "full" }
      };
      return { result: result2, plan, env, current, directory, selection, owner, release };
    } catch (error) {
      await this.oracle.discardStage?.(current.exported?.stage);
      throw error;
    }
  }
  async reconcile(ctx, runId) {
    return withFreshConnectedReads(async () => {
      const observed = await this.recoveryRead(ctx, runId, await this.recoverySetup(ctx, runId));
      try {
        return observed.result;
      } finally {
        await this.oracle.discardStage?.(observed.current.exported?.stage);
      }
    });
  }
  /** Recovery makes no SQL write. One resumable decision owns the target through publication. */
  async recover(ctx, runId, requestedEnvironment) {
    return withFreshConnectedReads(() => this.recoverObserved(ctx, runId, requestedEnvironment));
  }
  async recoverObserved(ctx, runId, requestedEnvironment) {
    return withSourceWriter(ctx, async () => {
      const setup = await this.recoverySetup(ctx, runId, requestedEnvironment);
      const { plan, env, directory, control, journal: journal2, mixed, attestation } = setup;
      await refuseProductionDeployment(env, plan.environment, plan.targetDigest);
      const receipt = path10.join(directory, "recovery", "terminal.json");
      const binding = journalBinding(runId, plan);
      const finish = async (outcome, at) => {
        const success = outcome.status === "succeeded";
        if (!success && (outcome.retryPlan.digest !== planDigest2(outcome.retryPlan) || outcome.retryPlan.targetDigest !== plan.targetDigest || outcome.planPath !== ".apexrest/plans/recovery-" + outcome.retryPlan.id + ".json"))
          throw new Fault("RECOVERY_JOURNAL_INVALID", "Residual plan does not match the recovery record.", 5);
        const state = await readJson(path10.join(directory, "state.json"));
        if (!state.details?.reconciled)
          await appendJournal(directory, {
            ...binding,
            state: success ? "succeeded" : "failed",
            at,
            details: { reconciled: true, recoveryStatus: outcome.reconciliation.recoveryStatus }
          });
        await recordRevision(ctx.root, success ? "deployed" : "failed", {
          revision: plan.sourceDigest,
          runId,
          environment: plan.environment,
          startedAt: plan.createdAt,
          finishedAt: at,
          detail: { reconciled: true }
        });
        if ((await control.owner())?.runId === runId) {
          await control.claimReconciled(runId, true);
          await control.release(runId);
        }
        return outcome;
      };
      if (await exists(receipt)) {
        const { checksum, ...saved } = await readJson(receipt);
        if (!journal2.settling || canonical(saved.binding) !== canonical(binding) || hash(canonical(saved)) !== checksum || saved.outcome.runId !== runId)
          throw new Fault("RECOVERY_JOURNAL_INVALID", "Terminal recovery checkpoint changed.", 5);
        return finish(saved.outcome, saved.at);
      }
      if (!["migrating", "importing", "verifying", "failed", "outcome_unknown"].includes(journal2.originalState))
        throw new Fault("RUN_NOT_HELD", "This deployment is not awaiting recovery.", 5);
      if (setup.databasePending || plan.restore)
        throw new Fault(
          "DATABASE_RECOVERY_REQUIRED",
          "Inspect unresolved scripts and their checksums with deploy reconcile. No SQL was replayed.",
          4,
          "blocked",
          { unresolved: setup.scripts.unknown }
        );
      if (!setup.settled)
        throw new Fault(
          "ORIGINAL_EXECUTION_UNSETTLED",
          "Verify the original Oracle call stopped, then record deploy reconcile --execution-settled for this run. " + coordinationBoundary,
          4,
          "blocked",
          { runId, expected: runId + ":" + plan.digest.slice(0, 12) }
        );
      if (attestation && !journal2.reconciled)
        throw new Fault(
          "DATABASE_RECOVERY_REQUIRED",
          "Resume the same reconciliation to finish writing its history.",
          4,
          "blocked"
        );
      await control.claimReconciled(runId, true);
      if (mixed) {
        const history = await control.history(), packages = await control.packages(plan.projectId);
        const expectedHistory = [...plan.migrationHistory], expectedPackages = { ...plan.packageHistory };
        for (const item3 of attestation?.statements ?? setup.scripts.known) {
          if (!item3.applied) continue;
          if (item3.kind === "migration")
            expectedHistory.push({
              version: item3.version,
              checksum: item3.checksum,
              status: "succeeded",
              run_id: runId
            });
          else expectedPackages[item3.file] = item3.checksum;
        }
        expectedHistory.sort((a, b) => String(a.version).localeCompare(String(b.version)));
        if (canonical(history) !== canonical(expectedHistory) || canonical(packages) !== canonical(expectedPackages))
          throw new Fault(
            "MIGRATION_HISTORY_CONFLICT",
            "Reconcile the exact committed scripts before APEX recovery.",
            5
          );
      }
      const observed = await withRecoveryRead(ctx, env, runId, () => this.recoveryRead(ctx, runId, setup));
      const { result: result2, current, selection } = observed;
      try {
        if (!result2.importedSourcesMatch && !result2.retryAllowed && !result2.conflictFiles.length)
          throw new Fault("TARGET_DRIFT", "Cannot establish the original baseline in the reviewed scope.", 5);
        if (result2.conflictFiles.length)
          throw new Fault(
            "TARGET_DRIFT",
            "Server content differs from both reviewed desired and baseline sources. Preserve the server snapshot and resolve these files: " + result2.conflictFiles.join(", "),
            5,
            "failed",
            result2.pageResults ? {
              deploymentRunId: runId,
              conflictFiles: result2.conflictFiles,
              appliedFiles: result2.appliedFiles,
              residualFiles: result2.residualFiles,
              pageResults: result2.pageResults
            } : void 0
          );
        if (plan.configurationDigest !== hash(canonical(ctx.config)) || plan.toolchainDigest !== hash(await readFile12(await contained(ctx.root, ctx.config.toolchain.lockFile))) || plan.sourceDigest !== hash(canonical(await sourceInventory(ctx))))
          throw new Fault(
            "SOURCE_DRIFT",
            "Local sources/configuration/toolchain changed; recovery cannot repeat a different task.",
            5
          );
        const connection = await resolveConnection(env.readConnectionRef);
        const scoped = selection?.exportScope !== void 0 ? {
          files: selection.files,
          source: await syncPath(ctx, selection.effective.directory),
          knownFiles: selection.before.files,
          exportScope: selection.exportScope,
          pageConcurrency: selection.pageDelivery?.groups.length ?? 1
        } : void 0;
        if (plan.schemaVersion === 5) {
          for (const step2 of plan.mixed.manifest.steps)
            await verifyMixedStep(
              this.oracle,
              connection,
              env.parsingSchema,
              step2,
              "after",
              void 0,
              plan.mixed.requiredPackageBodies?.includes(step2.file)
            );
        }
        const second = await this.fingerprint(env, connection, scoped, void 0, observed.release);
        try {
          if (second.fingerprint !== current.fingerprint || canonical(second.versions) !== canonical(current.versions))
            throw new Fault("TARGET_DRIFT", "Server changed during reconciliation.", 5);
        } finally {
          await this.oracle.discardStage?.(second.exported?.stage);
        }
        await control.assertOwner(runId);
        const store3 = new SyncStore(ctx, env, plan.environment);
        const working = await store3.read();
        const checkpointed = working?.lastSuccessfulImport?.runId === runId || working?.recoveryCheckpoint?.runId === runId;
        if (plan.schemaVersion !== 1 && plan.workingCopy && (!working || !checkpointed && canonical(this.syncBinding(working)) !== canonical(plan.workingCopy)))
          throw new Fault("SYNC_REPLAN_REQUIRED", "The original working-copy checkpoint changed.", 5);
        if (checkpointed && result2.importedSourcesMatch !== (working?.lastSuccessfulImport?.runId === runId))
          throw new Fault(
            "TARGET_DRIFT",
            "Current observation no longer matches the durable recovery decision.",
            5
          );
        const finalObservation = working && !checkpointed ? await this.oracle.targetWithMetadata(env, connection, !!observed.release) : null;
        if (finalObservation) {
          const versions = observed.release ? finalObservation.versions ?? await this.oracle.targetVersions(connection) : null;
          if (canonical(finalObservation.target) !== canonical(current.target) || versions && canonical(versions) !== canonical(current.versions))
            throw new Fault(
              "TARGET_DRIFT",
              "Server identity or release changed before recovery checkpoint.",
              5
            );
          await control.assertOwner(runId);
        }
        const at = (/* @__PURE__ */ new Date()).toISOString();
        const decisionFile = path10.join(directory, "recovery", "decision.json");
        const decision = { ...binding, observed: current.fingerprint, applied: result2.importedSourcesMatch };
        if (await exists(decisionFile)) {
          if (canonical(await readJson(decisionFile)) !== canonical(decision))
            throw new Fault("TARGET_DRIFT", "Recovery observation changed after a partial checkpoint.", 5);
        } else await writeJson(decisionFile, decision);
        if (!journal2.settling)
          await appendJournal(directory, { ...binding, state: "settling", at, decision }, false);
        if (checkpointed && working && working.status !== "ready") {
          await store3.lock(async () => {
            const latest = await store3.read();
            if (!latest || latest.revision !== working.revision || latest.importingRunId !== runId)
              throw new Fault("TARGET_DRIFT", "Working copy changed during recovery.", 5);
            await store3.write({ ...latest, status: "ready", importingRunId: null });
          });
        }
        if (working && finalObservation) {
          if (working.importingRunId && working.importingRunId !== runId)
            throw new Fault("TARGET_LOCKED", "Another import owns the working copy.", 5);
          let server = await persistSnapshot(
            ctx,
            current.exported.directory,
            ".apexrest/deployments/" + runId + "/recovery/" + Date.now() + "/application"
          );
          if (scoped) {
            const raw = await syncPath(ctx, server.directory);
            const merged = server.directory + "-context";
            await overlaySelection(
              await syncPath(ctx, selection.before.directory),
              // A partial recovery retains the verified reviewed bytes for completed pages.
              // Oracle may normalize them. Keeping the same author revision avoids replay on auto.
              result2.recoveryStatus === "partially-applied" ? await syncPath(ctx, selection.effective.directory) : raw,
              result2.recoveryStatus === "partially-applied" ? result2.appliedFiles : scoped.files,
              await syncPath(ctx, merged)
            );
            if (result2.recoveryStatus === "partially-applied") await rename(raw, raw + "-observed");
            else await rm4(raw, { recursive: true });
            await rename(await syncPath(ctx, merged), raw);
            const mergedFiles = await inventory(raw);
            server = {
              directory: server.directory,
              files: mergedFiles,
              digest: hash(canonical(mergedFiles))
            };
          }
          if (result2.importedSourcesMatch) {
            if (!working.importingRunId)
              await store3.lock(() => store3.write({ ...working, importingRunId: runId }));
            await this.completeWorkingCopy(
              ctx,
              plan,
              env,
              runId,
              { ...working, importingRunId: runId },
              finalObservation.target,
              server,
              finalObservation.metadata
            );
          } else {
            await store3.lock(async () => {
              const latest = await store3.read();
              if (!latest || latest.revision !== working.revision)
                throw new Fault("TARGET_DRIFT", "Working copy changed during recovery.", 5);
              await store3.write({
                ...latest,
                status: "ready",
                importingRunId: null,
                revision: latest.revision + 1,
                target: current.target,
                observedMetadata: finalObservation.metadata,
                recoveryCheckpoint: { at: (/* @__PURE__ */ new Date()).toISOString(), runId, snapshot: server }
              });
            });
          }
        }
        let outcome;
        if (result2.importedSourcesMatch)
          outcome = {
            status: "succeeded",
            runId,
            state: "succeeded",
            directory,
            recovered: true,
            reconciliation: result2
          };
        else {
          const residualFiles = result2.residualFiles ?? selection?.files;
          const options = selection ? {
            importMode: "files",
            files: residualFiles,
            ...selection.pageDelivery ? { pageConcurrency: 1 } : {},
            ...plan.schemaVersion === 5 ? { mixedFile: plan.mixed.file } : {}
          } : { importMode: "full" };
          const retryPlan = await withRecoveryRead(
            ctx,
            env,
            runId,
            () => this.plan(ctx, plan.environment, options)
          );
          const allowed = attestation?.statements.filter((s) => !s.applied) ?? [];
          const residual = retryPlan.operations.filter((o) => ["migration", "package"].includes(o.kind));
          if (residual.length !== allowed.length || residual.some(
            (op, i) => op.kind !== allowed[i]?.kind || op.file !== allowed[i]?.file || op.sha256 !== allowed[i]?.checksum
          ) || retryPlan.sourceDigest !== plan.sourceDigest || retryPlan.scope !== plan.scope || selection && (retryPlan.schemaVersion !== 4 && retryPlan.schemaVersion !== 5 || canonical(retryPlan.importSelection.files) !== canonical(residualFiles)))
            throw new Fault(
              "RECOVERY_SCOPE_CHANGED",
              "New plan would extend or change the reviewed residual operations.",
              5
            );
          const planPath = ".apexrest/plans/recovery-" + retryPlan.id + ".json";
          await writeJson(await contained(ctx.root, planPath), retryPlan);
          outcome = { status: "replan_required", runId, planPath, retryPlan, reconciliation: result2 };
        }
        const saved = JSON.parse(JSON.stringify({ binding, at, outcome }));
        await writeJson(receipt, { ...saved, checksum: hash(canonical(saved)) });
        return await finish(outcome, at);
      } finally {
        await this.oracle.discardStage?.(current.exported?.stage);
      }
    });
  }
  async restorePlan(ctx, backupId) {
    parse(external_exports.uuid(), backupId);
    const directory = await contained(ctx.root, ".apexrest/backups/" + backupId);
    const backup = await readJson(await contained(directory, "backup.json"));
    const env = environment(ctx, backup.environment);
    await refuseProductionDeployment(env, backup.environment);
    if (targetDigest(env) !== backup.targetDigest)
      throw new Fault("BACKUP_TARGET_MISMATCH", "Backup belongs to another target.", 5);
    const application = await contained(directory, "application");
    const legacy = backup.format === "APEXLANG" ? null : await readLegacyRestore(application, backup.digest);
    const files = legacy ? {} : await inventory(application);
    if (!legacy && hash(canonical(files)) !== backup.digest)
      throw new Fault("BACKUP_INVALID", "Backup digest does not match.", 5);
    let plan;
    const backupAlias = refName.safeParse(backup.alias).data;
    if (backup.format === "APEXLANG" && backup.scope === "selected") {
      if (!backup.selectedFiles?.length || backup.absentFiles?.length || !Object.keys(files).length)
        throw new Fault(
          "RESTORE_LAYOUT_UNSUPPORTED",
          "A creation snapshot records absence; removing the new component requires a separately reviewed deletion.",
          3
        );
      if (canonical(Object.keys(files).sort()) !== canonical([...backup.selectedFiles].sort()))
        throw new Fault("BACKUP_INVALID", "Selected backup files differ from its recorded scope.", 5);
      const context2 = await syncPath(ctx, ".apexrest/restore-context/" + randomUUID6());
      try {
        await overlaySelection(
          await syncPath(ctx, ctx.config.application.sourceDir),
          path10.join(directory, "application"),
          backup.selectedFiles,
          context2
        );
        const selectedFiles = backup.selectedFiles;
        const planned = await withConnectedReads(async () => {
          const release = await importRelease(ctx, context2);
          if (release !== "26.2")
            throw new Fault(
              "RESTORE_LAYOUT_UNSUPPORTED",
              "Selected APEXlang restore requires 26.2 sources.",
              3
            );
          const connection = await resolveConnection(env.readConnectionRef);
          const observed = await this.oracle.versionedTarget?.(env, connection);
          const versions = observed?.versions ?? await this.oracle.targetVersions(connection);
          assertImportRelease(release, versions);
          return this.planFiles(
            ctx,
            backup.environment,
            importOptions({ importMode: "files", files: selectedFiles }),
            versions,
            context2,
            observed
          );
        });
        if (!planned.plan) throw new Fault("RESTORE_LAYOUT_UNSUPPORTED", planned.reasons.join("; "), 3);
        plan = planned.plan;
      } finally {
        await rm4(context2, { recursive: true, force: true });
      }
    } else {
      if (backup.format === "APEXLANG") await this.oracle.validate(path10.join(directory, "application"));
      plan = await withConnectedReads(
        () => this.legacyPlan(
          ctx,
          backup.environment,
          true,
          false,
          void 0,
          backupAlias,
          true,
          legacy ? void 0 : application
        )
      );
    }
    if (plan.targetDigest !== backup.targetDigest)
      throw new Fault("BACKUP_TARGET_MISMATCH", "Backup belongs to another target.", 5);
    const alias = backupAlias ?? plan.target.application?.alias;
    plan.restore = {
      backupId,
      checksum: backup.digest,
      ...backup.format === "APEXLANG" ? { format: "APEXLANG" } : {},
      ...typeof alias === "string" && refName.safeParse(alias).success ? { alias } : {}
    };
    plan.risks = [
      "application-restore",
      ...!legacy && plan.risks.includes("authentication-or-authorization-change") ? ["authentication-or-authorization-change"] : []
    ];
    plan.operations = [{ kind: "import" }, { kind: "verify" }];
    if (legacy) {
      plan.risks.push(legacyRestoreRisk);
      const locality = await this.localTarget(ctx, plan);
      plan.databaseReview = {
        local: locality.local,
        localityEvidence: locality.evidence,
        operations: [legacyRestoreOperation(backupId, legacy.file)]
      };
    }
    plan.digest = planDigest2(plan);
    return plan;
  }
};

export {
  exportCohort,
  median,
  exportProfilePolicy,
  receiptMetrics,
  assertValidationInstallation,
  validateEffective,
  coordinationBoundary,
  journalBinding,
  appendJournal,
  readDeploymentJournal,
  scriptEvidence,
  readAttestation,
  saveAttestation,
  prewarmCompiler,
  compilerPrewarmed,
  condition,
  scaffoldSchema,
  fragmentSchema,
  bytes,
  currentHash,
  ArtifactService,
  changeManifest,
  applicationManifest,
  previewPages,
  sha,
  planWrites,
  projected,
  freezeWrites,
  readAuthorPlan,
  inspect,
  committedPages,
  commitWrites,
  recoveryRequest,
  recoverWrites,
  taskPageDependencies,
  pageGroups,
  previewPageDelivery,
  digest5 as digest,
  blueprintSchema,
  loadCatalog,
  catalogSearch,
  catalogRead,
  declarations,
  editSpans,
  sharedEnumValuesSupported,
  enumLovSource,
  journal,
  effectiveInventory,
  readPlan,
  metadataInputSchema,
  metadataRead,
  allocatePage,
  declarationIdentity,
  executionMapping,
  scaffoldMapping,
  processMappings,
  expression,
  oracleName,
  oracleType,
  indent,
  group,
  node,
  fence,
  appearance,
  refreshAction,
  composePlanInput,
  composeMaterializeInput,
  readMetadataBatch,
  composePlan,
  composeMaterialize,
  PLAN_LIFETIME_MS,
  composerBindingSchema,
  deployPlanSchema,
  assertTransition,
  planDigest2 as planDigest,
  scriptCompletionMarker,
  scriptCompleted,
  sqlclControlLines,
  migrationRisk,
  securityAttributes,
  securityChanged,
  requiresLocalityCheck,
  authorizePlan,
  sourceInventory,
  DeploymentService
};
