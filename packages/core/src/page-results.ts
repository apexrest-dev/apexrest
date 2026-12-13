import { z } from 'zod';

// Strict allowlist for journal evidence and public failure envelopes. No SQLcl text here.
export const pageResultFile = z.string().regex(/^pages\/p\d{5}(?:-[\w-]+)?\.apx$/u);
export const pageErrorCode = z.string().regex(/^[A-Z][A-Z0-9_]{0,79}$/u);
const diagnostic = z.string().regex(/^(?:ORA|PLS|SP2|SQLCL)-\d{4,5}$/u);
const outcome = z.strictObject({
  files: z.array(pageResultFile).min(1).max(1000),
  status: z.enum(['confirmed', 'command-failed', 'unknown']),
  code: pageErrorCode.optional(),
  diagnostics: z.array(diagnostic).max(5).optional(),
  startedMs: z.number().nonnegative(),
  elapsedMs: z.number().nonnegative(),
});
export const pageResultsSchema = z.strictObject({
  startedAt: z.iso.datetime(),
  groups: z.array(outcome).min(2).max(4),
  elapsedMs: z.number().nonnegative(),
});
export type PageResults = z.infer<typeof pageResultsSchema>;
