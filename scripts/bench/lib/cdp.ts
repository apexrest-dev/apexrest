// Chrome DevTools protocol access for the manually invoked benchmarks: a new tab in an explicitly
// given, already running browser. Nothing is installed or launched here.

export interface BrowserTab {
  navigate: (url: string) => Promise<void>;
  evaluate: (expression: string) => Promise<unknown>;
  close: () => Promise<void>;
}

/** A new tab in an explicitly given, already running browser, driven over its DevTools socket. */
export async function openBrowser(endpoint: string, url: string): Promise<BrowserTab> {
  const target = (await (
    await fetch(`${endpoint}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' })
  ).json()) as {
    id: string;
    webSocketDebuggerUrl: string;
  };
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  let next = 0;
  const pending = new Map<number, (value: unknown) => void>();
  socket.onmessage = (event) => {
    const message = JSON.parse(String(event.data)) as { id?: number; result?: unknown; error?: unknown };
    // A destroyed execution context (the page reloaded) answers with an error: report it as one.
    if (message.id !== undefined)
      pending.get(message.id)?.(message.error ? { exceptionDetails: message.error } : message.result);
  };
  const call = (method: string, params: Record<string, unknown>) =>
    new Promise<unknown>((resolve) => {
      const id = ++next;
      pending.set(id, resolve);
      socket.send(JSON.stringify({ id, method, params }));
    });
  await new Promise((resolve) => setTimeout(resolve, 1500));
  return {
    navigate: async (next: string) => {
      await call('Page.navigate', { url: next });
    },
    evaluate: async (expression: string) => {
      const result = (await call('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
      })) as {
        result?: { value?: unknown };
        exceptionDetails?: unknown;
      };
      if (result.exceptionDetails) throw new Error('page check failed');
      return result.result?.value;
    },
    close: async () => {
      socket.close();
      await fetch(`${endpoint}/json/close/${target.id}`).catch(() => undefined);
    },
  };
}
