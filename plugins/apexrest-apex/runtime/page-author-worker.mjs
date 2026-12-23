import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  renderChanges
} from "./chunk-KJO24LR7.mjs";
import "./chunk-NLVDIKDR.mjs";
import "./chunk-OXFVBWRJ.mjs";
import "./chunk-C5O6GZQJ.mjs";
import "./chunk-CPNZOC6X.mjs";
import "./chunk-4MXBFZ4T.mjs";
import "./chunk-IKYSRIAX.mjs";
import "./chunk-4YVRZHAN.mjs";
import "./chunk-MT47VMY7.mjs";
import "./chunk-X2WCE2OT.mjs";
import "./chunk-ZB56NDBC.mjs";
import "./chunk-LM3OHVUB.mjs";
import "./chunk-E5WYI4HS.mjs";
import "./chunk-PMB2KA5B.mjs";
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
