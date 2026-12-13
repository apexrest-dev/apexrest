import { assertReadable } from './source-lease.ts';
import path from 'node:path';
import { cp, mkdir, lstat, readdir, writeFile, mkdtemp, rm, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { contained, exists, inventory, atomicWrite, withLock, canonical, hash, readJson } from './fs.ts';
import { loadProject, parse, refName, environment, toolchainProfile, managedHome } from './config.ts';
import type { ProjectContext, ProjectConfig } from './config.ts';
import { Fault } from './result.ts';
import { OracleAdapter, installSources } from './oracle.ts';
import { sourceMmdVersion, databaseMeetsApex262Minimum } from './compatibility.ts';
import { checkLockedSqlcl } from './doctor.ts';
import { resolveConnection } from './connections.ts';
export function resourceRoot() {
  return (
    process.env.APEXREST_RESOURCES ??
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../resources')
  );
}
interface InitOptions {
  profile?: ProjectConfig['toolchain']['profile'];
  env?: string | undefined;
  project?: string | undefined;
}
function checkInit(signal?: AbortSignal) {
  if (signal?.aborted)
    throw new Fault('CANCELLED', 'Initialization cancelled before publication.', 6, 'cancelled');
}
async function starterProfile(options: InitOptions, oracle: OracleAdapter, signal?: AbortSignal) {
  const directory = path.join(resourceRoot(), 'toolchains');
  const registry = (await readJson(path.join(directory, 'compatibility.json'))) as {
    profiles: { apex: string; sqlcl: string; mmd: string; id: string }[];
  };
  let release = options.profile;
  let provenance = release ? 'explicit' : 'installed-compiler';
  if (options.env) {
    if (!options.project)
      throw new Fault(
        'PROJECT_NOT_CONFIGURED',
        'Connected init requires an explicit reference project and environment.',
        2,
      );
    const target = environment(await loadProject(options.project), options.env);
    const connection = await resolveConnection(target.readConnectionRef);
    const { versions } = await oracle.versionedTarget(target, connection, signal);
    const observed = versions.apexVersion.split('.').slice(0, 2).join('.');
    if (
      (release && observed !== release) ||
      (observed === '26.2' && !databaseMeetsApex262Minimum(versions.databaseVersion))
    )
      throw new Fault(
        'PROFILE_TARGET_MISMATCH',
        `Requested APEX ${release ?? observed} is incompatible with verified APEX ${versions.apexVersion} and database ${versions.databaseVersion}.`,
        5,
        'conflict',
      );
    if (!release) {
      release = parse(toolchainProfile, observed);
      provenance = 'verified-target';
    }
  }
  checkInit(signal);
  const registryEntry = registry.profiles.find((p) => p.apex === release);
  if (registryEntry && !process.env.APEXREST_SQLCL) {
    const executable = path.join(
      managedHome(),
      'toolchains',
      'sqlcl',
      registryEntry.sqlcl,
      'sqlcl',
      'bin',
      process.platform === 'win32' ? 'sql.exe' : 'sql',
    );
    if (await exists(executable)) oracle.selectLocalCompiler(executable);
  }
  let compiler = await oracle.requireCapability('generate', signal);
  const build = (version: string) => /\bBuild:? (\d+(?:\.\d+)+)\b/.exec(version)?.[1];
  if (
    registryEntry &&
    !process.env.APEXREST_SQLCL &&
    build(compiler.version) !== registryEntry.sqlcl &&
    (await oracle.settings()).executable !== 'sql'
  ) {
    // An older managed runtime may coexist with a matching SQLcl on PATH.
    const previous = compiler;
    oracle.selectLocalCompiler('sql');
    compiler = await oracle.requireCapability('generate', signal).catch((error) => {
      checkInit(signal);
      throw new Fault(
        'PROFILE_COMPILER_MISMATCH',
        `Expected SQLcl ${registryEntry.sqlcl}, found ${previous.version}. Select the matching APEXREST_SQLCL. ${error instanceof Fault ? error.code : 'PATH unavailable'}`,
        3,
        'blocked',
      );
    });
  }
  const found = build(compiler.version);
  const profile = release ? registryEntry : registry.profiles.find((p) => p.sqlcl === found);
  if (!profile || profile.sqlcl !== found)
    throw new Fault(
      'PROFILE_COMPILER_MISMATCH',
      `Expected SQLcl ${profile?.sqlcl ?? registry.profiles.map((p) => p.sqlcl).join(' or ')} for APEX ${release ?? '26.1/26.2'}, found ${compiler.version}. Select a compatible APEXREST_SQLCL.`,
      3,
      'blocked',
    );
  const selected = parse(toolchainProfile, profile.apex);
  const lockFile = path.join(
    directory,
    selected === '26.2' ? 'toolchain-26.2.lock.json' : 'toolchain.lock.json',
  );
  const lock = (await readJson(lockFile)) as Parameters<typeof checkLockedSqlcl>[0];
  if (checkLockedSqlcl(lock, lockFile, compiler.version).status !== 'match')
    throw new Fault(
      'TOOLCHAIN_SQLCL_MISMATCH',
      `Starter lock for ${selected} does not pin ${compiler.version}.`,
      3,
      'blocked',
    );
  return {
    release: selected,
    lockFile,
    identity: { profile: profile.id, provenance, compiler: compiler.version, mmdVersion: profile.mmd },
  };
}
export async function projectInit(
  directory: string,
  template: 'blank-app' | 'customer-crm' | 'existing-app',
  alias: string,
  options: InitOptions = {},
  oracle = new OracleAdapter(),
  signal?: AbortSignal,
) {
  checkInit(signal);
  parse(refName, alias);
  const destination = path.resolve(directory);
  await mkdir(path.dirname(destination), { recursive: true });
  return withLock(destination + '.init.lock', async () => {
    if (await exists(destination)) {
      if (!(await lstat(destination)).isDirectory() || (await readdir(destination)).length)
        throw new Fault('LOCAL_EDITS_CONFLICT', 'Project init requires an empty directory.', 5, 'conflict');
    }
    const root = await mkdtemp(destination + '.init-');
    try {
      const conflict = () =>
        new Fault(
          'LOCAL_EDITS_CONFLICT',
          'Project init requires an empty folder or a new directory. Existing files were left unchanged.',
          5,
          'conflict',
        );
      if (!(await exists(root))) await mkdir(root, { recursive: true, mode: 0o700 });
      if (!(await lstat(root)).isDirectory() || (await readdir(root)).length !== 0) throw conflict();
      const createFile = async (file: string, content: string) => {
        try {
          await writeFile(file, content, { flag: 'wx', mode: 0o600 });
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code === 'EEXIST') throw conflict();
          throw error;
        }
      };
      if (template === 'existing-app' && (options.profile || options.env))
        throw new Fault(
          'INVALID_INPUT',
          'Existing applications inherit the source profile when adopted. Omit profile and env during init.',
          2,
        );
      const selected =
        template === 'existing-app' ? undefined : await starterProfile(options, oracle, signal);
      const config: ProjectConfig = {
        schemaVersion: 1,
        projectId: alias,
        application: { sourceDir: 'src/apex/' + alias, alias },
        database: {
          migrationsDir: 'src/database/migrations',
          packagesDir: 'src/database/packages',
        },
        toolchain: {
          lockFile: 'apexrest.toolchain.lock.json',
          ...(selected ? { profile: selected.release } : {}),
        },
        environments: {},
        artifacts: { directory: '.apexrest/artifacts', retentionDays: 7 },
      };
      await createFile(path.join(root, 'apexrest.json'), JSON.stringify(config, null, 2) + '\n');
      await createFile(path.join(root, '.gitignore'), '.apexrest/\nnode_modules/\n.env\n');
      for (const dir of Object.values(config.database))
        await mkdir(path.join(root, dir), { recursive: true });
      await cp(
        selected?.lockFile ?? path.join(resourceRoot(), 'toolchains/toolchain.lock.json'),
        path.join(root, config.toolchain.lockFile),
        { force: false, errorOnExist: true },
      );
      if (selected) {
        const release = selected.release;
        checkInit(signal);
        const generated = await oracle.generate(alias, alias, signal);
        try {
          checkInit(signal);
          const mmd = await sourceMmdVersion(generated.directory);
          if (
            generated.compiler.version !== selected.identity.compiler ||
            mmd !== selected.identity.mmdVersion
          )
            throw new Fault(
              'PROFILE_COMPILER_MISMATCH',
              `Expected ${selected.identity.compiler} / ${selected.identity.mmdVersion}, generated ${generated.compiler.version} / ${mmd ?? 'missing MMD'}.`,
              5,
              'conflict',
            );
          await installSources(generated.directory, root, config.application.sourceDir);
        } finally {
          await oracle.discardStage(generated.stage);
        }
        if (template === 'customer-crm') {
          await cp(path.join(resourceRoot(), 'templates/customer-crm/project'), root, { recursive: true });
          await cp(
            path.join(
              resourceRoot(),
              'templates/customer-crm',
              release === '26.2' ? 'apex-overlay-26.2' : 'apex-overlay',
            ),
            path.join(root, config.application.sourceDir),
            { recursive: true },
          );
          const { readFile } = await import('node:fs/promises');
          const file = path.join(
            root,
            config.application.sourceDir,
            release === '26.2'
              ? 'shared-components/lists/navigation-menu.apx'
              : 'shared-components/lists.apx',
          );
          const lists = await readFile(file, 'utf8'),
            index = lists.lastIndexOf(')');
          if (index < 0 || !lists.includes('list navigation-menu ('))
            throw new Fault(
              'UNSUPPORTED_TEMPLATE',
              'Starter navigation does not match the reviewed fixture.',
              3,
            );
          const entries = ['customers', 'dashboard']
            .map(
              (label, i) =>
                `    entry ${label} (\n        label: ${label[0]!.toUpperCase() + label.slice(1)}\n        layout {\n            sequence: ${(i + 2) * 10}\n        }\n        link {\n            target: {\n                page: ${(i + 1) * 10}\n            }\n        }\n    )\n`,
            )
            .join('');
          await atomicWrite(file, lists.slice(0, index) + entries + lists.slice(index));
        }
        if (
          (await sourceMmdVersion(path.join(root, config.application.sourceDir))) !==
          selected.identity.mmdVersion
        )
          throw new Fault(
            'PROFILE_COMPILER_MISMATCH',
            'Template overlay changed the Oracle metadata.',
            5,
            'conflict',
          );
      }
      checkInit(signal);
      // Publish only after generation and all template checks succeeded.
      if (await exists(destination)) {
        if (!(await lstat(destination)).isDirectory() || (await readdir(destination)).length)
          throw conflict();
        const moved: string[] = [];
        try {
          for (const entry of await readdir(root)) {
            checkInit(signal);
            if (await exists(path.join(destination, entry))) throw conflict();
            await rename(path.join(root, entry), path.join(destination, entry));
            moved.push(entry);
          }
        } catch (error) {
          for (const entry of moved.reverse())
            await rename(path.join(destination, entry), path.join(root, entry));
          throw error;
        }
      } else await rename(root, destination);
      return {
        root: destination,
        template,
        configuration: config,
        ...(selected ? { starter: selected.identity } : {}),
        nextActions: [
          'Configure explicit target identity and connection references.',
          'Review the target and sources; the application task authorizes its dev/QA/test import.',
        ],
      };
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }).catch((error: unknown) => {
    if (error instanceof Fault && error.code === 'LOCKED')
      throw new Fault(
        'LOCAL_EDITS_CONFLICT',
        'Another project initialization owns this directory.',
        5,
        'conflict',
      );
    throw error;
  });
}
export function projectSummary(ctx: ProjectContext) {
  const environments = Object.entries(ctx.config.environments);
  return {
    projectId: ctx.config.projectId,
    root: ctx.root,
    sourceDirectories: {
      apex: ctx.config.application.sourceDir,
      ...ctx.config.database,
    },
    toolchainLock: ctx.config.toolchain.lockFile,
    verification: 'host-browser',
    authoring:
      'Pin toolchain.profile to 26.1/26.2; project action:scaffold with specFile supports IR/classic reports, form controls, cards, charts, calendars, navigation and server processes; custom components: reference mode:select',
    environments: environments.slice(0, 8).map(([name, env]) => ({
      name,
      kind: env.kind,
      applicationId: env.applicationId,
      workspace: env.workspace,
      parsingSchema: env.parsingSchema,
    })),
    environmentsOmitted: Math.max(0, environments.length - 8),
    targetVerified: false,
  };
}
export function projectInspect(ctx: ProjectContext, detail?: 'full'): ReturnType<typeof projectInventory>;
export function projectInspect(
  ctx: ProjectContext,
  detail: 'summary',
): Promise<ReturnType<typeof projectSummary>>;
export function projectInspect(
  ctx: ProjectContext,
  detail: 'full' | 'summary',
): Promise<Awaited<ReturnType<typeof projectInventory>> | ReturnType<typeof projectSummary>>;
export async function projectInspect(ctx: ProjectContext, detail: 'full' | 'summary' = 'full') {
  assertReadable(ctx.root);
  return detail === 'summary' ? projectSummary(ctx) : projectInventory(ctx);
}
async function projectInventory(ctx: ProjectContext) {
  const sources: Record<string, unknown> = {};
  for (const [kind, relative] of Object.entries({
    apex: ctx.config.application.sourceDir,
    ...ctx.config.database,
  })) {
    const dir = await contained(ctx.root, relative);
    sources[kind] = (await exists(dir)) ? await inventory(dir) : null;
  }
  return {
    projectId: ctx.config.projectId,
    root: ctx.root,
    configurationDigest: hash(canonical(ctx.config)),
    environments: Object.entries(ctx.config.environments).map(([name, env]) => ({
      name,
      kind: env.kind,
      applicationId: env.applicationId,
      workspace: env.workspace,
    })),
    sources,
  };
}
export { loadProject };
