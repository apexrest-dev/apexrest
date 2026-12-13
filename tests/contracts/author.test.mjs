import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { cp, mkdtemp, realpath, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

test('26.2 paged MCP and CLI keep worker handoffs separate from a single parallel page commit', async (t) => {
  const project = await realpath(await mkdtemp(path.join(tmpdir(), 'apexrest-host-contract-')));
  const env = {
    ...process.env,
    APEXREST_HOME: path.join(project, 'private-home'),
    APEXREST_USAGE: '0',
    APEXREST_PREWARM: '0',
  };
  const client = new Client({ name: 'worker-round-trip', version: '1' });
  t.after(async () => {
    await client.close();
    await rm(project, { recursive: true, force: true });
  });
  const runtime = path.resolve('dist/runtime');
  await cp('dist/resources/components-26.2/recipes/_scaffold', path.join(project, 'app'), {
    recursive: true,
  });
  await cp('dist/resources/toolchains/toolchain-26.2.lock.json', path.join(project, 'toolchain.json'));
  await writeFile(
    path.join(project, 'apexrest.json'),
    JSON.stringify({
      schemaVersion: 1,
      projectId: 'worker-contract',
      application: { sourceDir: 'app', alias: 'coordinator' },
      database: { migrationsDir: 'db/migrations', packagesDir: 'db/packages' },
      environments: {},
      toolchain: { profile: '26.2', lockFile: 'toolchain.json' },
      artifacts: { directory: '.apexrest/artifacts', retentionDays: 7 },
    }),
  );
  const file = path.join(project, 'app/pages/p00031-test.apx');
  const page =
    'page 31 (\n    name: Test\n    title: Initial\n' +
    Array.from(
      { length: 42 },
      (_, n) => '    region test-' + n + ' (\n        type: staticContent\n    )\n',
    ).join('') +
    ')\n';
  await writeFile(file, page);
  const second = path.join(project, 'app/pages/p00032-test.apx');
  await writeFile(second, page.replace('page 31 (', 'page 32 ('));
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [path.join(runtime, 'mcp.mjs')],
      env,
      stderr: 'pipe',
    }),
  );
  const call = async (name, args) => {
    const reply = JSON.parse(
      (await client.callTool({ name, arguments: { project, ...args } })).content[0].text,
    );
    assert.equal(reply.ok, true, JSON.stringify(reply.diagnostics));
    return reply.data;
  };
  const mcp = async (req) => {
    const data = await call('apexrest_project', { action: 'author', request: { version: 1, ...req } });
    if (!data.output?.artifactId) return data;
    let offset = 0,
      content = '';
    while (offset !== null) {
      const part = await call('apexrest_artifact_read', { id: data.output.artifactId, offset });
      content += part.content;
      offset = part.nextOffset;
    }
    const whole = JSON.parse(content).data;
    for (const key of ['contractDigest', 'session', 'planDigest'])
      if (whole[key]) assert.equal(data[key], whole[key]);
    return whole;
  };
  const cli = (req) => {
    const reply = spawnSync(
      process.execPath,
      [
        path.join(runtime, 'apexrest.mjs'),
        'project',
        'author',
        '--project',
        project,
        '--json',
        '--request',
        JSON.stringify({ version: 1, ...req }),
      ],
      { env, encoding: 'utf8' },
    );
    assert.equal(reply.status, 0, reply.stderr + reply.stdout.slice(0, 350));
    return JSON.parse(reply.stdout).data;
  };
  const { profile, sourceRevision } = await mcp({ kind: 'snapshot' });
  const { planDigest } = cli({
    kind: 'changeSet',
    profile,
    sourceRevision,
    operations: [
      {
        op: 'edit',
        id: 'heading',
        page: 31,
        operation: { op: 'set', target: 'page', property: 'title', value: 'Verified heading' },
      },
    ],
  });
  const graph = { kind: 'workers', version: 1, planDigest };
  const plan = await mcp({ ...graph, action: 'plan' });
  assert.equal(plan.contractDigest, cli({ ...graph, action: 'plan' }).contractDigest);
  assert.ok(JSON.stringify(plan).length > 8192);
  const kind = 'exchange';
  const { session } = await mcp({
    kind,
    action: 'open',
    graph,
    contractDigest: plan.contractDigest,
    nodes: [{ id: 'one', capacity: 1, allow: ['page-31'] }],
  });
  const { packet, ticket } = await mcp({ kind, action: 'claim', session, node: 'one' });
  const { output } = cli({ kind, action: 'render', packet, ticket });
  const accepted = await mcp({ kind, action: 'submit', session, output, ticket });
  assert.equal(accepted.tasks[0].status, 'completed');
  assert.equal(cli({ kind, action: 'abort', session }).status, 'aborted');
  assert.equal(await readFile(file, 'utf8'), page);

  const ship = (await client.listTools()).tools.find((tool) => tool.name === 'apexrest_ship');
  assert.ok(ship.inputSchema.properties.authorPlan);
  assert.equal(ship.inputSchema.properties.pageConcurrency.maximum, 4);
  const change = {
    kind: 'changeSet',
    profile,
    sourceRevision,
    operations: [31, 32].map((page) => ({
      op: 'edit',
      id: 'heading-' + page,
      page,
      operation: { op: 'set', target: 'page', property: 'title', value: 'Reviewed ' + page },
    })),
  };
  const parallel = await mcp(change);
  assert.equal(parallel.execution.strategy, 'worker-threads');
  assert.equal(parallel.execution.groups.length, 2);
  assert.equal(parallel.planDigest, cli({ ...change, pageConcurrency: 1 }).planDigest);
  assert.equal(cli(change).planDigest, parallel.planDigest);
  assert.equal(await readFile(file, 'utf8'), page);
  const committed = await mcp({ kind: 'commit', planDigest: parallel.planDigest });
  assert.equal(committed.ship.authorPlan, parallel.planDigest);
  assert.equal(committed.revision, parallel.plannedRevision);
  assert.deepEqual((await mcp({ kind: 'snapshot' })).sourceRevision, parallel.plannedRevision);
  assert.match(await readFile(file, 'utf8'), /title: Reviewed 31/u);
  assert.match(await readFile(second, 'utf8'), /title: Reviewed 32/u);
});
