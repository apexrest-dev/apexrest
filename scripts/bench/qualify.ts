// Manually invoked, writes to an explicitly authorized target only:
//   node scripts/bench/run.mjs scripts/bench/qualify.ts --project <project> --env <DEV|QA|TEST env>
//     --authorized-target <same env> [--pairs 10]
//     [--candidates d05-resident,d06-shared-reads,d07-export-profile,d02-resident-mcp]
//     [--scenarios one-page,several-pages,shared] [--export-profile FILE] [--out FILE]
//
// Paired qualification of the fast-development candidates (V13). Each pair ships the same declared
// edit through the baseline and the candidate arm with the public CLI (`apexrest ship --mode apply`),
// in the cohort the candidate concerns: cold CLI (a new process per ship), resident CLI (a running
// development broker) and warm MCP (one MCP server process). Every edit is reverted afterwards and
// shipped back. D07 compares per-page exports (no profile) with an explicitly supplied, measured
// export profile (--export-profile, copied to .apexrest/export-profiles/ for the candidate arm).
// D02 (d02-resident-mcp, run only when named) ships through this repository's MCP server over stdio,
// as a host session does: the warm MCP baseline plans in that process (no broker) and the candidate
// queues a ship intent that a resident broker prepares and applies. It drives the server with a
// scripted MCP client, not a native Codex or Claude host. The report keeps every failure, retry,
// conflict and unknown outcome and decides per
// candidate (scripts/bench/lib/qualification.ts). Production-marked environments are refused, and
// nothing runs unless --authorized-target names the same environment as --env.
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { loadProject } from '../../packages/core/src/config.ts';
import { decide, type Cohort, type RunRecord } from './lib/qualification.ts';

const argument = (name: string) =>
  process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined;
const project = argument('--project');
const env = argument('--env');
if (!project || !env) throw new Error('Pass --project and --env.');
if (argument('--authorized-target') !== env)
  throw new Error(
    'Qualification ships to the target: pass --authorized-target with the same environment name.',
  );
const ctx = await loadProject(project);
const environment = ctx.config.environments[env];
if (!environment) throw new Error(`Unknown environment ${env}.`);
// The configuration's non-production kinds ('development' is the long form of 'dev').
if (!['development', 'dev', 'qa', 'test'].includes(String(environment.kind ?? '').toLowerCase()))
  throw new Error('Qualification runs only on a DEV, QA or TEST environment.');
const pairs = Number(argument('--pairs') ?? 10);
const candidates = (argument('--candidates') ?? 'd05-resident,d06-shared-reads,d07-export-profile').split(
  ',',
);
const scenarios = (argument('--scenarios') ?? 'one-page,several-pages,shared').split(',');
const out = argument('--out');
const runtime = path.resolve('plugins/apexrest-apex/runtime/apexrest.mjs');
const app = path.join(ctx.root, ctx.config.application.sourceDir);

/** The arms of each candidate: environment switches and the cohort they run in. */
const arms: Record<
  string,
  Record<'baseline' | 'candidate', { cohort: Cohort; env: Record<string, string> }>
> = {
  'd05-resident': {
    baseline: { cohort: 'cold-cli', env: {} },
    candidate: { cohort: 'resident-cli', env: {} },
  },
  'd06-shared-reads': {
    baseline: { cohort: 'resident-cli', env: {} },
    candidate: { cohort: 'resident-cli', env: { APEXREST_SHIP_SHARED_READS: '1' } },
  },
  'd07-export-profile': {
    baseline: { cohort: 'resident-cli', env: {} },
    candidate: { cohort: 'resident-cli', env: {} },
  },
  'd02-resident-mcp': {
    baseline: { cohort: 'warm-mcp', env: {} },
    candidate: { cohort: 'resident-mcp', env: {} },
  },
};

