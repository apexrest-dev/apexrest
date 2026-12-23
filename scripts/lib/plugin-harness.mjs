import { readFile, mkdir, writeFile, cp, readdir, lstat } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { build } from 'esbuild';
import { sha256 } from './release.mjs';
import registry from '../../toolchains/compatibility.json' with { type: 'json' };

const catalogs = {
  26.1: 'tests/plugin-server/apex-26.1.cases.json',
  26.2: 'tests/plugin-server/apex-26.2.extensions.json',
};
export const defaultProfile = registry.baseline.apex;
export const defaultCatalog = catalogs[defaultProfile];
export async function loadHarness(values) {
  const profile = values.profile ?? defaultProfile;
  if (!Object.hasOwn(catalogs, profile)) throw new Error('Unknown APEX profile.');
  const catalogFile = path.resolve(values.catalog ?? catalogs[profile]);
  const bytes = await readFile(catalogFile);
  const catalog = JSON.parse(bytes);
  if (catalog.apexRelease && catalog.apexRelease.split('.').slice(0, 2).join('.') !== profile)
    throw new Error('Catalog/profile mismatch.');
  const quality = JSON.parse(await readFile('tests/plugin-server/quality-performance.json', 'utf8'));
  return { profile, catalogFile, catalog, quality, catalogDigest: sha256(bytes) };
}
export function budgetKey(name, args, result) {
  if (result?.ok === false) return 'error';
  if (name === 'apexrest_project' && args.action === 'inspect' && args.detail === 'summary')
    return 'projectSummary';
  if (name === 'apexrest_metadata_read') return 'metadataPageDefaultLimit';
  if (name === 'apexrest_reference')
    return args.mode === 'search' && args.limit === 3
      ? 'referenceSearchLimit3'
      : args.mode === 'read'
        ? 'referenceRead'
        : null;
  if (name === 'apexrest_ship' && args.mode === 'plan') return 'plan';
  if (name === 'apexrest_job' && result?.data?.result) return 'jobCompletion';
  return null;
}
export function inspectResponse(quality, name, args, result) {
  const serialized = JSON.stringify(result),
    key = budgetKey(name, args, result);
  const bytes = Buffer.byteLength(serialized),
    budget = key ? quality.responseByteBudgets[key] : null;
  return {
    tool: name,
    action: ['inspect', 'connection_test', 'status', 'init', 'plan', 'apply', 'search', 'read'].includes(
      args.action ?? args.mode,
    )
      ? (args.action ?? args.mode)
      : null,
    bytes,
    budgetKey: key,
    budget,
    overrun: budget == null ? null : bytes > budget,
    stackTrace: /(?:\n|\\n)\s*at\s+[^\n]+(?:\:\d+\:\d+\)?)/.test(serialized),
  };
}
export function regressionGate(quality, baseline, current, previousEnvironment, environment, equalQuality) {
  if (!equalQuality)
    return {
      regression: 'not_comparable',
      reason: 'Quality outcomes differ or baseline quality is unconfirmed.',
    };
  for (const key of ['machine', 'sqlcl', 'target'])
    if (
      !previousEnvironment?.[key] ||
      JSON.stringify(previousEnvironment[key]) !== JSON.stringify(environment[key])
    )
      return { regression: 'not_comparable', reason: `Missing or different ${key} fingerprint.` };
  const medianPercent = (current.medianMs / baseline.medianMs - 1) * 100,
    p95Percent = baseline.p95Ms == null ? null : (current.p95Ms / baseline.p95Ms - 1) * 100;
  return {
    regression:
      medianPercent > quality.regressionGate.medianRegressionPercent ||
      (p95Percent != null && p95Percent > quality.regressionGate.p95RegressionPercent),
    medianPercent,
    p95Percent,
  };
}
export function prerequisite(definition, capabilities = {}) {
  if (!definition.prerequisite) return null;
  return (definition.id === 'A261-067' ? capabilities.prewarm : capabilities.readPool)
    ? null
    : definition.prerequisite;
}
export function runProcess(command, args, { input = '', cwd, timeoutMs = 600000, env = process.env } = {}) {
  return new Promise((resolve, reject) => {
    const grouped = process.platform !== 'win32';
    const child = spawn(command, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'], detached: grouped });
    let stdout = '',
      stderr = '',
      timedOut = false,
      settled = false,
      drain;
    const kill = (signal) => {
      if (grouped && child.pid) {
        try {
          process.kill(-child.pid, signal);
        } catch {
          /* Already gone. */
        }
      } else if (child.pid) {
        spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
          .on('error', () => child.kill(signal))
          .unref();
      }
    };
    const timer = setTimeout(() => {
      timedOut = true;
      kill('SIGTERM');
      const hard = setTimeout(() => kill('SIGKILL'), 1500);
      hard.unref();
    }, timeoutMs);
    child.stdout.on('data', (b) => {
      stdout += b;
    });
    child.stderr.on('data', (b) => {
      stderr += b;
    });
    child.on('error', (e) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(drain);
      reject(e);
    });
    const finish = (code, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(drain);
      resolve({ code, signal, timedOut, stdout, stderr, pid: child.pid });
    };
    child.on('close', finish);
    child.on('exit', (code, signal) => {
      drain = setTimeout(() => {
        child.stdout.destroy();
        child.stderr.destroy();
        finish(code, signal);
      }, 3000);
      drain.unref();
    });
    child.stdin.on('error', () => {});
    child.stdin.end(input);
  });
}
/** Pass only the reviewed toolchain and local runtime options to stdio. */
export function harnessEnvironment(env = process.env) {
  return Object.fromEntries(
    ['APEXREST_HOME', 'APEXREST_SQLCL', 'APEXREST_JAVA_HOME', 'APEXREST_USAGE', 'APEXREST_PREWARM']
      .filter((key) => env[key])
      .map((key) => [key, env[key]]),
  );
}
export function parityReferences(profile) {
  if (profile === '26.1') return { dashboard: { corpus: 'patterns' }, page: 'grammar:page' };
  if (profile === '26.2')
    return {
      dashboard: { corpus: 'components', kind: 'template' },
      page: 'oracle:26.2:inventory/app/page/page',
    };
  throw new Error('Unsupported parity profile.');
}
export async function connectHarness(env = process.env) {
  const client = new Client({ name: 'apexrest-quality-performance', version: '1.0.0' });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [path.resolve('dist/runtime/mcp.mjs')],
    stderr: 'pipe',
    env: harnessEnvironment(env),
  });
  await client.connect(transport);
  return {
    client,
    transport,
    call: async (name, args) =>
      JSON.parse(
        (await client.callTool({ name, arguments: args }, undefined, { timeout: 600000 })).content.find(
          (c) => c.type === 'text',
        ).text,
      ),
  };
}
async function projectPath(root, relative) {
  const parts = relative.split(/[\\/]/u);
  if (path.win32.isAbsolute(relative) || parts.some((part) => !part || part === '..' || part === '.'))
    throw new Error('Expected a relative project path.');
  let file = root;
  for (const part of parts) {
    file = path.join(file, part);
    const info = await lstat(file).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
    if (info?.isSymbolicLink()) throw new Error('Symlink in project path.');
  }
  return file;
}

