import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { workerFixture } from '../fixtures/workers.ts';
import { loadProject } from '../../packages/core/src/config.ts';
import { inventory } from '../../packages/core/src/fs.ts';
import { revisionOf } from '../../packages/core/src/revision.ts';
import { assertReadable } from '../../packages/core/src/source-lease.ts';
import { commitWrites, recoverWrites } from '../../packages/core/src/source-journal.ts';

const marker = '--interrupt-private-journal';
if (process.argv[2] === marker) {
  const ctx = await loadProject(process.argv[3]!);
  await commitWrites(ctx, process.argv[4]!, {
    boundary: async (phase) => {
      // The replacement is durable but the per-file checkpoint and lock cleanup have not run.
      if (phase === 'after-write') process.exit(86);
    },
  });
  throw Error('Expected to exit between replacement and checkpoint.');
} else
  for (const action of ['restore', 'resume'] as const) {
    test('a dead source writer leaves a recoverable uncheckpointed postimage for ' + action, async (t) => {
      const { ctx, plan, app, source } = await workerFixture(t);
      const child = spawnSync(
        process.execPath,
        [fileURLToPath(import.meta.url), marker, ctx.root, plan.planDigest],
        { encoding: 'utf8', timeout: 30000 },
      );
      assert.equal(child.status, 86, child.stderr);
      const journal = JSON.parse(
        await readFile(path.join(ctx.root, '.apexrest/authoring/journal.json'), 'utf8'),
      );
      assert.equal(journal.phase, 'writing');
      assert.deepEqual(journal.completed, []);
      assert.notDeepEqual(await inventory(app), source);
      assert.throws(() => assertReadable(ctx.root), { code: 'RECOVERY_REQUIRED' });
      const request = {
        version: 1,
        kind: 'recover',
        planDigest: plan.planDigest,
        journalId: journal.id,
        action,
      } as const;
      const review = await recoverWrites(ctx, request);
      assert.ok('recoveryDigest' in review);
      assert.equal(review.remaining.length, action === 'resume' ? plan.writeSet.length - 1 : 1);
      const accepted = { ...request, expectedRecoveryDigest: review.recoveryDigest };
      const result = await recoverWrites(ctx, accepted);
      const revision = action === 'resume' ? plan.plannedRevision : plan.sourceRevision;
      assert.equal(result.revision, revision);
      assertReadable(ctx.root);
      const again = await recoverWrites(ctx, accepted);
      assert.ok('reused' in again && again.reused);
      assert.equal(revisionOf(await inventory(app)), revision);
    });
  }
