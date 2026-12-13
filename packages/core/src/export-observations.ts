import { hostname } from 'node:os';
import { z } from 'zod';
import { type ProjectContext, environment, targetDigest } from './config.ts';
import { Fault } from './result.ts';
import { canonical, exists, hash, readJson, withLock, writeJson } from './fs.ts';
import { syncPath } from './sync.ts';
import { scopedExportFile } from './partial-import.ts';
import {
  profileFile,
  exportProfileSchema,
  readExportProfile,
  PROFILE_MAX_AGE_DAYS,
  type ExportProfile,
} from './export-strategy.ts';
import { sqlclTimings } from './sqlcl-timings.ts';

export const exportCohort = () =>
  hash(
    canonical({
      host: hostname(),
      platform: process.platform,
      arch: process.arch,
      node: process.versions.node.split('.')[0],
    }),
  );
export function median(raw: number[]) {
  const values = [...raw].sort((a, b) => a - b),
    mid = Math.floor(values.length / 2);
  return values.length ? (values.length % 2 ? values[mid]! : (values[mid - 1]! + values[mid]!) / 2) : 0;
}
const sampleSchema = z.strictObject({
  capturedAt: z.iso.datetime(),
  binding: z.string().length(64),
  host: z.string().length(64),
  operation: z.enum(['page', 'full', 'shared']),
  mode: z.enum(['warm', 'cold', 'unclassified']),
  transport: z.enum(['direct-cli', 'unsupported']),
  fileCount: z.number().int().positive(),
  durationMs: z.number().nonnegative(),
  verified: z.boolean(),
  status: z.enum(['ok', 'failed', 'cancelled', 'incomplete', 'truncated']),
});
export type ExportObservation = z.infer<typeof sampleSchema>;
const decisionSchema = z.strictObject({
  reason: z.string(),
  old: z.string(),
  current: z.string(),
  at: z.iso.datetime(),
});
const policy = z.strictObject({
  schemaVersion: z.literal(1),
  mode: z.enum(['off', 'observe', 'automatic']),
  samples: z.array(sampleSchema).max(96),
  decisions: z.array(decisionSchema).max(12),
  previous: exportProfileSchema.optional(),
  admission: z.string().length(64).optional(),
});
type Policy = z.infer<typeof policy>;
export const exportBinding = (
  p: Pick<ExportProfile, 'targetDigest' | 'applicationId' | 'apexVersion' | 'compilerVersion'>,
) =>
  hash(
    canonical({
      targetDigest: p.targetDigest,
      applicationId: String(p.applicationId),
      apexVersion: p.apexVersion,
      compilerVersion: p.compilerVersion,
    }),
  );
const day = 86_400_000;
const profileHash = (p: ExportProfile) => hash(canonical(p));
const isFresh = (time: string, now: number, days: number) =>
  now >= Date.parse(time) && now - Date.parse(time) <= days * day;
