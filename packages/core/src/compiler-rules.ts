import { z } from 'zod';
import { canonical, hash } from './fs.ts';
import { relativePath } from './config.ts';
import { COMPOSER_262_PROFILE, composerProfiles } from './composer/profiles.ts';
import { type StructuredDiagnostic } from './result.ts';
import { exactProperties } from './contract-hints.ts';
import {
  ApexLangDocument,
  applyEdits,
  removeProperty,
  setPropertyText,
  type TextEdit,
  type ComponentNode,
} from './edit/apexlang-edit.ts';
import { address, addressSchema, componentAt, fragment, lookupAddress } from './edit/address.ts';

const digest = z.string().regex(/^[a-f0-9]{64}$/u);
export const compilerBinding = z.strictObject({
  project: z.string(),
  directory: relativePath,
  profile: z.string(),
  mmd: z.string(),
  metadataDigest: digest,
  compiler: z.string(),
  helpHash: digest,
  installation: digest,
  sourceRevision: digest,
});
export type Binding = z.infer<typeof compilerBinding>;
export const ruleId = z.enum(['move-property', 'hidden-heading', 'required-layout']);
const raw = z.strictObject({
  message: z.string(),
  type: z.string().optional(),
  code: z.string().optional(),
  file: z.string().optional(),
  severity: z.enum(['error', 'warning', 'info']).optional(),
  line: z.number().int().optional(),
  column: z.number().int().optional(),
  validValues: z.array(z.string()).optional(),
  hint: z.string().optional(),
});
export const suggestionSchema = z.strictObject({
  rule: ruleId,
  version: z.literal(1),
  target: addressSchema,
  readSet: z.record(relativePath, digest),
  fragmentDigest: digest,
  fileDigest: digest,
  args: z.strictObject({
    from: z.string().optional(),
    to: z.string().optional(),
    value: z.string().optional(),
  }),
  reason: z.string(),
  contractDigest: digest,
  ranges: z.array(z.strictObject({ start: z.number().int(), end: z.number().int() })),
});
type Suggestion = z.infer<typeof suggestionSchema>;
export const diagnosticSchema = z.strictObject({
  version: z.literal(1),
  id: digest,
  ruleVersion: z.literal(1),
  binding: compilerBinding,
  category: z.enum([
    'invalid-property',
    'required-property',
    'hidden-heading',
    'missing-mapping',
    'mapping-collision',
    'unsupported',
  ]),
  classification: z.enum(['mechanical', 'needs-value', 'ambiguous', 'unsupported']),
  file: relativePath.optional(),
  fileDigest: digest.optional(),
  range: z.strictObject({ line: z.number(), column: z.number().optional() }).optional(),
  component: addressSchema.optional(),
  original: raw,
  reason: z.string(),
  choices: z.array(z.string()).optional(),
  missingInput: z.string().optional(),
  suggestedEdits: z.array(suggestionSchema),
});
export type DiagnosticFact = z.infer<typeof diagnosticSchema>;
type Category = DiagnosticFact['category'];
type Target = {
  doc: ApexLangDocument;
  node: ComponentNode;
  key: string;
  property: string;
  group: string;
  location: number;
  value?: string | undefined;
};
type Change = {
  edits: TextEdit[];
  args: Suggestion['args'];
  reason: string;
  verify: (after: ComponentNode) => boolean;
};
const direct = (node: ComponentNode, key: string) => node.properties.get(key)?.value;
const variant = (n: ComponentNode) =>
  direct(n, 'type') ?? (n.kind === 'action' ? direct(n, 'action') : undefined);
