import path from 'node:path';
import { cp, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { z } from 'zod';
import { type ProjectContext } from './config.ts';
import { type OracleAdapter } from './oracle.ts';
import { type TextEdit, applyEdits, ApexLangDocument } from './edit/apexlang-edit.ts';
import { planRepairEdit, ruleId, compilerBinding, type Binding } from './compiler-rules.ts';
import { type Report, bindCompiler, loadReport, makeReport, storeReport } from './compiler-report.ts';
import { authorSnapshot } from './change-set.ts';
import { safePath } from './composer/formats.ts';
import { sha, freezeWrites, planWrites, type AuthorPlan } from './source-journal.ts';
import { Fault } from './result.ts';
import { revisionOf } from './revision.ts';
import { atomicWrite, canonical, hash, inventory, withoutPreviewState } from './fs.ts';
import { assertReadable } from './source-lease.ts';

export const repairRequest = z.strictObject({
  version: z.literal(1),
  kind: z.literal('repair'),
  profile: z.string(),
  sourceRevision: sha,
  allow: z.array(ruleId).min(1).max(3),
  values: z.record(sha, z.string().min(1).max(80)).default({}),
  report: z.strictObject({ id: z.uuid(), digest: sha }).optional(),
  passes: z.number().int().min(1).max(4).default(2),
  timeoutMs: z.number().int().min(1).max(600000).default(120000),
});
type Request = z.infer<typeof repairRequest>;
export type RepairCompiler = Pick<OracleAdapter, 'compilerInstallation' | 'requireCapability' | 'validate'>;
type Inventory = Record<string, string>;
export async function identify(
  ctx: ProjectContext,
  profile: string,
  source: Inventory,
  oracle: RepairCompiler,
  signal?: AbortSignal,
) {
  const installation = await oracle.compilerInstallation(),
    compiler = await oracle.requireCapability('validate', signal);
  return bindCompiler(ctx, profile, {
    installation,
    compiler: compiler.version,
    helpHash: compiler.helpHash,
    sourceRevision: revisionOf(source),
    metadataDigest: source['.apex/apexlang.json'],
  });
}
export async function assertRepairProof(
  ctx: ProjectContext,
  plan: AuthorPlan,
  oracle: RepairCompiler,
  signal?: AbortSignal,
) {
  if (plan.kind !== 'repair') return;
  const binding = compilerBinding.parse(plan.details.validated),
    projected = { ...plan.source },
    prefix = ctx.config.application.sourceDir + '/';
  for (const record of plan.records) {
    if (!record.path.startsWith(prefix) || !record.after || !record.path.endsWith('.apx'))
      throw new Fault('REPAIR_PROOF_INVALID', 'Expected only validated application files.', 5);
    projected[record.path.slice(prefix.length)] = record.after;
  }
  const current = await identify(ctx, plan.profile, projected, oracle, signal);
  if (canonical(current) !== canonical(binding))
    throw new Fault('REPAIR_PROOF_INVALID', 'Compiler, source or proof changed.', 5);
}
export function batchChanges(source: string, edits: TextEdit[]) {
  const sorted = [...edits].sort((a, b) => a.start - b.start || a.end - b.end);
  if (
    sorted.some(
      (edit, i) => i > 0 && (sorted[i - 1]!.end > edit.start || sorted[i - 1]!.start === edit.start),
    )
  )
    throw new Fault('REPAIR_OVERLAP', 'Multiple repairs target the same range.', 5);
  return applyEdits(source, sorted);
}
function reportDigest(report: Report) {
  return hash(
    canonical(
      report.diagnostics
        .map(({ original: o }) => [o.file, o.type, o.line, o.column, o.message])
        .sort((a, b) => canonical(a).localeCompare(canonical(b))),
    ),
  );
}
type Applied = { file: string; diagnostic: string; rule: string; ranges: { start: number; end: number }[] };
export async function propose(stage: string, source: Inventory, request: Request, report: Report) {
  const pending = new Map<string, { doc: ApexLangDocument; edits: TextEdit[] }>(),
    changes: Applied[] = [];
  const seen = new Set<string>();
  for (const d of report.diagnostics) {
    const file = d.file;
    if (!file || !d.component || seen.has(d.id) || !Object.hasOwn(source, file)) continue;
    seen.add(d.id);
    const value = request.values[d.id];
    if (!d.suggestedEdits.length && !value) continue;
    if (!pending.has(file)) {
      const text = await readFile(await safePath(stage, file), 'utf8');
      if (hash(text) !== source[file]) throw new Fault('SOURCE_DRIFT', 'Repair file changed.', 5);
      pending.set(file, { doc: new ApexLangDocument(text), edits: [] });
    }
    const entry = pending.get(file)!;
    const candidate = await planRepairEdit(report.binding, d, entry.doc, value);
    if (candidate.status === 'stale') throw new Fault('REPAIR_REPORT_STALE', candidate.reason, 5);
    if (
      !('suggestion' in candidate) ||
      !candidate.suggestion ||
      !request.allow.includes(candidate.suggestion.rule)
    )
      continue;
    entry.edits.push(...candidate.edits);
    changes.push({
      file,
      diagnostic: d.id,
      rule: candidate.suggestion.rule,
      ranges: candidate.suggestion.ranges,
    });
  }
  const files: Record<string, string> = {};
  for (const [file, { doc, edits }] of pending) {
    if (!edits.length) continue;
    const next = batchChanges(doc.source, edits);
    new ApexLangDocument(next);
    if (next !== doc.source) files[file] = next;
  }
  return { changes, files };
}
/** A validation pass owns its private copy. Only a proven final revision can produce a commit plan. */
export async function repair(
  ctx: ProjectContext,
  input: Request,
  oracle: RepairCompiler,
  external?: AbortSignal,
) {
  const started = performance.now(),
    timeout = AbortSignal.timeout(input.timeoutMs),
    signal = external ? AbortSignal.any([external, timeout]) : timeout;
  const snapshot = await authorSnapshot(ctx);
  if (snapshot.profile !== input.profile || snapshot.sourceRevision !== input.sourceRevision)
    throw new Fault('REPAIR_REPORT_STALE', 'Start from the current profile and source snapshot.', 5);
  const active = await safePath(ctx.root, ctx.config.application.sourceDir),
    expected = { ...snapshot.source },
    base = await safePath(ctx.root, '.apexrest/authoring/stage');
  const check = () => {
    if (signal.aborted || performance.now() - started >= input.timeoutMs)
      throw new Fault(external?.aborted ? 'CANCELLED' : 'REPAIR_TIMEOUT', 'Repair stopped before commit.', 6);
  };
  const confirm = async (directory: string, files: Inventory) => {
    assertReadable(ctx.root);
    if (revisionOf(await inventory(directory)) !== revisionOf(files))
      throw new Fault('SOURCE_DRIFT', 'Source changed during repair.', 5);
  };
  const checks: string[] = [],
    history = new Set<string>(),
    revisions = new Set([snapshot.sourceRevision]);
  let compilerCalls = 0,
    compilerMs = 0,
    pass = 0,
    report: Report | undefined,
    reused = false;
  const applied: Applied[] = [],
    writes: Record<string, string> = {},
    diff = new Map<string, { file: string; removed: string; added: string }>();
  const finish = async (status: string, extra: Record<string, unknown> = {}) => {
    const unresolved = report?.diagnostics ?? [];
    return {
      kind: 'repair',
      status,
      sourceRevision: input.sourceRevision,
      profile: input.profile,
      passes: pass,
      compilerCalls,
      reportReused: reused,
      timings: { compilerMs, elapsedMs: performance.now() - started },
      verifiedInputs: checks,
      applied,
      remainingCount: unresolved.length,
      remaining: unresolved.slice(0, 20),
      remainingTruncated: unresolved.length > 20,
      ...(report ? await storeReport(ctx, report) : {}),
      diff: [...diff.values()],
      ...extra,
    };
  };
  await mkdir(base, { recursive: true, mode: 0o700 });
  const owned = await mkdtemp(path.join(base, 'repair-')),
    stage = path.join(owned, 'application');
  try {
    check();
    const binding = await identify(ctx, input.profile, expected, oracle, signal);
    check();
    await cp(active, stage, { recursive: true, filter: withoutPreviewState(active) });
    await confirm(stage, expected);
    await confirm(active, snapshot.source);
    if (input.report) {
      report = await loadReport(ctx, input.report.id, input.report.digest, binding);
      reused = true;
    }
    for (;;) {
      check();
      const current: Binding = { ...binding, sourceRevision: revisionOf(expected) };
      if (!report) {
        await confirm(stage, expected);
        await confirm(active, snapshot.source);
        check();
        const start = performance.now();
        compilerCalls++;
        try {
          const result = await oracle.validate(stage, signal);
          if (
            result.status !== 'passed' ||
            result.sourceDigest !== current.sourceRevision ||
            result.compiler.version !== current.compiler ||
            result.compiler.helpHash !== current.helpHash
          )
            throw new Fault(
              'REPAIR_PROOF_INVALID',
              'Validation did not confirm the requested source and compiler.',
              5,
            );
        } catch (error) {
          if (signal.aborted) check();
          if (
            !(error instanceof Fault) ||
            !['VALIDATION_FAILED', 'VALIDATION_UNCONFIRMED', 'ORACLE_COMMAND_FAILED'].includes(error.code)
          )
            throw error;
          report = await makeReport(
            stage,
            expected,
            current,
            error.details?.diagnostics ?? [],
            String(error.details?.output ?? error.message),
          );
        } finally {
          compilerMs += performance.now() - start;
        }
        check();
        await confirm(stage, expected);
        await confirm(active, snapshot.source);
        if ((await oracle.compilerInstallation()) !== binding.installation)
          throw new Fault('SOURCE_DRIFT', 'Compiler changed during repair.', 5);
        checks.push(current.sourceRevision);
        if (!report) {
          if (!applied.length) return await finish('already-valid');
          const plan = await planWrites(ctx, {
            kind: 'repair',
            profile: input.profile,
            source: snapshot.source,
            readSet: snapshot.readSet,
            writes,
            details: { validated: current, applied, compilerCalls, passes: pass },
          });
          check();
          const frozen = await freezeWrites(ctx, plan);
          if (frozen.plannedRevision !== current.sourceRevision)
            throw new Fault(
              'REPAIR_PROOF_INVALID',
              'The planned diff differs from the compiled revision.',
              5,
            );
          check();
          return await finish('ready-to-apply', frozen);
        }
      }
      if (history.has(reportDigest(report))) return await finish('repeated-diagnostics');
      history.add(reportDigest(report));
      if (pass >= input.passes) return await finish('pass-limit');
      const proposed = await propose(stage, expected, input, report);
      if (!Object.keys(proposed.files).length) return await finish('no-applicable-rules');
      const next = {
        ...expected,
        ...Object.fromEntries(Object.entries(proposed.files).map(([f, text]) => [f, hash(text)])),
      };
      if (revisions.has(revisionOf(next))) return await finish('repeated-revision');
      revisions.add(revisionOf(next));
      check();
      for (const [file, added] of Object.entries(proposed.files)) {
        const target = await safePath(stage, file),
          before = await readFile(target, 'utf8');
        if (hash(before) !== expected[file]) throw new Fault('SOURCE_DRIFT', 'Repair preimage changed.', 5);
        await atomicWrite(target, added);
        const key = ctx.config.application.sourceDir + '/' + file;
        diff.set(key, { file: key, removed: diff.get(key)?.removed ?? before, added });
        writes[key] = added;
      }
      applied.push(...proposed.changes);
      Object.assign(expected, next);
      pass++;
      report = undefined;
    }
  } catch (error) {
    if (external?.aborted || (error instanceof Fault && error.code === 'CANCELLED' && !timeout.aborted))
      return await finish('cancelled');
    if (timeout.aborted || (error instanceof Fault && error.code === 'REPAIR_TIMEOUT'))
      return await finish('timeout');
    if (error instanceof Fault && error.code === 'REPAIR_OVERLAP') return await finish('overlap');
    throw error;
  } finally {
    await rm(owned, { recursive: true, force: true });
  }
}