/** One immutable estimator. Never extrapolate a single strategy or combine incompatible transports. */
export function replayExportProfile(
  profile: ExportProfile,
  samples: ExportObservation[],
  now: number,
  host = exportCohort(),
) {
  const cohorts = [] as {
    mode: string;
    pageCount: number;
    fullCount: number;
    pageMs: number;
    fullMs: number;
    recommend: boolean;
    reason: string;
  }[];
  const unique = new Map(samples.map((s) => [canonical(s), s]));
  const applicable = [...unique.values()].filter(
    (s) =>
      s.binding === exportBinding(profile) &&
      s.host === host &&
      s.transport === 'direct-cli' &&
      s.status === 'ok' &&
      s.verified &&
      s.durationMs > 0 &&
      s.operation !== 'shared' &&
      (s.operation !== 'page' || s.fileCount === 1) &&
      isFresh(s.capturedAt, now, 7) &&
      Date.parse(s.capturedAt) > Date.parse(profile.measuredAt),
  );
  let candidate: ExportProfile | undefined;
  for (const mode of ['warm', 'cold'] as const) {
    const group = (operation: 'page' | 'full') =>
      applicable
        .filter((s) => s.mode === mode && s.operation === operation)
        .sort((a, b) => a.capturedAt.localeCompare(b.capturedAt) || canonical(a).localeCompare(canonical(b)))
        .slice(-9);
    const page = group('page'),
      full = group('full');
    const pageMs = median(page.map((s) => s.durationMs)),
      fullMs = median(full.map((s) => s.durationMs));
    const drift = (cost: number, old: number) => Math.abs(cost / old - 1) >= 0.3;
    const recommend =
      (page.length >= 3 && drift(pageMs, profile.pageExportMs)) ||
      (full.length >= 3 && drift(fullMs, profile.fullExportMs));
    const reason = recommend
      ? 'At least three comparable exports differ from the calibrated median by 30% or more.'
      : 'Insufficient comparable drift.';
    cohorts.push({ mode, pageCount: page.length, fullCount: full.length, pageMs, fullMs, recommend, reason });
    const crossover = (one: number, all: number) => Math.floor(all / one) + 1;
    const tight = (list: ExportObservation[], center: number) =>
      median(list.map((s) => Math.abs(s.durationMs - center))) / center <= 0.2;
    if (
      !candidate &&
      recommend &&
      page.length >= 5 &&
      full.length >= 5 &&
      tight(page, pageMs) &&
      tight(full, fullMs) &&
      crossover(pageMs, fullMs) !== crossover(profile.pageExportMs, profile.fullExportMs) &&
      isFresh(profile.measuredAt, now, PROFILE_MAX_AGE_DAYS)
    ) {
      // Freshness is limited by the older strategy, even if the other receives many new samples.
      const measuredAt = [page.at(-1)!.capturedAt, full.at(-1)!.capturedAt].sort()[0]!;
      candidate = exportProfileSchema.parse({
        ...profile,
        measuredAt,
        pageExportMs: pageMs,
        fullExportMs: fullMs,
        source: 'profile-replay-v1-' + mode + '-' + hash(canonical([page, full])).slice(0, 16),
      });
    }
  }
  return {
    attempts: samples.length,
    comparable: applicable.filter((s) => s.mode !== 'unclassified').length,
    cohorts,
    recommendation: cohorts.some((c) => c.recommend) ? 'recalibrate' : 'retain',
    candidate,
  };
}
const store = async (ctx: ProjectContext, digest: string) => {
  const file = await syncPath(ctx, profileFile(digest));
  const local = await syncPath(ctx, profileFile(digest) + '.observations');
  const read = async (): Promise<Policy> =>
    (await exists(local))
      ? policy.parse(await readJson(local))
      : { schemaVersion: 1, mode: 'off', samples: [], decisions: [] };
  return { file, local, read };
};
async function publish(
  file: string,
  local: string,
  state: Policy,
  previous: ExportProfile,
  profile: ExportProfile,
  reason: string,
) {
  const record = {
    at: new Date().toISOString(),
    reason,
    old: profileHash(previous),
    current: profileHash(profile),
  };
  // Keep the rollback data before replacing the active selector input. Faults never lose the old profile.
  await writeJson(local, { ...state, previous, decisions: [...state.decisions, record].slice(-12) });
  await writeJson(file, profile);
}
export async function exportProfilePolicy(
  ctx: ProjectContext,
  input: {
    env: string;
    action: 'status' | 'observe' | 'automatic' | 'disable' | 'rollback';
    admissionFile?: string | undefined;
  },
) {
  const digest = targetDigest(environment(ctx, input.env)),
    { file, local, read } = await store(ctx, digest);
  return withLock(file + '.lock', async () => {
    const state = await read(),
      found = await readExportProfile(ctx, digest);
    if (input.action === 'disable') {
      state.mode = 'off';
      await writeJson(local, state);
    }
    if (
      found.status !== 'found' ||
      found.profile.targetDigest !== digest ||
      String(found.profile.applicationId) !== String(environment(ctx, input.env).applicationId)
    ) {
      if (['disable', 'status'].includes(input.action))
        return { mode: state.mode, profile: found.status, attempts: state.samples.length };
      throw new Fault('EXPORT_PROFILE_REQUIRED', 'Calibrate this target first.', 5);
    }
    const current = found.profile;
    const replay = replayExportProfile(current, state.samples, Date.now());
    if (input.action === 'observe') {
      if (!input.admissionFile)
        throw new Fault(
          'EXPORT_DRIFT_EVIDENCE_REQUIRED',
          'Supply a project-local sample of verified normal export observations for the active profile.',
          2,
        );
      const proof = z
        .strictObject({ profileDigest: z.string().length(64), samples: z.array(sampleSchema).min(3).max(96) })
        .parse(await readJson(await syncPath(ctx, input.admissionFile)));
      if (
        proof.profileDigest !== profileHash(current) ||
        replayExportProfile(current, proof.samples, Date.now()).recommendation !== 'recalibrate'
      )
        throw new Fault(
          'EXPORT_DRIFT_EVIDENCE_REQUIRED',
          'Normal export observations do not establish drift for this profile.',
          5,
        );
      state.mode = 'observe';
      state.admission = hash(canonical(proof));
      state.samples = proof.samples;
      await writeJson(local, state);
    } else if (input.action === 'automatic') {
      if (!state.admission || !replay.candidate)
        throw new Fault(
          'EXPORT_REPLAY_INSUFFICIENT',
          'Both strategies need compatible fresh measurements and material crossover drift.',
          5,
        );
      state.mode = 'automatic';
      await publish(
        file,
        local,
        state,
        current,
        replay.candidate,
        'Replayed stable cost drift under the explicit automatic policy.',
      );
    } else if (input.action === 'rollback') {
      if (
        !state.previous ||
        state.decisions.at(-1)?.current !== profileHash(current) ||
        state.decisions.at(-1)?.old !== profileHash(state.previous) ||
        exportBinding(state.previous) !== exportBinding(current)
      )
        throw new Fault('EXPORT_ROLLBACK_UNAVAILABLE', 'No verified predecessor for this profile.', 5);
      state.mode = 'off';
      await publish(
        file,
        local,
        state,
        current,
        state.previous,
        'Operator reverted the last measured profile and disabled collection.',
      );
    }
    const updated = await read();
    const active = exportProfileSchema.parse(await readJson(file));
    return {
      mode: updated.mode,
      profile: active,
      profileDigest: profileHash(active),
      binding: exportBinding(active),
      host: exportCohort(),
      ...replayExportProfile(active, updated.samples, Date.now()),
      decisions: updated.decisions,
    };
  });
}

