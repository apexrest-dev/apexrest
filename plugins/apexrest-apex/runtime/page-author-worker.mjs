import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  renderChanges
} from "./chunk-YSOB7747.mjs";
import "./chunk-XLQK5SJO.mjs";
import "./chunk-EZGUUNKM.mjs";
import "./chunk-HGFMEZCV.mjs";
import "./chunk-JNVI7JCE.mjs";
import "./chunk-FC422OXM.mjs";
import "./chunk-PJTETJEU.mjs";
import "./chunk-4HU2YHVD.mjs";
import "./chunk-X2WCE2OT.mjs";
import "./chunk-PSE636YS.mjs";
import "./chunk-BFGXVQ3U.mjs";
import "./chunk-3SB6KREY.mjs";
import "./chunk-5BDGFFI7.mjs";
import "./chunk-J6OUCODR.mjs";
import "./chunk-L5A2YFTA.mjs";
import "./chunk-PMB2KA5B.mjs";
import "./chunk-6U4EFBOS.mjs";
import "./chunk-ZMXOEL7W.mjs";
import "./chunk-QJ7QJMYG.mjs";
import "./chunk-GYCYDSSF.mjs";
import {
  Fault
} from "./chunk-RSHOSTPD.mjs";
import "./chunk-NNKK245H.mjs";

// packages/core/src/page-author-worker.ts
import { parentPort, threadId, workerData } from "node:worker_threads";
if (parentPort) {
  const { inputs, contents } = workerData;
  const port = parentPort;
  port.once("message", async () => {
    try {
      const start = performance.timeOrigin + performance.now();
      const result = await renderChanges(inputs, async (file) => {
        if (!Object.hasOwn(contents, file))
          throw new Fault("WORKER_SCOPE_INVALID", "A page read was outside the frozen inputs.", 5);
        return contents[file];
      });
      port.postMessage({ result, threadId, start, end: performance.timeOrigin + performance.now() });
    } catch (error) {
      const fault = error instanceof Fault ? error : new Fault("WORKER_EXECUTION_FAILED", "Page rendering failed.", 5);
      port.postMessage({
        error: {
          code: fault.code,
          message: fault.message,
          exitCode: fault.exitCode,
          status: fault.status,
          details: fault.details
        }
      });
    }
  });
  port.postMessage("ready");
}
