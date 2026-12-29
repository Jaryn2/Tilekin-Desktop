import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";
const root = process.argv[2];
const read = (path) => readFileSync(root + "/" + path, "utf8");
const d = JSON.parse(read("Construct/Terrain.json"));
const values = [];
let tick, start;
const runtime = {
  assets: { getProjectFileUrl: async (p) => p },
  objects: {
    Terrain: {
      getFirstInstance: () => ({
        setTileAt(x, y, k) {
          values[x + y * d.w] = k;
        },
      }),
    },
  },
  addEventListener: (name, fn) => {
    if (name === "tick") tick = fn;
  },
  gameTime: 0,
};
runInNewContext(read("Construct/terrain.js"), {
  runOnStartup: (fn) => (start = fn),
  fetch: async (file) => ({
    json: async () => JSON.parse(read("Construct/" + file)),
  }),
});
await start(runtime);
tick();
assert.equal(values.length, d.w * d.h);
assert.deepEqual(
  values.map((x) => x % 64),
  d.ids,
);
const first = values.slice();
runtime.gameTime = 0.25;
tick();
assert(values.some((v, i) => first[i] !== v));
if (process.argv[3]) {
  const { parse } = createRequire(import.meta.url)(resolve(process.argv[3]));
  assert.deepEqual(parse(read("GameMaker/Motion.gml")).diagnostics, []);
  console.log("GameMaker GML syntax passed");
}
// Use a fixed clock to check both endpoints of the pause after an offset start.
const controlled = {
  ...d,
  timeline: [0, 1, 2, 3],
  speeds: [1, 0],
  offsets: [1, 0],
  pauses: [2, 0],
  ids: d.ids.slice(0, 2),
};
runInNewContext(read("Construct/terrain.js"), {
  runOnStartup: (fn) => (start = fn),
  fetch: async () => ({ json: async () => controlled }),
});
await start(runtime);
for (const [time, frame] of [1, 2, 3, 0, 0, 0, 1, 2].entries()) {
  runtime.gameTime = time;
  tick();
  assert.equal(values[0], d.ids[0] + frame * 64);
  assert.equal(values[1], d.ids[1]);
}
const gm = read("GameMaker/AutoTiles.csv").trim().split("\n").slice(1);
assert.equal(gm.length, 256);
gm.forEach((row, i) => assert.equal(row, i + "," + (d.lookup[i] + 1)));
const grid = read("Unreal/Grid.csv").trim().split("\n");
assert.equal(grid.length, d.h);
assert.deepEqual(
  grid.flatMap((row) => row.split(",").map(Number)),
  d.ids,
);
const staticMap = JSON.parse(read("GDevelop/Static.json"));
assert.equal(staticMap.tilesets[0].tiles, undefined);
assert.deepEqual(
  staticMap.layers[0].data,
  d.ids.map((x) => x + 1),
);
console.log(
  "Construct mock, GameMaker masks, Unreal grid, GDevelop map passed",
);
