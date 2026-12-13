import type { StageEvent } from './visible-trace.ts';
import { quantile } from './scenario-stats.ts';

export type CompletionKind = 'preview' | 'compiler-valid' | 'imported' | 'browser-observed';
export type AttemptOutcome = 'succeeded' | 'failed' | 'cancelled' | 'timeout' | 'incomplete';
export interface CompletionContract {
  operationId: string;
  kind: CompletionKind;
  browserRequested?: boolean;
  acceptedAt?: number;
  clock: 'host' | 'script';
}
export interface CompletionEvent extends Omit<StageEvent, 'stage' | 'detail'> {
  stage:
    | StageEvent['stage']
    | 'compiler-valid'
    | 'readback'
    | 'repair'
    | 'retry'
    | 'cancelled'
    | 'timeout'
    | 'failed'
    | 'complete-source';
  revision?: string;
}
export interface Counters {
  modelTurns?: number;
  toolCalls?: number;
  inputTokens?: number;
  cachedInputTokens?: number;
  outputTokens?: number;
  process: 'cold' | 'warm';
  compilerReuse?: boolean;
}
const absent = 'not-observed' as const;

/** The contract is fixed at acceptance. No phase sum or success from another revision stops the clock. */
export function completionReport(
  contract: Readonly<CompletionContract>,
  events: CompletionEvent[],
  revision: string | undefined,
  endedAt: number,
  usage: Counters,
) {
  if (contract.kind === 'browser-observed' && !contract.browserRequested)
    throw new Error('Browser observation requires a browser request.');
  const start = contract.acceptedAt;
  const own = events
    .filter(
      (e) =>
        e.operationId === contract.operationId &&
        e.startedAt <= e.endedAt &&
        e.endedAt <= endedAt &&
        (start === undefined || e.startedAt >= start),
    )
    .sort((a, b) => a.endedAt - b.endedAt);
  const of = (kind: CompletionEvent['stage']) => own.filter((e) => e.stage === kind);
  const exact = (kind: CompletionEvent['stage']) =>
    of(kind).filter((e) => revision && e.revision === revision);
  const compiler = exact('compiler-valid').at(-1);
  const ready = exact('complete-source').at(-1);
  const floor = Math.max(ready?.endedAt ?? -Infinity, compiler?.endedAt ?? -Infinity);
  const preview = exact('preview-ready').find((e) => e.endedAt >= floor);
  const readback = exact('readback').find((e) => e.endedAt >= floor);
  const browser = exact('visible-frame').find((e) => e.endedAt >= floor);
  const outcomeEvent = {
    preview: preview,
    'compiler-valid': compiler,
    imported: readback,
    'browser-observed': browser,
  }[contract.kind];
  const terminal = own
    .filter((e) => e.stage === 'cancelled' || e.stage === 'failed' || e.stage === 'timeout')
    .at(-1);
  const done =
    ready && outcomeEvent && (!terminal || terminal.endedAt < outcomeEvent.endedAt)
      ? Math.max(ready.endedAt, outcomeEvent.endedAt)
      : undefined;
  const outcome: AttemptOutcome =
    done !== undefined
      ? 'succeeded'
      : terminal?.stage === 'cancelled'
        ? 'cancelled'
        : terminal?.stage === 'timeout'
          ? 'timeout'
          : terminal
            ? 'failed'
            : 'incomplete';
  const elapsed = (at?: number) =>
    start !== undefined && at !== undefined && at >= start ? at - start : absent;
  const sinceStart = (e?: CompletionEvent) => elapsed(e?.endedAt);
  return {
    operationId: contract.operationId,
    kind: contract.kind,
    revision: revision ?? absent,
    clock: contract.clock,
    outcome,
    elapsedMs: elapsed(done ?? endedAt),
    requestToCompletionMs: contract.clock === 'host' ? elapsed(done) : absent,
    firstMeaningfulPreviewMs: sinceStart(of('preview-ready')[0]),
    firstCompilerMs: sinceStart(of('compiler-valid')[0]),
    finalCompilerMs: sinceStart(compiler),
    readbackMs: sinceStart(readback),
    browserObservedMs: sinceStart(browser),
    retries: of('retry').length,
    repairs: of('repair').map((e) => ({ startedAt: e.startedAt, endedAt: e.endedAt })),
    failures: of('failed').length,
    process: usage.process,
    compilerReuse: usage.compilerReuse ?? absent,
    modelTurns: usage.modelTurns ?? absent,
    toolCalls: usage.toolCalls ?? absent,
    inputTokens: usage.inputTokens ?? absent,
    cachedInputTokens: usage.cachedInputTokens ?? absent,
    outputTokens: usage.outputTokens ?? absent,
  };
}

