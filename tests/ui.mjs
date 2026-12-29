import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
const bin = process.env.STUDIO || "target/release/tilekin-studio";
const server = createServer((req, res) => {
  const file = req.url === "/" ? "dist/index.html" : "dist" + req.url;
  if (
    !/^dist\/(index\.html|assets\/[a-zA-Z0-9_.-]+)$/.test(file) ||
    !existsSync(file)
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader(
    "Content-Type",
    file.endsWith(".css")
      ? "text/css"
      : file.endsWith(".js")
        ? "application/javascript"
        : file.endsWith(".png")
          ? "image/png"
          : "text/html",
  );
  res.end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  headless: true,
});
try {
  const t = await b.newPage({
    viewport: { width: 1340, height: 825 },
    reducedMotion: "reduce",
  });
  const errors = [];
  t.on("pageerror", (e) => errors.push(e.message));
  let draft,
    targets = [];
  await t.exposeFunction("bridge", (cmd, { op, args }) => {
    if (op === "connection") return { active: false };
    if (op === "versions") return [];
    if (op === "draft") {
      draft = args.project;
      return true;
    }
    if (op === "export") {
      targets = args.targets;
      return "test";
    }
    return JSON.parse(
      execFileSync(bin, ["rpc"], {
        input: JSON.stringify({ op, args }),
        maxBuffer: 16_000_000,
      }),
    );
  });
  await t.addInitScript(() => {
    window.__TAURI_INTERNALS__ = { invoke: (...a) => window.bridge(...a) };
  });
  await t.goto("http://127.0.0.1:" + server.address().port);
  t.setDefaultTimeout(4500);
  const btn = (name) => t.getByRole("button", { name, exact: true });
  const click = (name) => btn(name).click();
  await t.waitForFunction(
    () => document.querySelector(".field canvas")?.width === 192,
  );
  await t.waitForFunction(() =>
    [...document.images].every((im) => im.naturalWidth > 0),
  );
  await t.screenshot({ path: "preview.png" });
  for (const width of [1340, 980, 820, 700, 680, 640, 320]) {
    await t.setViewportSize({ width, height: 740 });
    assert.deepEqual(
      await t.evaluate(() => [
        document.body.scrollWidth,
        ...[...document.querySelectorAll("button")]
          .filter((n) => n.scrollWidth > n.clientWidth + 2)
          .map((n) => n.textContent),
      ]),
      [width],
    );
  }
  await t.setViewportSize({ width: 1340, height: 825 });
  await click("Frostfall");
  await click("Erase");
  await t.locator(".field canvas").click();
  await click("Undo");
  await click("Redo");
  await click("Advanced");
  await t.locator("#rules select").selectOption("4");
  await t.locator("#view select").selectOption("platform");
  await click("Workshop");
  await t.locator("#tools input").first().fill("55");
  await click("Draw");
  await t.locator(".source").focus();
  await t.keyboard.press("Space");
  await t.locator("input[type=file]").setInputFiles("ui/thumb3.png");
  await t.waitForFunction(() =>
    document.querySelector("footer").textContent.includes("Imported"),
  );
  await click("Atlas");
  await t.waitForFunction(
    () => document.querySelector(".field canvas").width === 128,
  );
  await click("AI");
  await click("Bright lava platform with grain");
  await click("Preview changes");
  await click("Current");
  await click("Split");
  await t.locator(".wipe").waitFor();
  await click("Proposed");
  await click("Apply");
  await click("Tutorials");
  await click("4. Rule tiles");
  assert.equal(await t.locator("#rules.teach").count(), 1);
  await click("End tutorial");
  await click("Export");
  await click("Select all");
  await t.screenshot({ path: "exports.png" });
  await click("Choose folder · 11 selected");
  await t.waitForFunction(() =>
    document.querySelector("footer").textContent.includes("Exported"),
  );
  await t.waitForTimeout(450);
  assert.equal(targets.length, 11);
  assert.equal(draft.preset, 2);
  assert.equal(draft.rules, 4);
  assert.equal(draft.outline, 55);
  assert.equal(draft.view, "platform");
  await click("Map");
  await t.locator("#view select").selectOption("iso");
  await t.waitForFunction(
    () => document.querySelector(".field canvas").width === 168,
  );
  await click("Clear");
  await click("Paint");
  const cell = t.locator(".field canvas");
  const bounds = await cell.boundingBox();
  const length = Math.min(bounds.width, bounds.height);
  await t.mouse.click(
    bounds.x + bounds.width / 2 + (9 / 21 - 0.5) * length,
    bounds.y + bounds.height / 2 + (1 / 21 - 0.5) * length,
  );
  await t.waitForTimeout(350);
  assert.deepEqual(
    draft.cells.map((v, i) => (v ? i : -1)).filter((i) => i >= 0),
    [0],
  );
  await click("Islands");
  await t.waitForTimeout(150);
  await t.screenshot({ path: "../studio-iso-check.png" });
  await click("Classic");
  await click("All 12");
  await click("Wild Honey");
  await click("Advanced");
  await t.locator("#view select").selectOption("terrain");
  await t.locator("#rules select").selectOption("0");
  await t.locator("#motion input[type=range]").first().fill("8");
  await click("Frame 8");
  await click("Play");
  await click("Pause");
  for (const n of [8, 16, 24, 32, 48, 64]) {
    console.log("Tile size", n);
    await t.getByLabel("Tile size").selectOption(String(n));
    await t.waitForFunction(
      (n) => document.querySelector(".field canvas").width === n * 12,
      n,
    );
  }
  await t.getByLabel("Tile size").selectOption("16");
  for (let step = 1; step <= 28; step++) {
    await click("Tutorials");
    await t
      .getByRole("dialog")
      .locator(".list button")
      .nth(step - 1)
      .click();
    await t.waitForSelector(".teach");
    await click("End tutorial");
  }
  console.log("Tutorials passed");
  const select = async (page) => {
    await t
      .getByLabel("Workshop section", { exact: true })
      .selectOption({ label: page });
    await t.locator("#studio-" + page).waitFor();
  };
  await click("Workshop");
  await select("Styles");
  await click("Woodcut");
  await t.waitForTimeout(350);
  await click("Sea glass");
  await t.waitForTimeout(350);
  await click("Remove");
  await select("Collection");
  await click("Kit · 37");
  await click("Presets");
  await click("Heartland");
  await click("Use as source tile");
  await t.waitForTimeout(650);
  assert.equal(draft.source.length, draft.size ** 2);
  await click("Heartland");
  await select("Materials");
  await click("Add layer");
  await t
    .getByRole("combobox", { name: "Blend", exact: true })
    .selectOption("1");
  await click("Duplicate layer");
  await click("Move earlier");
  await click("Lock layer");
  await click("Save material");
  await select("Color");
  await click("Extract six inks");
  await t.getByLabel("Ink 1", { exact: true }).waitFor();
  await select("Rules");
  await click("Add rule");
  await click("Require NE");
  await click("Require NE");
  await click("Save rules");
  await select("Animation");
  await click("Duplicate");
  await click("Earlier");
  await click("Insert blank");
  await t.locator(".desk input[type=range]").first().fill("5");
  await click("Reverse");
  await click("Edit frame");
  await click("Mirror X");
  await t.locator(".zoom canvas").click();
  await t.waitForTimeout(450);
  assert.ok(
    !(await t
      .locator("footer")
      .innerText()
      .then((x) => /error|invalid|expected/i.test(x))),
    await t.locator("footer").innerText(),
  );
  await click("Lock all frames");
  await t.getByText("Unlock", { exact: true }).waitFor();
  await t.waitForTimeout(300);
  assert.equal(draft.studio.custom[0].excluded, 2);
  assert.equal(draft.studio.locked[0], 46);
  assert.equal(draft.frames, 6);
  assert.equal(draft.studio.holds[1], 5);
  assert.equal(draft.studio.layers.length, 2);
  assert.equal(Object.keys(draft.studio.edits).length, 6);
  await select("Junctions");
  await click("Capture current fill");
  await click("Add surface");
  await t
    .getByRole("combobox", { name: "Seam", exact: true })
    .selectOption("2");
  await click("Play foam");
  await click("Island");
  await click("Pause foam");
  await t.waitForFunction(() =>
    document
      .querySelector(".joinGrid")
      ?.style.backgroundImage.includes("data:image"),
  );
  await t.waitForTimeout(320);
  assert.equal(draft.studio.junction.pairs[0].edge, 2);
  await select("Quality");
  await click("Match opposite edges");
  await select("Export");
  await t
    .locator(".desk")
    .getByRole("button", { name: "Hollow", exact: true })
    .click();
  await t.waitForFunction(
    () => document.querySelector(".output")?.width === 320,
  );
  await select("Playtest");
  await click("Restart");
  await t.keyboard.press("ArrowRight");
  await select("Library");
  await click("Save style");
  await select("Settings");
  await t
    .getByRole("combobox", { name: "Theme", exact: true })
    .selectOption("light");
  for (const theme of ["light", "dark"]) {
    await select("Settings");
    await t
      .getByRole("combobox", { name: "Theme", exact: true })
      .selectOption(theme);
    for (const section of [
      "Junctions",
      "Collection",
      "Pixels",
      "Rules",
      "Animation",
      "Materials",
      "Styles",
      "Shape",
      "Details",
      "Environment",
      "Color",
      "Variations",
      "Transitions",
      "Quality",
      "Physics",
      "Playtest",
      "Export",
      "Library",
      "Settings",
    ]) {
      await select(section);
      for (const width of [1340, 980, 820, 700, 680, 640, 320]) {
        await t.setViewportSize({ width, height: 790 });
        await t.evaluate((w) => {
          document.documentElement.dir = w === 700 ? "rtl" : "ltr";
          document.documentElement.style.zoom = w === 640 ? "2" : "1";
        }, width);
        const excess = await t.evaluate(() =>
          Math.max(
            0,
            ...["body", "main", ".desk", "aside"].flatMap((s) =>
              [...document.querySelectorAll(s)].map(
                (el) => el.scrollWidth - el.clientWidth,
              ),
            ),
          ),
        );
        assert.ok(excess <= 2, [theme, section, width, excess].join(" "));
        if (
          width === 1340 &&
          [
            "Junctions",
            "Pixels",
            "Rules",
            "Animation",
            "Materials",
            "Playtest",
            "Export",
          ].includes(section)
        ) {
          await t.waitForTimeout(200);
          await t.screenshot({
            path: "../studio-" + theme + "-" + section + ".png",
          });
        }
      }
    }
  }
  assert.deepEqual(errors, []);
  console.log("Editor checks passed");
} finally {
  await b.close();
  server.close();
}
