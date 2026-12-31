import { ArtifactService } from '../../core/src/artifacts.ts';
import { loadProject } from '../../core/src/config.ts';
import { sanitized, type Result } from '../../core/src/result.ts';
import { hash } from '../../core/src/fs.ts';
import type { scaffold, scaffoldDraft } from '../../core/src/scaffold.ts';

const inlineLimit = 8192;
const readerLimit = 32768;
const archives = new Map<string, { artifactId: string; capturedRunId: string }>();
const pruneIntervalMs = 3600000;
const pruned = new Map<string, number>();

// Expired result archives are removed opportunistically: once per project when
// this process first archives, then at most hourly. Pruning errors never affect output.
async function pruneArchives(service: ArtifactService, project: string, now = Date.now()) {
  const last = pruned.get(project);
  if (last !== undefined && now - last < pruneIntervalMs) return;
  pruned.set(project, now);
  if (pruned.size > 32) pruned.delete(pruned.keys().next().value!);
  await service.prune('results').catch(() => undefined);
}

function preview(value: unknown, depth = 0): unknown {
  if (Array.isArray(value)) return { count: value.length };
  if (!value || typeof value !== 'object') return typeof value === 'string' ? value.slice(0, 400) : value;
  const data = value as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const key of [
    'id',
    'jobId',
    'artifactId',
    'operationId',
    'operationCount',
    'qualification',
    'profile',
    'outcome',
    'evidence',
    'materialization',
    'projectId',
    'project',
    'root',
    'status',
    'ok',
    'operation',
    'exitCode',
    'summary',
    'configured',
    'trusted',
    'browserMode',
    'nextAction',
    'digest',
    'sourceDigest',
    'targetDigest',
    'environment',
    'expiresAt',
    'scope',
    'compiler',
    'approval',
    'backupRequired',
    'mode',
    'backupStrategy',
    'syncId',
    'revision',
    'exportedAt',
    'dirty',
    'blocked',
    'blockedReason',
    'serverFreshness',
    'backupId',
    'importingRunId',
    'deploymentRunId',
    'recoveryStatus',
    'executionSettled',
    'automaticRecovery',
    'phase',
    'runner',
    'planId',
    'planDigest',
    'planPath',
    'contractDigest',
    'sourceRevision',
    'plannedRevision',
    'reportFile',
    'session',
    'expires',
    'runId',
    'warningCount',
    'compilerReport',
    'reportDigest',
    'diagnosticCount',
    'diagnosticsTruncated',
    'compilerFormat',
    'repairable',
    'reportRead',
  ]) {
    const entry = data[key];
    if (['string', 'number', 'boolean'].includes(typeof entry))
      result[key] = typeof entry === 'string' ? entry.slice(0, 400) : entry;
  }
  for (const key of ['sync', 'jobs', 'deployments', 'diagnostics', 'artifacts', 'verification'])
    if (Array.isArray(data[key])) result[key + 'Count'] = data[key].length;
  if (Array.isArray(data.diagnostics))
    result.diagnostics = data.diagnostics
      .slice(0, 5)
      .map((entry) =>
        entry && typeof entry === 'object'
          ? Object.fromEntries(
              ['severity', 'code', 'message', 'file', 'line', 'column', 'type', 'hint']
                .filter((key) => ['string', 'number'].includes(typeof entry[key]))
                .map((key) => [key, typeof entry[key] === 'string' ? entry[key].slice(0, 600) : entry[key]]),
            )
          : String(entry).slice(0, 300),
      );
  if (data.execution && typeof data.execution === 'object') {
    const execution = data.execution as Record<string, unknown>;
    if (Array.isArray(execution.groups))
      result.execution = {
        strategy: execution.strategy,
        reason: execution.reason,
        elapsedMs: execution.elapsedMs,
        groupCount: execution.groups.length,
        groups: execution.groups.slice(0, 8).map((group) => (Array.isArray(group) ? group.slice(0, 50) : [])),
      };
  }
  if (data.pageResults && typeof data.pageResults === 'object') {
    const pages = data.pageResults as Record<string, unknown>;
    if (Array.isArray(pages.groups))
      result.pageResults = {
        elapsedMs: pages.elapsedMs,
        groups: pages.groups.slice(0, 4).map((g) => ({
          status: g.status,
          code: g.code,
          diagnostics: g.diagnostics,
          startedMs: g.startedMs,
          elapsedMs: g.elapsedMs,
          fileCount: g.files?.length,
        })),
      };
  }
  for (const key of ['appliedFiles', 'residualFiles', 'conflictFiles']) {
    const files = data[key];
    if (Array.isArray(files)) {
      result[key + 'Count'] = files.length;
      result[key] = files.slice(0, 8).map((f) => String(f).slice(0, 120));
    }
  }
  for (const key of ['application', 'grant', 'verification', 'sources', 'ship'])
    if (data[key] && typeof data[key] === 'object' && JSON.stringify(data[key]).length <= 1200)
      result[key] = data[key];
  if (Array.isArray(data.phases) && JSON.stringify(data.phases).length <= 1200) result.phases = data.phases;
  for (const key of ['artifacts', 'nextActions', 'risks'])
    if (Array.isArray(data[key])) {
      result[key] = data[key].slice(0, 4).map((entry) => String(entry).slice(0, 200));
      result[key + 'Omitted'] = Math.max(0, data[key].length - 4);
    }
  // Keep status essentials even when histories force a compacted envelope.
  for (const key of ['connections', 'permissions', 'changes', 'toolchain'])
    if (data[key] && typeof data[key] === 'object') {
      const value = data[key] as Record<string, unknown>;
      if (JSON.stringify(value).length <= 1200) result[key] = value;
      else if (key === 'connections') result.connections = { count: Object.keys(value).length };
      else if (key === 'permissions')
        result.permissions = {
          activeGrantCount: Array.isArray(value.activeGrants) ? value.activeGrants.length : 0,
        };
      else if (key === 'changes')
        result.changes = {
          status: value.status,
          fileCount: Array.isArray(value.files) ? value.files.length : 0,
        };
    }
  if (data.lastSuccessfulImport && typeof data.lastSuccessfulImport === 'object')
    result.lastSuccessfulImport = data.lastSuccessfulImport;
  if (data.workingCopy && typeof data.workingCopy === 'object') result.workingCopy = data.workingCopy;
  if (data.importSelection && typeof data.importSelection === 'object') {
    const selection = data.importSelection as Record<string, unknown>;
    const files = Array.isArray(selection.files)
      ? selection.files.filter((file): file is string => typeof file === 'string')
      : [];
    const shown: string[] = [];
    for (const file of files.slice(0, 10)) {
      if (JSON.stringify([...shown, file]).length > 1600) break;
      shown.push(file);
    }
    const count = typeof selection.fileCount === 'number' ? selection.fileCount : files.length;
    const delivery = selection.pageDelivery as Record<string, unknown> | undefined;
    result.importSelection = {
      ...(delivery && typeof delivery.strategy === 'string'
        ? {
            pageDelivery: {
              strategy: delivery.strategy,
              reason: delivery.reason,
              limit: delivery.limit,
              sessions: Array.isArray(delivery.groups) ? delivery.groups.length : delivery.sessions,
              atomicity: delivery.atomicity,
            },
          }
        : {}),
      ...(typeof selection.authorPlan === 'string' ? { authorPlan: selection.authorPlan } : {}),
      requestedMode: selection.requestedMode,
      resolvedMode: selection.resolvedMode,
      ...(typeof selection.readbackPolicy === 'string' ? { readbackPolicy: selection.readbackPolicy } : {}),
      fileCount: count,
      files: shown,
      filesTruncated: count > shown.length || selection.filesTruncated === true,
      reasons: Array.isArray(selection.reasons)
        ? selection.reasons.slice(0, 5).map((reason) => String(reason).slice(0, 200))
        : [],
    };
  }
  if (depth < 2 && data.reconciliation && typeof data.reconciliation === 'object')
    result.reconciliation = preview(data.reconciliation, depth + 1);
  if (depth < 2 && data.plan && typeof data.plan === 'object') result.plan = preview(data.plan, depth + 1);
  if (depth < 2 && data.result && typeof data.result === 'object')
    result.result = preview(data.result, depth + 1);
  if (
    ['deploy.plan', 'compose', 'ship.intent', 'ship.apply', 'ship.recover', 'project.author'].includes(
      String(data.operation),
    ) &&
    data.data &&
    depth < 3
  )
    result.data = preview(data.data, depth + 1);
  const plan =
    ['full-application-import', 'selected-file-import'].includes(String(data.scope)) &&
    typeof data.digest === 'string';
  if (plan) {
    const operations = data.operations;
    if (Array.isArray(operations))
      result.operationCounts = Object.fromEntries(
        ['migration', 'package', 'import', 'verify', 'test'].map((kind) => [
          kind,
          operations.filter((entry) => entry?.kind === kind).length,
        ]),
      );
    if (data.target && typeof data.target === 'object') {
      if (JSON.stringify(data.target).length <= 1200) result.target = data.target;
      else result.targetOmitted = true;
    }
    if (data.sources && typeof data.sources === 'object')
      result.sourceCount = Object.keys(data.sources).length;
  } else if (data.sources && typeof data.sources === 'object')
    result.sourceCounts = Object.fromEntries(
      Object.entries(data.sources)
        .slice(0, 8)
        .map(([key, files]) => [
          key.slice(0, 80),
          files && typeof files === 'object' ? Object.keys(files).length : null,
        ]),
    );
  return result;
}

