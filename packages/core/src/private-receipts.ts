import { randomBytes } from 'node:crypto';
import { lstat, mkdir, readFile } from 'node:fs/promises';
import { managedHome } from './config.ts';
import { exists, publishOnce } from './fs.ts';
import { safePath } from './composer/formats.ts';

/** Only the local machine can sign evidence. A project can never supply the key. */
export async function privatePath(file: string, directory = false) {
  const stat = await lstat(file);
  if (
    !process.getuid ||
    stat.uid !== process.getuid() ||
    (stat.mode & 0o077) !== 0 ||
    (directory ? !stat.isDirectory() : !stat.isFile() || stat.size > 32768)
  )
    throw Error('Unsupported private receipt storage.');
  return stat;
}
export async function receiptStorage(kind: 'validation-receipts-v1' | 'page-pairs-v1') {
  const home = managedHome();
  await mkdir(home, { recursive: true, mode: 0o700 });
  const state = await safePath(home, kind);
  await mkdir(state, { recursive: true, mode: 0o700 });
  await privatePath(state, true);
  const signer = await safePath(state, 'integrity.key');
  if (!(await exists(signer))) await publishOnce(signer, randomBytes(32).toString('hex'));
  await privatePath(signer);
  const secret = await readFile(signer, 'utf8');
  if (!/^[a-f0-9]{64}$/u.test(secret)) throw Error('Missing receipt protection.');
  return { state, secret };
}
