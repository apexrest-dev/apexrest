import type { TestContext } from 'node:test';
import { crc32, deflateSync } from 'node:zlib';
import path from 'node:path';
import { rm } from 'node:fs/promises';
import { fixture } from './project.ts';
import { atomicWrite, writeJson } from '../../packages/core/src/fs.ts';
import { jevSettings } from '../../packages/core/src/config.ts';
import type { Questions } from '../../packages/core/src/jev/client.ts';

export const testKey = 'synthetic-key-for-unit-tests';
export async function jevProject(t: TestContext, images = false) {
  const { ctx } = await fixture();
  const project = ctx.root;
  const root = path.join(project, ctx.config.application.sourceDir);
  const old = { APEXREST_HOME: process.env.APEXREST_HOME, TYPESAFE_API_KEY: process.env.TYPESAFE_API_KEY };
  process.env.APEXREST_HOME = path.join(project, '.test-home');
  process.env.TYPESAFE_API_KEY = testKey;
  t.after(async () => {
    for (const [name, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    await rm(project, { recursive: true, force: true });
  });
  const settings = jevSettings.parse({
    provider: 'typesafe',
    enabled: true,
    allowScreenshots: images,
    timeoutMs: 250,
  });
  ctx.config.toolchain.profile = '26.2';
  ctx.config.decisionApi = settings;
  const save = () => writeJson(path.join(project, 'apexrest.json'), ctx.config);
  await save();
  await writeJson(path.join(root, '.apex/apexlang.json'), { mmdVersion: '26.2.0+3479' });
  await atomicWrite(
    path.join(root, 'shared-components/lists/navigation-menu.apx'),
    'list navigation-menu (\n    name: Navigation Menu\n    entry home (\n        label: Home\n        link {\n            target: {\n                page: 1\n            }\n        }\n    )\n)\n',
  );
  return { ctx, project, root, save, settings };
}

function chunk(type: string, data: Buffer) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length);
  out.write(type, 4);
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, -4)), out.length - 4);
  return out;
}
export function shot(w = 280, h = 280, gray = 0) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(w);
  header.writeUInt32BE(h, 4);
  header[8] = 8;
  const pixels = Buffer.alloc((w + 1) * h, gray);
  for (let row = 0; row < h; row++) pixels[row * (w + 1)] = 0;
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    chunk('tEXt', Buffer.from('Comment\0hidden-metadata')),
    chunk('IDAT', deflateSync(pixels)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
export interface Payload {
  model: string;
  state: Record<string, string>;
  questions: Questions;
  assets?: Record<string, { type: string; part: string }>;
}
export function response({ model, questions }: Payload, picks: Record<string, string | number>) {
  const answers: Record<string, Record<string, unknown>> = {};
  for (const [id, q] of Object.entries(questions)) {
    const { type } = q;
    if (type === 'noul') answers[id] = { type, noul: picks[id] ?? 0 };
    else if (type === 'box')
      answers[id] = { type, confidence: 0.9, box: { top: 0.1, left: 0.2, right: 0.9, bottom: 0.8 } };
    else if (q.type === 'choice') {
      const choice = picks[id] ?? (Object.hasOwn(q.criteria, 'absent') ? 'absent' : 'keep');
      answers[id] = {
        type,
        choice,
        confidence: 1,
        probabilities: Object.fromEntries(Object.keys(q.criteria).map((k) => [k, k === choice ? 1 : 0])),
      };
    }
  }
  return { model, answers, usage: { input_tokens: 100, output_tokens: 20 } };
}
export function answering(
  picks: Record<string, string | number>,
  observe?: (payload: Payload, options: RequestInit, url: string) => unknown,
): typeof fetch {
  return async (url, init) => {
    const body = init?.body;
    const payload: Payload = JSON.parse(
      body instanceof FormData ? await (body.get('request') as Blob).text() : String(body),
    );
    await observe?.(payload, init!, String(url));
    return Response.json(response(payload, picks));
  };
}
