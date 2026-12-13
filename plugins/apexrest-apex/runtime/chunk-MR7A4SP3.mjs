import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  contained,
  guardWrites,
  withLock
} from "./chunk-75ASIGH2.mjs";
import {
  Fault
} from "./chunk-4JGF2OWO.mjs";

// packages/core/src/compatibility.ts
import path from "node:path";
import { readFile } from "node:fs/promises";
var APEX_262_PROFILE = {
  id: "apex262-sqlcl263-mmd3479",
  apex: "26.2",
  sqlcl: "26.3.0.260.1620",
  mmd: "26.2.0+3479",
  qualification: "partial-local"
};
function databaseMeetsApex262Minimum(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:\.|$)/.exec(version);
  if (!match) return false;
  const major = Number(match[1]), minor = Number(match[2]);
  if (major === 23) return minor >= 26;
  return major > 19 || major === 19 && minor >= 18;
}
async function sourceMmdVersion(source) {
  try {
    const value = JSON.parse(await readFile(path.join(source, ".apex/apexlang.json"), "utf8"));
    const version = value?.mmdVersion;
    return typeof version === "string" && /^\d+\.\d+\.\d+\+\d+$/.test(version) ? version : null;
  } catch {
    return null;
  }
}
function evaluatePartialImportCompatibility(input) {
  const reasons = [];
  if (input.mode !== "cli" || input.databaseTransport !== "direct")
    reasons.push("Partial import requires direct SQLcl CLI transport.");
  if (!input.importFiles) reasons.push("The selected SQLcl import help does not advertise -files.");
  if (!input.compilerVersion.includes(APEX_262_PROFILE.sqlcl))
    reasons.push("The SQLcl build is outside the reviewed partial-import profile.");
  if (input.mmdVersion !== APEX_262_PROFILE.mmd)
    reasons.push("Source MMD is outside the reviewed APEX 26.2 profile.");
  if (!/^26\.2(?:\.|$)/.test(input.apexVersion))
    reasons.push("The target APEX release is outside the reviewed 26.2 profile.");
  if (!databaseMeetsApex262Minimum(input.databaseVersion))
    reasons.push("Target database release is unconfirmed or below the APEX 26.2 minimum.");
  return { ...input, supported: reasons.length === 0, reasons };
}

// packages/core/src/source-lease.ts
import { AsyncLocalStorage } from "node:async_hooks";
import path2 from "node:path";
import { existsSync, readFileSync, realpathSync } from "node:fs";
var lock = ".apexrest/composer/ownership.lock";
var journals = { composer: ".apexrest/composer/journal.json", author: ".apexrest/authoring/journal.json" };
var local = new AsyncLocalStorage();
function checkJournals(root, except) {
  for (const [kind, file] of Object.entries(journals)) {
    if (kind === except) continue;
    const full = path2.resolve(root, file);
    if (!existsSync(full)) continue;
    let completed = false;
    try {
      const entry = JSON.parse(readFileSync(full, "utf8"));
      completed = entry.phase === "completed" && entry.schemaVersion === 1 && typeof entry.id === "string" && Array.isArray(entry.records) && (kind === "composer" || entry.completed?.length === entry.records.length);
    } catch {
    }
    if (!completed)
      throw new Fault(
        "RECOVERY_REQUIRED",
        "An incomplete " + kind + " journal blocks the source revision. Inspect " + file + " and explicitly resume or restore.",
        5,
        "blocked",
        { journal: file }
      );
  }
}
function assertReadable(root) {
  if (local.getStore()?.root === root) return;
  checkJournals(root);
  if (existsSync(path2.resolve(root, lock)))
    throw new Fault(
      "LOCKED",
      "A project source writer is active. Retry after its checkpoint.",
      5,
      "conflict"
    );
}
function assertReadableApplication(directory) {
  const physical = existsSync(directory) ? realpathSync.native(directory) : path2.resolve(directory);
  let dir = physical;
  for (; ; ) {
    const config = path2.join(dir, "apexrest.json");
    if (existsSync(config)) {
      let mapped;
      try {
        mapped = JSON.parse(readFileSync(config, "utf8")).application?.sourceDir;
      } catch {
      }
      if (mapped) {
        const candidate = path2.resolve(dir, mapped);
        if (candidate === physical || existsSync(candidate) && realpathSync.native(candidate) === physical)
          assertReadable(dir);
      }
      return;
    }
    const parent = path2.dirname(dir);
    if (parent === dir) return;
    dir = parent;
  }
}
async function assertSourceLease(ctx) {
  const lease = local.getStore();
  if (lease?.root !== ctx.root)
    throw new Fault("LEASE_LOST", "Source write needs project ownership.", 5, "conflict");
  await lease.assert();
}
async function withSourceWriter(ctx, body, recovery) {
  const active = local.getStore();
  if (active?.root === ctx.root) {
    await active.assert();
    return body();
  }
  return withLock(await contained(ctx.root, lock), async (assert) => {
    checkJournals(ctx.root, recovery);
    return local.run({ root: ctx.root, assert }, () => guardWrites(assert, body));
  });
}

export {
  APEX_262_PROFILE,
  databaseMeetsApex262Minimum,
  sourceMmdVersion,
  evaluatePartialImportCompatibility,
  assertReadable,
  assertReadableApplication,
  assertSourceLease,
  withSourceWriter
};
