import { z } from 'zod';
import { readFile } from 'node:fs/promises';
import { type ProjectContext, relativePath } from './config.ts';
import { ArtifactService } from './artifacts.ts';
import { safePath } from './composer/formats.ts';
import { composerProfiles } from './composer/profiles.ts';
import { canonical, hash, inventory } from './fs.ts';
import { type StructuredDiagnostic, Fault, sanitized, DIAGNOSTIC_LIMIT } from './result.ts';
import { ApexLangDocument } from './edit/apexlang-edit.ts';
import {
  compilerBinding,
  diagnosticSchema,
  inspectDiagnostic,
  pinned,
  type Binding,
  type DiagnosticFact,
} from './compiler-rules.ts';
import { authorSnapshot } from './change-set.ts';
import { revisionOf } from './revision.ts';

export const reportSchema = z.strictObject({
  version: z.literal(1),
  kind: z.literal('compiler-report'),
  binding: compilerBinding,
  format: z.enum(['sqlcl', 'unknown']),
  diagnostics: z.array(diagnosticSchema),
  output: z.string(),
});
export type Report = z.infer<typeof reportSchema>;
export function bindCompiler(ctx: ProjectContext, profile: string, compiled: unknown) {
  const parsed = compilerBinding.safeParse({
    ...(compiled as object),
    project: ctx.config.projectId,
    directory: ctx.config.application.sourceDir,
    profile,
    mmd: composerProfiles[profile]?.mmd,
  });
  if (!parsed.success || !pinned(parsed.data))
    throw new Fault(
      'REPAIR_PROFILE_MISMATCH',
      'A matching pinned compiler installation, metadata and source revision are required.',
      5,
    );
  return parsed.data;
}
export async function makeReport(
  root: string,
  source: Record<string, string>,
  binding: Binding,
  entries: StructuredDiagnostic[],
  output: string,
) {
  if (
    revisionOf(source) !== binding.sourceRevision ||
    source['.apex/apexlang.json'] !== binding.metadataDigest
  )
    throw new Fault('SOURCE_DRIFT', 'Compilation used other inputs.', 5);
  const cache = new Map<string, ApexLangDocument | undefined>(),
    diagnostics: DiagnosticFact[] = [];
  for (const original of entries.length
    ? entries
    : [{ message: output.slice(0, 4000) || 'Unknown compiler failure.' }]) {
    const f = original.file;
    let doc: ApexLangDocument | undefined;
    if (f && relativePath.safeParse(f).success && f.endsWith('.apx') && Object.hasOwn(source, f)) {
      if (!cache.has(f)) {
        const bytes = await readFile(await safePath(root, f));
        if (hash(bytes) !== source[f]) throw new Fault('SOURCE_DRIFT', 'Reported source changed.', 5);
        try {
          cache.set(
            f,
            new ApexLangDocument(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)),
          );
        } catch {
          cache.set(f, undefined);
        }
      }
      doc = cache.get(f);
    }
    const { fact } = await inspectDiagnostic(binding, original, doc);
    if (f && Object.hasOwn(source, f) && !doc) {
      fact.file = f;
      fact.fileDigest = source[f];
      fact.classification = 'ambiguous';
      fact.reason = 'Unsupported or ambiguous source structure.';
    }
    diagnostics.push(fact);
  }
  return reportSchema.parse({
    kind: 'compiler-report',
    version: 1,
    binding,
    format: entries.some((e) => e.type || e.code) ? 'sqlcl' : 'unknown',
    diagnostics,
    output,
  });
}
const fingerprint = (v: unknown) => hash(canonical(v));
export async function storeReport(ctx: ProjectContext, report: Report) {
  const saved = sanitized(report) as Report;
  const artifact = await new ArtifactService(ctx).saveJson(saved, 'compiler-report');
  return {
    compilerReport: artifact,
    reportDigest: fingerprint(saved),
    diagnosticCount: report.diagnostics.length,
    diagnosticsTruncated: report.diagnostics.length > DIAGNOSTIC_LIMIT,
    compilerFormat: report.format,
    repairable: report.diagnostics.filter((d) => d.suggestedEdits.length > 0).length,
    reportRead: 'artifacts read --id ' + artifact,
  };
}
export async function loadReport(ctx: ProjectContext, id: string, digest: string, binding: Binding) {
  const report = reportSchema.parse(await new ArtifactService(ctx).loadVerifiedJson(id, 'compiler-report'));
  if (
    fingerprint(report) !== digest ||
    canonical(report.binding) !== canonical(binding) ||
    report.diagnostics.some((d) => canonical(d.binding) !== canonical(binding))
  )
    throw new Fault('REPAIR_REPORT_STALE', 'Compiler report, project, source or toolchain changed.', 5);
  return report;
}
export async function annotateCompilerFault(ctx: ProjectContext, error: Fault) {
  const details = (error.details ??= {}),
    entries = details.diagnostics ?? [];
  const output = String(details.output ?? error.message);
  error.details = {
    ...details,
    output,
    compilerFormat: entries.some((e) => e.type || e.code) ? 'sqlcl' : 'unknown',
    diagnosticCount: entries.length,
    diagnosticsTruncated: entries.length > DIAGNOSTIC_LIMIT,
  };
  if (!details.compiledInputs) return;
  const snapshot = await authorSnapshot(ctx);
  const binding = bindCompiler(ctx, snapshot.profile, details.compiledInputs);
  const root = await safePath(ctx.root, binding.directory);
  const report = await makeReport(root, snapshot.source, binding, entries, output);
  if (revisionOf(await inventory(root)) !== binding.sourceRevision)
    throw new Fault('SOURCE_DRIFT', 'Report is stale.', 5);
  error.details = {
    ...error.details,
    ...(await storeReport(ctx, report)),
    diagnostics: entries.map((d, i) => ({ ...d, repair: report.diagnostics[i]! })),
  };
}
