import { z } from 'zod';
import path from 'node:path';
import { homedir } from 'node:os';
import { mkdir, realpath } from 'node:fs/promises';
import { canonical, contained, exists, hash, readJson, withLock, writeJson, parallelFiles } from './fs.ts';
import { Fault } from './result.ts';
export const identifier = z.string().regex(/^[A-Za-z][A-Za-z0-9_$#]{0,127}$/);
// APEX workspace names are not SQL identifiers (for example APEX-APP).
export const workspaceName = z.string().regex(/^[A-Za-z][A-Za-z0-9_$#-]{0,127}$/);
export const refName = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,100}$/);
export const relativePath = z
  .string()
  .min(1)
  .max(1024)
  .refine(
    (s) => !path.isAbsolute(s) && !s.split(/[\\/]/).includes('..') && !/[\x00-\x1f]/.test(s),
    'Expected a contained relative path',
  );
export const environmentSchema = z.strictObject({
  kind: z.enum(['development', 'dev', 'qa', 'test', 'production']),
  readConnectionRef: refName,
  deployConnectionRef: refName,
  workspace: workspaceName,
  parsingSchema: identifier,
  applicationId: z.number().int().positive(),
  baseUrl: z.url(),
  databaseIdentity: z.strictObject({ dbUniqueName: z.string().min(1), serviceName: z.string().min(1) }),
  allowedOrigins: z.array(z.url()).default([]),
  expectedMarker: z.string().min(1).optional(),
});
export const toolchainProfile = z.enum(['26.1', '26.2']);
// Environment variable names are case insensitive on Windows.
export const openAiKeyEnv = z
  .string()
  .regex(/^[A-Za-z_][A-Za-z0-9_]*$/)
  .refine((name) => name.toUpperCase() !== 'TYPESAFE_API_KEY', 'Use provider typesafe with TYPESAFE_API_KEY.')
  .default('OPENAI_API_KEY');
// Only this provider may send an explicitly supplied screenshot. Never reuse another provider's key.
export const jevSettings = z.strictObject({
  provider: z.literal('typesafe'),
  enabled: z.boolean().default(false),
  apiKeyEnv: z.literal('TYPESAFE_API_KEY').default('TYPESAFE_API_KEY'),
  envFile: relativePath.optional(),
  timeoutMs: z.number().int().min(250).max(10000).default(3000),
  allowScreenshots: z.boolean().default(false),
});
export type JevSettings = z.infer<typeof jevSettings>;
export const projectSchema = z.strictObject({
  schemaVersion: z.literal(1),
  projectId: refName,
  application: z.strictObject({ sourceDir: relativePath, alias: refName }),
  database: z.strictObject({
    migrationsDir: relativePath,
    packagesDir: relativePath,
  }),
  toolchain: z.strictObject({ lockFile: relativePath, profile: toolchainProfile.optional() }),
  environments: z.record(refName, environmentSchema),
  // Legacy local coordination is now the default; retained for old project files.
  deploymentControl: z.literal('local').optional(),
  composer: z.strictObject({ allowSourceOnly: z.boolean().default(false) }).optional(),
  decisionApi: z
    .strictObject({
      enabled: z.boolean().default(false),
      apiKeyEnv: openAiKeyEnv,
      envFile: relativePath.optional(),
      timeoutMs: z.number().int().min(250).max(10000).default(3000),
    })
    .or(jevSettings)
    .optional(),
  // Cross-vendor review of saved ship plans by the other agent CLI (codex or claude).
  peerReview: z
    .strictObject({
      mode: z.enum(['off', 'advisory', 'required']).default('off'),
      vendor: z.enum(['auto', 'codex', 'claude']).default('auto'),
      model: z
        .string()
        .regex(/^[A-Za-z0-9][A-Za-z0-9._:\[\]-]{0,99}$/)
        .optional(),
      timeoutSeconds: z.number().int().min(60).max(1800).default(600),
    })
    .optional(),
  artifacts: z.strictObject({ directory: relativePath, retentionDays: z.number().int().min(1).max(365) }),
});
export type ProjectConfig = z.infer<typeof projectSchema>;
export type Environment = z.infer<typeof environmentSchema>;
export interface ProjectContext {
  root: string;
  config: ProjectConfig;
}
export const managedHome = () => path.resolve(process.env.APEXREST_HOME ?? path.join(homedir(), '.apexrest'));
export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success)
    throw new Fault(
      'INVALID_INPUT',
      result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      2,
    );
  return result.data;
}
export async function loadProject(root: string): Promise<ProjectContext> {
  const physical = await realpath(root);
  const file = await contained(physical, 'apexrest.json');
  if (!(await exists(file)))
    throw new Fault(
      'PROJECT_NOT_CONFIGURED',
      'No apexrest.json at the requested project root.',
      3,
      'not_configured',
    );
  const value = (await readJson(file)) as Record<string, unknown>;
  // Retired test settings are ignored when reading existing projects. New
  // project files and published schemas contain no automated-suite settings.
  const { tests: _tests, ...current } = value;
  if (current.database && typeof current.database === 'object' && !Array.isArray(current.database)) {
    const { testsDir: _testsDir, ...database } = current.database as Record<string, unknown>;
    current.database = database;
  }
  const config = parse(projectSchema, current);
  await parallelFiles(
    [
      config.application.sourceDir,
      ...Object.values(config.database),
      config.toolchain.lockFile,
      config.artifacts.directory,
    ],
    (p) => contained(physical, p),
  );
  return { root: physical, config };
}
export function environment(ctx: ProjectContext, name?: string): Environment {
  if (!name) throw new Fault('ENVIRONMENT_REQUIRED', 'Select an explicit environment with --env.', 2);
  if (!Object.hasOwn(ctx.config.environments, name))
    throw new Fault('UNKNOWN_ENVIRONMENT', `Environment ${name} is not configured.`, 2);
  return ctx.config.environments[name]!;
}
/** Stable identity of a deployment target: database, workspace, schema and application. */
export function targetDigest(env: Environment) {
  return hash(
    canonical({
      ...env.databaseIdentity,
      workspace: env.workspace,
      schema: env.parsingSchema,
      applicationId: env.applicationId,
    }),
  );
}
export const policySchema = z.strictObject({
  schemaVersion: z.literal(1),
  // Legacy compatibility only; host filesystem permissions govern project access.
  trustedProjects: z.array(z.string()).optional(),
  grants: z.array(
    z.strictObject({
      projectRoot: z.string(),
      targetDigest: z.string().regex(/^[a-f0-9]{64}$/),
      expiresAt: z.iso.datetime(),
      operations: z.array(z.literal('deploy')),
      planDigest: z
        .string()
        .regex(/^[a-f0-9]{64}$/)
        .optional(),
      // A grant recorded by apexrest_ship keeps the user's literal instruction
      // and its origin so the authorization record stays auditable.
      note: z.string().max(16000).optional(),
      grantedBy: z.enum(['user', 'ship']).optional(),
      grantedAt: z.iso.datetime().optional(),
      workerPid: z.number().int().positive().optional(),
      confirmedRisks: z.array(z.string()).optional(),
      confirmationRequest: z.string().min(1).max(2000).optional(),
    }),
  ),
});
export type Policy = z.infer<typeof policySchema>;
export type PolicyGrant = Policy['grants'][number];
export const policyFile = () => path.join(managedHome(), 'policy.json');
export async function policy(): Promise<Policy> {
  const file = policyFile();
  return (await exists(file))
    ? parse(
        policySchema,
        await readJson(file).then((value) => {
          const current = value as { grants?: { operations?: unknown[] }[] };
          if (Array.isArray(current.grants))
            current.grants = current.grants.map((grant) => ({
              ...grant,
              ...(Array.isArray(grant.operations)
                ? { operations: grant.operations.filter((operation) => operation !== 'test') }
                : {}),
            }));
          return current;
        }),
      )
    : { schemaVersion: 1 as const, grants: [] };
}
/** Atomically rewrite the user policy under its lock; unrelated entries are preserved. */
export async function updatePolicy(mutate: (current: Policy) => Policy) {
  await mkdir(managedHome(), { recursive: true, mode: 0o700 });
  return withLock(path.join(managedHome(), 'policy.lock'), async () => {
    const next = parse(policySchema, mutate(await policy()));
    await writeJson(policyFile(), next);
    return next;
  });
}
const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
/**
 * Administrator-owned production trust. apexrest never writes this file.
 * Legacy approval keys are accepted as ignored data; no signature authorizes deployment.
 */
