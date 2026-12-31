import https from 'node:https';
import { Readable } from 'node:stream';

export const endpoint = 'https://api.typesafe.ai/v1/systemone';

// Interactive edits are often separated by several seconds of browser work.
// Keep one idle TLS connection in the MCP process without keeping the process
// alive. The agent stores no request headers or application-level credentials.
const pool = new https.Agent({ keepAlive: true, timeout: 60_000, maxFreeSockets: 1, maxSockets: 4 });

/** A single, non-redirecting POST. Never replay a possibly billed request on
 * connection loss. Keep the existing fetch transport for proxy environments. */
export const postJev: typeof fetch = async (url, init) => {
  if (url !== endpoint || init?.method !== 'POST' || init.redirect !== 'error')
    throw new Error('Invalid Jev request.');
  if (
    ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'http_proxy', 'https_proxy', 'all_proxy'].some(
      (k) => process.env[k],
    ) ||
    process.env.NODE_USE_ENV_PROXY === '1' ||
    process.execArgv.includes('--use-env-proxy')
  )
    return fetch(endpoint, init);
  init.signal?.throwIfAborted();
  // Request generates the standard binary multipart boundary and content type.
  const body = new Request(endpoint, init);
  const bytes = Buffer.from(await body.arrayBuffer());
  init.signal?.throwIfAborted();
  const headers = { ...Object.fromEntries(body.headers), 'content-length': bytes.length };
  return new Promise<Response>((resolve, reject) => {
    const req = https.request(
      endpoint,
      {
        method: 'POST',
        headers,
        agent: pool,
        rejectUnauthorized: true,
        signal: init.signal ?? undefined,
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status !== 200) {
          res.destroy();
          if (status < 200 || status > 599) reject(new Error('Invalid Jev status.'));
          else resolve(new Response(null, { status }));
          return;
        }
        // The bounded reader validates the complete response, including the
        // request deadline. Canceling the stream tears down an invalid response.
        resolve(new Response(Readable.toWeb(res) as ReadableStream<Uint8Array>, { status }));
      },
    );
    req.on('error', reject);
    req.end(bytes);
  });
};
