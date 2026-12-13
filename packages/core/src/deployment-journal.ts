import path from 'node:path';
import { open, readFile } from 'node:fs/promises';
import { z } from 'zod';
import { canonical, hash, exists, readJson, writeJson } from './fs.ts';
import { pageProof, pageResultsSchema, type PageResults } from './page-imports.ts';
import { correlationId } from './spans.ts';
import { Fault } from './result.ts';
import type { DeployPlan } from './deploy.ts';
import { LocalDeploymentControl } from './deployment-control.ts';

export type RunOperation = DeployPlan['operations'][number];
export type ScriptDecision = {
  kind: 'migration' | 'package';
  file: string;
  checksum: string;
  version: string;
  applied: boolean;
};
export const coordinationBoundary =
  'One managed home and schema. Serialize other homes and machines externally. Client exit is not server completion.';
export function journalBinding(runId: string, plan: DeployPlan) {
  return {
    runId,
    planId: plan.id,
    planDigest: plan.digest,
    targetDigest: plan.targetDigest,
    sourceDigest: plan.sourceDigest,
  };
}
export async function appendJournal(runDir: string, event: Record<string, unknown>, updateState = true) {
  const trace = correlationId();
  if (trace && !event.correlationId) event = { ...event, correlationId: trace };
  const journal = await open(path.join(runDir, 'journal.jsonl'), 'a', 0o600);
  try {
    await journal.writeFile(JSON.stringify(event) + '\n');
    await journal.sync();
  } finally {
    await journal.close();
  }
  if (updateState) await writeJson(path.join(runDir, 'state.json'), event);
}

const phase = z.enum(['prepared', 'submitted', 'confirmed', 'rejected', 'unknown']);
type Phase = z.infer<typeof phase>;
const operationKey = (operation: RunOperation) => (operation.kind === 'import' ? 'import' : operation.file!);
function operationBinding(plan: DeployPlan, operation: RunOperation) {
  const selected =
    plan.schemaVersion === 4 || plan.schemaVersion === 5 ? plan.importSelection.effective?.digest : undefined;
  return {
    kind: operation.kind,
    file: operation.file ?? null,
    checksum: operation.sha256 ?? selected ?? plan.sourceDigest,
  };
}
export function parallelGroups(plan: DeployPlan) {
  const delivery = plan.schemaVersion === 4 ? plan.importSelection.pageDelivery : undefined;
  return delivery?.strategy === 'parallel' ? delivery.groups : undefined;
}
/** A submitted record is write-ahead. Without completion evidence it stays ambiguous even after a crash. */
export function writeJournal(directory: string, runId: string, plan: DeployPlan) {
  let active: RunOperation | undefined;
  async function record(operation: RunOperation, status: Phase, pageResults?: PageResults) {
    await appendJournal(
      directory,
      {
        ...journalBinding(runId, plan),
        state: 'operation',
        at: new Date().toISOString(),
        operation: operationBinding(plan, operation),
        ...(operation.kind === 'import' && status === 'submitted' && parallelGroups(plan)
          ? { pageGroups: parallelGroups(plan) }
          : {}),
        ...(pageResults ? { pageResults, pageProof: pageProof(plan.digest, runId, pageResults) } : {}),
        status,
      },
      false,
    );
    if (status === 'submitted') active = operation;
    else if (status !== 'prepared') active = undefined;
  }
  return {
    prepare: async () => {
      for (const op of plan.operations) if (op.kind !== 'verify') await record(op, 'prepared');
    },
    submit: (op: RunOperation) => record(op, 'submitted'),
    finish: async (status: 'confirmed' | 'rejected' | 'unknown', pageResults?: PageResults) => {
      if (active) await record(active, status, pageResults);
    },
  };
}

const journalError = () =>
  new Fault(
    'RECOVERY_JOURNAL_INVALID',
    'Deployment evidence is missing, out of order or differs from the original run, plan, target or script. Keep the ownership block.',
    5,
    'conflict',
  );
