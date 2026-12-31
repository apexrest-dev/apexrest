import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import https from 'node:https';
import type { OutgoingHttpHeaders } from 'node:http';
import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import { endpoint, postJev } from '../../packages/core/src/jev/transport.ts';
import { responseJson } from '../../packages/core/src/decision-response.ts';

const standard: RequestInit = {
  method: 'POST',
  redirect: 'error',
  body: '{}',
  headers: { 'content-type': 'application/json' },
};
const proxyNames = [
  'HTTP_PROXY',
  'HTTPS_PROXY',
  'ALL_PROXY',
  'http_proxy',
  'https_proxy',
  'all_proxy',
  'NODE_USE_ENV_PROXY',
];
type Options = https.RequestOptions & { headers: OutgoingHttpHeaders };
type Sent = { url: string; options: Options; bytes: Buffer };
function fixture(t: TestContext) {
  const saved = Object.fromEntries(proxyNames.map((k) => [k, process.env[k]]));
  const sent: Sent[] = [];
  let status = 200;
  let content: Buffer = Buffer.from('{"ok":true}');
  t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('Unexpected proxy call');
  });
  t.mock.method(https, 'request', (url: string, options: Options, receive: (r: Readable) => void) => {
    const req = new EventEmitter();
    return Object.assign(req, {
      end(bytes: Buffer) {
        sent.push({ url, options, bytes });
        if (!status) {
          req.emit('error', new Error('socket closed'));
          return;
        }
        receive(Object.assign(Readable.from([content], { objectMode: false }), { statusCode: status }));
      },
    });
  });
  for (const k of proxyNames) delete process.env[k];
  t.after(() => {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });
  return {
    sent,
    reply: (s: number, body?: Buffer) => {
      status = s;
      if (body) content = body;
    },
  };
}

test('the Jev transport reuses its private pool across JSON and multipart without retaining headers', async (t) => {
  const { sent } = fixture(t);
  const a = await postJev(endpoint, {
    ...standard,
    headers: { authorization: 'Bearer test-1', 'content-type': 'application/json' },
  });
  assert.deepEqual(await responseJson(a), { ok: true });
  const form = new FormData();
  form.append('request', new Blob(['{}'], { type: 'application/json' }), 'request.json');
  const bytes = new Uint8Array([0, 2, 80, 254, 1, 13, 10, 13, 10]);
  form.append('image1', new Blob([bytes], { type: 'image/png' }), 'image1.png');
  const b = await postJev(endpoint, {
    ...standard,
    body: form,
    headers: { authorization: 'Bearer test-2', 'TypeSafe-Danger-Zone-Images': 'true' },
  });
  assert.deepEqual(await responseJson(b), { ok: true });
  const [first, second] = sent;
  assert.equal(first!.url, endpoint);
  assert.equal(first!.options.method, 'POST');
  assert.equal(first!.options.rejectUnauthorized, true);
  assert.equal(first!.bytes.toString(), '{}');
  assert(first!.options.agent instanceof https.Agent);
  assert(first!.options.agent !== https.globalAgent);
  assert(first!.options.agent === second!.options.agent);
  assert.equal(first!.options.headers?.authorization, 'Bearer test-1');
  assert.equal(second!.options.headers?.authorization, 'Bearer test-2');
  assert.equal(second!.options.headers?.['typesafe-danger-zone-images'], 'true');
  assert.equal(second!.options.headers?.['content-length'], second!.bytes.length);
  assert.match(String(second!.options.headers?.['content-type']), /^multipart\/form-data; boundary=/u);
  assert(second!.bytes.includes(Buffer.from(bytes)));
  assert(second!.bytes.includes('filename="image1.png"'));
  assert(!second!.bytes.includes('Bearer'));
});

test('one approved origin only, cancellation, redirects, failures and oversized responses never replay a POST', async (t) => {
  const { sent, reply } = fixture(t);
  for (const [url, opts] of [
    [endpoint + '/', standard],
    [endpoint, { ...standard, redirect: 'follow' }],
    [endpoint, { ...standard, method: 'GET' }],
  ] as const)
    await assert.rejects(postJev(url, opts));
  await assert.rejects(postJev(endpoint, { ...standard, signal: AbortSignal.abort() }));
  assert.equal(sent.length, 0);
  reply(307);
  assert.equal((await postJev(endpoint, standard)).status, 307);
  reply(0);
  await assert.rejects(postJev(endpoint, standard), /socket closed/);
  reply(200, Buffer.alloc(65537));
  await assert.rejects(responseJson(await postJev(endpoint, standard)), /Invalid response/);
  assert.equal(sent.length, 3);
});

test('an environment proxy keeps the original fetch route and redirect prohibition', async (t) => {
  const old = process.env.HTTPS_PROXY;
  t.after(() => {
    if (old === undefined) delete process.env.HTTPS_PROXY;
    else process.env.HTTPS_PROXY = old;
  });
  t.mock.method(https, 'request', () => {
    throw new Error('Unexpected pooled request');
  });
  const mock = t.mock.method(globalThis, 'fetch', async () => new Response('{}'));
  process.env.HTTPS_PROXY = 'http://proxy.example.invalid';
  await postJev(endpoint, standard);
  assert.deepEqual(mock.mock.calls[0]?.arguments, [endpoint, standard]);
});