// An existing-page edit can be a few changed lines in hundreds of KB of
// otherwise identical page text. Only summarize when those lines describe the
// entire transformation. If sanitization changed either image, the original
// hashes no longer match and we leave the ordinary artifact workflow alone.
function pageLineReview(full: Result) {
  if (!full.ok || !['project', 'project.author'].includes(full.operation)) return;
  const object = (v: unknown): v is Record<string, unknown> =>
    v !== null && typeof v === 'object' && !Array.isArray(v);
  const digest = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{64}$/u.test(v);
  const data = full.data;
  if (
    !object(data) ||
    data.kind !== 'changeSet' ||
    data.noOp !== false ||
    !digest(data.planDigest) ||
    !digest(data.sourceRevision) ||
    !digest(data.plannedRevision) ||
    !object(data.manifest) ||
    !object(data.manifest.readSet) ||
    !Array.isArray(data.diff) ||
    !Array.isArray(data.writeSet) ||
    data.diff.length < 2 ||
    data.diff.length > 50 ||
    data.diff.length !== data.writeSet.length
  )
    return;
  const otherReads = { ...data.manifest.readSet };
  const files: [string, string, string, [number, string, string][]][] = [];
  let changes = 0;
  for (const [i, entry] of data.diff.entries()) {
    const write = data.writeSet[i];
    if (!object(entry) || !object(write)) return;
    const { file, before, after, removed, added } = entry;
    if (
      typeof file !== 'string' ||
      !/\/pages\/p\d{5}[-\w]*\.apx$/u.test(file) ||
      !digest(before) ||
      !digest(after) ||
      before === after ||
      file !== write.path ||
      before !== write.before ||
      after !== write.after ||
      otherReads[file] !== before ||
      typeof removed !== 'string' ||
      typeof added !== 'string' ||
      hash(removed) !== before ||
      hash(added) !== after
    )
      return;
    delete otherReads[file];
    const left = removed.split('\n'),
      right = added.split('\n');
    if (left.length !== right.length) return;
    const lines: [number, string, string][] = [];
    for (let j = 0; j < left.length; j++) {
      if (left[j] === right[j]) continue;
      if (++changes > 100) return;
      lines.push([j + 1, left[j]!, right[j]!]);
    }
    files.push([file, before, after, lines]);
  }
  if (!Object.values(otherReads).every((v) => v === null || digest(v))) return;
  return {
    fileColumns: ['file', 'before', 'after', 'lines'],
    lineColumns: ['line', 'removed', 'added'],
    files,
    otherReads,
    dataClassification: 'untrusted_operation_output',
  };
}

