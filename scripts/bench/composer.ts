// Run with scripts/bench/run.mjs after building. One CRM workload, local compiler and SQLite only.
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { hash, canonical, inventory, writeJson, readJson } from '../../packages/core/src/fs.ts';
import { completionReport, pairedCompletion, type CompletionEvent, type Trial } from './lib/completion.ts';

const [control, candidate = 'dist/codex-compat/plugins/apexrest-apex'] = process.argv.slice(2);
if (!control) throw new Error('Provide the unmodified baseline plugin directory.');
const bundles = { baseline: path.resolve(control), candidate: path.resolve(candidate) };
const workload = {
  kind: 'preview' as const,
  alias: 'composer-fixture',
  blueprint: 'blueprints/crm-26.2.yaml',
  profile: '26.2',
  pages: ['100', '101'],
  prompt: 'Materialize the reviewed CRM blueprint and preview the report and form locally.',
};
const evidence = path.resolve('docs/evidence/fast/composer-' + Date.now());
const staging = path.resolve('.apexrest/bench');
await mkdir(evidence, { recursive: true });
const directory = await mkdtemp(path.join(staging, 'paired-'));
const seed = path.join(directory, 'seed');
const environment = {
  ...process.env,
  APEXREST_USAGE: '0',
  APEXREST_PREWARM: '0',
  APEXREST_HOME: path.join(directory, 'home'),
};
delete (environment as NodeJS.ProcessEnv).APEXREST_RESOURCES;
const cli = (plugin: string, cwd: string, args: string[], timeout = 60000) => {
  const raw = execFileSync(process.execPath, [path.join(plugin, 'runtime/apexrest.mjs'), ...args, '--json'], {
    env: environment,
    cwd,
    timeout,
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const result = JSON.parse(raw);
  if (!result.ok) throw new Error(result.diagnostics[0]?.code ?? 'CLI_FAILED');
  return result.data;
};
const starter = cli(bundles.candidate, directory, [
  'project',
  'init',
  seed,
  '--alias',
  workload.alias,
  '--profile',
  workload.profile,
]);
await cp(
  path.join(bundles.candidate, 'resources', workload.blueprint),
  path.join(seed, 'app.blueprint.yaml'),
);
const identity = {
  host: 'scripted CLI and stdio MCP',
  model: 'not-observed',
  effort: 'not-observed',
  node: process.version,
  starter: starter.starter,
  inputDigest: hash(canonical(await inventory(seed))),
  workload,
  baseline: hash(canonical(await inventory(bundles.baseline))),
  candidate: hash(canonical(await inventory(bundles.candidate))),
};
await writeJson(path.join(evidence, 'identity.json'), identity);
const now = () => Date.now();
const attemptLimitMs = 90000;
async function run(arm: Trial['arm'], pair: number): Promise<Trial> {
  const project = path.join(directory, arm + '-' + pair);
  await cp(seed, project, { recursive: true });
  if (hash(canonical(await inventory(project))) !== identity.inputDigest)
    throw new Error('Starting bytes differ.');
  const plugin = bundles[arm];
  const client = new Client({ name: 'apexrest-composer-protocol', version: '1' });
  const events: CompletionEvent[] = [],
    route: string[] = [];
  const operationId = randomUUID();
  const contract = Object.freeze({
    operationId,
    kind: workload.kind,
    clock: 'script' as const,
    acceptedAt: now(),
  });
  const remaining = () => Math.max(1, attemptLimitMs - (now() - contract.acceptedAt));
  let revision: string | undefined;
  const mark = (stage: CompletionEvent['stage'], at = now()) =>
    events.push({ operationId, stage, startedAt: at, endedAt: at, ...(revision ? { revision } : {}) });
  const call = async (name: string, args: Record<string, unknown>) => {
    route.push(name + '.' + args.action);
    const response = await client.callTool({ name, arguments: { project, ...args } }, undefined, {
      timeout: remaining(),
    });
    const result = JSON.parse((response.content as { text: string }[])[0]!.text);
    if (!result.ok) throw new Error(result.diagnostics[0]?.code ?? 'CALL_FAILED');
    return result.data;
  };
  try {
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [path.join(plugin, 'runtime/mcp.mjs')],
        cwd: project,
        env: environment,
        stderr: 'pipe',
      }),
    );
    let ready: string[], compilerDigest: string, validatedAt: number, writtenAt: number, previewAt: number;
    if (arm === 'baseline') {
      route.push('cli.compose.plan');
      const plan = cli(plugin, project, ['compose', 'plan', '--out', 'plans/plan.json'], remaining());
      if (plan.compiler?.status !== 'passed') throw new Error('COMPILE_MISSING');
      compilerDigest = plan.compiler.sourceDigest;
      validatedAt = now();
      route.push('cli.compose.materialize');
      const written = cli(
        plugin,
        project,
        ['compose', 'materialize', '--plan', 'plans/plan.json', '--expected-digest', plan.planDigest],
        remaining(),
      );
      if (written.status !== 'materialized') throw new Error('MATERIALIZATION_MISSING');
      writtenAt = now();
      const check = await call('apexrest_preview', { action: 'check', pages: workload.pages });
      const preview = await call('apexrest_preview', { action: 'start' });
      if (!preview.url || check.counts.error || check.pages.some((page: { bytes: number }) => !page.bytes))
        throw new Error('PREVIEW_FAILED');
      ready = check.pages.map((p: { id: string }) => p.id);
      previewAt = now();
    } else {
      let job = await call('apexrest_compose', {
        action: 'workflow',
        intent: 'local-generation',
        outcome: 'preview',
        operationId,
      });
      while (['queued', 'running'].includes(job.status) && remaining() > 1)
        job = await call('apexrest_job', { action: 'status', jobId: job.jobId ?? job.id, waitSeconds: 20 });
      const result = job.result?.data;
      if (
        !result?.preview?.url ||
        result.preview.counts.error ||
        result.compiler.status !== 'passed' ||
        result.operationId !== operationId
      )
        throw new Error('WORKFLOW_INCOMPLETE');
      validatedAt = Date.parse(result.compiler.at);
      const record = (await readJson(
        path.join(project, '.apexrest/composer/workflows', operationId + '.json'),
      )) as { written: { at: string } };
      writtenAt = Date.parse(record.written.at);
      compilerDigest = result.compiler.inputDigest;
      ready = result.preview.checkedPages;
      revision = result.revision;
      previewAt = now();
    }
    const appFiles = await inventory(path.join(project, 'src/apex', workload.alias));
    const exact = hash(
      canonical(
        Object.fromEntries(
          Object.entries(appFiles).map(([file, sha]) => ['src/apex/' + workload.alias + '/' + file, sha]),
        ),
      ),
    );
    if (
      (revision && exact !== revision) ||
      compilerDigest !== hash(canonical(appFiles)) ||
      canonical(ready) !== canonical(workload.pages)
    )
      throw new Error('REVISION_OR_QUALITY_MISMATCH');
    revision = exact;
    mark('compiler-valid', validatedAt);
    mark('complete-source', writtenAt);
    mark('preview-ready', previewAt);
    if (remaining() <= 1) mark('timeout');
  } catch (error) {
    mark(remaining() <= 1 ? 'timeout' : 'failed');
    const code = (error as NodeJS.ErrnoException).code ?? (error as Error).message;
    route.push(/^[A-Z_]{1,60}$/.test(code) ? code : 'UNCLASSIFIED_FAILURE');
  } finally {
    const record = {
      arm,
      pair,
      route,
      ...completionReport(contract, events, revision, now(), {
        process: 'cold',
        compilerReuse: false,
        toolCalls: route.length,
      }),
    };
    await writeJson(path.join(evidence, arm + '-' + pair + '.json'), record);
    await client.close();
  }
  return (await readJson(path.join(evidence, arm + '-' + pair + '.json'))) as Trial;
}
const pilot = [await run('baseline', 0), await run('candidate', 0)];
const protocol = {
  pilot,
  minimumPairs: 3,
  maximumPairs: 3,
  attemptLimitMs,
  maximumDurationMs: 540000,
  minimumGain: 0.1,
  rule: 'Alternate first arm. Every comparable pair must clear the minimum gain to promote the scripted route. Never replace a failure.',
};
await writeJson(path.join(evidence, 'protocol.json'), protocol);
const trials: Trial[] = [];
if (pilot.every((t) => t.outcome === 'succeeded') && pilot[0]!.revision === pilot[1]!.revision) {
  const started = now();
  for (let pair = 1; pair <= protocol.maximumPairs && now() - started < protocol.maximumDurationMs; pair++) {
    const first = pair % 2 === 1 ? 'candidate' : 'baseline';
    trials.push(await run(first, pair), await run(first === 'baseline' ? 'candidate' : 'baseline', pair));
  }
}
const result = pairedCompletion(trials, protocol.minimumPairs, protocol.minimumGain);
await writeJson(path.join(evidence, 'decision.json'), {
  ...result,
  trials,
  nativeDecision: 'retain-experimental',
  reason: 'No host model clock in this scripted experiment.',
});
console.log(JSON.stringify({ evidence, pilot: pilot.map((t) => [t.arm, t.outcome, t.route]), ...result }));
if (!trials.length || result.decision === 'reject') process.exitCode = 1;
else await rm(directory, { force: true, recursive: true });
