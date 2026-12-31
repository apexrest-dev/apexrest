import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  relativePath
} from "./chunk-GLADIMS7.mjs";
import {
  external_exports
} from "./chunk-RSHOSTPD.mjs";

// packages/core/src/jev/schema.ts
var views = external_exports.enum(["chart", "cards", "classicReport", "interactiveReport"]);
var designTarget = external_exports.strictObject({
  page: external_exports.number().int().min(1).max(9998),
  target: external_exports.string().regex(/^(?:region|button|item|facet):[A-Za-z][A-Za-z0-9_-]{0,127}$/u),
  request: external_exports.string().trim().min(1).max(1e3),
  screenshot: relativePath.optional(),
  visualHint: external_exports.string().trim().min(1).max(120).optional(),
  dimension: external_exports.enum(["height", "width"]).optional(),
  allow: external_exports.array(views).min(2).max(4).optional()
});
var subjectTarget = designTarget.omit({ request: true }).extend({
  subject: external_exports.string().trim().min(1).max(120)
});
var envelope = {
  version: external_exports.literal(1),
  bindingsFile: relativePath.optional(),
  expectedRevision: external_exports.string().regex(/^[a-f0-9]{64}$/u).optional()
};
var designSchema = external_exports.union([
  external_exports.strictObject({
    ...envelope,
    targets: external_exports.array(designTarget).min(1).max(10)
  }),
  external_exports.strictObject({
    ...envelope,
    request: designTarget.shape.request,
    targets: external_exports.array(subjectTarget).min(1).max(10)
  })
]);

export {
  views,
  designSchema
};
