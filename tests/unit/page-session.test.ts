import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdir, rename, rm, writeFile, readFile } from 'node:fs/promises';
import { fixture } from '../fixtures/project.ts';
import { exists } from '../../packages/core/src/fs.ts';
import {
  BrokerPages,
  PageSession,
  brokerPages,
  currentPageSession,
} from '../../packages/core/src/page-session.ts';
import { currentReadScope, withFreshConnectedReads } from '../../packages/core/src/sqlcl-read-scope.ts';
import type { WarmImportServer } from '../../packages/core/src/sqlcl-warm.ts';

async function setup(t: test.TestContext) {
  const { ctx } = await fixture();
  const servers: { cwd: string; closed: number; user?: string }[] = [];
  const factory = async (cwd: string) => {
    const state: { cwd: string; closed: number; user?: string } = { cwd, closed: 0 };
    servers.push(state);
    return {
      close: async () => {
        state.closed++;
      },
      connectForApply: (name: string) => {
        state.user = name;
      },
    } as unknown as WarmImportServer;
  };
  const pool = new BrokerPages();
  t.after(async () => {
    await pool.close();
    await rm(ctx.root, { force: true, recursive: true });
  });
  return { ctx, servers, factory, pool };
}

test('reuse a reader only for the same broker target, allocate fresh offline writers and close on failure', async (t) => {
  const { ctx, factory, pool, servers } = await setup(t);
  let reader: string | undefined, id: string | undefined;
  await pool.run(async () => {
    assert.equal(brokerPages(), pool);
    await pool.use('a', async () => {
      const session = currentPageSession()!;
      assert.equal(session.reader, currentReadScope());
      reader = session.reader;
      await withFreshConnectedReads(async () => {
        assert.notEqual(currentReadScope(), reader);
        assert.equal(currentPageSession(), undefined);
      });
      await session.prepare(ctx, 4, factory);
      assert.equal(servers.length, 2);
      id = session.runId!;
      assert.ok(id);
      session.qualified = { target: 'a', workspace: '123', alias: 'TEST' };
      await session.connectReader('dev');
      const first = servers[0]!;
      assert.equal(first.user, 'dev');
      assert.equal(await session.take('wrong', first.cwd), undefined);
      assert.equal(await session.take(id, path.dirname(first.cwd)), undefined);
      const writer = (await session.take(id, first.cwd))!;
      assert.ok(writer);
      assert.equal(await session.take(id, first.cwd), undefined);
      await writer.close();
    });
    assert.equal(servers.length, 4);
    assert.ok(servers.slice(0, 2).every((s) => s.closed === 1));
    assert.ok(servers.slice(2).every((s) => !s.user && !s.closed));
    await assert.rejects(
      pool.use('a', async () => {
        const session = currentPageSession()!;
        assert.equal(session.reader, reader);
        assert.notEqual(session.runId, id);
        throw new Error('drift');
      }),
      /drift/u,
    );
    assert.ok(servers.every((s) => s.closed === 1));
    await pool.use('a', async () => {
      const session = currentPageSession()!;
      assert.notEqual(session.reader, reader);
      reader = session.reader;
      await session.prepare(ctx, 1, factory);
    });
    await pool.use('b', async () => {
      assert.notEqual(currentPageSession()!.reader, reader);
      assert.ok(servers.every((s) => s.closed === 1));
    });
  });
  assert.equal(brokerPages(), undefined);
  assert.equal(currentPageSession(), undefined);
});
test('refuse replaced or populated warm directories and never remove a journal', async (t) => {
  const { ctx, factory, servers } = await setup(t);
  const session = new PageSession();
  await session.prepare(ctx, 2, factory);
  const [a, b] = servers;
  await rename(a!.cwd, a!.cwd + '-moved');
  await mkdir(a!.cwd);
  const journal = path.join(b!.cwd, 'do-not-delete.json');
  await writeFile(journal, 'retained');
  assert.equal(await session.take(session.runId!, a!.cwd), undefined);
  assert.equal(await session.take(session.runId!, b!.cwd), undefined);
  await session.close();
  assert.ok(servers.every((s) => s.closed === 1));
  assert.equal(await readFile(journal, 'utf8'), 'retained');
});
test('preparation failure drops all optional slots without blocking the normal path', async (t) => {
  const { ctx, factory, servers } = await setup(t);
  const session = new PageSession();
  await session.prepare(ctx, 2, async (cwd) => {
    if (servers.length) throw Error('unavailable');
    return factory(cwd);
  });
  assert.equal(session.runId, undefined);
  assert.equal(servers[0]!.closed, 1);
  assert.equal(await exists(servers[0]!.cwd), false);
  await session.close();
});
test('overlapping intents never share a leased reader or retain two idle reservations', async (t) => {
  const { ctx, servers, pool, factory } = await setup(t);
  const readers = new Set<string>();
  await Promise.all(
    ['a', 'a', 'b'].map((key) =>
      pool.use(key, async () => {
        readers.add(currentPageSession()!.reader);
        currentPageSession()!.qualified = { target: key, workspace: '123', alias: 'TEST' };
        await currentPageSession()!.prepare(ctx, 2, factory);
      }),
    ),
  );
  assert.equal(readers.size, 3);
  assert.equal(servers.filter((s) => !s.closed).length, 2);
  await pool.close();
  assert.ok(servers.every((s) => s.closed === 1));
});