export const productionTrustSchema = z.strictObject({
  schemaVersion: z.literal(1),
  approvalKeys: z.array(z.strictObject({ sha256, reviewer: z.string().min(1).optional() })).optional(),
  productionTargets: z.array(sha256),
  /**
   * Whole production databases by DB_UNIQUE_NAME (case-insensitive). Every service name,
   * workspace, schema and application on such a database is production, so a mark does not
   * depend on which service or application ID a project happens to configure.
   */
  productionDatabases: z.array(z.string().trim().min(1).max(128)).optional(),
});
export type ProductionTrust = z.infer<typeof productionTrustSchema>;
export const productionTrustFile = () => path.join(managedHome(), 'production-trust.json');
async function readProductionTrust(file: string) {
  try {
    return parse(productionTrustSchema, await readJson(file));
  } catch (error) {
    throw new Fault(
      'PRODUCTION_TRUST_INVALID',
      `Production trust file ${file} is unreadable or invalid: ${error instanceof Error ? error.message : 'unknown error'}`,
      4,
      'blocked',
    );
  }
}
/**
 * Production classification never depends only on project configuration. Any
 * target listed in the trust file is production, even if apexrest.json says
 * development: an exact target digest, or any target on a listed production database
 * (the configured DB_UNIQUE_NAME is verified against the live database before writes).
 * Listing only adds restrictions, so the file need not be protected here.
 */
export async function isProductionTarget(env: Environment, digest = targetDigest(env)) {
  if (env.kind === 'production') return true;
  const file = productionTrustFile();
  if (!(await exists(file))) return false;
  const trust = await readProductionTrust(file);
  if (trust.productionTargets.includes(digest)) return true;
  const database = env.databaseIdentity.dbUniqueName.trim().toUpperCase();
  return (trust.productionDatabases ?? []).some((name) => name.toUpperCase() === database);
}
/**
 * Up-front deployment refusal from configuration and the trust file alone:
 * runs before any connection is resolved or SQLcl is started. Later identity
 * checks still classify the observed target digest.
 */
export async function refuseProductionDeployment(env: Environment, name?: string, digest?: string) {
  if (await isProductionTarget(env, digest))
    throw new Fault(
      'PRODUCTION_DEPLOY_DENIED',
      `${name ? `Environment ${name}` : 'This target'} is production-marked; the plugin never plans, deploys or restores production targets. No connection was opened.`,
      4,
      'blocked',
    );
}
