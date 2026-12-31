// A zero-dependency check for real export directories. Accepts one or more
// batch roots. Each may contain a subset of the adapters.
import { readFileSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
const profiles = JSON.parse(
  readFileSync(new URL("../ui/tools/profiles.json", import.meta.url)),
);
const report = [];
for (const root of process.argv.slice(2)) {
  let seen = 0;
  for (const [target, [, extras]] of Object.entries(profiles)) {
    const dir = join(root, target);
    if (!existsSync(dir)) continue;
    seen++;
    const errors = [];
    const test = (ok, message) => {
      if (!ok) errors.push(message);
    };
    const json = (f) => JSON.parse(readFileSync(join(dir, f), "utf8"));
    function png(file, w, h) {
      const b = readFileSync(join(dir, file));
      test(
        b.readUInt32BE(0) === 0x89504e47 &&
          b.readUInt32BE(16) === w &&
          b.readUInt32BE(20) === h,
        "Invalid dimensions or PNG header in " + file,
      );
    }
    try {
      for (const file of (
        "Atlas.png Terrain.json Map.json README.txt " + extras
      ).split(" "))
        test(
          existsSync(join(dir, file)) && statSync(join(dir, file)).size > 0,
          "Missing or empty " + file,
        );
      const d = json("Terrain.json"),
        n = d.size,
        f = d.frames;
      test(
        [8, 16, 24, 32, 48, 64].includes(n) &&
          Number.isInteger(f) &&
          f >= 1 &&
          f <= 16,
        "Invalid grid",
      );
      test(
        d.timeline.length > 0 &&
          d.timeline.every((k) => Number.isInteger(k) && k >= 0 && k < f),
        "Timeline outside atlas",
      );
      test(
        d.ids.length === d.w * d.h &&
          d.ids.every((k) => Number.isInteger(k) && k >= 0 && k < 64),
        "Cell IDs outside atlas",
      );
      for (const key of ["speeds", "offsets", "pauses"])
        test(
          d[key].length === d.ids.length &&
            d[key].every((v) => Number.isFinite(v) && v >= 0),
          "Invalid " + key,
        );
      png("Atlas.png", 8 * n, 8 * n * f);
      const maps = [
        "Map.json",
        ...(target === "GDevelop"
          ? ["Static.json", "Animated.json"]
          : target === "Unreal"
            ? ["Paper2D.json"]
            : target === "Universal"
              ? ["Map.tmj"]
              : []),
      ];
      for (const file of maps) {
        const m = json(file),
          tiles = m.tilesets[0],
          data = m.layers[0].data;
        test(
          m.tilewidth === n &&
            m.tileheight === n &&
            m.width === d.w &&
            m.height === d.h,
          "Grid mismatch in " + file,
        );
        const stride = file === "Animated.json" ? tiles.columns : 1;
        test(
          data.length === d.ids.length &&
            data.every(
              (id, i) => id === 1 + d.ids[i] * stride && id <= tiles.tilecount,
            ),
          "GID mismatch in " + file,
        );
        test(
          tiles.tilecount === (tiles.imagewidth * tiles.imageheight) / (n * n),
          "Atlas capacity in " + file,
        );
        if (["Atlas.png", "Paper2D.png", "Animated.png"].includes(tiles.image))
          png(tiles.image, tiles.imagewidth, tiles.imageheight);
        else errors.push("Unexpected atlas reference in " + file);
        for (const t of tiles.tiles ?? [])
          test(
            t.animation.every(
              (a) =>
                Number.isInteger(a.tileid) &&
                a.tileid >= 0 &&
                a.tileid < tiles.tilecount &&
                a.duration > 0,
            ),
            "Invalid animation in " + file,
          );
      }
      if (target === "GameMaker") png("Tiles.png", 8 * n, (8 * f + 1) * n);
      if (target === "Godot")
        png("GodotAtlas.png", 8 * n, 8 * n * d.timeline.length);
      if (target === "RPGMaker")
        for (const [k, w, h] of [
          ["A1", 768, 576],
          ["A2", 768, 576],
          ["A5", 384, 768],
          ["B", 768, 768],
        ])
          png("Terrain_" + k + ".png", w, h);
    } catch (e) {
      errors.push(e.message);
    }
    report.push({ root, target, errors });
  }
  if (!seen) report.push({ root, errors: ["No adapter directories found"] });
}
console.log(JSON.stringify(report, null, 2));
if (!report.length || report.some((r) => r.errors.length)) process.exitCode = 1;
