import { createHmac } from 'node:crypto';
import { readFile, readdir, unlink } from 'node:fs/promises';
import { z } from 'zod';
import { safePath } from './composer/formats.ts';
import { canonical, atomicWrite } from './fs.ts';
import { privatePath, receiptStorage } from './private-receipts.ts';
import type { PageWitness } from './page-export-proof.ts';

// The signature protects the initial pair. It authorizes no operations, and
// cannot replace a live export, compiler invocation or a deployment grant.
const sha = z.string().regex(/^[a-f0-9]{64}$/u);
const shape = z.strictObject({
  version: z.literal(1),
  binding: sha,
  at: z.number().int().positive(),
  witness: z.strictObject({
    native: sha,
    layout: sha,
    apexlang: sha,
    pages: z.number().int().positive(),
    captions: z.number().int().nonnegative(),
    gridReferences: z.number().int().nonnegative(),
  }),
});
const name = /^([a-f0-9]{64})\.json$/u;
export const PAIR_MAX_AGE = 24 * 60 * 60_000;
const sign = (secret: string, body: unknown) =>
  createHmac('sha256', secret).update(canonical(body)).digest('hex');
export async function loadPagePair(binding: string) {
  try {
    sha.parse(binding);
    const { state, secret } = await receiptStorage('page-pairs-v1');
    const file = await safePath(state, binding + '.json');
    await privatePath(file);
    const parsed = z
      .strictObject({ body: shape, signature: sha })
      .parse(JSON.parse(await readFile(file, 'utf8')));
    const { body, signature } = parsed;
    if (
      body.binding !== binding ||
      sign(secret, body) !== signature ||
      body.at > Date.now() ||
      Date.now() - body.at >= PAIR_MAX_AGE
    )
      return;
    return { witness: body.witness, at: body.at };
  } catch {
    // A missing, old, partial, substituted or untrusted record is a miss.
    return;
  }
}
export async function savePagePair(binding: string, witness: PageWitness, at: number) {
  try {
    const body = shape.parse({ version: 1, binding, at, witness });
    const { state, secret } = await receiptStorage('page-pairs-v1');
    const file = await safePath(state, binding + '.json');
    await atomicWrite(file, JSON.stringify({ body, signature: sign(secret, body) }));
    const previous = (await readdir(state)).filter((f) => name.test(f) && f !== binding + '.json');
    if (previous.length >= 16) {
      const files = [];
      for (const path of previous) {
        const full = await safePath(state, path);
        const info = await privatePath(full);
        files.push({ full, at: info.mtimeMs });
      }
      for (const entry of files.sort((a, b) => b.at - a.at).slice(15)) await unlink(entry.full);
    }
  } catch {
    // Optional on unsupported filesystems. In-memory use is still isolated.
  }
}
