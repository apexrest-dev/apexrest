import path from 'node:path';
import { lstat, realpath, readdir } from 'node:fs/promises';
import { hash, hashFile, canonical } from './fs.ts';
import { VERSION } from './version.ts';

const digest = (value: unknown) => hash(canonical(value));
const libraryHashes = new Map<string, { stat: string; sha: string }>();
async function mark(file: string) {
  const s = await lstat(file, { bigint: true });
  if (!s.isFile()) throw Error('Unsupported toolchain file');
  return [s.dev, s.ino, s.ctimeNs, s.mtimeNs, s.size, s.mode].join(':');
}
/** Memoize only installed binaries under kernel ctime and inode. Application inputs are always read. */
async function binary(file: string) {
  const stat = await mark(file);
  const saved = libraryHashes.get(file);
  if (saved?.stat === stat) return saved.sha;
  const sha = await hashFile(file);
  if (stat !== (await mark(file))) throw Error('Installation changed while hashing.');
  if (libraryHashes.size >= 1024) libraryHashes.delete(libraryHashes.keys().next().value!);
  libraryHashes.set(file, { stat, sha });
  return sha;
}
async function libraries(root: string, files: string[]) {
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) await libraries(full, files);
    else if (entry.isFile()) files.push(full);
    else throw Error('Unsupported installation layout.');
    if (files.length > 800) throw Error('Unknown compiler layout.');
  }
}
/** The supported scope is a pinned CLI installation and a named Java home on this machine. */
export async function installationIdentity(
  executable: string,
  javaHome: string | undefined,
  transportMark: string | undefined,
) {
  if (
    !transportMark ||
    !path.isAbsolute(executable) ||
    !javaHome ||
    !path.isAbsolute(javaHome) ||
    !process.getuid
  )
    return;
  const sql = await realpath(executable),
    jre = await realpath(javaHome);
  const files = [sql, path.join(jre, 'release'), path.join(jre, 'bin/java'), path.join(jre, 'lib/modules')];
  const lib = path.join(path.dirname(path.dirname(sql)), 'lib');
  await libraries(lib, files);
  if (
    !['apexlang-compiler.jar', 'dbtools-apex.jar'].every((name) =>
      files.some((f) => path.basename(f) === name),
    )
  )
    return;
  files.sort();
  const leaves = [];
  for (let i = 0; i < files.length; i += 6) {
    const results = await Promise.allSettled(files.slice(i, i + 6).map(binary));
    for (const entry of results) {
      if (entry.status === 'rejected') throw entry.reason;
      leaves.push(entry.value);
    }
  }
  const locale = Object.fromEntries(
    [
      'NLS_LANG',
      'TZ',
      'LANG',
      'LC_ALL',
      'LC_CTYPE',
      'LC_NUMERIC',
      'ORA_SDTZ',
      'CLASSPATH',
      'SQLCL_JAVA_OPTS',
    ].map((name) => [name, process.env[name] ?? null]),
  );
  return digest({
    version: 1,
    cli: VERSION,
    platform: process.platform,
    arch: process.arch,
    transportMark,
    files,
    leaves,
    locale,
  });
}
