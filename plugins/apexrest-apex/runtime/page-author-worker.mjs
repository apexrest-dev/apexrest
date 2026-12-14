import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  renderChanges
} from "./chunk-XEGR6CEZ.mjs";
import "./chunk-QOIRV5RQ.mjs";
import "./chunk-OXFVBWRJ.mjs";
import "./chunk-JINXJPC2.mjs";
import "./chunk-TA6MVAH4.mjs";
import "./chunk-TUEV5GFG.mjs";
import "./chunk-EN3Y6YE2.mjs";
import "./chunk-Y54VKGQZ.mjs";
import "./chunk-MT47VMY7.mjs";
import "./chunk-X2WCE2OT.mjs";
import "./chunk-3SB6KREY.mjs";
import "./chunk-5BDGFFI7.mjs";
import "./chunk-J6OUCODR.mjs";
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
