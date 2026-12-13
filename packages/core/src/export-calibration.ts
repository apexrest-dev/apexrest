import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { environment, targetDigest, type ProjectContext } from './config.ts';
import { resolveConnection } from './connections.ts';
import {
  exportProfileSchema,
  extractSelected,
  profileFile,
  PROFILE_MAX_AGE_DAYS,
  chooseObservation,
} from './export-strategy.ts';
import { canonical, hash, inventory, writeJson, withLock } from './fs.ts';
import type { OracleAdapter } from './oracle.ts';
import { Fault } from './result.ts';
import { syncPath } from './sync.ts';
import { sqlclTimings, withSqlclTimings } from './sqlcl-timings.ts';
import { withConnectedReads } from './sqlcl-read-scope.ts';
import { median, exportCohort } from './export-observations.ts';
import { scopedExportFile } from './partial-import.ts';

interface Calibration {
  env: string;
  pages: string[];
  attempts: number;
  timeoutSeconds: number;
}
interface Sample {
  strategy: 'page' | 'full';
  phase: 'warmup' | 'sample';
  page: number | null;
  durationMs: number;
  reused: boolean | null;
  spawnMs: number | null;
  connectMs: number | null;
  transport: string;
  outcome: string;
  files?: number;
  digest?: string;
}

