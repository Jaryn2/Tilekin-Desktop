import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const server = createServer((req, res) => {
  if (req.url === "/") {
    res.setHeader("Content-Type", "text/html");
    res.end(
      '<!doctype html><script src="phaser.js"></script><script type="module">import Scene from "./TerrainScene.js"; window.game=new Phaser.Game({type:Phaser.CANVAS,width:320,height:240,scene:Scene,audio:{noAudio:true}})</script>',
    );
  } else if (
    [
      "/phaser.js",
      "/TerrainScene.js",
      "/Map.json",
      "/Terrain.json",
      "/Atlas.png",
    ].includes(req.url)
  ) {
    res.setHeader(
      "Content-Type",
      req.url.endsWith("js")
        ? "application/javascript"
        : req.url.endsWith("png")
          ? "image/png"
          : "application/json",
    );
    res.end(
      readFileSync(
        req.url === "/phaser.js" ? process.argv[2] : process.argv[3] + req.url,
      ),
    );
  } else {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  headless: true,
});
try {
  const t = await b.newPage();
  t.on("pageerror", (v) => console.log(v.message));
  await t.goto("http://127.0.0.1:" + server.address().port);
  await t.waitForFunction(
    () => window.game?.scene.scenes[0]?.layer,
    undefined,
    { timeout: 5000 },
  );
  const state = () =>
    t.evaluate(() =>
      game.scene.scenes[0].layer.layer.data.flat().map((t) => t.index),
    );
  const a = await state();
  assert.equal(a.length, 108);
  await t.waitForTimeout(420);
  const z = await state();
  assert(z.some((x, i) => x !== a[i]));
  assert(z.every((x, i) => (x - a[i]) % 64 === 0));
  const sequence = await t.evaluate(() => {
    const scene = game.scene.scenes[0];
    scene.dataSet.timeline = [0, 1, 2, 3];
    const [a, b] = scene.layer.layer.data[0];
    Object.assign(a.properties.motion, { fps: 1, pause: 2, offset: 1 });
    Object.assign(b.properties.motion, { fps: 0, offset: 0 });
    return Array.from({ length: 8 }, (_, i) => {
      scene.update(i * 1000);
      return [a, b].map(
        (tile) => (tile.index - tile.properties.motion.base) / 64,
      );
    });
  });
  assert.deepEqual(
    sequence,
    [1, 2, 3, 0, 0, 0, 1, 2].map((frame) => [frame, 0]),
  );
  console.log("Phaser runtime verified");
} finally {
  await b.close();
  server.close();
}