/** Observe the already scheduled export. Diagnostics can neither retry it nor affect its result. */
export async function observeExport<T extends { files: Record<string, string>; digest: string }>(
  ctx: ProjectContext,
  identity: Pick<ExportProfile, 'targetDigest' | 'applicationId' | 'apexVersion' | 'compilerVersion'>,
  selection: string[],
  scope: 'selected' | 'full',
  run: () => Promise<T>,
) {
  const data = await store(ctx, identity.targetDigest).catch(() => undefined);
  if (!data || !selection.length || !(await exists(data.local).catch(() => false))) return run();
  const current = await data.read().catch(() => undefined);
  if (!current || current.mode === 'off' || !current.admission) return run();
  const cursor = sqlclTimings().length,
    t0 = performance.now();
  let status: ExportObservation['status'] = 'incomplete',
    verified = false;
  try {
    const output = await run();
    verified =
      selection.every((name) => !!output.files[name]) &&
      Object.keys(output.files).length === selection.length &&
      hash(canonical(output.files)) === output.digest;
    status = verified ? 'ok' : 'incomplete';
    return output;
  } catch (error) {
    status =
      error instanceof Fault && error.status === 'cancelled'
        ? 'cancelled'
        : error instanceof Fault && error.code === 'OUTPUT_LIMIT'
          ? 'truncated'
          : 'failed';
    throw error;
  } finally {
    const durationMs = performance.now() - t0;
    const timings = sqlclTimings()
      .slice(cursor)
      .filter((t) => t.label === 'export' && !t.mutation);
    const one = timings.length === 1 ? timings[0] : undefined;
    const sample: ExportObservation = {
      binding: exportBinding(identity),
      host: exportCohort(),
      capturedAt: new Date().toISOString(),
      operation: selection.some((f) => !scopedExportFile(f)) ? 'shared' : scope === 'full' ? 'full' : 'page',
      fileCount: selection.length,
      transport: one ? 'direct-cli' : 'unsupported',
      mode: one ? (one.reused ? 'warm' : 'cold') : 'unclassified',
      durationMs,
      status,
      verified,
    };
    await withLock(data.file + '.lock', async () => {
      const state = await data.read();
      if (state.mode === 'off' || !state.admission || state.admission !== current.admission) return;
      state.samples = [...state.samples.filter((s) => isFresh(s.capturedAt, Date.now(), 30)), sample].slice(
        -96,
      );
      const found = await readExportProfile(ctx, identity.targetDigest);
      if (
        state.mode === 'automatic' &&
        found.status === 'found' &&
        exportBinding(found.profile) === sample.binding
      ) {
        const decision = replayExportProfile(found.profile, state.samples, Date.now());
        if (decision.candidate)
          return publish(
            data.file,
            data.local,
            state,
            found.profile,
            decision.candidate,
            'Independent fresh medians changed the crossover under policy v1.',
          );
      }
      await writeJson(data.local, state);
    }).catch(() => {});
  }
}