test('only untouched compilers from a qualified synchronization can serve the next ship', async (t) => {
  const { ctx, factory, pool, servers } = await setup(t);
  let id: string | undefined;
  await pool.use('a', async () => {
    const sync = currentPageSession()!;
    await sync.prime(ctx, factory);
    id = sync.runId;
    assert.ok(id);
    sync.qualified = { target: 'a', workspace: '123', alias: 'TEST' };
  });
  assert.equal(servers.length, 2);
  assert.ok(servers.every((s) => !s.user && !s.closed));
  await pool.use('a', async () => {
    const ship = currentPageSession()!;
    assert.equal(ship.runId, id);
    await ship.prepare(ctx, 2, factory);
    assert.equal(servers.length, 2);
    await ship.connectReader('test');
    ship.qualified = { target: 'a', workspace: '123', alias: 'TEST' };
    const one = await ship.take(id!, servers[0]!.cwd);
    assert.ok(one);
    await one.close();
  });
  assert.equal(servers.length, 4);
  assert.ok(servers.slice(0, 2).every((s) => s.closed === 1 && s.user === 'test'));
  await pool.use('a', async () => {
    const unqualified = currentPageSession()!;
    // The prior job qualified. This one did not.
    assert.ok(unqualified.qualified);
    await unqualified.prepare(ctx, 2, factory);
  });
  assert.ok(servers.every((s) => s.closed === 1));
  await pool.use('a', async () => {
    const used = currentPageSession()!;
    used.qualified = { target: 'a', workspace: '123', alias: 'TEST' };
    await used.prime(ctx, factory);
    await used.connectReader('test');
  });
  assert.ok(servers.every((s) => s.closed === 1));
});

test('a pending replacement is offline, single-use and discarded when an in-flight job fails', async (t) => {
  const { ctx, factory, pool, servers } = await setup(t);
  let launch!: () => void;
  const launched = new Promise<void>((resolve) => {
    launch = resolve;
  });
  let id: string | undefined;
  const request = pool.use('a', async () => {
    const session = currentPageSession()!;
    session.qualified = { target: 'a', workspace: '123', alias: 'TEST' };
    session.resume(100);
    await session.prepare(ctx, 2, async (cwd) => {
      const writer = await factory(cwd);
      if (servers.length === 4) launch();
      return writer;
    });
    id = session.runId!;
    for (const writer of servers.slice()) {
      session.startReplacement(id);
      const active = await session.take(id, writer.cwd);
      assert.ok(active);
      await active.close();
    }
    assert.equal(session.startReplacement('unrelated'), false);
    assert.equal(session.startReplacement(id), true);
    assert.equal(session.startReplacement(id), false);
    await launched;
    assert.equal(session.runId, id);
    await session.connectReader('test');
    assert.equal(servers.length, 4);
    assert.ok(servers.slice(2).every((w) => !w.user && !w.closed && !w.cwd.includes(id!)));
    throw Error('drift');
  });
  await assert.rejects(request, /drift/u);
  assert.ok(servers.every((w) => w.closed === 1));
  assert.equal(await exists(servers[2]!.cwd), false);
});

test('interactive and long-idle deliveries defer replacement until success', async (t) => {
  const { ctx, factory, servers } = await setup(t);
  const session = new PageSession();
  t.after(() => session.close());
  session.qualified = { target: 'a', workspace: '123', alias: 'TEST' };
  for (const gap of [undefined, 5000, 35000]) {
    if (gap === 35000) session.resume(100);
    if (gap !== undefined) session.resume(gap);
    await session.prepare(ctx, 2, factory);
    const id = session.runId!;
    const size = servers.length;
    for (const writer of servers.slice(-2)) {
      const handle = await session.take(id, writer.cwd);
      assert.ok(handle);
      await handle.close();
    }
    assert.equal(session.startReplacement(id), false);
    assert.ok(await session.advance());
    assert.notEqual(session.runId, id);
    assert.equal(servers.length, size + 2);
    assert.ok(servers.slice(-2).every((w) => !w.user && !w.closed));
  }
});