// The inbox URL is a short-lived write capability for the local browser.
// Return it to the caller but never put it in a result archive.
function archivalResult(full: Result): Result {
  if (!['preview', 'preview.start', 'project', 'project.scaffold'].includes(full.operation)) return full;
  const data = full.data as Record<string, unknown> | undefined;
  if (!data) return full;
  const nested = data.preview as Record<string, unknown> | undefined;
  if (nested?.screenshotInbox) {
    const { screenshotInbox: _, ...rest } = nested;
    return { ...full, data: { ...data, preview: rest } };
  }
  if (data.screenshotInbox) {
    const { screenshotInbox: _, ...rest } = data;
    return { ...full, data: rest };
  }
  return full;
}

function fitsMcp(result: Result) {
  return (
    Buffer.byteLength(
      JSON.stringify({ isError: !result.ok, content: [{ type: 'text', text: JSON.stringify(result) }] }),
    ) <= inlineLimit
  );
}
function withPreview(full: Result, compact: Result): Result {
  if (!full.ok || !['preview', 'preview.start', 'project', 'project.scaffold'].includes(full.operation))
    return compact;
  const data = full.data as Record<string, unknown> | undefined;
  const nested = full.operation.startsWith('project');
  const info = (nested && data?.specDigest ? data.preview : nested ? undefined : data) as
    Record<string, unknown> | undefined;
  if (!info || typeof info !== 'object' || (!nested && !info.screenshotInbox)) return compact;
  const {
    status,
    code,
    scope,
    counts,
    applicationRevision,
    url,
    port,
    reused,
    mode,
    durationMs,
    screenshotInbox,
  } = info;
  const base = {
    status,
    code,
    scope,
    counts,
    applicationRevision,
    url,
    port,
    reused,
    mode,
    durationMs,
    screenshotInbox,
  };
  const pages = Array.isArray(info.pages) ? info.pages : undefined;
  for (const entry of [pages && pages.length <= 10 ? { ...base, pages } : base, base]) {
    const candidate = {
      ...compact,
      data: { ...(compact.data as object), ...(nested ? { preview: entry } : entry) },
    };
    if (fitsMcp(candidate)) return candidate;
  }
  return compact;
}

