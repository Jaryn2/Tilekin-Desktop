// Local integrations with GDevelop's shipped renderer and the MV CoreScript runtime.
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
const [root, gd, mv] = process.argv.slice(2);
const doc = (path) => JSON.parse(readFileSync(join(root, path)));
const image = (path) =>
  "data:image/png;base64," + readFileSync(join(root, path)).toString("base64");
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  headless: true,
});
async function load(dir, files) {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(e.message));
  for (const name of files)
    await page.addScriptTag({ path: join(dir, name + ".js") });
  return page;
}
try {
  if (gd !== "-") {
    const p = await load(gd, [
      "pixi-renderers/pixi",
      "Extensions/TileMap/pixi-tilemap/dist/pixi-tilemap.umd",
      "Extensions/TileMap/pako/dist/pako.min",
      "Extensions/TileMap/helper/TileMapHelper",
    ]);
    for (const name of ["Static", "Animated"]) {
      const diff = await p.evaluate(
        async ({ json, atlas, reference, d, animated }) => {
          const img = new Image();
          img.src = atlas;
          await img.decode();
          const ref = new Image();
          ref.src = reference;
          await ref.decode();
          const base = PIXI.BaseTexture.from(img, {
            scaleMode: PIXI.SCALE_MODES.NEAREST,
          });
          const { TileMapManager, PixiTileMapHelper } = TileMapHelper;
          const manager = new TileMapManager();
          const read = (_name, _tiles, cb) => cb(TileMapManager.identify(json));
          const map = await new Promise((resolve) =>
            manager.getOrLoadTileMap(read, "map", "", 0, pako, resolve),
          );
          const cache = await new Promise((resolve) =>
            manager.getOrLoadTextureCache(
              read,
              () => base,
              json.tilesets[0].image,
              "map",
              "",
              0,
              resolve,
            ),
          );
          if (!map || !cache)
            throw Error("GDevelop failed to load map or tileset");
          const n = d.size,
            width = d.w * n,
            height = d.h * n;
          const renderer = new PIXI.Renderer({
            width,
            height,
            backgroundAlpha: 0,
            preserveDrawingBuffer: true,
          });
          const layer = new PIXI.tilemap.CompositeTilemap();
          PixiTileMapHelper.updatePixiTileMap(
            layer,
            map,
            cache,
            "visible",
            0,
            0,
            width,
            0,
            height,
          );
          const frames = animated ? [...d.timeline, d.timeline[0]] : [0];
          let differences = 0;
          for (const [tick, frame] of frames.entries()) {
            layer.tileAnim = [tick, 0];
            renderer.render(layer);
            const canvas = document.createElement("canvas");
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");
            d.ids.forEach((id, i) =>
              ctx.drawImage(
                ref,
                (id % 8) * n,
                (Math.floor(id / 8) + 8 * frame) * n,
                n,
                n,
                (i % d.w) * n,
                Math.floor(i / d.w) * n,
                n,
                n,
              ),
            );
            const pixels = (c) => c.getImageData(0, 0, width, height).data;
            const expected = pixels(ctx);
            ctx.clearRect(0, 0, width, height);
            ctx.drawImage(renderer.view, 0, 0);
            const actual = pixels(ctx);
            if (!expected.some((x) => x)) throw Error("blank fixture");
            differences += expected.reduce(
              (s, x, i) => s + Number(x !== actual[i]),
              0,
            );
          }
          renderer.destroy();
          return differences;
        },
        {
          json: doc("GDevelop/" + name + ".json"),
          animated: name === "Animated",
          atlas: image(
            name === "Animated"
              ? "GDevelop/Animated.png"
              : "GDevelop/Atlas.png",
          ),
          reference: image("GDevelop/Atlas.png"),
          d: doc("GDevelop/Terrain.json"),
        },
      );
      assert.equal(diff, 0, name + ": GDevelop playback differs");
      console.log("GDevelop " + name + " pixel comparison passed");
    }
  }
  if (mv && mv !== "-") {
    const p = await load(mv, [
      "libs/pixi",
      "libs/fpsmeter",
      "libs/iphone-inline-video.browser",
      ...[
        "JsExtensions",
        "Utils",
        "Graphics",
        "Point",
        "Rectangle",
        "Decrypter",
        "ResourceHandler",
        "Bitmap",
        "Sprite",
        "Tilemap",
      ].map((n) => "rpg_core/" + n),
    ]);
    const stats = await p.evaluate(
      async ({ files, d }) => {
        if (d.size !== 48 || d.frames < 3)
          throw Error("Use a 48 px animated export");
        Graphics.initialize(384, 384, "canvas");
        const map = new Tilemap();
        const sheets = await Promise.all(
          files.map(async (src) => {
            const b = Bitmap.load(src);
            await new Promise((resolve) => b.addLoadListener(resolve));
            return b;
          }),
        );
        const [atlas, a1, a2, a5, b] = sheets;
        map.bitmaps = [a1, a2, null, null, a5, b];
        const draw = (id) => {
          const target = new Bitmap(48, 48);
          map._drawTile(target, id, 0, 0);
          return target.canvas.toDataURL();
        };
        for (let i = 0; i < 64; i++) {
          const ref = new Bitmap(48, 48);
          ref.blt(atlas, (i % 8) * 48, Math.floor(i / 8) * 48, 48, 48, 0, 0);
          for (const id of [1 + i, Tilemap.TILE_ID_A5 + i]) {
            if (draw(id) !== ref.canvas.toDataURL())
              throw Error("RPG Maker tile mismatch " + id);
          }
        }
        const blank = new Bitmap(48, 48).canvas.toDataURL();
        if (draw(0) !== blank) throw Error("B0 must be empty");
        let moving = 0,
          visible = 0;
        for (let i = 0; i < 48; i++) {
          const frames = [0, 1, 2, 3].map((f) => {
            map.animationFrame = f;
            return draw(Tilemap.TILE_ID_A1 + i);
          });
          if (frames[1] !== frames[3]) throw Error("A1 ping-pong mismatch");
          if (new Set(frames).size > 1) moving++;
          if (draw(Tilemap.TILE_ID_A2 + i) !== blank) visible++;
        }
        return { moving, visible };
      },
      {
        files: [
          "Atlas",
          "Terrain_A1",
          "Terrain_A2",
          "Terrain_A5",
          "Terrain_B",
        ].map((n) => image("RPGMaker/" + n + ".png")),
        d: doc("RPGMaker/Terrain.json"),
      },
    );
    assert.equal(stats.visible, 48);
    assert(stats.moving > 0);
    console.log(
      "RPG Maker MV B/A5 pixel comparison and A1/A2 rendering passed",
      stats,
    );
  }
} finally {
  await browser.close();
}
