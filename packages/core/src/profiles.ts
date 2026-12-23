import registry from '../../../toolchains/compatibility.json' with { type: 'json' };
import { toolchainProfile, type ProjectContext } from './config.ts';
import { contained } from './fs.ts';
import { sourceMmdVersion } from './compatibility.ts';

// Only reviewed, shipped profiles can become defaults. A patch of a cloud
// service does not change the APEXlang release or the vendor MMD build.
export const reviewedProfiles = registry.profiles
  .filter(({ apex }) => toolchainProfile.safeParse(apex).success)
  .sort((a, b) => b.apex.localeCompare(a.apex, 'en', { numeric: true }));
export const latestRelease = toolchainProfile.parse(reviewedProfiles[0]?.apex);

// Keep the original lock name stable for projects pinned to the first profile.
export const profileLockName = (release = latestRelease) =>
  release === '26.1' ? 'toolchain.lock.json' : `toolchain-${release}.lock.json`;

export function releaseFromMmd(mmd: string | null) {
  const existing = toolchainProfile.safeParse(mmd?.split('.').slice(0, 2).join('.'));
  return existing.success ? existing.data : latestRelease;
}

export async function projectRelease(ctx: ProjectContext) {
  if (ctx.config.toolchain.profile) return ctx.config.toolchain.profile;
  const source = await contained(ctx.root, ctx.config.application.sourceDir);
  await contained(ctx.root, ctx.config.application.sourceDir + '/.apex/apexlang.json');
  return releaseFromMmd(await sourceMmdVersion(source));
}