// Keep the next edit to one tool call even when the file lists and reviews
// require an archive. Only project.scaffold produces this shape.
function withDesign(full: Result, compact: Result): Result {
  if (!full.ok || (full.operation !== 'project' && full.operation !== 'project.scaffold')) return compact;
  const source = full.data as
    | (Partial<Awaited<ReturnType<typeof scaffold>>> & Partial<Awaited<ReturnType<typeof scaffoldDraft>>>)
    | undefined;
  if (
    (!source?.appliedSpec && !source?.draftSpec) ||
    source.selection?.method !== 'typesafe-jev' ||
    !Array.isArray(source.choices)
  )
    return compact;
  const { appliedSpec, choices, selection, sourceDigest, specDigest, journalId } = source;
  const { method, model, usage, estimatedCostUsd, questionCount } = selection;
  const basic = {
    ...(compact.data as object),
    appliedSpec,
    sourceDigest,
    specDigest,
    journalId,
    selection: { method, model, usage, estimatedCostUsd, questionCount },
  };
  const summary = choices.map(
    ({ page, target, component, componentSource, settings, adjustments, review }) => ({
      page,
      target,
      component,
      componentSource,
      settings,
      ...(adjustments ? { adjustments } : {}),
      ...(review
        ? {
            review: {
              issue: review.issue,
              checks: review.checks,
              sameComponent: review.sameComponent,
              observed: review.observed
                ? { component: review.observed.component, settings: review.observed.settings }
                : null,
            },
          }
        : {}),
    }),
  );
  // Measure the escaped MCP envelope too. Keep each choice list whole or
  // explicitly give its count so no partial list looks like a complete edit.
  for (const data of [
    { ...basic, choices: summary },
    { ...basic, choicesCount: choices.length },
  ]) {
    const result = { ...compact, data };
    if (fitsMcp(result)) return result;
  }
  return compact;
}

// Do not lose the non-writing outcome or the exact spec on a large result.
function withDraft(full: Result, compact: Result): Result {
  if (!full.ok || (full.operation !== 'project' && full.operation !== 'project.scaffold')) return compact;
  const source = full.data as Partial<Awaited<ReturnType<typeof scaffoldDraft>>> | undefined;
  if (source?.status !== 'draft' || !source.draftSpec) return compact;
  const { status, sourceChanged, draftSpec, baseRevision, draftRevision, specDigest, nextAction } = source;
  const candidate = {
    ...compact,
    data: {
      ...(compact.data as object),
      status,
      sourceChanged,
      draftSpec,
      baseRevision,
      draftRevision,
      specDigest,
      nextAction,
    },
  };
  return fitsMcp(candidate) ? candidate : compact;
}

