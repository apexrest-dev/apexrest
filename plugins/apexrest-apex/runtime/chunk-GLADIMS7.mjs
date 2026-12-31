import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  canonical,
  contained,
  exists,
  hash,
  parallelFiles,
  readJson,
  withLock,
  writeJson
} from "./chunk-WNEH6APA.mjs";
import {
  Fault,
  external_exports
} from "./chunk-RSHOSTPD.mjs";

// packages/core/src/config.ts
import path from "node:path";
import { homedir } from "node:os";
import { mkdir, realpath } from "node:fs/promises";
var identifier = external_exports.string().regex(/^[A-Za-z][A-Za-z0-9_$#]{0,127}$/);
var workspaceName = external_exports.string().regex(/^[A-Za-z][A-Za-z0-9_$#-]{0,127}$/);
var refName = external_exports.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,100}$/);
var relativePath = external_exports.string().min(1).max(1024).refine(
  (s) => !path.isAbsolute(s) && !s.split(/[\\/]/).includes("..") && !/[\x00-\x1f]/.test(s),
  "Expected a contained relative path"
);
var environmentSchema = external_exports.strictObject({
  kind: external_exports.enum(["development", "dev", "qa", "test", "production"]),
  readConnectionRef: refName,
  deployConnectionRef: refName,
  workspace: workspaceName,
  parsingSchema: identifier,
  applicationId: external_exports.number().int().positive(),
  baseUrl: external_exports.url(),
  databaseIdentity: external_exports.strictObject({ dbUniqueName: external_exports.string().min(1), serviceName: external_exports.string().min(1) }),
  allowedOrigins: external_exports.array(external_exports.url()).default([]),
  expectedMarker: external_exports.string().min(1).optional()
});
var toolchainProfile = external_exports.enum(["26.1", "26.2"]);
var openAiKeyEnv = external_exports.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/).refine((name) => name.toUpperCase() !== "TYPESAFE_API_KEY", "Use provider typesafe with TYPESAFE_API_KEY.").default("OPENAI_API_KEY");
var jevSettings = external_exports.strictObject({
  provider: external_exports.literal("typesafe"),
  enabled: external_exports.boolean().default(false),
  apiKeyEnv: external_exports.literal("TYPESAFE_API_KEY").default("TYPESAFE_API_KEY"),
  envFile: relativePath.optional(),
  timeoutMs: external_exports.number().int().min(250).max(1e4).default(3e3),
  allowScreenshots: external_exports.boolean().default(false)
});
var projectSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  projectId: refName,
  application: external_exports.strictObject({ sourceDir: relativePath, alias: refName }),
  database: external_exports.strictObject({
    migrationsDir: relativePath,
    packagesDir: relativePath
  }),
  toolchain: external_exports.strictObject({ lockFile: relativePath, profile: toolchainProfile.optional() }),
  environments: external_exports.record(refName, environmentSchema),
  // Legacy local coordination is now the default; retained for old project files.
  deploymentControl: external_exports.literal("local").optional(),
  composer: external_exports.strictObject({ allowSourceOnly: external_exports.boolean().default(false) }).optional(),
  decisionApi: external_exports.strictObject({
    enabled: external_exports.boolean().default(false),
    apiKeyEnv: openAiKeyEnv,
    envFile: relativePath.optional(),
    timeoutMs: external_exports.number().int().min(250).max(1e4).default(3e3)
  }).or(jevSettings).optional(),
  // Cross-vendor review of saved ship plans by the other agent CLI (codex or claude).
  peerReview: external_exports.strictObject({
    mode: external_exports.enum(["off", "advisory", "required"]).default("off"),
    vendor: external_exports.enum(["auto", "codex", "claude"]).default("auto"),
    model: external_exports.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:\[\]-]{0,99}$/).optional(),
    timeoutSeconds: external_exports.number().int().min(60).max(1800).default(600)
  }).optional(),
  artifacts: external_exports.strictObject({ directory: relativePath, retentionDays: external_exports.number().int().min(1).max(365) })
});
var managedHome = () => path.resolve(process.env.APEXREST_HOME ?? path.join(homedir(), ".apexrest"));
function parse(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success)
    throw new Fault(
      "INVALID_INPUT",
      result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      2
    );
  return result.data;
}
async function loadProject(root) {
  const physical = await realpath(root);
  const file = await contained(physical, "apexrest.json");
  if (!await exists(file))
    throw new Fault(
      "PROJECT_NOT_CONFIGURED",
      "No apexrest.json at the requested project root.",
      3,
      "not_configured"
    );
  const value = await readJson(file);
  const { tests: _tests, ...current } = value;
  if (current.database && typeof current.database === "object" && !Array.isArray(current.database)) {
    const { testsDir: _testsDir, ...database } = current.database;
    current.database = database;
  }
  const config = parse(projectSchema, current);
  await parallelFiles(
    [
      config.application.sourceDir,
      ...Object.values(config.database),
      config.toolchain.lockFile,
      config.artifacts.directory
    ],
    (p) => contained(physical, p)
  );
  return { root: physical, config };
}
function environment(ctx, name) {
  if (!name) throw new Fault("ENVIRONMENT_REQUIRED", "Select an explicit environment with --env.", 2);
  if (!Object.hasOwn(ctx.config.environments, name))
    throw new Fault("UNKNOWN_ENVIRONMENT", `Environment ${name} is not configured.`, 2);
  return ctx.config.environments[name];
}
function targetDigest(env) {
  return hash(
    canonical({
      ...env.databaseIdentity,
      workspace: env.workspace,
      schema: env.parsingSchema,
      applicationId: env.applicationId
    })
  );
}
var policySchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  // Legacy compatibility only; host filesystem permissions govern project access.
  trustedProjects: external_exports.array(external_exports.string()).optional(),
  grants: external_exports.array(
    external_exports.strictObject({
      projectRoot: external_exports.string(),
      targetDigest: external_exports.string().regex(/^[a-f0-9]{64}$/),
      expiresAt: external_exports.iso.datetime(),
      operations: external_exports.array(external_exports.literal("deploy")),
      planDigest: external_exports.string().regex(/^[a-f0-9]{64}$/).optional(),
      // A grant recorded by apexrest_ship keeps the user's literal instruction
      // and its origin so the authorization record stays auditable.
      note: external_exports.string().max(16e3).optional(),
      grantedBy: external_exports.enum(["user", "ship"]).optional(),
      grantedAt: external_exports.iso.datetime().optional(),
      workerPid: external_exports.number().int().positive().optional(),
      confirmedRisks: external_exports.array(external_exports.string()).optional(),
      confirmationRequest: external_exports.string().min(1).max(2e3).optional()
    })
  )
});
var policyFile = () => path.join(managedHome(), "policy.json");
async function policy() {
  const file = policyFile();
  return await exists(file) ? parse(
    policySchema,
    await readJson(file).then((value) => {
      const current = value;
      if (Array.isArray(current.grants))
        current.grants = current.grants.map((grant) => ({
          ...grant,
          ...Array.isArray(grant.operations) ? { operations: grant.operations.filter((operation) => operation !== "test") } : {}
        }));
      return current;
    })
  ) : { schemaVersion: 1, grants: [] };
}
async function updatePolicy(mutate) {
  await mkdir(managedHome(), { recursive: true, mode: 448 });
  return withLock(path.join(managedHome(), "policy.lock"), async () => {
    const next = parse(policySchema, mutate(await policy()));
    await writeJson(policyFile(), next);
    return next;
  });
}
var sha256 = external_exports.string().regex(/^[a-f0-9]{64}$/);
var productionTrustSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  approvalKeys: external_exports.array(external_exports.strictObject({ sha256, reviewer: external_exports.string().min(1).optional() })).optional(),
  productionTargets: external_exports.array(sha256),
  /**
   * Whole production databases by DB_UNIQUE_NAME (case-insensitive). Every service name,
   * workspace, schema and application on such a database is production, so a mark does not
   * depend on which service or application ID a project happens to configure.
   */
  productionDatabases: external_exports.array(external_exports.string().trim().min(1).max(128)).optional()
});
var productionTrustFile = () => path.join(managedHome(), "production-trust.json");
async function readProductionTrust(file) {
  try {
    return parse(productionTrustSchema, await readJson(file));
  } catch (error) {
    throw new Fault(
      "PRODUCTION_TRUST_INVALID",
      `Production trust file ${file} is unreadable or invalid: ${error instanceof Error ? error.message : "unknown error"}`,
      4,
      "blocked"
    );
  }
}
async function isProductionTarget(env, digest = targetDigest(env)) {
  if (env.kind === "production") return true;
  const file = productionTrustFile();
  if (!await exists(file)) return false;
  const trust = await readProductionTrust(file);
  if (trust.productionTargets.includes(digest)) return true;
  const database = env.databaseIdentity.dbUniqueName.trim().toUpperCase();
  return (trust.productionDatabases ?? []).some((name) => name.toUpperCase() === database);
}
async function refuseProductionDeployment(env, name, digest) {
  if (await isProductionTarget(env, digest))
    throw new Fault(
      "PRODUCTION_DEPLOY_DENIED",
      `${name ? `Environment ${name}` : "This target"} is production-marked; the plugin never plans, deploys or restores production targets. No connection was opened.`,
      4,
      "blocked"
    );
}

export {
  identifier,
  workspaceName,
  refName,
  relativePath,
  environmentSchema,
  toolchainProfile,
  openAiKeyEnv,
  jevSettings,
  projectSchema,
  managedHome,
  parse,
  loadProject,
  environment,
  targetDigest,
  policySchema,
  policyFile,
  policy,
  updatePolicy,
  productionTrustSchema,
  productionTrustFile,
  isProductionTarget,
  refuseProductionDeployment
};
