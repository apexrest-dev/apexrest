import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  renderChanges
} from "./chunk-TJJKN4R4.mjs";
import "./chunk-GV23VLGE.mjs";
import "./chunk-LUGPVOJB.mjs";
import "./chunk-SNZA445Z.mjs";
import "./chunk-2L4MDFTM.mjs";
import "./chunk-RG3GLVHK.mjs";
import "./chunk-A25X47LK.mjs";
import "./chunk-Q4KSO6XS.mjs";
import "./chunk-V7UDRSFE.mjs";
import "./chunk-X2WCE2OT.mjs";
import "./chunk-VMZOCFVW.mjs";
import "./chunk-ZDR6YJUN.mjs";
import "./chunk-ORCYZTID.mjs";
import "./chunk-U6H22PJL.mjs";
import "./chunk-6CFHBQDL.mjs";
import "./chunk-GLADIMS7.mjs";
import "./chunk-WNEH6APA.mjs";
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
