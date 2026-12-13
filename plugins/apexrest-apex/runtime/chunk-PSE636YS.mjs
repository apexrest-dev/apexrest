import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  closeSqlclReadScope
} from "./chunk-ZMXOEL7W.mjs";

// packages/core/src/sqlcl-read-scope.ts
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
var storage = new AsyncLocalStorage();
function connectedReadsDisabled() {
  return /^(?:0|false|off)$/i.test(process.env.APEXREST_CONNECTED_READS ?? "");
}
async function withConnectedReads(action, leasedReader) {
  if (storage.getStore() || connectedReadsDisabled()) return action();
  const scope = { id: leasedReader ?? randomUUID(), siblings: /* @__PURE__ */ new Map() };
  try {
    return await storage.run(scope, action);
  } finally {
    await Promise.all(
      [...leasedReader ? [] : [scope.id], ...scope.siblings.values()].map((id) => closeSqlclReadScope(id))
    );
  }
}
async function pageExportReader(index, run) {
  const parent = storage.getStore();
  if (!parent || index === 0) return run();
  if (!parent.siblings.has(index)) parent.siblings.set(index, randomUUID());
  return storage.run({ ...parent, id: parent.siblings.get(index) }, run);
}
function withFreshConnectedReads(action) {
  return storage.exit(() => withConnectedReads(action));
}
function currentReadScope() {
  return storage.getStore()?.id;
}

export {
  connectedReadsDisabled,
  withConnectedReads,
  pageExportReader,
  withFreshConnectedReads,
  currentReadScope
};
