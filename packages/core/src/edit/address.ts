import { z } from 'zod';
import { ApexLangDocument, type ComponentNode } from './apexlang-edit.ts';
import { hash } from '../fs.ts';
import { relativePath } from '../config.ts';

const declaration = z.strictObject({ kind: z.string(), id: z.string() });
export const addressSchema = z.strictObject({
  project: z.string(),
  file: relativePath,
  page: z.string().optional(),
  ancestors: z.array(declaration),
  kind: z.string(),
  id: z.string(),
});
export type ComponentAddress = z.infer<typeof addressSchema>;
const label = (node: ComponentNode) => ({ kind: node.kind, id: node.key });
/** Logical identity contains no offsets. An offset is only a way to find an initial candidate. */
export function address(project: string, file: string, node: ComponentNode): ComponentAddress {
  const ancestors = [];
  for (let parent = node.parent; parent; parent = parent.parent) ancestors.unshift(label(parent));
  const page = node.kind === 'page' ? node.key : ancestors.find((p) => p.kind === 'page')?.id;
  return { project, file, ...(page ? { page } : {}), ancestors, ...label(node) };
}
export function lookupAddress(doc: ApexLangDocument, target: ComponentAddress) {
  let list = doc.roots;
  for (const part of target.ancestors)
    list = ApexLangDocument.one(list, part.kind, part.id, target.file).children;
  return ApexLangDocument.one(list, target.kind, target.id, target.file);
}
export function componentAt(doc: ApexLangDocument, line: number) {
  if (!Number.isSafeInteger(line) || line < 1 || line > doc.lines.length) return;
  let list = doc.roots,
    node: ComponentNode | undefined;
  while (list.length) {
    const here = list.filter((c) => c.open < line && c.close >= line - 1);
    if (here.length !== 1) break;
    node = here[0]!;
    list = node.children;
  }
  return node;
}
export function fragment(doc: ApexLangDocument, node: ComponentNode) {
  const start = doc.lines[node.open]!.offset,
    last = doc.lines[node.close]!,
    end = last.offset + last.text.length;
  const text = doc.source.slice(start, end);
  return { text, digest: hash(text), start, end, firstLine: node.open + 1, lastLine: node.close + 1 };
}
export function descendants(nodes: ComponentNode[]): ComponentNode[] {
  return nodes.flatMap((n) => [n, ...descendants(n.children)]);
}