test('adjust the offline reserve to the new request before any saved-name login', async (t) => {
  const { ctx, factory, servers } = await setup(t);
  const session = new PageSession();
  t.after(() => session.close());
  await session.prime(ctx, factory);
  session.qualified = { target: 'a', workspace: '123', alias: 'TEST' };
  assert.ok(await session.advance());
  const reserved = session.runId;
  await session.prepare(ctx, 1, factory);
  assert.equal(session.runId, reserved);
  await session.connectReader('dev');
  assert.equal(servers.length, 2);
  assert.equal(servers[0]!.user, 'dev');
  assert.equal(servers[1]!.user, undefined);
  assert.equal(servers[1]!.closed, 1);
  assert.ok(await session.advance());
  assert.equal(servers.length, 3);
  const next = session.runId!;
  await session.prepare(ctx, 4, factory);
  assert.equal(session.runId, next);
  assert.equal(servers.length, 6);
  assert.ok(servers.slice(2).every((s) => !s.user && !s.closed && s.cwd.includes(next)));
  await session.connectReader('dev');
  assert.ok(servers.slice(2, 4).every((s) => s.user === 'dev'));
  assert.ok(servers.slice(4).every((s) => !s.user && !s.closed));
});

test('reject the entire reservation before login when any writer directory changed', async (t) => {
  const { ctx, factory, servers } = await setup(t);
  const session = new PageSession();
  t.after(() => session.close());
  await session.prepare(ctx, 2, factory);
  const journal = path.join(servers[1]!.cwd, 'retained.json');
  await writeFile(journal, 'retained');
  await session.connectReader('dev');
  assert.equal(session.runId, undefined);
  assert.ok(servers.every((s) => s.closed === 1 && !s.user));
  assert.equal(await readFile(journal, 'utf8'), 'retained');
});

test('a brief single batch keeps recently used offline slots without extra logins', async (t) => {
  const { ctx, factory, servers } = await setup(t);
  const session = new PageSession();
  t.after(() => session.close());
  const open = () => servers.filter((s) => !s.closed);
  const ids = new Set<string>();
  const complete = async (count: number, actual: number, expectedWidth: number) => {
    await session.prepare(ctx, count, factory);
    const id = session.runId!;
    assert.ok(!ids.has(id));
    ids.add(id);
    const available = open();
    assert.ok(available.every((w) => !w.user && w.cwd.includes(id)));
    assert.equal(available.length, count);
    await session.connectReader('test');
    assert.equal(available.filter((w) => w.user === 'test').length, Math.min(count, 2));
    session.qualified = { target: 'a', workspace: '123', alias: 'TEST' };
    for (const w of available.slice(0, actual)) {
      const server = await session.take(id, w.cwd);
      assert.ok(server);
      await server.close();
    }
    assert.equal(session.startReplacement('wrong', 4), false);
    session.startReplacement(id, actual);
    assert.ok(await session.advance());
    assert.equal(open().length, expectedWidth);
    assert.ok(open().every((w) => !w.user && w.cwd.includes(session.runId!)));
  };
  await complete(2, 2, 2);
  await complete(1, 1, 2);
  await complete(4, 4, 4);
  // Only idle gaps count. Extra processes remain offline and leave when
  // the cumulative gap reaches the probe interval, even across many jobs.
  session.resume(12_000);
  await complete(1, 1, 4);
  session.resume(12_000);
  await complete(2, 2, 4);
  session.resume(6_001);
  await complete(1, 1, 2);
  session.resume(31_000);
  await complete(1, 1, 1);
  // A requested upper limit is not evidence that four groups were needed.
  await complete(4, 2, 2);
  await complete(3, 3, 3);
  session.resume(31_000);
  await complete(2, 2, 2);
});

test('additional offline compilers stay disconnected and are retired on a failed wide job', async (t) => {
  const { ctx, factory, pool, servers } = await setup(t);
  await pool.use('a', async () => {
    const session = currentPageSession()!;
    await session.prime(ctx, factory);
    session.qualified = { target: 'a', workspace: '123', alias: 'TEST' };
  });
  await assert.rejects(
    pool.use('a', async () => {
      const session = currentPageSession()!;
      session.resume(0);
      await session.prepare(ctx, 4, factory);
      const id = session.runId!;
      assert.equal(servers.length, 4);
      await session.connectReader('dev');
      for (const [index, w] of servers.slice().entries()) {
        assert.equal(w.user, index < 2 ? 'dev' : undefined);
        const compiler = await session.take(id, w.cwd);
        assert.ok(compiler);
        await compiler.close();
      }
      assert.equal(session.startReplacement(id, 4), true);
      throw new Error('injected failure after partitioning');
    }),
    /injected failure/,
  );
  assert.equal(servers.length, 8);
  assert.ok(servers.every((w) => w.closed === 1));
  assert.ok(servers.slice(2).every((w) => !w.user));
});
