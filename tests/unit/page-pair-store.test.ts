import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { chmod, copyFile, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { hash } from '../../packages/core/src/fs.ts';
import { loadPagePair, savePagePair, PAIR_MAX_AGE } from '../../packages/core/src/page-pair-store.ts';
test(
  'only a private authenticated pair for this binding can survive a restart',
  { skip: process.platform === 'win32' },
  async (t) => {
    const prior = process.env.APEXREST_HOME;
    const root = await realpath(await mkdtemp(path.join(tmpdir(), 'page-pairs-')));
    process.env.APEXREST_HOME = root;
    t.after(async () => {
      if (prior === undefined) delete process.env.APEXREST_HOME;
      else process.env.APEXREST_HOME = prior;
      await rm(root, { recursive: true, force: true });
    });
    const a = hash('a'),
      b = hash('b');
    const witness = {
      native: hash('native'),
      layout: hash('layout'),
      apexlang: hash('apx'),
      pages: 2,
      captions: 8,
      gridReferences: 0,
    };
    const file = path.join(root, 'page-pairs-v1', a + '.json');
    const at = Date.now();
    assert.equal(await loadPagePair(a), undefined);
    await savePagePair(a, witness, at);
    assert.deepEqual(await loadPagePair(a), { witness, at });
    const other = path.join(root, 'page-pairs-v1', b + '.json');
    await copyFile(file, other);
    assert.equal(await loadPagePair(b), undefined);
    await chmod(file, 0o644);
    assert.equal(await loadPagePair(a), undefined);
    await chmod(file, 0o600);
    const original = await readFile(file, 'utf8');
    await writeFile(file, original.replace(witness.layout, b));
    assert.equal(await loadPagePair(a), undefined);
    await savePagePair(a, witness, at - PAIR_MAX_AGE);
    assert.equal(await loadPagePair(a), undefined);
    await savePagePair(a, witness, at + 60_000);
    assert.equal(await loadPagePair(a), undefined);
    await rm(file);
    await symlink(other, file);
    assert.equal(await loadPagePair(a), undefined);
    await savePagePair(a, witness, at);
    assert.equal(await readFile(other, 'utf8'), original);
  },
);