const eventSchema = z.looseObject({
  runId: z.string(),
  state: z.enum([
    'approved',
    'backing_up',
    'migrating',
    'importing',
    'verifying',
    'failed',
    'succeeded',
    'outcome_unknown',
    'operation',
    'reconciled',
    'settling',
    'dependency',
  ]),
  planDigest: z.string().optional(),
  planId: z.string().optional(),
  targetDigest: z.string().optional(),
  sourceDigest: z.string().optional(),
  details: z.looseObject({ code: z.string().optional(), reconciled: z.boolean().optional() }).optional(),
});
export async function readDeploymentJournal(directory: string, runId: string, plan: DeployPlan) {
  try {
    const raw = await readFile(path.join(directory, 'journal.jsonl'), 'utf8');
    if (!raw.endsWith('\n') || !raw.trim()) throw journalError();
    const events = raw
      .trimEnd()
      .split('\n')
      .map((line) => eventSchema.parse(JSON.parse(line)));
    const phases = new Map<string, Phase>();
    const binding = journalBinding(runId, plan);
    const operations = plan.operations.filter((op) => op.kind !== 'verify');
    let importStarted = false,
      verified = false,
      settling = false,
      reconciled = false;
    let lastCode: string | undefined;
    const groups = parallelGroups(plan);
    let pageResults: PageResults | undefined;
    const transitions: Record<string, string[]> = {
      approved: ['backing_up'],
      backing_up: ['migrating'],
      migrating: ['importing', 'succeeded'],
      importing: ['verifying'],
      verifying: ['succeeded'],
    };
    let previous: string | undefined;
    for (const event of events) {
      if (
        event.runId !== runId ||
        Object.entries(binding).some(([k, v]) => event[k] !== undefined && event[k] !== v)
      )
        throw journalError();
      if (event.state === 'dependency') {
        if (
          plan.schemaVersion !== 5 ||
          event.planDigest !== plan.digest ||
          event.sourceDigest !== plan.sourceDigest ||
          event.targetDigest !== plan.targetDigest
        )
          throw journalError();
        continue;
      }
      if (event.state === 'reconciled') {
        reconciled = true;
        continue;
      }
      if (event.state === 'settling') {
        settling = true;
        continue;
      }
      if (event.details?.reconciled) continue;
      if (event.state !== 'operation') {
        if (
          event.planDigest !== plan.digest ||
          event.planId !== plan.id ||
          event.targetDigest !== plan.targetDigest
        )
          throw journalError();
        if (
          (!previous && event.state !== 'approved') ||
          (previous &&
            (!transitions[previous] ||
              (!transitions[previous]!.includes(event.state) &&
                !['outcome_unknown', 'failed'].includes(event.state))))
        )
          throw journalError();
        previous = event.state;
        if (event.state === 'importing') importStarted = true;
        if (event.state === 'verifying') verified = true;
        if (event.details?.code) lastCode = event.details.code;
        continue;
      }
      if (
        event.sourceDigest !== plan.sourceDigest ||
        event.planDigest !== plan.digest ||
        event.targetDigest !== plan.targetDigest ||
        event.planId !== plan.id
      )
        throw journalError();
      const op = operations.find(
        (item) => canonical(operationBinding(plan, item)) === canonical(event.operation),
      );
      if (!op) throw journalError();
      const key = operationKey(op),
        last = phases.get(key),
        next = phase.parse(event.status);
      if (
        (!last && next !== 'prepared') ||
        (last === 'prepared' && next !== 'submitted') ||
        (last === 'submitted' && !['confirmed', 'rejected', 'unknown'].includes(next)) ||
        (last && last !== 'prepared' && last !== 'submitted')
      )
        throw journalError();
      if (
        next === 'submitted' &&
        operations
          .slice(0, operations.indexOf(op))
          .some((item) => phases.get(operationKey(item)) !== 'confirmed')
      )
        throw journalError();
      if (groups && key === 'import') {
        if (next === 'submitted' && canonical(event.pageGroups) !== canonical(groups)) throw journalError();
        if (event.pageResults !== undefined) {
          if (!['unknown', 'confirmed'].includes(next) || pageResults) throw journalError();
          pageResults = pageResultsSchema.parse(event.pageResults);
          if (
            event.pageProof !== pageProof(plan.digest, runId, pageResults) ||
            canonical(pageResults.groups.map((g) => g.files)) !== canonical(groups) ||
            (next === 'confirmed' && pageResults.groups.some((g) => g.status !== 'confirmed'))
          )
            throw journalError();
        }
        if (next === 'rejected' || (next === 'confirmed' && !pageResults)) throw journalError();
      } else if (event.pageGroups !== undefined || event.pageResults !== undefined) throw journalError();
      phases.set(key, next);
    }
    if (!previous || (phases.size && phases.size !== operations.length)) throw journalError();
    const state = eventSchema.parse(await readJson(path.join(directory, 'state.json')));
    if (
      state.runId !== runId ||
      Object.entries(binding).some(([k, v]) => state[k] !== undefined && state[k] !== v)
    )
      throw journalError();
    const importPhase = phases.get('import');
    if (groups && (verified || previous === 'succeeded') && importPhase !== 'confirmed') throw journalError();
    const reachedImport = importStarted && importPhase !== 'prepared';
    const submittedUnknown = [...phases.values()].some((p) => ['submitted', 'unknown'].includes(p));
    return {
      phases,
      ...(pageResults ? { pageResults } : {}),
      verified,
      importStarted: reachedImport,
      settling,
      reconciled,
      lastCode,
      originalState: previous,
      // Reconciled terminal events intentionally leave the original attempt unchanged.
      succeeded:
        previous === 'succeeded' || (state.state === 'succeeded' && state.details?.reconciled === true),
      submittedUnknown,
      executionSettled:
        groups && reachedImport
          ? !!pageResults && pageResults.groups.every((g) => g.status !== 'unknown')
          : verified ||
            importPhase === 'confirmed' ||
            importPhase === 'rejected' ||
            (!submittedUnknown && !reachedImport && phases.size > 0),
    };
  } catch {
    throw journalError();
  }
}
export type RunEvidence = Awaited<ReturnType<typeof readDeploymentJournal>>;
export async function scriptEvidence(
  control: LocalDeploymentControl,
  runId: string,
  plan: DeployPlan,
  journal: RunEvidence,
) {
  const history = await control.history(),
    packages = await control.packages(plan.projectId);
  const scripts = plan.operations.filter((op) => op.kind === 'migration' || op.kind === 'package');
  const known: ScriptDecision[] = [],
    unknown: RunOperation[] = [];
  const seen = new Set<string>();
  for (const operation of scripts) {
    const { file, sha256 } = operation;
    if (!file || !sha256 || plan.sources[file] !== sha256 || seen.has(file)) throw journalError();
    seen.add(file);
    const version = path.basename(file),
      marker = journal.phases.get(file);
    const row = operation.kind === 'migration' ? history.find((h) => h.version === version) : undefined;
    if (row && (row.checksum !== sha256 || row.run_id !== runId))
      throw new Fault(
        'MIGRATION_HISTORY_CONFLICT',
        'History differs from the run and its script checksum.',
        5,
      );
    const applied =
      row?.status === 'succeeded' || (operation.kind === 'package' && packages[file] === sha256);
    if (applied || marker === 'confirmed') {
      known.push({
        kind: operation.kind as ScriptDecision['kind'],
        file,
        checksum: sha256,
        version,
        applied: true,
      });
    } else if (marker === 'prepared' || (marker === 'rejected' && operation.kind === 'package')) {
      known.push({
        kind: operation.kind as ScriptDecision['kind'],
        file,
        checksum: sha256,
        version,
        applied: false,
      });
    } else unknown.push(operation);
  }
  return { known, unknown };
}

