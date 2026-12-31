import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  canonicalHome,
  runtimeState
} from "./chunk-PHS35Y35.mjs";
import "./chunk-BBN7UREP.mjs";
import "./chunk-L6YA6KX2.mjs";
import "./chunk-AKTUATR4.mjs";
import "./chunk-KAVOFZRP.mjs";
import "./chunk-PRW46OIX.mjs";
import "./chunk-X2WCE2OT.mjs";
import "./chunk-ORCYZTID.mjs";
import "./chunk-U6H22PJL.mjs";
import "./chunk-6CFHBQDL.mjs";
import "./chunk-IQJ7F2EJ.mjs";
import {
  managedHome
} from "./chunk-GLADIMS7.mjs";
import "./chunk-TYVKYRGK.mjs";
import "./chunk-6BX3QKN4.mjs";
import "./chunk-QJ7QJMYG.mjs";
import {
  exists,
  withLock,
  writeJson
} from "./chunk-WNEH6APA.mjs";
import {
  Fault
} from "./chunk-RSHOSTPD.mjs";
import "./chunk-NNKK245H.mjs";

// packages/installer/src/uninstall-tools.ts
import path from "node:path";
import { lstat, rm } from "node:fs/promises";
async function checkDirectory(home, directory) {
  let current = home;
  for (const part of ["", ...path.relative(home, directory).split(path.sep)]) {
    current = path.join(current, part);
    try {
      const info = await lstat(current);
      if (!info.isDirectory() || info.isSymbolicLink())
        throw new Fault(
          "TOOLCHAIN_OWNERSHIP_CONFLICT",
          "Managed tool directories must not be files or symbolic links. Nothing was removed.",
          5
        );
    } catch (error) {
      if (error.code === "ENOENT") return;
      throw error;
    }
  }
}
async function relativeToHome(home, file) {
  const resolved = path.resolve(file);
  const ancestors = [];
  for (let current = path.dirname(resolved); ; current = path.dirname(current)) {
    ancestors.unshift(current);
    if (path.dirname(current) === current) break;
  }
  for (const ancestor of ancestors) {
    try {
      if (await canonicalHome(ancestor) === home) return path.relative(ancestor, resolved);
    } catch {
    }
  }
  return void 0;
}
async function uninstallTools(request) {
  const home = await canonicalHome(request.home ?? managedHome());
  await checkDirectory(home, home);
  const perform = async () => {
    const state = await runtimeState(home);
    const steps = [];
    for (const component of ["node", "java", "sqlcl", "playwright"]) {
      const executable = state[component];
      if (!executable) continue;
      const parts = (await relativeToHome(home, executable) ?? "..").split(path.sep);
      const prefix = component === "playwright" ? ["playwright"] : ["toolchains", component];
      if (!prefix.every((part, index) => parts[index] === part) || parts.length <= prefix.length + 1) {
        steps.push({ component, action: "keep", reason: "External runtime; not owned by APEXREST." });
        continue;
      }
      const directory = path.join(home, ...parts.slice(0, prefix.length + 1));
      await checkDirectory(home, directory);
      if (component === "node" && (process.execPath.startsWith(directory + path.sep) || await exists(path.join(home, "installation.json")) || await exists(path.join(home, "bin")))) {
        steps.push({
          component,
          directory,
          action: "keep",
          reason: "Node.js is retained for the APEXREST launcher or plugin."
        });
        continue;
      }
      if (component === "playwright" && await exists(path.join(home, "browsers"))) {
        await checkDirectory(home, path.join(home, "browsers"));
        steps.push({ component: "browsers", directory: path.join(home, "browsers"), action: "remove" });
      }
      steps.push({ component, directory, action: "remove" });
    }
    const plan = {
      home,
      steps,
      projectsPreserved: true,
      credentialsPreserved: true,
      downloadCachePreserved: true
    };
    if (request.dryRun) return { status: "planned", plan };
    if (!request.yes)
      throw new Fault(
        "SETUP_APPROVAL_REQUIRED",
        "Review dependencies uninstall --dry-run, then pass --yes to remove managed tools.",
        4,
        "needs-user-action"
      );
    for (const step of steps.filter((step2) => step2.action === "remove")) {
      await rm(step.directory, { recursive: true, force: true });
      if (step.component !== "browsers") {
        delete state[step.component];
        delete state.components[step.component];
      }
      if (step.component === "playwright" || step.component === "browsers") delete state.browser;
      await writeJson(path.join(home, "runtime.json"), state);
    }
    return { status: "uninstalled", ...plan };
  };
  if (request.dryRun || !await exists(home)) return perform();
  return withLock(
    path.join(home, "install.lock"),
    () => withLock(path.join(home, "toolchain.lock"), perform)
  );
}
export {
  uninstallTools
};
