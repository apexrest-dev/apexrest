import { parentPort, threadId, workerData } from 'node:worker_threads';
import { renderChanges } from './page-transforms.ts';
import { Fault } from './result.ts';
import type { Assignment } from './page-authoring.ts';

// The coordinator supplies verified bytes, never connection settings, grants or a writable tree.
if (parentPort) {
  const { inputs, contents } = workerData as Assignment;
  const port = parentPort;
  port.once('message', async () => {
    try {
      const start = performance.timeOrigin + performance.now();
      const result = await renderChanges(inputs, async (file) => {
        if (!Object.hasOwn(contents, file))
          throw new Fault('WORKER_SCOPE_INVALID', 'A page read was outside the frozen inputs.', 5);
        return contents[file]!;
      });
      port.postMessage({ result, threadId, start, end: performance.timeOrigin + performance.now() });
    } catch (error) {
      const fault =
        error instanceof Fault ? error : new Fault('WORKER_EXECUTION_FAILED', 'Page rendering failed.', 5);
      port.postMessage({
        error: {
          code: fault.code,
          message: fault.message,
          exitCode: fault.exitCode,
          status: fault.status,
          details: fault.details,
        },
      });
    }
  });
  port.postMessage('ready');
}