const digest = z.string().regex(/^[0-9a-f]{64}$/u);
const attestationSchema = z.strictObject({
  schemaVersion: z.literal(2),
  runId: z.uuid(),
  planId: z.uuid(),
  planDigest: digest,
  targetDigest: digest,
  sourceDigest: digest,
  environment: z.string(),
  at: z.iso.datetime(),
  userRequest: z.string().min(1),
  executionSettled: z.literal(true),
  importStarted: z.boolean(),
  statements: z.array(
    z.strictObject({
      kind: z.enum(['package', 'migration']),
      file: z.string(),
      version: z.string(),
      checksum: digest,
      applied: z.boolean(),
    }),
  ),
  releasedOwner: z.unknown(),
  workingCopy: z.enum(['not-held', 'held-import-started', 'released']),
});
export type Attestation = z.infer<typeof attestationSchema>;
export async function readAttestation(directory: string, runId: string, plan: DeployPlan) {
  const newer = path.join(directory, 'reconciliation-v2.json');
  const file = (await exists(newer)) ? newer : path.join(directory, 'reconciliation.json');
  if (!(await exists(file))) return;
  const value = await readJson(file);
  // Pre-upgrade records contain no proof that an Oracle call stopped.
  if ((value as { schemaVersion?: unknown })?.schemaVersion === undefined) return;
  const { proof, ...data } = value as Record<string, unknown>;
  const checked = attestationSchema.safeParse(data);
  if (
    !checked.success ||
    proof !== hash(canonical(data)) ||
    Object.entries(journalBinding(runId, plan)).some(([key, v]) => data[key] !== v) ||
    data.environment !== plan.environment
  )
    throw journalError();
  return checked.data;
}
export async function saveAttestation(directory: string, record: Attestation) {
  const data = attestationSchema.parse(record);
  const original = path.join(directory, 'reconciliation.json');
  await writeJson((await exists(original)) ? path.join(directory, 'reconciliation-v2.json') : original, {
    ...data,
    proof: hash(canonical(data)),
  });
}
