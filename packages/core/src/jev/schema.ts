import { z } from 'zod';
import { relativePath } from '../config.ts';

export const views = z.enum(['chart', 'cards', 'classicReport', 'interactiveReport']);
const designTarget = z.strictObject({
  page: z.number().int().min(1).max(9998),
  target: z.string().regex(/^(?:region|button|item|facet):[A-Za-z][A-Za-z0-9_-]{0,127}$/u),
  request: z.string().trim().min(1).max(1000),
  screenshot: relativePath.optional(),
  visualHint: z.string().trim().min(1).max(120).optional(),
  dimension: z.enum(['height', 'width']).optional(),
  allow: z.array(views).min(2).max(4).optional(),
});
// One public brief can address several controls of the same type. Each public
// subject identifies a clause without disclosing local item IDs or bindings.
const subjectTarget = designTarget.omit({ request: true }).extend({
  subject: z.string().trim().min(1).max(120),
});
const envelope = {
  version: z.literal(1),
  bindingsFile: relativePath.optional(),
  expectedRevision: z
    .string()
    .regex(/^[a-f0-9]{64}$/u)
    .optional(),
};
export const designSchema = z.union([
  z.strictObject({
    ...envelope,
    targets: z.array(designTarget).min(1).max(10),
  }),
  z.strictObject({
    ...envelope,
    request: designTarget.shape.request,
    targets: z.array(subjectTarget).min(1).max(10),
  }),
]);
export type Target = z.infer<typeof designTarget>;
export type Design = z.infer<typeof designSchema>;
