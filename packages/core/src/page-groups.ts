/** Keep the outputs of an explicitly coordinated task and its required tasks together. */
export function taskPageDependencies(tasks: readonly { id: string; pages: number[]; requires: string[] }[]) {
  const anchors = new Map(tasks.map((t) => [t.id, t.pages[0]!]));
  const pairs: [number, number][] = [];
  for (const task of tasks) {
    for (const page of task.pages.slice(1)) pairs.push([task.pages[0]!, page]);
    for (const id of task.requires) pairs.push([anchors.get(id)!, task.pages[0]!]);
  }
  return pairs;
}

/** A dependency is undirected here. Both endpoints must share one ordered renderer / native import. */
export function pageGroups(
  pages: number[],
  dependencies: readonly (readonly [number, number])[],
  limit: number,
) {
  const parent = new Map(pages.map((page) => [page, page]));
  const root = (page: number) => {
    let n = page;
    while (parent.get(n) !== n) {
      parent.set(n, parent.get(parent.get(n)!)!);
      n = parent.get(n)!;
    }
    return n;
  };
  for (const [a, b] of dependencies) {
    // A task can be connected through an unchanged page. Never add that page to the output.
    if (!parent.has(a)) parent.set(a, a);
    if (!parent.has(b)) parent.set(b, b);
    const x = root(a),
      y = root(b);
    parent.set(Math.max(x, y), Math.min(x, y));
  }
  const sets = new Map<number, number[]>();
  for (const page of [...new Set(pages)].sort((a, b) => a - b)) {
    const key = root(page);
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key)!.push(page);
  }
  // Largest connected sets first. Spread the rest across a bounded number of sessions.
  const groups = Array.from({ length: Math.min(sets.size, limit) }, (): number[] => []);
  for (const set of [...sets.values()].sort((a, b) => b.length - a.length || a[0]! - b[0]!))
    groups.reduce((a, b) => (a.length <= b.length ? a : b)).push(...set);
  return groups.map((g) => g.sort((a, b) => a - b)).sort((a, b) => a[0]! - b[0]!);
}
