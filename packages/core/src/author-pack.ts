import { z } from 'zod';
import { type ProjectContext } from './config.ts';
import { canonical, hash } from './fs.ts';
import { Fault } from './result.ts';
import { exactReferenceRead } from './references.ts';
import { recipeProfile } from './recipe-catalog.ts';
import { parseContract } from './contract-hints.ts';
import { sourceOf } from './component-examples.ts';
import { ApexLangDocument } from './edit/apexlang-edit.ts';
import { fragment } from './edit/address.ts';
import { taskContextRequest, targetedContext } from './edit/behavior-context.ts';
import { sha } from './source-journal.ts';
const section = z.enum(['context', 'contracts', 'requires', 'example', 'skeleton', 'reads', 'unresolved']);
export const packRequest = z.strictObject({
  version: z.literal(1),
  kind: z.literal('pack'),
  page: z.number().int().min(1).max(99999),
  operation: z.enum(['process', 'executionPoint', 'validation', 'region-refresh']),
  intent: z.enum(['create', 'inspect', 'edit']),
  behavior: z.string().trim().min(1).max(500),
  profile: z.string().optional(),
  contextDigest: sha.optional(),
  targets: taskContextRequest.shape.targets,
  kinds: taskContextRequest.shape.kinds,
  properties: z
    .array(z.string().regex(/^[A-Za-z][A-Za-z0-9]*(?:\.[A-Za-z0-9]+)?$/u))
    .max(24)
    .default([]),
  includeCode: z.boolean().default(false),
  budgetBytes: z.number().int().min(2048).max(65536).default(20000),
  continuation: z
    .strictObject({ packDigest: sha, section, offset: z.number().int().min(0).default(0) })
    .optional(),
});
type PackRequest = z.infer<typeof packRequest>;
const prefix = 'oracle:26.2:inventory/app/page/';
const process = 'process/plugin-variants/execute-code/execute-code';
const contractIds = {
  process: [process],
  executionPoint: [process],
  validation: ['validation/validation'],
  'region-refresh': [
    'dynamic-action/dynamic-action',
    'dynamic-action/plugin-variants/refresh/refresh',
    'dynamic-action/action/action',
  ],
};
const recipe = {
  process: ['sample-approvals/p00011-email-settings', 'process', 'update-app-setting'],
  executionPoint: ['sample-approvals/p00011-email-settings', 'process', 'update-app-setting'],
  validation: ['opportunities/p00013-fiscal-quarter-details', 'validation', 'end-after-the-beginning'],
  'region-refresh': [
    'sample-approvals/p00005-my-requests',
    'dynamicAction',
    'refresh-initiated-by-me-report',
  ],
} as const;
const priorities = {
  process: [
    'execution.point',
    'execution.sequence',
    'source.plsqlCode',
    'type',
    'security.authorizationScheme',
    'serverSideCondition.whenButtonPressed',
  ],
  validation: [
    'validation.type',
    'validation.plsqlFunctionBody',
    'error.associatedItem',
    'error.errorMessage',
    'execution.sequence',
    'security.authorizationScheme',
  ],
  'region-refresh': [
    'when.event',
    'when.selectionType',
    'when.items',
    'when.region',
    'action',
    'affectedElements.selectionType',
    'affectedElements.region',
    'execution.sequence',
    'execution.fireOnInit',
    'security.authorizationScheme',
  ],
};
function creation(kind: string) {
  const common = {
    id: '<id>',
    authorizationScheme: '<scheme>',
    sequence: '<number>',
    condition: '<condition>',
  };
  if (kind === 'region-refresh')
    return {
      ...common,
      kind: 'dynamicAction',
      when: { event: 'change', items: ['<item>'] },
      actions: [{ id: '<step>', sequence: '<number>', action: 'refresh', region: '<region>' }],
    };
  if (kind === 'validation')
    return {
      ...common,
      kind: 'validation',
      plsql: '<boolean function body>',
      item: '<item>',
      errorMessage: '<reviewed error>',
    };
  return {
    ...common,
    kind: 'process',
    point: '<execution point>',
    executionMappingIdentifier: '<unused decimal string>',
    plsql: '<reviewed code>',
  };
}
const fingerprint = (v: unknown) => hash(canonical(v));
const size = (v: unknown) => Buffer.byteLength(JSON.stringify(v));
type Reference = {
  id: string;
  sha256: string;
  content: string;
  nextOffset: number | null;
  requires: string[];
  version: string;
};
export async function authorPack(
  ctx: ProjectContext,
  input: PackRequest,
  reader: typeof exactReferenceRead = exactReferenceRead,
) {
  const profile = await recipeProfile(ctx);
  if (profile.release !== '26.2' || (input.profile && input.profile !== profile.profile))
    throw new Fault(
      'PACK_PROFILE_MISMATCH',
      'Use the exact 26.2 project profile for behavioral contracts.',
      5,
    );
  const task = taskContextRequest.parse({
    version: 1,
    targets: input.targets,
    kinds: input.kinds,
    operation: input.operation,
    includeCode: input.includeCode,
    contextDigest: input.contextDigest,
  });
  const { observation: _observation, ...context } = await targetedContext(ctx, String(input.page), task);
  const missing = new Set<string>(context.unresolved),
    reads: { id: string; offset: number; sha256: string }[] = [];
  if (context.truncated) missing.add('Read the remaining target context with its contextDigest.');
  if (Object.keys(context.candidates).length) missing.add('Resolve ambiguous targets.');
  if (!context.targets.length && input.intent !== 'create') missing.add('No existing target.');
  const family = input.operation === 'executionPoint' ? 'process' : input.operation;
  const ordered = [
    ...new Set([...priorities[family].slice(0, 2), ...input.properties, ...priorities[family].slice(2)]),
  ];
  const seen = new Set<string>(),
    resolved = new Set<string>(),
    requires = [],
    contracts = [];
  const read = async (id: string, full: boolean) => {
    let offset = 0,
      text = '',
      page: Reference | undefined;
    do {
      const value = (await reader({
        id,
        version: '26.2',
        profile: profile.profile,
        offset,
        limit: 8192,
      })) as unknown as Reference;
      if (
        value.id !== id ||
        !value.sha256 ||
        (page && page.sha256 !== value.sha256) ||
        (value.nextOffset !== null && value.nextOffset <= offset)
      )
        throw new Fault('REFERENCE_CHANGED', 'Reference identity or cursor mismatch.', 5);
      page = value;
      reads.push({ id, offset, sha256: value.sha256 });
      text += value.content;
      if (!full || value.nextOffset === null) break;
      offset = value.nextOffset;
      if (offset > 512 * 1024) throw new Fault('REFERENCE_LIMIT', 'Read this reference separately.', 5);
    } while (true);
    return { ...page, content: text, requires: page.requires ?? [] };
  };
  const roots = contractIds[input.operation].map((file) => prefix + file);
  const queue = [...roots];
  const [sample, kind, component] = recipe[input.operation];
  let example: unknown;
  try {
    const page = await read('oracle:26.2:public-template/' + sample, true);
    const text = sourceOf(page.content);
    if (!text) throw Error('Missing source');
    const doc = new ApexLangDocument(text);
    const target = ApexLangDocument.one(doc.roots[0]!.children, kind, component, page.id);
    const block = fragment(doc, target);
    example = {
      id: page.id,
      sha256: page.sha256,
      profile: profile.profile,
      fragmentDigest: block.digest,
      qualification: 'Oracle sample only. Review source dependencies and replace business values.',
      requires: page.requires,
      text: block.text,
    };
    queue.push(...page.requires);
  } catch {
    missing.add('Primary example unavailable.');
  }
  while (queue.length) {
    const id = queue.shift()!;
    if (seen.has(id)) continue;
    seen.add(id);
    if (seen.size > 32) {
      missing.add('Reference closure limit');
      break;
    }
    const primary = roots.includes(id);
    try {
      const page = await read(id, primary);
      const meta = {
        id,
        sha256: page.sha256,
        profile: profile.profile,
        requires: page.requires,
        qualification: primary ? 'formal inventory' : 'required reference',
      };
      queue.push(...page.requires);
      if (!primary) {
        requires.push(meta);
        continue;
      }
      const contract = parseContract(page.content, id.split('inventory/app/')[1]!.split('/').slice(0, -1));
      if (!contract) throw Error('Missing formal contract.');
      const properties = contract.properties.map((p) => ({
        ...p,
        path: p.group ? p.group + '.' + p.name : p.name,
      }));
      const requested = ordered.flatMap((key) => properties.filter((p) => p.path === key));
      for (const entry of requested) resolved.add(entry.path);
      const required = properties.filter((p) => p.required && !p.condition).map((p) => p.path);
      contracts.push({
        ...meta,
        kind: contract.kind,
        properties: requested,
        required,
        fragmentDigest: fingerprint({ required, requested }),
      });
    } catch {
      missing.add('Required reference unavailable: ' + id);
    }
  }
  for (const field of input.properties)
    if (!resolved.has(field)) missing.add('Unknown or unsupported property ' + field);
  for (const key of priorities[family].slice(0, 2))
    if (!resolved.has(key)) missing.add('Required contract missing: ' + key);
  const skeleton =
    input.intent === 'create'
      ? { qualification: 'placeholders', spec: creation(input.operation) }
      : undefined;
  const sections: Partial<Record<z.infer<typeof section>, unknown>> = {
    contracts,
    context,
    requires,
    ...(skeleton ? { skeleton } : {}),
    ...(example ? { example } : {}),
    reads,
    unresolved: [...missing],
  };
  const catalogDigest = fingerprint(reads);
  const { continuation, budgetBytes, ...selection } = input;
  const packDigest = fingerprint({ builder: 1, selection, sections, catalogDigest, profile });
  const out = {
    version: 1,
    builderVersion: 1,
    packDigest,
    catalogDigest,
    profile: profile.profile,
    contextDigest: context.contextDigest,
    readCount: reads.length,
    remoteCalls: 0,
    unresolvedCount: missing.size,
    operation: input.operation,
    requiredChildren: family === 'region-refresh' ? ['action'] : [],
    qualification: { adapter: 'repository', compiler: 'not-run', native: 'unverified' },
  };
  if (continuation) {
    if (continuation.packDigest !== packDigest)
      throw new Fault('PACK_STALE', 'Source, profile, selection or reference changed.', 5);
    const { section: key, offset } = continuation;
    if (!Object.hasOwn(sections, key))
      throw new Fault('PACK_SECTION_UNKNOWN', 'Unknown or absent section.', 2);
    const data = JSON.stringify(sections[key]);
    if (offset >= data.length || /^[\uDC00-\uDFFF]/u.test(data.slice(offset)))
      throw new Fault('INVALID_INPUT', 'Invalid continuation offset.', 2);
    let end = Math.min(offset + budgetBytes, data.length);
    const page = () => ({
      ...out,
      status: 'section',
      section: key,
      sectionDigest: hash(data),
      content: data.slice(offset, end),
      offset,
      nextOffset: end < data.length ? end : null,
      truncated: end < data.length,
    });
    while (size(page()) > budgetBytes && end > offset) end = offset + Math.floor((end - offset) * 0.8);
    if (end < data.length && /[\uD800-\uDBFF]$/u.test(data.slice(offset, end))) end--;
    if (end <= offset) throw new Fault('INVALID_INPUT', 'Increase the section budget.', 2);
    return page();
  }
  const included: typeof sections = {},
    omitted = Object.keys(sections) as (keyof typeof sections)[];
  const answer = () => ({
    ...out,
    status: omitted.length ? 'needs-expansion' : missing.size ? 'incomplete' : 'ready',
    sections: included,
    truncated: !!omitted.length,
    omitted: [...omitted],
    ...(omitted.length ? { continuation: { packDigest, section: omitted[0], offset: 0 } } : {}),
  });
  for (const key of [...omitted]) {
    included[key] = sections[key];
    if (size(answer()) > budgetBytes) {
      delete included[key];
      continue;
    }
    omitted.splice(omitted.indexOf(key), 1);
  }
  return answer();
}
