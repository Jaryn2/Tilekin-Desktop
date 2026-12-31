export type NodeKind = "Noise" | "Cells" | "Ramp" | "Blend" | "Edge" | "Solid";
export type Block = {
  id: number;
  kind: NodeKind;
  amount: number;
  a: number;
  b: number;
  low: number;
  high: number;
};
export const block = (id: number, kind: NodeKind, a = -1, b = -1): Block => ({
  id,
  kind,
  amount: kind === "Edge" ? 14 : 40,
  a,
  b,
  low: 0x19423e,
  high: 0x96dfa6,
});
export const startGraph = [
  block(1, "Noise"),
  block(2, "Cells"),
  block(3, "Blend", 1, 2),
  block(4, "Ramp", 3),
  block(5, "Edge", 4),
];
export const channels = [16, 8, 0];
export function mix(a: number, b: number, t: number) {
  return channels.reduce(
    (z, s) =>
      z | (Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s),
    0,
  );
}
const empty: number[] = [];
export type GraphCache = Map<
  number,
  { key: string; a: number[]; b: number[]; pixels: number[] }
>;
export function evaluate(
  nodes: Block[],
  size: number,
  seed: number,
  cache?: GraphCache,
) {
  const next: GraphCache = new Map();
  if (!Array.isArray(nodes) || !nodes.length || nodes.length > 24)
    throw Error("Use 1–24 nodes.");
  const index = new Map(nodes.map((n) => [n.id, n]));
  if (index.size !== nodes.length) throw Error("Duplicate node IDs.");
  const output = new Map<number, number[]>(),
    active = new Set<number>();
  const noise = (x: number, y: number) => {
    let z = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ seed;
    z = Math.imul(z ^ (z >>> 16), 0x7feb352d);
    z = Math.imul(z ^ (z >>> 15), 0x846ca68b);
    return ((z ^ (z >>> 16)) >>> 0) / 4294967296;
  };
  function visit(id: number): number[] {
    const prev = output.get(id);
    if (prev) return prev;
    const n = index.get(id);
    if (!n) throw Error("Choose a source for each input.");
    if (active.has(id))
      throw Error(
        "A wire loops back to node " + id + ". Choose another input.",
      );
    if (
      id < 1 ||
      id > 999999 ||
      n.low < 0 ||
      n.low > 0xffffff ||
      n.high < 0 ||
      n.high > 0xffffff ||
      !["Noise", "Cells", "Ramp", "Blend", "Edge", "Solid"].includes(n.kind) ||
      ![id, n.a, n.b, n.low, n.high, n.amount].every(Number.isInteger) ||
      n.amount < 0 ||
      n.amount > 100
    )
      throw Error("Invalid graph node.");
    active.add(id);
    const a = ["Ramp", "Blend", "Edge"].includes(n.kind) ? visit(n.a) : empty;
    const b = n.kind === "Blend" ? visit(n.b) : empty;
    const key = JSON.stringify([n, size, seed]);
    const old = cache?.get(id);
    if (old && old.key === key && old.a === a && old.b === b) {
      active.delete(id);
      output.set(id, old.pixels);
      next.set(id, old);
      return old.pixels;
    }
    const t = n.amount / 100,
      f = 1 + Math.floor(t * 9);
    const wrap = (x: number) => (x + f) % f;
    const result = Array.from({ length: size * size }, (_, i) => {
      const x = i % size,
        y = Math.floor(i / size),
        u = (x * f) / size,
        v = (y * f) / size,
        X = Math.floor(u),
        Y = Math.floor(v);
      switch (n.kind) {
        case "Solid":
          return n.low;
        case "Blend":
          return mix(a[i], b[i], t);
        case "Ramp":
          return mix(n.low, n.high, Math.pow((a[i] & 255) / 255, 0.3 + 2 * t));
        case "Edge":
          return Math.min(x, y, size - x - 1, size - y - 1) < (size * t) / 2
            ? n.low
            : a[i];
        case "Cells": {
          let d = 2;
          for (let j = Y - 1; j <= Y + 1; j++)
            for (let k = X - 1; k <= X + 1; k++)
              d = Math.min(
                d,
                Math.hypot(
                  u - k - noise(wrap(k), wrap(j)),
                  v - j - noise(wrap(k) + 42, wrap(j)),
                ),
              );
          return mix(0, 0xffffff, Math.min(d, 1));
        }
        case "Noise": {
          const row = (y: number) =>
            noise(wrap(X), wrap(y)) * (1 - u + X) +
            noise(wrap(X + 1), wrap(y)) * (u - X);
          return mix(0, 0xffffff, row(Y) * (1 - v + Y) + row(Y + 1) * (v - Y));
        }
      }
    });
    active.delete(id);
    next.set(id, { key, a, b, pixels: result });
    output.set(id, result);
    return result;
  }
  for (const n of nodes) visit(n.id);
  if (cache) {
    cache.clear();
    next.forEach((entry, id) => cache.set(id, entry));
  }
  return output;
}
