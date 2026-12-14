import test from 'node:test';
import { hash } from '../../packages/core/src/fs.ts';
import assert from 'node:assert/strict';
import { WarmImportServer } from '../../packages/core/src/sqlcl-warm.ts';
import type { SqlclMcpClient } from '../../packages/core/src/sqlcl-mcp.ts';

/** A scripted stand-in for the restricted SQLcl server: records what was sent to it. */
function fake(
  options: { refusesHost?: boolean; connectFails?: boolean; executeFails?: boolean; hang?: boolean } = {},
) {
  const sent: string[] = [];
  const client = {
    alive: true,
    async open() {},
    async connect(name: string) {
      sent.push(`connect ${name}`);
      if (options.connectFails) throw new Error('connection refused');
      return { isError: false };
    },
    async execute(command: string, _options: unknown, _write: () => boolean) {
      sent.push(command);
      if (command.startsWith('host '))
        return {
          text: options.refusesHost === false ? 'APEXREST_RESTRICT_PROBE' : 'SP2-0738: Restricted command',
        };
      if (command.startsWith('apex validate')) return { text: 'ok' };
      if (options.hang) await new Promise((resolve) => setTimeout(resolve, 200));
      if (options.executeFails) throw new Error('transport lost');
      return { text: 'Import done\nAPEXREST_DONE' };
    },
    text(result: { text: string }) {
      return result.text;
    },
    async close() {
      client.alive = false;
    },
  };
  return { client: client as unknown as SqlclMcpClient, sent };
}

const request = { executable: 'sql', restrictLevel: '2', warmup: 'apex validate -input x', cwd: '/tmp' };
const run = (server: WarmImportServer, signal?: AbortSignal) =>
  server.run({
    connectionName: 'dev',
    completionMarker: 'APEXREST_DONE',
    input: 'apex import ...',
    ...(signal ? { signal } : {}),
  });

test('a server that does not refuse HOST is never used: the ordinary import process runs', async () => {
  const { client, sent } = fake({ refusesHost: false });
  assert.equal(await run(new WarmImportServer(request, client)), undefined);
  assert.equal(sent.includes('apex import ...'), false);
  assert.equal(
    sent.some((line) => line.startsWith('connect')),
    false,
  );
});

test('a failed connection submits nothing and falls back', async () => {
  const { client, sent } = fake({ connectFails: true });
  assert.equal(await run(new WarmImportServer(request, client)), undefined);
  assert.equal(sent.includes('apex import ...'), false);
});

test('after the batch is submitted a failure is never a fallback: it is reported as an interrupted import', async () => {
  const { client, sent } = fake({ executeFails: true });
  const server = new WarmImportServer(request, client);
  await assert.rejects(run(server));
  assert.ok(sent.includes('apex import ...'));
  // One server, one import: it is closed and never runs a second batch.
  assert.equal(await run(server), undefined);
});

test('cancellation after submission reports cancelled, not a fallback', async () => {
  const { client } = fake({ hang: true });
  const controller = new AbortController();
  const server = new WarmImportServer(request, client);
  const pending = run(server, controller.signal);
  setTimeout(() => controller.abort(), 20);
  const result = await pending;
  // The fake finishes its batch; the result must still be a real result or an interruption, never undefined.
  assert.notEqual(result, undefined);
});

test('a successful import returns the server output and closes the server', async () => {
  const { client } = fake();
  const server = new WarmImportServer(request, client);
  const result = await run(server);
  assert.match(String(result?.stdout ?? ''), /APEXREST_DONE/u);
  assert.equal((client as unknown as { alive: boolean }).alive, false);
});

test('a reserved compiler checks its process options and logs in once before a single authorized import', async () => {
  const { client, sent } = fake();
  const server = new WarmImportServer(request, client);
  assert.ok(server.matches(request));
  for (const other of [
    { ...request, executable: 'other' },
    { ...request, cwd: '/new' },
    { ...request, warmup: 'changed' },
    { ...request, restrictLevel: '1' },
    { ...request, env: { TNS_ADMIN: '/new' } },
    { ...request, env: { JAVA_HOME: '/new' } },
  ])
    assert.equal(server.matches(other), false);
  server.connectForApply('dev');
  server.connectForApply('dev');
  await server.readiness;
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(sent.includes('apex import ...'), false);
  assert.match((await run(server))!.stdout, /APEXREST_DONE/u);
  assert.equal(server.matches(request), false);
  assert.equal(await run(server), undefined);
  assert.deepEqual(sent.slice(-2), ['connect dev', 'apex import ...']);
  assert.equal(sent.filter((s) => s.startsWith('connect')).length, 1);
});

test('failed or mismatched early login, cancellation and restriction failure never submit', async () => {
  for (const kind of ['wrong', 'cancel', 'failure', 'unrestricted', 'closed']) {
    const { client, sent } = fake({ connectFails: kind === 'failure', refusesHost: kind !== 'unrestricted' });
    const server = new WarmImportServer(request, client);
    server.connectForApply(kind === 'wrong' ? 'different' : 'dev');
    const control = new AbortController();
    if (kind === 'cancel') control.abort();
    if (kind === 'closed') await server.close();
    assert.equal(await run(server, control.signal), undefined);
    assert.ok(!sent.includes('apex import ...'));
    if (kind === 'unrestricted') assert.ok(!sent.some((s) => s.startsWith('connect')));
    await server.close();
  }
});

test('verify the optional early login with a fixed identity query before accepting an import', async () => {
  const expected = {
    databaseIdentity: { dbUniqueName: 'DEMO', serviceName: 'demo_high' },
    parsingSchema: 'APP',
  };
  const digest = hash('DEMO\ndemo_high\nAPP').toUpperCase();
  for (const kind of ['valid', 'mismatch', 'invalid', 'lost']) {
    const { client, sent } = fake();
    const execute = client.execute.bind(client);
    client.execute = async (command, options, mutation) => {
      if (!command.includes('APEXREST_LOGIN_')) return execute(command, options, mutation);
      sent.push(command);
      assert.equal(mutation(), false);
      if (kind === 'lost') throw new Error('lost');
      return {
        text:
          kind === 'valid'
            ? 'APEXREST_LOGIN_PROBE_OK\n'
            : kind === 'invalid'
              ? 'APEXREST_LOGIN_PROBE_OK_EXTRA'
              : 'ORA-01403\nAPEXREST_LOGIN_PROBE_OK',
      } as unknown as Awaited<ReturnType<SqlclMcpClient['execute']>>;
    };
    const server = new WarmImportServer(request, client);
    server.connectForApply('dev', expected);
    const result = await run(server);
    assert.equal(!!result, kind === 'valid');
    assert.equal(sent.includes('apex import ...'), kind === 'valid');
    const probes = sent.filter((s) => s.includes('APEXREST_LOGIN_'));
    assert.equal(probes.length, 1);
    assert.ok(probes[0]!.includes("variable p_login varchar2(64) = '" + digest + "'"));
    assert.match(probes[0]!, /select 1 into matched from dual/u);
    assert.doesNotMatch(probes[0]!, /\b(?:DEMO|APP|demo_high|insert|delete|update|import|commit)\b/iu);
    await server.close();
  }
});
