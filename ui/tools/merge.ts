import type { Project } from "../model";
export type Commit = {
  id: string;
  parents: string[];
  name: string;
  project: Project;
};
export type Tree = {
  heads: Record<string, string>;
  commits: Record<string, Commit>;
};
export function ancestor(tree: Tree, a: string, b: string) {
  function collect(start: string) {
    const queue = [start],
      seen = new Set<string>();
    for (const id of queue)
      if (!seen.has(id) && tree.commits[id]) {
        seen.add(id);
        queue.push(...tree.commits[id].parents);
      }
    return seen;
  }
  const ours = collect(a);
  return [...collect(b)].find((k) => ours.has(k));
}
export function different(a: Project, b: Project) {
  return (Object.keys(a) as (keyof Project)[]).filter(
    (k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]),
  );
}
export function merge(
  base: Project,
  ours: Project,
  theirs: Project,
  decisions: Record<string, boolean>,
) {
  const conflicts: string[] = [];
  const same = (x: unknown, y: unknown) =>
    JSON.stringify(x) === JSON.stringify(y);
  const isObject = (x: unknown): x is Record<string, unknown> =>
    !!x && typeof x === "object" && !Array.isArray(x);
  function field(b: unknown, a: unknown, c: unknown, path: string): unknown {
    if (same(a, c) || same(c, b)) return a;
    if (same(a, b)) return c;
    if (isObject(a) && isObject(b) && isObject(c)) {
      return Object.fromEntries(
        [...new Set([...Object.keys(b), ...Object.keys(a), ...Object.keys(c)])]
          .map((k) => [k, field(b[k], a[k], c[k], path ? path + "." + k : k)])
          .filter(([, v]) => v !== undefined),
      );
    }
    if (
      path === "cells" &&
      Array.isArray(a) &&
      Array.isArray(b) &&
      Array.isArray(c) &&
      a.length === c.length &&
      a.length === b.length &&
      base.w === ours.w &&
      ours.w === theirs.w
    )
      return a.map((v, i) => field(b[i], v, c[i], "cell " + i));
    conflicts.push(path);
    return decisions[path] ? c : a;
  }
  const project = field(base, ours, theirs, "") as Project;
  return { project, conflicts };
}
