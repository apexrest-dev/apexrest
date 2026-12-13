import { ApexLangDocument } from './edit/apexlang-edit.ts';
import { Fault } from './result.ts';
import { canonical, hash } from './fs.ts';
/** One allocation boundary for Composer and explicit recipe instances. */
export function allocatePage(used: Set<number>, requested?: number) {
  if (requested !== undefined) {
    if (!Number.isSafeInteger(requested) || requested < 1 || requested > 99999 || used.has(requested))
      throw new Fault('ALLOCATION_CONFLICT', 'Occupied or invalid page ' + requested + '.', 5, 'conflict');
    used.add(requested);
    return requested;
  }
  for (let page = 100; page < 9999; page++)
    if (!used.has(page)) {
      used.add(page);
      return page;
    }
  throw new Fault('ALLOCATION_EXHAUSTED', 'No available page identity.', 5);
}
export function declarationIdentity(
  project: string,
  file: string,
  page: number | null,
  ancestors: string[],
  kind: string,
  id: string,
) {
  const key = { namespace: 'apexlang', project, file, page, ancestors, kind, id };
  return { ...key, identity: hash(canonical(key)) };
}
export function executionMapping(value: string) {
  if (!/^[1-9]\d{0,37}$/u.test(value))
    throw new Fault(
      'EXECUTION_MAPPING_INVALID',
      'Expected an exact positive Oracle decimal execution mapping identifier.',
      2,
    );
  return value;
}
export function scaffoldMapping(page: number, slot: number) {
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 99999 ||
    !Number.isSafeInteger(slot) ||
    slot < 0 ||
    slot >= 1000
  )
    throw new Fault('ALLOCATION_CONFLICT', 'Invalid page process allocation.', 5);
  return executionMapping((760000000000000n + BigInt(page) * 1000n + BigInt(slot) + 1n).toString());
}

/** Read decimal tokens directly from the property spans, never from numeric preview values. */
export function processMappings(source: string, document?: ApexLangDocument) {
  const mappings = new Map<string, string>();
  for (const page of (document ?? new ApexLangDocument(source)).roots) {
    if (page.kind !== 'page') continue;
    for (const node of page.children) {
      if (node.kind !== 'process') continue;
      const prop = node.properties.get('advanced.executionMappingIdentifier');
      if (!prop || prop.value === 'null') continue;
      if (mappings.has(node.key)) throw new Fault('ALLOCATION_CONFLICT', 'Ambiguous process ' + node.key, 5);
      mappings.set(node.key, executionMapping(prop.value));
    }
  }
  return mappings;
}