/** The declared edits of a scenario: a name marker on one or three pages, or one shared LOV. */
async function edit(scenario: string, marker: string) {
  const { readdir } = await import('node:fs/promises');
  const pages = (await readdir(path.join(app, 'pages')))
    .filter((file) => /^p\d{5}.*\.apx$/u.test(file) && !file.startsWith('p00000'))
    .map((file) => path.join('pages', file));
  const files =
    scenario === 'shared'
      ? (await readdir(path.join(app, 'shared-components/lovs')))
          .slice(0, 1)
          .map((file) => path.join('shared-components/lovs', file))
      : pages.slice(0, scenario === 'several-pages' ? 3 : 1);
  const restored: [string, string][] = [];
  for (const relative of files) {
    const file = path.join(app, relative);
    const original = await readFile(file, 'utf8');
    restored.push([file, original]);
    // Shared component names (a LOV's name) must be upper case in APEXlang.
    const mark = relative.startsWith('shared-components') ? marker.toUpperCase() : marker;
    await writeFile(file, original.replace(/^(\s{4}name:\s*)(.+)$/mu, `$1$2 ${mark}`));
  }
  return async () => {
    for (const [file, original] of restored) await writeFile(file, original);
  };
}
/** D07: the candidate arm plans with the supplied measured profile, the baseline without one. */
async function exportProfile(arm: 'baseline' | 'candidate') {
  const { mkdir, rm, copyFile } = await import('node:fs/promises');
  const { targetDigest } = await import('../../packages/core/src/config.ts');
  const target = path.join(ctx.root, '.apexrest/export-profiles', `${targetDigest(environment!)}.json`);
  await rm(target, { force: true });
  if (arm === 'candidate') {
    const supplied = argument('--export-profile');
    if (!supplied) throw new Error('d07-export-profile needs --export-profile with a measured profile.');
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(supplied, target);
  }
}
/** One MCP server process per arm block, as one host session keeps it (warm compiler, caches). */
let mcp: { client: import('@modelcontextprotocol/sdk/client/index.js').Client; ships: number } | undefined;
async function stopMcp() {
  await mcp?.client.close().catch(() => undefined);
  mcp = undefined;
}
async function shipMcp(extraEnv: Record<string, string>) {
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
  const { StdioClientTransport } = await import('@modelcontextprotocol/sdk/client/stdio.js');
  if (!mcp) {
    const client = new Client({ name: 'apexrest-qualification', version: '1.0.0' });
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [runtime, 'mcp'],
        cwd: ctx.root,
        env: { ...(process.env as Record<string, string>), ...extraEnv },
        stderr: 'ignore',
      }),
    );
    mcp = { client, ships: 0 };
  }
  const started = Date.now();
  const call = async (name: string, args: Record<string, unknown>) => {
    const result = (await mcp!.client.callTool({ name, arguments: args }, undefined, {
      timeout: 900_000,
    })) as { structuredContent?: Record<string, unknown>; content?: { type: string; text?: string }[] };
    return (result.structuredContent ??
      JSON.parse(result.content?.find((part) => part.type === 'text')?.text ?? '{}')) as Record<
      string,
      unknown
    >;
  };
  let parsed = await call('apexrest_ship', {
    project: ctx.root,
    env,
    mode: 'apply',
    userRequest: 'Qualification ship to the authorized test target',
    waitSeconds: 120,
  });
  // A job still running after the wait returns its id: follow that job, never ship again.
  for (let polls = 0; polls < 20; polls++) {
    const data = (parsed.data ?? {}) as { jobId?: string; status?: string };
    if (!data.jobId || !['queued', 'running'].includes(String(data.status ?? parsed.status))) break;
    parsed = await call('apexrest_job', {
      project: ctx.root,
      action: 'status',
      jobId: data.jobId,
      waitSeconds: 30,
    });
  }
  mcp.ships++;
  return { parsed, wallMs: Date.now() - started };
}
function ship(extraEnv: Record<string, string>) {
  const started = Date.now();
  const result = spawnSync(
    process.execPath,
    [
      runtime,
      'ship',
      '--project',
      ctx.root,
      '--env',
      env!,
      '--mode',
      'apply',
      '--user-request',
      'Qualification ship to the authorized test target',
      '--json',
    ],
    { encoding: 'utf8', env: { ...process.env, ...extraEnv }, maxBuffer: 64 * 1024 * 1024 },
  );
  const parsed = JSON.parse(result.stdout.trim().split('\n').at(-1) || '{}') as Record<string, unknown>;
  return { parsed, wallMs: Date.now() - started };
}
/** The observation strategy of the saved plan, for results that return its path but no summary. */
function savedObservation(planPath: unknown): string | null {
  if (typeof planPath !== 'string') return null;
  try {
    const plan = JSON.parse(readFileSync(path.resolve(ctx.root, planPath), 'utf8')) as {
      importSelection?: { observation?: { strategy?: string } };
    };
    return plan.importSelection?.observation?.strategy ?? null;
  } catch {
    return null;
  }
}
function failureOf(parsed: Record<string, unknown>) {
  const first = (parsed.diagnostics as { code?: string; message?: string }[] | undefined)?.[0];
  return first
    ? `${first.code ?? 'UNKNOWN'}: ${String(first.message ?? '').slice(0, 300)}`
    : `no diagnostics (status ${String(parsed.status ?? 'unparsed')})`;
}
function record(
  candidate: string,
  arm: 'baseline' | 'candidate',
  cohort: Cohort,
  scenario: string,
  warm: boolean,
  shipped: ReturnType<typeof ship>,
): RunRecord {
  // MCP job results nest the ship result (data.result.data); the warm MCP plan summary stays on top.
  const top = (shipped.parsed.data ?? {}) as Record<string, any>;
  const data = { ...(top.result?.data ?? top), plan: top.plan ?? top.result?.data?.plan } as Record<
    string,
    any
  >;
  const status = String(shipped.parsed.status ?? 'failed');
  const outcome: RunRecord['outcome'] = shipped.parsed.ok
    ? 'succeeded'
    : status === 'outcome_unknown'
      ? 'outcome_unknown'
      : status === 'conflict'
        ? 'conflict'
        : status === 'superseded'
          ? 'superseded'
          : 'failed';
  const spans = (data.operations?.spans ?? []) as { name: string; startMs: number; endMs: number | null }[];
  const phases = Object.fromEntries(
    spans.filter((span) => span.endMs !== null).map((span) => [span.name, span.endMs! - span.startMs]),
  );
  return {
    candidate,
    arm,
    cohort,
    scenario,
    identity: {
      transport: String(data.details?.sqlclTimings?.[0]?.transport ?? 'unknown'),
      residency: cohort === 'cold-cli' ? 'cold' : cohort === 'warm-mcp' ? 'warm' : 'resident',
      compiler: String(data.plan?.compiler ?? 'unknown'),
      mmdVersion: 'see plan',
      target: String(data.planDigest ? 'plan-bound' : 'unknown'),
      applicationFiles: 0,
    },
    warm,
    outcome,
    totalMs: shipped.parsed.ok ? shipped.wallMs : null,
    phases,
    sqlclInvocations: Array.isArray(data.details?.sqlclTimings) ? data.details.sqlclTimings.length : 0,
    observation: data.plan?.importSelection?.observation?.strategy ?? savedObservation(data.planPath),
    safeguards: spans
      .map((span) => span.name)
      .filter((name) => ['prewriteObservation', 'targetObservation', 'readback', 'backup'].includes(name)),
    ...(outcome === 'succeeded' ? {} : { failure: failureOf(shipped.parsed) }),
  };
}