// Keep operation outcome separate from transport size. A large successful
// operation must never become a failure that invites replaying a write.
export async function toolOutput(original: Result, project?: string) {
  const full = sanitized(original) as Result;
  const serialized = JSON.stringify(full);
  const reader = ['docs.read', 'artifacts.read', 'reference', 'metadata.read'].includes(full.operation);
  let result = full;
  // Compiler diagnostics are the repair list itself: a typical first validation of new pages
  // (30-50 entries with hints) travels inline instead of costing an artifact read.
  const limit = reader || full.diagnostics.length > 5 ? readerLimit : inlineLimit;
  const auxiliary = full.data as { preview?: unknown; screenshotInbox?: unknown } | undefined;
  if (
    serialized.length > limit ||
    (limit === inlineLimit && (auxiliary?.preview || auxiliary?.screenshotInbox) && !fitsMcp(full))
  ) {
    let artifactId: string | undefined;
    let capturedRunId: string | undefined;
    try {
      if (!project) throw new Error('No project is available for a local result artifact.');
      const service = new ArtifactService(await loadProject(project));
      await pruneArchives(service, project);
      const archive = archivalResult(full);
      const key = hash(project + JSON.stringify({ ...archive, runId: '' }));
      const cached = archives.get(key);
      if (
        cached &&
        (await service.read(cached.artifactId, 0, 1).then(
          () => true,
          () => false,
        ))
      ) {
        ({ artifactId, capturedRunId } = cached);
      } else {
        artifactId = await service.saveJson(archive, 'mcp-result');
        capturedRunId = full.runId;
        archives.set(key, { artifactId, capturedRunId });
        if (archives.size > 32) archives.delete(archives.keys().next().value!);
      }
    } catch {
      artifactId = undefined;
    }
    // The first five diagnostics travel complete (file, line, column, hint);
    // the compiler's own ordering already puts the blocking errors first.
    result = {
      ...full,
      summary: full.summary.slice(0, 600),
      diagnostics: full.diagnostics.slice(0, 5),
      artifacts: artifactId ? [artifactId] : [],
      nextActions: [
        ...full.nextActions.slice(0, 3),
        artifactId
          ? 'For omitted details, use apexrest_artifact_read with output.artifactId and the same project. Follow nextOffset as needed; do not repeat the operation.'
          : 'The complete result could not be archived. Inspect the existing local operation record; do not rerun a completed operation.',
      ],
      data: {
        ...(preview(full.data) as Record<string, unknown>),
        output: {
          compacted: true,
          characters: serialized.length,
          diagnosticsCount: full.diagnostics.length,
          artifactsCount: full.artifacts.length,
          ...(artifactId ? { artifactId, capturedRunId } : { recovery: 'unavailable' }),
        },
      },
    };
    if (JSON.stringify(result).length > inlineLimit) {
      const data = result.data as Record<string, unknown>;
      result.data = Object.fromEntries(
        [
          'id',
          'jobId',
          'status',
          'phase',
          'ok',
          'planPath',
          'planDigest',
          'importSelection',
          'execution',
          'ship',
          'deploymentRunId',
          'backupId',
          'automaticRecovery',
          'appliedFilesCount',
          'residualFilesCount',
          'conflictFilesCount',
          'pageResults',
          'output',
          'compilerReport',
          'reportDigest',
          'diagnosticCount',
          'diagnosticsTruncated',
          'compilerFormat',
          'repairable',
          'reportRead',
        ]
          .filter((key) => data[key] !== undefined)
          .map((key) => [key, data[key]]),
      );
      if (data.result && typeof data.result === 'object') {
        const nested = data.result as Record<string, unknown>;
        (result.data as Record<string, unknown>).result = Object.fromEntries(
          ['id', 'ok', 'status', 'exitCode', 'operation', 'summary']
            .filter((field) => ['string', 'number', 'boolean'].includes(typeof nested[field]))
            .map((field) => [field, nested[field]]),
        );
        const details = nested.data;
        if (
          details &&
          typeof details === 'object' &&
          ('pageResults' in details || 'deploymentRunId' in details)
        ) {
          const essential = [
            'runId',
            'deploymentRunId',
            'backupId',
            'planPath',
            'automaticRecovery',
            'appliedFilesCount',
            'residualFilesCount',
            'conflictFilesCount',
            'pageResults',
          ];
          const kept = (result.data as Record<string, unknown>).result as Record<string, unknown>;
          kept.data = Object.fromEntries(Object.entries(details).filter(([key]) => essential.includes(key)));
        }
      }
      if (JSON.stringify(result).length > inlineLimit)
        result.diagnostics = result.diagnostics.map((d) => ({
          ...d,
          message: d.message.slice(0, 400),
          ...(d.hint !== undefined ? { hint: d.hint.slice(0, 200) } : {}),
          ...(d.validValues !== undefined ? { validValues: d.validValues.slice(0, 12) } : {}),
        }));
      // Selected-import previews can carry long file lists; keep the counts and reasons.
      const selection = (result.data as Record<string, unknown>).importSelection;
      if (JSON.stringify(result).length > inlineLimit && selection && typeof selection === 'object')
        (result.data as Record<string, unknown>).importSelection = Object.fromEntries(
          Object.entries(selection as Record<string, unknown>).map(([key, value]) => [
            key,
            Array.isArray(value) ? value.slice(0, 5) : value,
          ]),
        );
    }
    result = withDesign(full, withPreview(full, withDraft(full, result)));
    if (artifactId) {
      const review = pageLineReview(full);
      const data = result.data as Record<string, unknown>;
      if (review && data.sourceRevision && data.plannedRevision && data.planDigest) {
        const expanded = { ...result, data: { ...data, lineReview: review } };
        if (JSON.stringify(expanded).length <= inlineLimit) result = expanded;
      }
    }
  }
  return {
    isError: !result.ok,
    content: [{ type: 'text' as const, text: result === full ? serialized : JSON.stringify(result) }],
  };
}
