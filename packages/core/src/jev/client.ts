import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { JevSettings, ProjectContext } from '../config.ts';
import { containedChild } from '../fs.ts';
import { readLocalEnv } from '../local-env.ts';
import { Fault } from '../result.ts';
import { reviewedScreenshot } from './screenshot.ts';
import type { Choice } from './catalog.ts';
import { responseJson } from '../decision-response.ts';
import { endpoint, postJev } from './transport.ts';

export const jevModel = 'jev-1.16.0';
/** Public Jev 1.16.0 list price at request start, not an invoice.
 * https://docs.typesafe.ai/models (checked 2026-12-30). Outputs are free. */
export function jevListPrice(inputTokens: number, startedAt: number) {
  const nanoUsd = startedAt < Date.UTC(2027, 0, 1) ? 21 : 42;
  return { inputUsdPerMillion: nanoUsd / 1000, estimatedCostUsd: (inputTokens * nanoUsd) / 1e9 };
}
export type Question =
  { type: 'choice'; instructions: string; criteria: Choice } | { type: 'noul' | 'box'; instructions: string };
export type Questions = Record<string, Question>;
const probability = z.number().finite().min(0).max(1);
const choiceSchema = z.object({
  type: z.literal('choice'),
  choice: z.string().min(1).max(80),
  confidence: probability,
  probabilities: z.record(z.string(), probability),
});
const binarySchema = z.object({ type: z.literal('noul'), noul: probability });
const edges = z
  .object({ left: probability, top: probability, right: probability, bottom: probability })
  .refine((b) => b.left < b.right && b.top < b.bottom);
const boxSchema = z.object({ type: z.literal('box'), box: edges, confidence: probability });
const count = z.number().int().nonnegative().safe().max(10_000_000);
const usageSchema = z.object({ input_tokens: count, output_tokens: count });
const responseSchema = z.object({
  model: z.literal(jevModel),
  usage: usageSchema,
  answers: z.record(z.string(), z.discriminatedUnion('type', [choiceSchema, binarySchema, boxSchema])),
});
type Answer = { value: string; probability: number; confidence?: number; box?: z.infer<typeof edges> };
export type Answers = Record<string, Answer>;
type Failure =
  | 'disabled'
  | 'credential_unavailable'
  | 'missing_key'
  | 'timeout'
  | 'http_error'
  | 'network_error'
  | 'invalid_response';
type Usage = z.infer<typeof usageSchema>;

function validate(raw: unknown, questions: Questions): Answers {
  const { answers } = responseSchema.parse(raw);
  if (Object.keys(answers).length !== Object.keys(questions).length) throw new Error('answer coverage');
  const output: Answers = Object.create(null);
  for (const [name, q] of Object.entries(questions)) {
    const a = answers[name];
    if (!a || a.type !== q.type) throw new Error('wrong answer');
    if (a.type === 'box') output[name] = { value: 'box', box: a.box, probability: a.confidence };
    else if (a.type === 'noul') output[name] = { value: 'yes', probability: a.noul };
    else {
      if (
        q.type !== 'choice' ||
        !Object.hasOwn(q.criteria, a.choice) ||
        Object.keys(a.probabilities).length !== Object.keys(q.criteria).length ||
        !Object.keys(q.criteria).every((k) => Object.hasOwn(a.probabilities, k))
      )
        throw new Error('invalid options');
      const p = a.probabilities[a.choice]!;
      const values = Object.values(a.probabilities);
      if (p < Math.max(...values) || Math.abs(1 - values.reduce((a, b) => a + b, 0)) > 0.02)
        throw new Error('invalid probabilities');
      output[name] = { value: a.choice, probability: p, confidence: a.confidence };
    }
  }
  return output;
}

export function checkCancellation(signal?: AbortSignal) {
  if (signal?.aborted) throw new Fault('CANCELLED', 'Jev selection cancelled.', 6, 'cancelled');
}