const fieldNames = new Set([
  'sequence',
  'slot',
  'template',
  'templateOptions',
  'pageTemplate',
  'cssClasses',
  'staticId',
  'parentEntry',
]);
function move({ doc, node, key, property, location }: Target): Change | undefined {
  if (!fieldNames.has(property) || node.properties.has(key)) return;
  const matching = [...node.properties].filter(([p]) => p.split('.').at(-1) === property);
  if (matching.length !== 1) return;
  const [from, line] = matching[0]!;
  if (
    line.line !== location - 1 ||
    line.opaque ||
    line.value.includes('//') ||
    line.value.includes('/*') ||
    line.value.includes('*/')
  )
    return;
  const remove = removeProperty(doc, node, from)!;
  return {
    edits: [remove, setPropertyText(doc, node, key, line.value)],
    args: { from, to: key },
    reason: 'Move the unchanged scalar into its only unconditional inventory group.',
    verify: (after) => !after.properties.has(from) && direct(after, key) === line.value,
  };
}
function hidden({ doc, node, location }: Target): Change | undefined {
  const group = node.groups.get('heading'),
    order = direct(node, 'layout.sequence');
  if (
    !group ||
    !order ||
    node.kind !== 'column' ||
    variant(node) !== 'hidden' ||
    node.parent?.kind !== 'region' ||
    variant(node.parent) !== 'classicReport' ||
    location <= group.open ||
    location > group.close + 1
  )
    return;
  // Require an isolated group of scalar heading properties. Never consume comments, other groups or literal bodies.
  const lines = doc.lines.slice(group.open + 1, group.close);
  if (
    !node.properties.has('heading.heading') ||
    lines.some(
      (line, i) =>
        line.text.trim() &&
        (!/^ +(?:heading|alignment|headingAlignment):\s+\S/u.test(line.text) ||
          /\/\/|\/\*|\*\//u.test(line.text) ||
          ![...node.properties].some(
            ([name, p]) => name.startsWith('heading.') && !p.opaque && p.line === group.open + 1 + i,
          )),
    )
  )
    return;
  const close = doc.lines[group.close]!;
  return {
    edits: [
      {
        start: doc.lines[group.open]!.offset,
        end: close.offset + close.text.length + close.eol.length,
        content: '',
      },
    ],
    args: { from: 'heading' },
    reason: 'A hidden classic report column cannot have a heading. Preserve layout.sequence.',
    verify: (after) =>
      !after.groups.has('heading') &&
      variant(after) === 'hidden' &&
      direct(after, 'layout.sequence') === order,
  };
}
function fill({ doc, node, key, value, location }: Target): Change | undefined {
  if (
    key !== 'layout.sequence' ||
    value === undefined ||
    !/^[1-9]\d{0,4}$/u.test(value) ||
    node.open + 1 !== location ||
    [...node.properties.keys()].some((path) => path.split('.').at(-1) === 'sequence')
  )
    return;
  if (node.parent?.children.some((other) => other.kind === node.kind && direct(other, key) === value)) return;
  return {
    edits: [setPropertyText(doc, node, key, value)],
    args: { to: key, value },
    reason: 'Insert the explicitly reviewed layout sequence.',
    verify: (after) => direct(after, key) === value,
  };
}
export const compilerRules = {
  'move-property': {
    version: 1,
    profile: COMPOSER_262_PROFILE,
    category: 'invalid-property',
    transform: move,
  },
  'hidden-heading': {
    version: 1,
    profile: COMPOSER_262_PROFILE,
    category: 'hidden-heading',
    transform: hidden,
  },
  'required-layout': {
    version: 1,
    profile: COMPOSER_262_PROFILE,
    category: 'required-property',
    transform: fill,
  },
} as const;
const fingerprint = (v: unknown) => hash(canonical(v));
export function pinned(b: Binding) {
  const profile = composerProfiles[b.profile];
  return (
    !!profile &&
    profile.mmd === b.mmd &&
    /\bBuild:? (\d+(?:\.\d+)+)\b/u.exec(b.compiler)?.[1] === profile.sqlcl
  );
}
function classify(d: z.infer<typeof raw>): Category {
  if (/executionMappingIdentifier/iu.test(d.message)) {
    return /executionMappingIdentifier:\s*null\b/iu.test(d.message) || d.type?.startsWith('MISSING_REQUIRED')
      ? 'missing-mapping'
      : 'mapping-collision';
  }
  if (d.type === 'INVALID_PROPERTY') return 'invalid-property';
  if (d.type?.startsWith('MISSING_REQUIRED')) return 'required-property';
  return 'unsupported';
}
/** Re-resolve the exact structural address for both analysis and application. No trusted text patches from callers. */
export async function inspectDiagnostic(
  binding: Binding,
  diagnostic: StructuredDiagnostic | z.infer<typeof raw>,
  doc?: ApexLangDocument,
  value?: string,
) {
  const { repair: _repair, ...info } = diagnostic as StructuredDiagnostic;
  const original = raw.parse(info),
    id = fingerprint({ binding, ...original, hint: undefined, version: 1 });
  const fact: DiagnosticFact = {
    version: 1,
    id,
    binding,
    original,
    ruleVersion: 1,
    category: classify(original),
    classification: 'unsupported',
    suggestedEdits: [],
    reason: 'No supported mechanical rule for this diagnostic.',
  };
  const result: { fact: DiagnosticFact; edits: TextEdit[] } = { fact, edits: [] };
  if (original.line && original.line > 0)
    fact.range = {
      line: original.line,
      ...(original.column !== undefined ? { column: original.column } : {}),
    };
  if (fact.category === 'missing-mapping')
    fact.reason =
      'No verified allocator for arbitrary existing source. Review the missing page or application mapping.';
  if (fact.category === 'mapping-collision')
    fact.reason =
      'Review non-null mappings and references. Existing identifiers must never be renumbered automatically.';
  if (
    !doc ||
    !original.file ||
    !relativePath.safeParse(original.file).success ||
    !original.file.endsWith('.apx')
  )
    return result;
  fact.file = original.file;
  fact.fileDigest = hash(doc.source);
  try {
    const location = original.line ?? 0,
      node = componentAt(doc, location);
    if (!node) throw Error('No component');
    const target = address(binding.project, binding.directory + '/' + original.file, node);
    if (lookupAddress(doc, target) !== node) throw Error('Ambiguous component');
    fact.component = target;
    if (
      !pinned(binding) ||
      binding.profile !== COMPOSER_262_PROFILE ||
      original.severity === 'warning' ||
      !['invalid-property', 'required-property'].includes(fact.category)
    )
      return result;
    const required = fact.category === 'required-property';
    const missing = /^Missing required parameter(?: \(\d+\))?: ([\w]+) - ([\w]+) \(/u.exec(original.message);
    const name = required ? missing?.[2] : /^Invalid property: ([A-Za-z]\w*)$/u.exec(original.message)?.[1];
    if (!name) return result;
    if (required) {
      fact.classification = 'needs-value';
      fact.missingInput = (missing![1] === 'identification' ? '' : missing![1] + '.') + name;
      fact.reason =
        'Supply the required value explicitly. Samples, SQL and business values are never defaults.';
    }
    const contract = await exactProperties(
      node.kind,
      variant(node),
      node.parent ? { kind: node.parent.kind, type: variant(node.parent) } : undefined,
    );
    if (!contract) return result;
    const props = contract.properties.filter((p) => p.name === name);
    const keys = [...new Set(props.map((p) => (p.group ? p.group + '.' + p.name : p.name)))];
    const special =
      !required &&
      name === 'heading' &&
      variant(node) === 'hidden' &&
      node.kind === 'column' &&
      node.parent?.kind === 'region' &&
      variant(node.parent) === 'classicReport' &&
      contract.parentType === 'classicReport';
    if (special) fact.category = 'hidden-heading';
    if (!special && keys.length !== 1) {
      if (keys.length) {
        fact.classification = 'ambiguous';
        fact.reason = 'Choose a property path.';
        fact.choices = keys;
      }
      return result;
    }
    if (!special && props.length !== 1) return result;
    const key = special ? 'heading' : keys[0]!;
    if (required) {
      if (props[0]!.values) fact.choices = props[0]!.values;
      if (!props[0]!.required || key !== fact.missingInput || value === undefined) return result;
    }
    if (!special && props[0]?.condition) {
      fact.reason = 'Review the condition ' + props[0].condition;
      return result;
    }
    const rule = special ? 'hidden-heading' : required ? 'required-layout' : 'move-property',
      adapter = compilerRules[rule];
    if (adapter.profile !== binding.profile || adapter.category !== fact.category) return result;
    const plan = adapter.transform({
      doc,
      node,
      key,
      group: props[0]?.group ?? '',
      property: name,
      location,
      value,
    });
    if (!plan) {
      fact.reason = 'The exact position, source value or destination conflicts with the rule preconditions.';
      return result;
    }
    const after = new ApexLangDocument(applyEdits(doc.source, plan.edits));
    if (!plan.verify(lookupAddress(after, target))) throw Error('Postcondition failed');
    const proposal = suggestionSchema.parse({
      rule,
      version: adapter.version,
      target,
      readSet: {
        [target.file]: fact.fileDigest,
        [binding.directory + '/.apex/apexlang.json']: binding.metadataDigest,
      },
      fileDigest: fact.fileDigest,
      fragmentDigest: fragment(doc, node).digest,
      reason: plan.reason,
      args: plan.args,
      contractDigest: fingerprint(contract),
      ranges: plan.edits.map(({ start, end }) => ({ start, end })),
    });
    fact.classification = 'mechanical';
    fact.reason = plan.reason;
    fact.suggestedEdits = [proposal];
    result.edits = plan.edits;
  } catch {
    fact.classification = 'ambiguous';
    fact.reason = 'Cannot determine a single safe component, contract or edit.';
  }
  return result;
}
export async function planRepairEdit(
  binding: Binding,
  entry: DiagnosticFact,
  doc: ApexLangDocument,
  value?: string,
) {
  const refuse = (status: 'stale' | 'not-applicable' | 'unsupported' | 'ambiguous', reason: string) => ({
    status,
    reason,
    edits: [] as TextEdit[],
  });
  if (
    !pinned(binding) ||
    entry.fileDigest !== hash(doc.source) ||
    canonical(binding) !== canonical(entry.binding)
  )
    return refuse('stale', 'Source or profile changed.');
  const { fact, edits } = await inspectDiagnostic(binding, entry.original, doc, value);
  if (entry.id !== fact.id || (!value && canonical(fact) !== canonical(entry)))
    return refuse('stale', 'Rule, address or report changed.');
  const suggestion = fact.suggestedEdits[0];
  if (!suggestion)
    return refuse(
      fact.classification === 'ambiguous'
        ? 'ambiguous'
        : fact.classification === 'needs-value'
          ? 'not-applicable'
          : 'unsupported',
      fact.reason,
    );
  return { status: 'planned' as const, edits, suggestion, reason: suggestion.reason };
}