export type Trial = ReturnType<typeof completionReport> & {
  arm: 'baseline' | 'candidate';
  pair: number;
  route: string[];
};
export function pairedCompletion(trials: Trial[], minimumPairs: number, minimumGain: number) {
  const groups = new Map<number, Trial[]>();
  for (const trial of trials) {
    const pair = groups.get(trial.pair) ?? [];
    if (pair.some((t) => t.arm === trial.arm)) throw new Error('Duplicate attempt in a pair.');
    groups.set(trial.pair, [...pair, trial]);
  }
  const pairs = [...groups].map(([pair, attempts]) => {
    const a = attempts.find((t) => t.arm === 'baseline'),
      b = attempts.find((t) => t.arm === 'candidate');
    if (
      a &&
      b &&
      (a.kind !== b.kind ||
        a.clock !== b.clock ||
        a.process !== b.process ||
        a.compilerReuse !== b.compilerReuse)
    )
      throw new Error('Arms need matching completion contracts and process cohorts.');
    const complete =
      a &&
      b &&
      a.outcome === 'succeeded' &&
      b.outcome === 'succeeded' &&
      a.revision === b.revision &&
      a.revision !== absent;
    const gain =
      complete && typeof a.elapsedMs === 'number' && a.elapsedMs > 0 && typeof b.elapsedMs === 'number'
        ? 1 - b.elapsedMs / a.elapsedMs
        : null;
    return { pair, baseline: a?.elapsedMs ?? absent, candidate: b?.elapsedMs ?? absent, gain };
  });
  const summarize = (arm: Trial['arm']) => {
    const runs = trials.filter((t) => t.arm === arm);
    const outcomes: Partial<Record<AttemptOutcome, number>> = {};
    for (const run of runs) outcomes[run.outcome] = (outcomes[run.outcome] ?? 0) + 1;
    const times = runs.flatMap((t) =>
      t.outcome === 'succeeded' && typeof t.elapsedMs === 'number' ? [t.elapsedMs] : [],
    );
    return {
      started: runs.length,
      outcomes,
      medianSuccessfulMs: quantile(times, 0.5),
      retries: runs.reduce((n, t) => n + t.retries, 0),
    };
  };
  const baseline = summarize('baseline'),
    candidate = summarize('candidate');
  const gains = pairs.flatMap((p) => (p.gain === null ? [] : [p.gain]));
  const comparable = gains.length === pairs.length && gains.length >= minimumPairs;
  const lostQuality = pairs.some((p) => {
    const runs = groups.get(p.pair)!;
    const a = runs.find((t) => t.arm === 'baseline'),
      b = runs.find((t) => t.arm === 'candidate');
    return a?.outcome === 'succeeded' && b && (b.outcome !== 'succeeded' || a.revision !== b.revision);
  });
  const decision = lostQuality
    ? 'reject'
    : comparable && gains.every((g) => g >= minimumGain)
      ? 'promote'
      : 'retain-experimental';
  return {
    baseline,
    candidate,
    pairs,
    decision,
    comparablePairs: gains.length,
    medianGain: quantile(gains, 0.5),
    observedGainRange: gains.length ? [Math.min(...gains), Math.max(...gains)] : null,
  };
}