export async function callJev(
  ctx: ProjectContext,
  settings: JevSettings,
  options: {
    state: Record<string, unknown>;
    questions: Questions;
    screenshots?: Record<string, string> | undefined;
  },
  signal?: AbortSignal,
  fetcher: typeof fetch = postJev,
) {
  const started = performance.now();
  let cost: ReturnType<typeof jevListPrice> | undefined;
  let usage: Usage | undefined;
  let failure: Failure | undefined;
  let answers: Answers | undefined;
  let apiDurationMs: number | undefined;
  let status: number | undefined;
  const { questions, screenshots = {} } = options;
  const visual = Object.keys(screenshots).length > 0;
  checkCancellation(signal);
  if (visual && (!settings.enabled || !settings.allowScreenshots))
    throw new Fault(
      'JEV_SCREENSHOT_DISABLED',
      'Explicitly enable TypeSafe and allowScreenshots in this project before submitting a reviewed screenshot.',
      2,
    );
  if (!Object.keys(questions).length || Object.keys(questions).length > 96)
    throw new Fault('INVALID_INPUT', 'Expected 1 to 96 UI questions. Split this batch.', 2);
  const state = { ...options.state };
  const assets: Record<string, { type: 'image'; part: string }> = {};
  const files = new Map<string, Blob>();
  const refs = new Map<string, string>();
  const images = [];
  const imageDigests = new Map<string, string>();
  let bytes = 0,
    pixels = 0;
  for (const [slot, file] of Object.entries(screenshots)) {
    checkCancellation(signal);
    const ref = refs.get(file);
    if (ref) {
      state[slot] = ref;
      continue;
    }
    const image = await reviewedScreenshot(ctx.root, file);
    imageDigests.set(file, image.digest);
    bytes += image.data.length;
    pixels += image.width * image.height;
    if (bytes > 12 * 1024 * 1024 || pixels > 8_000_000)
      throw new Fault(
        'JEV_SCREENSHOT_INVALID',
        'Split reviewed screenshots into smaller batches of at most 12 MiB and 8 megapixels in total.',
        2,
      );
    const id = randomUUID();
    refs.set(file, id);
    state[slot] = id;
    const part = 'image' + (files.size + 1);
    assets[id] = { type: 'image', part };
    files.set(
      part,
      new Blob([new Uint8Array(image.data)], { type: image.format === 'jpg' ? 'image/jpeg' : 'image/png' }),
    );
    images.push({ format: image.format, width: image.width, height: image.height, bytes: image.data.length });
  }
  if (!settings.enabled) failure = 'disabled';
  else {
    let key = process.env.TYPESAFE_API_KEY?.trim();
    if (!key && settings.envFile) {
      try {
        key = (await readLocalEnv(await containedChild(ctx.root, settings.envFile))).TYPESAFE_API_KEY?.trim();
      } catch {
        failure = 'credential_unavailable';
      }
    }
    checkCancellation(signal);
    if (!key) failure ??= 'missing_key';
    else {
      const request = {
        model: jevModel,
        questions,
        state,
        ...(visual ? { assets } : {}),
      };
      // Binary parts avoid base64 expansion. Never include a local filename in a multipart header.
      const json = JSON.stringify(request);
      let body: string | FormData = json;
      if (visual) {
        body = new FormData();
        body.append('request', new Blob([json], { type: 'application/json' }), 'request.json');
        for (const [part, blob] of files)
          body.append(part, blob, part + (blob.type === 'image/jpeg' ? '.jpg' : '.png'));
      }
      const deadline = AbortSignal.timeout(settings.timeoutMs);
      const apiStart = performance.now();
      const requestTime = Date.now();
      let phase: Failure = 'network_error';
      try {
        const response = await fetcher(endpoint, {
          method: 'POST',
          redirect: 'error',
          signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
          headers: {
            Authorization: 'Bearer ' + key,
            ...(visual ? { 'TypeSafe-Danger-Zone-Images': 'true' } : { 'Content-Type': 'application/json' }),
          },
          body,
        });
        status = response.status;
        if (!response.ok) {
          failure = 'http_error';
          await response.body?.cancel().catch(() => undefined);
        } else {
          phase = 'invalid_response';
          const raw = await responseJson(response);
          const measured = usageSchema.safeParse((raw as { usage?: unknown } | null)?.usage);
          if (measured.success) {
            usage = measured.data;
            if ((raw as { model?: unknown })?.model === jevModel)
              cost = jevListPrice(usage.input_tokens, requestTime);
          }
          answers = validate(raw, questions);
          if (deadline.aborted) {
            answers = undefined;
            failure = 'timeout';
          }
        }
      } catch {
        checkCancellation(signal);
        failure = deadline.aborted ? 'timeout' : phase;
      } finally {
        apiDurationMs = Math.round(performance.now() - apiStart);
      }
    }
  }
  checkCancellation(signal);
  const selection = {
    provider: 'typesafe' as const,
    model: jevModel,
    settingsSource: 'project' as const,
    questionCount: Object.keys(questions).length,
    ...(images.length === 1 ? { image: images[0]! } : images.length ? { images } : {}),
    ...(status !== undefined ? { httpStatus: status } : {}),
    ...(failure ? { fallbackReason: failure } : {}),
    ...(apiDurationMs !== undefined ? { apiDurationMs } : {}),
    ...(usage ? { usage: { ...usage, total_tokens: usage.input_tokens + usage.output_tokens } } : {}),
    ...cost,
    durationMs: Math.round(performance.now() - started),
  };
  return { selection, answers, imageDigests };
}