export async function projectLockDigest(project, config) {
  return sha256(await readFile(await projectPath(project, config.toolchain.lockFile)));
}

export async function privateCopy(project, destination) {
  await mkdir(destination, { recursive: true, mode: 0o700 });
  const config = JSON.parse(await readFile(path.join(project, 'apexrest.json'), 'utf8'));
  const lock = await projectPath(project, config.toolchain.lockFile);
  const targetLock = await projectPath(destination, config.toolchain.lockFile);
  const source = await projectPath(project, config.application.sourceDir);
  const targetSource = await projectPath(destination, config.application.sourceDir);
  await mkdir(path.dirname(targetLock), { recursive: true, mode: 0o700 });
  await cp(lock, targetLock);
  await writeFile(path.join(destination, 'apexrest.json'), JSON.stringify(config, null, 2), { mode: 0o600 });
  await cp(source, targetSource, { recursive: true });
  return destination;
}
export async function fileInventory(directory, prefix = '') {
  const result = {};
  for (const entry of await readdir(path.join(directory, prefix), { withFileTypes: true })) {
    if (entry.isSymbolicLink()) throw new Error('Symlink in private input.');
    const file = path.join(prefix, entry.name);
    if (entry.isDirectory()) Object.assign(result, await fileInventory(directory, file));
    else result[file] = sha256(await readFile(path.join(directory, file)));
  }
  return Object.fromEntries(Object.entries(result).sort(([a], [b]) => a.localeCompare(b)));
}
export async function coreHelpers(directory) {
  const outfile = path.resolve(directory, 'core-helpers.mjs');
  await mkdir(directory, { recursive: true, mode: 0o700 });
  await build({
    stdin: {
      contents:
        "export {resolveConnection} from './packages/core/src/connections.ts'; export {readLocalEnv} from './packages/core/src/local-env.ts';",
      resolveDir: process.cwd(),
      loader: 'ts',
    },
    outfile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
  });
  return import(outfile);
}
export function machineFingerprint() {
  return { platform: process.platform, arch: process.arch, cpu: os.cpus()[0]?.model, node: process.version };
}

// test.env also exists as literal indented section/key: value notes. The core
// reader verifies ignored, untracked, regular-file access before parsing fails.
// Accept that narrow legacy notation without evaluating or expanding values.
export async function readQualificationEnv(file, helpers) {
  try {
    return await helpers.readLocalEnv(file);
  } catch (error) {
    if (error.code !== 'ENV_FILE_INVALID') throw error;
    const result = Object.create(null);
    let section = '';
    for (const line of (await readFile(file, 'utf8')).split(/\r?\n/)) {
      if (!line.trim() || line.trimStart().startsWith('#')) continue;
      const match = /^\s*([A-Za-z_][A-Za-z0-9_ -]*)\s*:\s*(.*)$/.exec(line);
      if (!match) throw new Error('Unrecognized literal test.env notation.');
      if (!match[2]) {
        section = match[1].trim();
        continue;
      }
      const key = [section, match[1].trim()].filter(Boolean).join('.');
      if (Object.hasOwn(result, key)) throw new Error('Duplicate literal test.env entry.');
      let value = match[2];
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))
        value = value.slice(1, -1);
      result[key] = value;
    }
    return result;
  }
}
