import { build } from "esbuild";
import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const bundle = await build({
  stdin: {
    contents: ["generate", "graph", "pixels", "merge"]
      .map((k) => 'export * from "./ui/tools/' + k + '.ts";')
      .join("\n"),
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "esm",
  write: false,
});
const {
  solve,
  masks,
  neighbors,
  path,
  world,
  block,
  evaluate,
  siteTree,
  startGraph,
  edges,
  fix,
  merge,
  ancestor,
} = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundle.outputFiles[0].contents).toString("base64")
);
test("200 pinned solutions repeat exactly and satisfy both sides of each adjacency", () => {
  for (let seed = 0; seed < 200; seed++) {
    const make = () => solve(11, 7, seed, [3, 1, 6], masks, { 0: 0, 76: 2 });
    const s = make();
    assert.deepEqual(s, make());
    assert.equal(s.tiles[0], 0);
    assert.equal(s.tiles[76], 2);
    assert.equal(new Set(s.sequence).size, 77);
    s.tiles.forEach((k, i) =>
      neighbors(i, 11, 7).forEach((j) =>
        assert.ok(masks[k] & (1 << s.tiles[j])),
      ),
    );
  }
});
test("impossible locks, unsatisfiable rule sets and a recoverable dead end", () => {
  assert.throws(
    () => solve(3, 3, 1, [1, 1, 1], masks, { 0: 0, 1: 2 }),
    /locks/,
  );
  assert.throws(() => solve(2, 2, 1, [1, 1, 1], [0, 0, 0], {}), /No layout/);
  const s = solve(4, 4, 3, [10000, 1, 1], [0, 2, 4], {});
  assert.ok(s.backtracks > 0);
  assert.ok(s.tiles.every((k) => k === s.tiles[0] && k !== 0));
});
test("routes choose a cheap detour and reject blocked destinations", () => {
  assert.deepEqual(path(3, 2, 0, 2, [1, 20, 1, 1, 1, 1]), [0, 3, 4, 5, 2]);
  assert.deepEqual(path(3, 1, 0, 2, [1, Infinity, 1]), []);
});
test("200 worlds connect every site, including dungeon rooms", () => {
  for (let seed = 0; seed < 100; seed++)
    for (const dungeon of [true, false]) {
      const s = world(13, 9, seed, 68, 7, dungeon);
      assert.equal(s.sites.length, 7);
      const visited = new Set([s.sites[0]]);
      for (const i of visited)
        for (const j of neighbors(i, 13, 9)) if (s.tiles[j]) visited.add(j);
      assert.ok(s.sites.every((i) => visited.has(i)));
      assert.equal(s.route[0], s.sites[0]);
      assert.equal(s.route.at(-1), s.sites.at(-1));
      assert.ok(
        s.route.every(
          (k, i) =>
            s.tiles[k] && (!i || neighbors(k, 13, 9).includes(s.route[i - 1])),
        ),
      );
    }
});
test("graph handles shared sources, round trips, dangling links and cycles", () => {
  const nodes = [...startGraph, block(6, "Solid")];
  const images = evaluate(nodes, 16, 44);
  assert.equal(images.size, 6);
  assert.deepEqual(images, evaluate(JSON.parse(JSON.stringify(nodes)), 16, 44));
  for (const pixels of images.values()) assert.equal(pixels.length, 256);
  assert.throws(
    () => evaluate([block(1, "Blend", 2, 2), block(2, "Edge", 1)], 8, 1),
    /loops/,
  );
  assert.throws(() => evaluate([block(1, "Edge", 3)], 8, 1), /source/);
  assert.throws(
    () => evaluate([block(1, "Noise"), block(1, "Solid")], 8, 1),
    /Duplicate/,
  );
});
test("repair is non-destructive and fixes both directions and transparent edges", () => {
  const tiles = [
    [0, 0, 0, 0],
    [-1, 0xffffff, 0xffffff, 0xffffff],
  ];
  for (const w of [1, 2]) {
    const [s] = edges(tiles, [0, 1], w, 2, 15);
    assert.equal(s.vertical, w === 1);
    const result = fix(tiles, s, 2, 15);
    assert.equal(edges(result, [0, 1], w, 2, 15).length, 0);
    assert.equal(tiles[1][0], -1);
  }
  assert.equal(edges(tiles, [0, 1], 2, 2, 255).length, 0);
});
test("merge independent cells, resolve overlapping values, find shared ancestors", () => {
  const base = { w: 2, cells: [false, false], work: { size: 8, foo: 1 } };
  const a = { ...base, cells: [true, false], work: { size: 16 } },
    b = { ...base, cells: [false, true], work: { size: 32, foo: 1 } };
  const res = merge(base, a, b, { "work.size": true });
  assert.deepEqual(res.conflicts, ["work.size"]);
  assert.deepEqual(res.project, {
    w: 2,
    cells: [true, true],
    work: { size: 32 },
  });
  assert.equal(
    ancestor(
      {
        commits: {
          A: { parents: [] },
          B: { parents: ["A"] },
          C: { parents: ["A"] },
        },
      },
      "B",
      "C",
    ),
    "A",
  );
});
test("batch verifier reports an incomplete export and exits nonzero", () => {
  const dir = mkdtempSync(join(tmpdir(), "tilekin-check-"));
  try {
    mkdirSync(join(dir, "Godot"));
    writeFileSync(join(dir, "Godot", "Terrain.json"), "{");
    const result = spawnSync(process.execPath, ["scripts/validate.mjs", dir], {
      encoding: "utf8",
    });
    assert.equal(result.status, 1);
    assert.ok(
      JSON.parse(result.stdout)[0].errors.some((e) => e.includes("Atlas.png")),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("quadtree matches stable linear search including ties", () => {
  const tree = siteTree(17, 23),
    sites = [];
  for (let i = 0; i < 300; i++) {
    let a = (i * 7) % 391,
      t = (i * 11) % 391;
    sites.push(a);
    const cost = (x) =>
      Math.abs((t % 17) - (x % 17)) +
      Math.abs(Math.floor(t / 17) - Math.floor(x / 17));
    assert.equal(
      tree.insertAndFind(a, t),
      [...sites].sort((a, b) => cost(a) - cost(b))[0],
    );
  }
});
test("graph invalidation follows wires and failed evaluations preserve cache", () => {
  const cache = new Map(),
    first = evaluate(startGraph, 16, 44, cache);
  const nodes = startGraph.map((n) => (n.id === 1 ? { ...n, amount: 75 } : n));
  const second = evaluate(nodes, 16, 44, cache);
  assert.equal(first.get(2), second.get(2));
  assert.notEqual(first.get(5), second.get(5));
  assert.deepEqual(second, evaluate(nodes, 16, 44));
  assert.throws(() => evaluate([block(1, "Edge", 1)], 16, 44, cache));
  assert.equal(cache.get(5).pixels, second.get(5));
  assert.notEqual(evaluate(nodes, 16, 43, cache).get(2), first.get(2));
});