/** Explicit, direct, read-only measurement. A failed series only publishes a private diagnostic. */
export async function calibrateExports(
  ctx: ProjectContext,
  input: Calibration,
  oracle: OracleAdapter,
  outer?: AbortSignal,
  clock: () => number = () => performance.now(),
) {
  const env = environment(ctx, input.env),
    digest = targetDigest(env);
  const pages = input.pages.map(Number);
  const minimum = 2 + 2 * Math.max(3, pages.length);
  if (
    !pages.length ||
    pages.length > 5 ||
    new Set(pages).size !== pages.length ||
    input.pages.some((p) => !/^[1-9]\d{0,4}$/u.test(p)) ||
    !Number.isInteger(input.attempts) ||
    input.attempts < minimum ||
    input.attempts > 24 ||
    !Number.isInteger(input.timeoutSeconds) ||
    input.timeoutSeconds < 1 ||
    input.timeoutSeconds > 900
  )
    throw new Fault(
      'INVALID_INPUT',
      'Use 1 to 5 distinct positive page IDs, ' +
        minimum +
        ' to 24 export attempts and a timeout of 1 to 900 seconds.',
      2,
    );
  const settings = await oracle.settings();
  if (settings.mode !== 'cli' || (settings.databaseTransport ?? 'direct') !== 'direct')
    throw new Fault(
      'CALIBRATION_TRANSPORT_UNSUPPORTED',
      'Export calibration requires the direct SQLcl CLI transport.',
      3,
      'blocked',
    );
  const connection = await resolveConnection(env.readConnectionRef);
  const relative = profileFile(digest),
    file = await syncPath(ctx, relative);
  const reportPath = relative.replace(/\.json$/u, '.' + randomUUID() + '.calibration.json');
  const reportFile = await syncPath(ctx, reportPath);
  const samples: Sample[] = [];
  const timeout = AbortSignal.timeout(input.timeoutSeconds * 1000);
  const signal = outer ? AbortSignal.any([outer, timeout]) : timeout;
  const cancelled = () => {
    if (signal.aborted)
      throw new Fault(
        timeout.aborted ? 'CALIBRATION_TIMEOUT' : 'CANCELLED',
        'Export measurement stopped before publishing a profile.',
        6,
        'cancelled',
      );
  };
  const files = pages.map((id) => 'pages/p' + String(id).padStart(5, '0') + '.apx');
  const source = await syncPath(ctx, ctx.config.application.sourceDir);
  const started = clock();
  const details: Record<string, unknown> = {
    schemaVersion: 1,
    targetDigest: digest,
    applicationId: env.applicationId,
    transport: 'direct-cli',
    host: exportCohort(),
    pages,
    budget: input.attempts,
    timeoutSeconds: input.timeoutSeconds,
    samples,
  };
  const report = async (status: string) =>
    writeJson(reportFile, { ...details, status, attempts: samples.length, wallMs: clock() - started });
  return withLock(file + '.lock', () =>
    withSqlclTimings(() =>
      withConnectedReads(async () => {
        try {
          cancelled();
          const before = await oracle.versionedTarget(env, connection, signal);
          if (!before.target.application)
            throw new Fault('CALIBRATION_TARGET_MISSING', 'An existing mapped application is required.', 5);
          const metadata = await oracle.applicationMetadata(env, connection, signal);
          const capabilities = await oracle.partialImportCapabilities(source, before.versions, signal);
          const compiler = await oracle.requireCapability('export', signal);
          if (!capabilities.supported || capabilities.compilerVersion !== compiler.version)
            throw new Fault(
              'CALIBRATION_CAPABILITY_UNSUPPORTED',
              'A qualified direct APEXlang page export and matching compiler are required.',
              3,
              'blocked',
            );
          Object.assign(details, {
            startupMs: clock() - started,
            compilerVersion: compiler.version,
            apexVersion: before.versions.apexVersion,
            databaseVersion: before.versions.databaseVersion,
          });
          let fullDigest: string | undefined;
          const known: Record<string, string> = {};
          const measure = async (strategy: 'page' | 'full', index: number, phase: Sample['phase']) => {
            cancelled();
            const page = pages[index % pages.length]!,
              selected = files[index % files.length]!;
            const cursor = sqlclTimings().length,
              t0 = clock();
            const sample: Sample = {
              strategy,
              phase,
              page: strategy === 'page' ? page : null,
              durationMs: 0,
              transport: 'direct-cli',
              spawnMs: null,
              connectMs: null,
              reused: null,
              outcome: 'incomplete',
            };
            samples.push(sample);
            let stage: string | undefined;
            try {
              const artifact =
                strategy === 'full'
                  ? await oracle.exportApplication(env, connection, 'APEXLANG', signal)
                  : await oracle.exportSelection(
                      env,
                      connection,
                      [selected],
                      source,
                      known,
                      'selected',
                      signal,
                    );
              stage = artifact.stage;
              sample.durationMs = clock() - t0;
              cancelled();
              const actual = await inventory(artifact.directory);
              if (
                artifact.compiler.version !== compiler.version ||
                hash(canonical(actual)) !== artifact.digest ||
                canonical(actual) !== canonical(artifact.files)
              )
                throw new Fault(
                  'CALIBRATION_ARTIFACT_INVALID',
                  'Compiler identity or exported artifact checksum changed.',
                  5,
                );
              sample.files = Object.keys(actual).length;
              sample.digest = artifact.digest;
              if (strategy === 'full') {
                if (
                  !actual['application.apx'] ||
                  !actual['.apex/apexlang.json'] ||
                  (fullDigest && fullDigest !== artifact.digest)
                )
                  throw new Fault(
                    'CALIBRATION_APPLICATION_DRIFT',
                    'Full export is incomplete or changed during measurement.',
                    5,
                  );
                const mapping = extractSelected(actual, files);
                for (const name of files) {
                  const entry = mapping[name];
                  if (!entry || !actual[entry])
                    throw new Fault(
                      'CALIBRATION_PAGE_MISSING',
                      'A representative page is absent from the full export.',
                      5,
                    );
                  known[name] = actual[entry]!;
                }
                fullDigest = artifact.digest;
                details.applicationFiles = sample.files;
                details.applicationPages = Object.keys(actual).filter(scopedExportFile).length;
              } else if (sample.files !== 1 || !known[selected] || actual[selected] !== known[selected])
                throw new Fault(
                  'CALIBRATION_PAGE_DRIFT',
                  'Page identity or content differs from the full export.',
                  5,
                );
              sample.outcome = 'verified';
            } catch (error) {
              sample.outcome = signal.aborted
                ? 'cancelled'
                : error instanceof Fault
                  ? error.code
                  : 'export-failed';
              throw error;
            } finally {
              if (!sample.durationMs) sample.durationMs = clock() - t0;
              const timing = sqlclTimings()
                .slice(cursor)
                .find((r) => r.label === 'export');
              if (timing)
                Object.assign(sample, {
                  reused: timing.reused,
                  spawnMs: timing.spawnMs,
                  connectMs: timing.connectMs,
                  transport: timing.transport,
                });
              if (stage) await oracle.discardStage(stage);
            }
          };
          await measure('full', 0, 'warmup');
          await measure('page', 0, 'warmup');
          const durations = (kind: Sample['strategy']) =>
            samples
              .filter((s) => s.phase === 'sample' && s.strategy === kind && s.outcome === 'verified')
              .map((s) => s.durationMs);
          const stable = (kind: Sample['strategy']) => {
            const values = durations(kind),
              center = median(values);
            return center > 0 && median(values.map((v) => Math.abs(v - center))) / center <= 0.2;
          };
          for (let i = 0; samples.length + 2 <= input.attempts; i++) {
            await measure(i % 2 ? 'full' : 'page', i, 'sample');
            await measure(i % 2 ? 'page' : 'full', i, 'sample');
            if (samples.length >= minimum && stable('full') && stable('page')) break;
          }
          const after = await oracle.versionedTarget(env, connection, signal);
          const fresh = await oracle.applicationMetadata(env, connection, signal);
          if (canonical(before) !== canonical(after) || canonical(metadata) !== canonical(fresh))
            throw new Fault(
              'CALIBRATION_APPLICATION_DRIFT',
              'Target, application or version changed during measurement.',
              5,
            );
          const context = new Set(
            samples.filter((s) => s.phase === 'sample').map((s) => s.transport + ':' + String(s.reused)),
          );
          if (context.size !== 1 || !stable('page') || !stable('full'))
            throw new Fault(
              'CALIBRATION_INCONCLUSIVE',
              'Insufficient stable samples of the same transport and reuse mode. Previous profile retained.',
              5,
            );
          cancelled();
          const measuredAt = new Date().toISOString();
          const profile = exportProfileSchema.parse({
            schemaVersion: 1,
            targetDigest: digest,
            applicationId: env.applicationId,
            apexVersion: before.versions.apexVersion,
            compilerVersion: compiler.version,
            pageExportMs: median(durations('page')),
            fullExportMs: median(durations('full')),
            measuredAt,
            source: path.basename(reportPath),
          });
          const crossoverPages = Math.floor(profile.fullExportMs / profile.pageExportMs) + 1;
          const decision = chooseObservation({
            files,
            ...profile,
            profile: { status: 'found', relative, profile },
          });
          if (decision.provenance.kind !== 'profile')
            throw new Fault('CALIBRATION_INCONCLUSIVE', 'The current selector refused this measurement.', 5);
          Object.assign(details, { profile, crossoverPages, decision });
          await report('complete');
          cancelled();
          await writeJson(file, profile);
          return {
            profile,
            profileFile: relative,
            reportPath,
            samples,
            attempts: samples.length,
            crossoverPages,
            decision,
            expiresInDays: PROFILE_MAX_AGE_DAYS,
            scope:
              'Medians for the measured application, pages, compiler and transport. Missing, stale or incompatible profiles use per-page observation. Reviewed plans keep their strategy.',
          };
        } catch (error) {
          const fault = signal.aborted
            ? new Fault(
                timeout.aborted ? 'CALIBRATION_TIMEOUT' : 'CANCELLED',
                'Stopped export calibration. Previous profile retained.',
                6,
                'cancelled',
              )
            : error instanceof Fault
              ? error
              : new Fault('CALIBRATION_FAILED', 'Calibration could not verify a complete export series.', 5);
          await report(fault.code);
          fault.details = { reportPath, attempts: samples.length };
          throw fault;
        }
      }),
    ),
  );
}
