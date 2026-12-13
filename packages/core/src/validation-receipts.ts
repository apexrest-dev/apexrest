import { hostname } from 'node:os';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { lstat, mkdir, readFile, readdir, unlink } from 'node:fs/promises';
import { z } from 'zod';
import { managedHome, loadProject, type ProjectContext } from './config.ts';
import { hash, canonical, inventory, exists, atomicWrite, publishOnce } from './fs.ts';
import { safePath } from './composer/formats.ts';
import { composerProfiles } from './composer/profiles.ts';
import { Fault } from './result.ts';
import { type OracleAdapter } from './oracle.ts';
import { openSpan } from './spans.ts';
import { assertReadable } from './source-lease.ts';

const digest = z.string().regex(/^[0-9a-f]{64}$/u);
const scope = z.enum(['project', 'machine']);
type Scope = z.infer<typeof scope>;
type Verdict = 'miss' | 'invalid' | 'incompatible' | 'hit';
type Purpose = 'project' | 'composer' | 'full' | 'selected' | 'aggregate';
const fingerprint = (v: unknown) => hash(canonical(v));
const MAX = 24,
  AGE = 24 * 60 * 60 * 1000;
const inputSchema = z.strictObject({
  version: z.literal(1),
  scope,
  partition: digest,
  projectConfig: digest,
  lock: digest,
  effective: digest,
  profile: z.string(),
  metadata: digest,
  mmd: z.string(),
  installation: digest,
  compiler: z.strictObject({ version: z.string().min(1), helpHash: digest }),
  options: z.literal('offline/full-apexlang/own-metadata/cli/v1'),
});
type Inputs = z.infer<typeof inputSchema>;
const proof = z.strictObject({
  version: z.literal(1),
  id: z.uuid(),
  input: inputSchema,
  key: digest,
  status: z.literal('passed'),
  output: z.literal('Validation successful.'),
  provenance: z.enum(['project', 'composer', 'full', 'selected', 'aggregate']),
  issuedAt: z.number().int().positive(),
  expiresAt: z.number().int().positive(),
});
type Proof = z.infer<typeof proof>;
const signed = z.strictObject({ proof, signature: digest });
export const receiptReference = z.strictObject({
  version: z.literal(1),
  scope,
  key: digest,
  digest,
  sourceDigest: digest,
  installation: digest,
  validationReused: z.boolean(),
});
export const receiptMetrics = z.strictObject({
  scope,
  verdict: z.enum(['hit', 'miss', 'incompatible', 'invalid']),
  reason: z.string(),
  validationReused: z.boolean(),
  lookupMs: z.number().nonnegative(),
  compilerMs: z.number().nonnegative(),
  totalMs: z.number().nonnegative(),
  compilerCalls: z.number().int().min(0).max(1),
  reference: receiptReference.optional(),
});
export type ReceiptMetrics = z.infer<typeof receiptMetrics>;
type Compiler = Pick<OracleAdapter, 'validate' | 'requireCapability' | 'validationInstallation'>;
type Validation = Awaited<ReturnType<OracleAdapter['validate']>> & { validationReceipt?: ReceiptMetrics };
const name = /^([a-f0-9]{64})-(\d{13})-([a-f0-9-]{36})\.json$/u;
export function reuseScope(): Scope | undefined {
  const setting = process.env.APEXREST_VALIDATION_REUSE;
  return setting === 'project' || setting === 'machine' ? setting : undefined;
}
const cancel = (signal?: AbortSignal) => {
  if (signal?.aborted) throw new Fault('CANCELLED', 'Offline validation cancelled.', 6, 'cancelled');
};
async function privatePath(file: string, directory = false) {
  const stat = await lstat(file);
  if (
    !process.getuid ||
    stat.uid !== process.getuid() ||
    (stat.mode & 0o077) !== 0 ||
    (directory ? !stat.isDirectory() : !stat.isFile() || stat.size > 32768)
  )
    throw Error('Unsupported private receipt storage.');
  return stat;
}
async function store(ctx: ProjectContext, kind: Scope) {
  const home = managedHome();
  await mkdir(home, { recursive: true, mode: 0o700 });
  const state = await safePath(home, 'validation-receipts-v1');
  await mkdir(state, { recursive: true, mode: 0o700 });
  await privatePath(state, true);
  const signer = await safePath(state, 'integrity.key');
  if (!(await exists(signer))) await publishOnce(signer, randomBytes(32).toString('hex'));
  await privatePath(signer);
  const secret = await readFile(signer, 'utf8');
  if (!/^[a-f0-9]{64}$/u.test(secret)) throw Error('Missing receipt protection.');
  const root =
    kind === 'machine'
      ? await safePath(state, 'machine')
      : await safePath(ctx.root, '.apexrest/validation-receipts-v1');
  await mkdir(root, { recursive: true, mode: 0o700 });
  await privatePath(root, true);
  const sign = (payload: Proof) => createHmac('sha256', secret).update(canonical(payload)).digest('hex');
  const names = async () =>
    (await readdir(root))
      .filter((f) => name.test(f))
      .sort((a, b) => b.slice(65, 78).localeCompare(a.slice(65, 78)));
  return {
    async lookup(input: Inputs) {
      const key = fingerprint(input);
      const files = await names();
      const match = files.find((f) => f.startsWith(key + '-'));
      if (!match) return { verdict: 'miss' as const, reason: files.length ? 'inputs-changed' : 'empty' };
      try {
        const file = await safePath(root, match);
        await privatePath(file);
        const parsed = signed.parse(JSON.parse(await readFile(file, 'utf8')));
        const p = parsed.proof;
        if (
          p.key !== key ||
          p.key !== fingerprint(p.input) ||
          canonical(p.input) !== canonical(input) ||
          sign(p) !== parsed.signature ||
          match !== p.key + '-' + p.issuedAt + '-' + p.id + '.json'
        )
          throw Error('Receipt authentication failed');
        if (p.expiresAt - p.issuedAt !== AGE || p.issuedAt > Date.now() || p.expiresAt <= Date.now())
          return { verdict: 'incompatible' as const, reason: 'expired' };
        return { verdict: 'hit' as const, reason: 'exact-inputs', receipt: p };
      } catch {
        return { verdict: 'invalid' as const, reason: 'untrusted-receipt' };
      }
    },
    async publish(input: Inputs, route: Purpose, verify: () => Promise<void>) {
      const issuedAt = Date.now();
      const p = proof.parse({
        version: 1,
        id: randomUUID(),
        input,
        key: fingerprint(input),
        status: 'passed',
        output: 'Validation successful.',
        provenance: route,
        issuedAt,
        expiresAt: issuedAt + AGE,
      });
      const target = await safePath(root, p.key + '-' + p.issuedAt + '-' + p.id + '.json');
      await atomicWrite(target, JSON.stringify({ proof: p, signature: sign(p) }), verify);
      // Private, immutable individual entries. Only this cache's own file names are pruned.
      const all = await names();
      for (const [index, f] of all.entries()) {
        if (index < MAX && Number(f.slice(65, 78)) + AGE > Date.now()) continue;
        try {
          const file = await safePath(root, f);
          await privatePath(file);
          await unlink(file);
        } catch {
          /* A concurrent prune or inaccessible record cannot authorize reuse. */
        }
      }
      return p;
    },
  };
}
async function inputs(
  ctx: ProjectContext,
  oracle: Compiler,
  source: string,
  kind: Scope,
  signal?: AbortSignal,
) {
  cancel(signal);
  assertReadable(ctx.root);
  const installation =
    typeof oracle.validationInstallation === 'function' ? await oracle.validationInstallation() : undefined;
  if (!installation || !process.getuid) return;
  const files = await inventory(source);
  if (!files['.apex/apexlang.json'] || !files['application.apx']) return;
  const meta = await readFile(await safePath(source, '.apex/apexlang.json'));
  if (hash(meta) !== files['.apex/apexlang.json'])
    throw new Fault('SOURCE_DRIFT', 'Metadata drift during lookup.', 5);
  const mmd = JSON.parse(meta.toString('utf8')) as { mmdVersion?: string };
  const profile = Object.keys(composerProfiles).find((id) => composerProfiles[id]!.mmd === mmd.mmdVersion);
  if (
    !profile ||
    (ctx.config.toolchain.profile && !mmd.mmdVersion!.startsWith(ctx.config.toolchain.profile + '.'))
  )
    return;
  const lock = await readFile(await safePath(ctx.root, ctx.config.toolchain.lockFile));
  const compiler = await oracle.requireCapability('validate', signal);
  const build = /\bBuild:? (\d+(?:\.\d+)+)\b/u.exec(compiler.version)?.[1];
  if (build !== composerProfiles[profile]!.sqlcl) return;
  const record = (JSON.parse(lock.toString('utf8')) as { artifacts?: { id: string; version: string }[] })
    .artifacts;
  if (
    !record?.some((a) => a.id === 'sqlcl' && a.version === build) ||
    record.some((a) => a.id === 'sqlcl' && a.version !== build)
  )
    return;
  const projectConfig = fingerprint(ctx.config);
  if (projectConfig !== fingerprint((await loadProject(ctx.root)).config))
    throw new Fault('SOURCE_DRIFT', 'Project configuration changed.', 5);
  const input = inputSchema.parse({
    version: 1,
    scope: kind,
    partition: fingerprint({
      owner: process.getuid(),
      machine: hostname(),
      home: managedHome(),
      project: kind === 'project' ? ctx.root : ctx.config.projectId,
    }),
    projectConfig,
    lock: hash(lock),
    effective: fingerprint(files),
    metadata: hash(meta),
    mmd: mmd.mmdVersion,
    compiler,
    profile,
    installation,
    options: 'offline/full-apexlang/own-metadata/cli/v1',
  });
  return { input, mmd };
}
function reference(p: Proof, reused: boolean) {
  return receiptReference.parse({
    version: 1,
    scope: p.input.scope,
    key: p.key,
    digest: fingerprint(p),
    sourceDigest: p.input.effective,
    installation: p.input.installation,
    validationReused: reused,
  });
}
export async function assertValidationInstallation(
  oracle: Compiler,
  ref: z.infer<typeof receiptReference> | undefined,
  expected: string,
) {
  if (!ref) return;
  const current = await oracle.validationInstallation().catch(() => undefined);
  if (ref.sourceDigest !== expected || !current || ref.installation !== current)
    throw new Fault(
      'SOURCE_DRIFT',
      'The proven effective source or installed compiler changed. Validate and plan again.',
      5,
    );
}
/** Only the offline, warning-free validation marker is reusable. Native import and live checks never enter this path. */
export async function validateEffective(
  ctx: ProjectContext,
  oracle: Compiler,
  source: string,
  route: Purpose,
  signal?: AbortSignal,
  expected?: string,
  guard?: () => Promise<void>,
): Promise<Validation> {
  const kind = reuseScope();
  if (!kind) return oracle.validate(source, signal);
  const start = performance.now(),
    span = openSpan('validationLookup', { scope: kind, route });
  let identity: Awaited<ReturnType<typeof inputs>>, cache: Awaited<ReturnType<typeof store>> | undefined;
  let verdict: Verdict = 'incompatible',
    reason = 'unknown-identity',
    receipt: Proof | undefined;
  try {
    identity = await inputs(ctx, oracle, source, kind, signal);
    if (identity) {
      if (expected && expected !== identity.input.effective)
        throw new Fault('SOURCE_DRIFT', 'Requested effective inventory has changed.', 5);
      cache = await store(ctx, kind);
      const found = await cache.lookup(identity.input);
      verdict = found.verdict;
      reason = found.reason;
      if ('receipt' in found) receipt = found.receipt;
    }
  } catch (error) {
    if (
      signal?.aborted ||
      (error instanceof Fault &&
        ['SOURCE_DRIFT', 'CANCELLED', 'LOCKED', 'RECOVERY_REQUIRED'].includes(error.code))
    ) {
      span.fail(error);
      cancel(signal);
      throw error;
    }
    cache = undefined;
    reason = 'storage-or-identity-unavailable';
  }
  const verify = async () => {
    cancel(signal);
    await guard?.();
    const current = await inputs(ctx, oracle, source, kind, signal);
    if (!identity || !current || canonical(current.input) !== canonical(identity.input))
      throw new Fault('SOURCE_DRIFT', 'Validation inputs changed during verification.', 5);
    cancel(signal);
  };
  if (receipt && identity) {
    try {
      await verify();
    } catch (error) {
      span.fail(error);
      throw error;
    }
    const lookupMs = performance.now() - start;
    span.end({ validationReused: true, compilerCalls: 0, lookupMs });
    return {
      status: 'passed',
      sourceDigest: identity.input.effective,
      compiler: identity.input.compiler,
      mmd: identity.mmd,
      output: receipt.output,
      validationReceipt: {
        scope: kind,
        verdict: 'hit',
        reason,
        validationReused: true,
        lookupMs,
        compilerCalls: 0,
        compilerMs: 0,
        totalMs: performance.now() - start,
        reference: reference(receipt, true),
      },
    };
  }
  const lookupMs = performance.now() - start;
  span.end({ validationReused: false, compilerCalls: 1, reason, lookupMs });
  cancel(signal);
  const began = performance.now();
  const validated = await oracle.validate(source, signal);
  const compilerMs = performance.now() - began;
  cancel(signal);
  if (expected && validated.sourceDigest !== expected)
    throw new Fault('SOURCE_DRIFT', 'The validated tree differs from the intended input.', 5);
  let ref: z.infer<typeof receiptReference> | undefined;
  if (
    cache &&
    identity &&
    validated.status === 'passed' &&
    validated.output === 'Validation successful.' &&
    validated.sourceDigest === identity.input.effective &&
    canonical(identity.input.compiler) === canonical(validated.compiler) &&
    canonical(identity.mmd) === canonical(validated.mmd)
  ) {
    try {
      ref = reference(await cache.publish(identity.input, route, verify), false);
    } catch (error) {
      cancel(signal);
      if (error instanceof Fault) throw error;
      reason = 'receipt-not-published';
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
      ...(ref ? { reference: ref } : {}),
    },
  };
}
