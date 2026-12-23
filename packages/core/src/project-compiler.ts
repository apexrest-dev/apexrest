import path from 'node:path';
import { searchPath } from '../../installer/src/command.ts';
import { managedHome, type ProjectContext } from './config.ts';
import { contained, exists, readJson } from './fs.ts';
import { reviewedProfiles } from './profiles.ts';
import { readMmdVersion } from './compatibility.ts';

export interface LockArtifact {
  id: string;
  version: string;
  os?: string;
  arch?: string;
}

export function pinnedSqlcl(
  lock: { artifacts?: LockArtifact[] },
  os: string = process.platform,
  arch: string = process.arch,
) {
  return lock.artifacts?.find((a) => a.id === 'sqlcl' && (a.os ?? os) === os && (a.arch ?? arch) === arch)
    ?.version;
}

export async function projectCompilerBuild(ctx: ProjectContext) {
  const file = await contained(ctx.root, ctx.config.toolchain.lockFile);
  if (!(await exists(file))) return;
  return pinnedSqlcl((await readJson(file)) as { artifacts?: LockArtifact[] });
}

/** A loose APEXlang tree may supply its own metadata or borrow it from an enclosing project. */
export async function metadataCompilerBuild(metadataFile: string) {
  const mmd = await readMmdVersion(metadataFile);
  return reviewedProfiles.find((profile) => profile.mmd === mmd)?.sqlcl;
}

/** Project files may select a reviewed build, never an executable or a download URL. */
export async function compilerForBuild(build: string | undefined, installed?: string) {
  if (process.env.APEXREST_SQLCL) return process.env.APEXREST_SQLCL;
  if (!build || !reviewedProfiles.some((profile) => profile.sqlcl === build)) return installed;
  const base = path.join(managedHome(), 'toolchains', 'sqlcl');
  const executable = path.join(base, build, 'sqlcl', 'bin', process.platform === 'win32' ? 'sql.exe' : 'sql');
  if (await exists(executable)) return executable;
  // A stale managed installation must not hide a matching SQLcl on the user's PATH.
  // requireCapability checks the actual build before any compiler operation.
  if (installed && !installed.startsWith(base + path.sep)) return installed;
  return (await searchPath(process.platform === 'win32' ? 'sql.exe' : 'sql')) ?? installed;
}