const records: RunRecord[] = [];
// The broker serves every CLI ship of the project while it runs (D05 routing), and it runs the ship
// intent itself, so a switch such as APEXREST_SHIP_SHARED_READS only takes effect in the broker's
// own environment. Each arm therefore runs as one block with the broker state it needs: none for
// the cold CLI, otherwise a broker started with exactly that arm's environment. The first ship after
// a broker start is cold and is not compared.
let broker: ReturnType<typeof spawn> | undefined;
let brokerEnv: string | undefined;
let shipsSinceStart = 0;
async function stopBroker() {
  if (!broker) return;
  const exited = new Promise((resolve) => broker!.once('exit', resolve));
  broker.kill();
  await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 5000))]);
  broker = undefined;
  brokerEnv = undefined;
}
async function brokerFor(cohort: Cohort, armEnv: Record<string, string>) {
  const wanted = cohort === 'resident-cli' || cohort === 'resident-mcp' ? JSON.stringify(armEnv) : undefined;
  if (broker && brokerEnv !== wanted) await stopBroker();
  if (wanted !== undefined && !broker) {
    broker = spawn(process.execPath, [runtime, '--broker', ctx.root], {
      stdio: 'ignore',
      env: { ...process.env, ...armEnv },
    });
    brokerEnv = wanted;
    shipsSinceStart = 0;
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
}
try {
  for (const candidate of candidates)
    for (const scenario of scenarios)
      for (const arm of ['baseline', 'candidate'] as const) {
        const { cohort, env: armEnv } = arms[candidate]![arm];
        await brokerFor(cohort, armEnv);
        await stopMcp(); // each MCP arm block starts its own server process
        // Only the D07 candidate arm plans with the supplied profile; every other arm has none.
        await exportProfile(candidate === 'd07-export-profile' ? arm : 'baseline');
        const viaMcp = cohort === 'warm-mcp' || cohort === 'resident-mcp';
        const shipArm = () => (viaMcp ? shipMcp(armEnv) : Promise.resolve(ship(armEnv)));
        // A fresh broker or MCP process first ships one unmeasured edit and its revert, so every
        // measured run of a warm cohort is warm (the cold first run is not mixed in).
        if (cohort !== 'cold-cli' && (viaMcp || shipsSinceStart === 0)) {
          const revert = await edit(scenario, `W${Date.now().toString(36)}`);
          await shipArm();
          await revert();
          await shipArm();
          shipsSinceStart += 2;
        }
        for (let pair = 0; pair < pairs; pair++) {
          const revert = await edit(scenario, `Q${Date.now().toString(36)}`);
          // The first ship of a fresh broker or MCP process is cold and is not compared.
          const warm =
            cohort === 'cold-cli'
              ? false
              : cohort === 'warm-mcp'
                ? (mcp?.ships ?? 0) > 0
                : shipsSinceStart > 0;
          const shipped = viaMcp ? await shipMcp(armEnv) : ship(armEnv);
          shipsSinceStart++;
          records.push(record(candidate, arm, cohort, scenario, warm, shipped));
          await revert();
          if (viaMcp) await shipMcp(armEnv);
          else ship(armEnv); // ship the reverted source back; not measured
          shipsSinceStart++;
        }
      }
} finally {
  await stopMcp();
  await stopBroker();
}
const report = {
  kind: 'manually invoked paired qualification on an authorized non-production target',
  date: new Date().toISOString(),
  environment: env,
  pairs,
  records,
  decisions: candidates.map((candidate) => decide(candidate, records)),
  notRun: candidates.includes('d02-resident-mcp')
    ? ['native Codex or Claude host sessions (the MCP cohorts use a scripted stdio client)']
    : ['warm-mcp cohort and the D02 intent path (run with --candidates d02-resident-mcp)'],
  limitations:
    'No production target; no browser or application test suite. Decisions are scoped to this target and dataset.',
};
const text = JSON.stringify(report, null, 2) + '\n';
if (out) await writeFile(out, text);
process.stdout.write(text);
