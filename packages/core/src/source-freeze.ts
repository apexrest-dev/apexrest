import path from 'node:path';
import { constants } from 'node:fs';
import { chmod, copyFile, lstat, mkdir, readdir } from 'node:fs/promises';
import { canonical, exists, inventory, PREVIEW_STATE_DIR } from './fs.ts';
import { checkSnapshot, syncPath } from './sync.ts';
import type { ProjectContext } from './config.ts';
import type { SourceSnapshot } from './sync.ts';
import { Fault } from './result.ts';
import { openSpan } from './spans.ts';

/** Fill the prepared directory in place. Never stage unselected mutable application bytes. */
export async function freezeSources(
  ctx: ProjectContext,
  snapshot: string,
  reviewed: Record<string, string>,
  effective: SourceSnapshot | undefined,
  signal: AbortSignal,
) {
  const prefix = ctx.config.application.sourceDir + '/';
  const files = Object.fromEntries(
    Object.entries(reviewed).filter(([file]) => !effective || !file.startsWith(prefix)),
  );
  const span = openSpan('sourceFreeze', {
    files: Object.keys(files).length + Object.keys(effective?.files ?? {}).length,
  });
  let applicationFiles = 0,
    applicationBytes = 0;
  try {
    const cancel = () => {
      if (signal.aborted)
        throw new Fault('CANCELLED', 'Cancelled before freezing deployment sources.', 6, 'cancelled');
    };
    cancel();
    if (effective) {
      await checkSnapshot(ctx, effective);
      for (const [file, sha] of Object.entries(effective.files)) files[prefix + file] = sha;
    }
    const root = await syncPath(ctx, snapshot);
    await mkdir(root, { recursive: true, mode: 0o700 });
    const application = await syncPath(ctx, path.join(root, prefix));
    if ((await exists(application)) && (await readdir(application)).length)
      throw new Fault('SOURCE_DRIFT', 'Prepared directory is not empty. Preserve it for inspection.', 5);
    for (const file of Object.keys(files)) {
      cancel();
      const app = file.startsWith(prefix);
      const relative = app ? file.slice(prefix.length) : file;
      if (
        file.split('/').some((part) => ['', '.', '..'].includes(part)) ||
        file.includes('\\') ||
        path.isAbsolute(file) ||
        relative.split('/')[0] === PREVIEW_STATE_DIR
      )
        throw new Fault('SOURCE_DRIFT', 'Invalid path in the frozen inventory.', 5);
      const source = await syncPath(ctx, app && effective ? path.join(effective.directory, relative) : file);
      const destination = await syncPath(ctx, path.join(root, file));
      const info = await lstat(source);
      if (!info.isFile()) throw new Fault('SPECIAL_FILE_NOT_ALLOWED', 'Only regular files may be frozen.', 5);
      await mkdir(path.dirname(destination), { recursive: true, mode: 0o700 });
      await copyFile(source, destination, constants.COPYFILE_EXCL);
      await chmod(destination, 0o600);
      if (app) {
        applicationFiles++;
        applicationBytes += info.size;
      }
    }
    cancel();
    if (canonical(await inventory(root)) !== canonical(files))
      throw new Fault('SOURCE_DRIFT', 'Frozen inventory differs from the reviewed inputs.', 5);
    cancel();
    return { applicationFiles, applicationBytes };
  } catch (error) {
    span.set({ applicationFiles, applicationBytes });
    span.fail(error);
    throw error;
  } finally {
    span.end({ applicationFiles, applicationBytes });
  }
}
