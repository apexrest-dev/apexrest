import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  renderChanges
} from "./chunk-KCBUL3J5.mjs";
import "./chunk-DTBJBVAF.mjs";
import "./chunk-KVNAYGPR.mjs";
import "./chunk-ZXUMJFDI.mjs";
import "./chunk-CO74TYS4.mjs";
import "./chunk-PIKUUMXX.mjs";
import "./chunk-7AKZWTZF.mjs";
import "./chunk-RHLDJTQT.mjs";
import "./chunk-2XKFDLPG.mjs";
import "./chunk-OBHVSH6H.mjs";
import "./chunk-JRGK6WYA.mjs";
import "./chunk-QL57K2RI.mjs";
import "./chunk-DQ2WU5IS.mjs";
import "./chunk-4GRGGAQV.mjs";
import "./chunk-ELBCFJAW.mjs";
import "./chunk-L7VI7WG7.mjs";
import "./chunk-6BX6RAMZ.mjs";
import "./chunk-YSSMCZW6.mjs";
import {
  Fault
} from "./chunk-RF4ZZK6P.mjs";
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
