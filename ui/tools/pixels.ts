import { mix, channels } from "./graph";
export type Seam = {
  first: number;
  second: number;
  vertical: boolean;
  distances: number[];
  score: number;
  count: number;
};
export function edges(
  tiles: number[][],
  ids: number[],
  w: number,
  n: number,
  threshold: number,
) {
  const found = new Map<string, Seam>();
  ids.forEach((first, i) => {
    for (const vertical of [true, false]) {
      if (vertical ? i + w >= ids.length : i % w === w - 1) continue;
      const second = ids[i + (vertical ? w : 1)],
        key = first + "/" + second + vertical;
      if (found.has(key)) {
        found.get(key)!.count++;
        continue;
      }
      const distances = Array.from({ length: n }, (_, j) => {
        const [u, v] = boundary(j, n, vertical),
          a = tiles[first][u],
          b = tiles[second][v];
        return a === b
          ? 0
          : a < 0 || b < 0
            ? 255
            : Math.round(
                Math.hypot(
                  ...channels.map((s) => ((a >> s) & 255) - ((b >> s) & 255)),
                ) / Math.sqrt(3),
              );
      });
      found.set(key, {
        first,
        second,
        vertical,
        distances,
        score: Math.max(...distances),
        count: 1,
      });
    }
  });
  return [...found.values()]
    .filter((s) => s.score > threshold)
    .sort((a, b) => b.score - a.score);
}
function boundary(i: number, n: number, vertical: boolean) {
  return vertical ? [n * (n - 1) + i, i] : [i * n + n - 1, i * n];
}
export function fix(tiles: number[][], s: Seam, n: number, threshold: number) {
  const edits: Record<number, number[]> = {
    [s.first]: tiles[s.first].slice(),
    [s.second]: tiles[s.second].slice(),
  };
  s.distances.forEach((d, i) => {
    if (d <= threshold) return;
    const [u, v] = boundary(i, n, s.vertical),
      a = edits[s.first][u],
      b = edits[s.second][v];
    edits[s.first][u] = edits[s.second][v] =
      a < 0 || b < 0 ? Math.max(a, b) : mix(a, b, 0.5);
  });
  return edits;
}
