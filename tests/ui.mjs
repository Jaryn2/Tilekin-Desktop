import { layers } from "./layers.mjs";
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
  let syncs = [],
    library = [],
    installed,
    failSync = false;
  let draft,
    targets = [];
  await t.exposeFunction("bridge", (cmd, { op, args }) => {
    if (op === "exchange") {
      if (args.action === "install") {
        installed = args.project;
        library = [
          {
            id: 1,
            name: installed.name,
            author: installed.studio.work.meta.author,
            tags: "sea, grass",
            image: readFileSync("ui/thumb2.png").toString("base64"),
            star: false,
          },
        ];
      }
      if (args.action === "get") return installed;
      if (args.action === "star") library[0].star = !library[0].star;
      if (args.action === "remove") library = [];
      return library;
    }
    if (op === "sync") {
      if (failSync) throw Error("Test write failed");
      syncs.push(args);
      return "test";
    }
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
  const waitForDraft = () => t.waitForTimeout(420);
  if (process.env.SCENES_ONLY) {
    const { sceneChecks, courses } = await import("./scenes.mjs");
    await courses(t, click);
    await sceneChecks(t, click, waitForDraft, () => draft, errors);
    await b.close();
    server.close();
    process.exit(0);
  }
  const makerValue = async (label, v) =>
    t.getByRole("slider", { name: label, exact: true }).fill(String(v));
  const original = await t
    .locator(".field canvas")
    .evaluate((e) => e.toDataURL());
  await click("Choose Cobble");
  await click("Edge");
  await click("Choose Stone kerb");
  await click("Accent");
  await click("Choose Glimmer");
  await click("Base");
  await click("Choose Lava");
  await makerValue("Darkness", 27);
  await makerValue("Edge width", 6);
  await makerValue("Accents %", 100);
  await makerValue("Roughness", 80);
  await t.getByLabel("Surface stop 4").fill("#afc822");
  await waitForDraft();
  assert.notEqual(
    original,
    await t.locator(".field canvas").evaluate((e) => e.toDataURL()),
  );
  assert.equal(draft.studio.work.values.ink0stop3, 0xafc822);
  const settings = draft.studio.work.values;
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => settings["material" + i]),
    [12, 3, 7, 20],
  );
  await click("Advanced");
  await waitForDraft();
  assert.deepEqual(draft.studio.work.values, settings);
  await t.screenshot({ path: "../advanced-makers.png" });
  await click("Lock Surface material");
  assert.equal(
    await t.getByLabel("Surface material", { exact: true }).isDisabled(),
    true,
  );
  await click("Unlock Surface material");
  await t.getByLabel("Toggle Surface").click();
  await waitForDraft();
  assert.equal(draft.studio.work.advanced.parts[1].visible, false);
  await t.getByLabel("Toggle Surface").click();
  await click("Base");
  assert.equal(
    await t.getByRole("slider", { name: "Darkness", exact: true }).inputValue(),
    "27",
  );
  for (const tab of [
    "Color",
    "Style",
    "Motion",
    "Pixels",
    "Build",
    "Setup",
    "Layers",
  ]) {
    await t
      .locator(".sectionTabs")
      .getByRole("button", { name: tab, exact: true })
      .click();
    await t.waitForTimeout(220);
    assert.deepEqual(errors, []);
  }
  await click("Classic");
  await click("Clover Cay");
  await waitForDraft();
  await t.screenshot({ path: "../classic-makers.png" });
  await click("Advanced");
  await waitForDraft();
  await t.screenshot({ path: "../advanced-default.png" });
  await layers(
    t,
    click,
    waitForDraft,
    () => draft.studio.work.advanced,
    errors,
  );
  if (process.env.LAYERS_ONLY) {
    await b.close();
    server.close();
    process.exit(0);
  }
  await click("Classic");
  console.log("Shared editing and seven Advanced sections passed");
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

  await click("Wild Honey");
  await click("Advanced");
  await t.locator("#view select").selectOption("terrain");
  await t.locator("#rules select").selectOption("0");
  await click("Motion");
  await t.locator("#motion input[type=range]").first().fill("8");
  await click("Frame 8");
  await t
    .locator(".stage")
    .getByRole("button", { name: "Play", exact: true })
    .click();
  await t
    .locator(".stage")
    .getByRole("button", { name: "Pause", exact: true })
    .click();
  for (const n of [8, 16, 24, 32, 48, 64]) {
    console.log("Tile size", n);
    await t.getByLabel("Tile size").selectOption(String(n));
    await t.waitForFunction(
      (n) => document.querySelector(".field canvas").width === n * 12,
      n,
    );
  }
  await t.getByLabel("Tile size").selectOption("16");
  for (let step = 1; step <= 42; step++) {
    await click("Tutorials");
    await t
      .getByRole("dialog")
      .locator(".list button")
      .nth(step - 1)
      .click();
    await t.waitForSelector(".teach");
    await click("End tutorial");
  }
  await click("Tutorials");
  await t.getByLabel("Find a tutorial").fill("water");
  await t.locator(".routes button").click();
  for (const id of [
    "studio-Collection",
    "motion",
    "studio-Animation",
    "studio-Motion",
  ]) {
    await t.locator('[id="' + id + '"].teach').waitFor();
    await click(id === "studio-Motion" ? "Done" : "Next");
  }
  await click("Tutorials");
  await t.getByText("Guided paths · 1 of 24 finished").click();
  assert.equal(await t.locator(".routes button").count(), 24);
  await t.keyboard.press("Escape");
  console.log("Tutorials passed");
  const select = async (page) => {
    await t
      .getByLabel("Workshop section", { exact: true })
      .selectOption({ label: page });
    await t.locator('[id="studio-' + page + '"]').waitFor();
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
  const inside = (name) =>
    t.locator(".desk").getByRole("button", { name, exact: true }).click();
  const field = (name) =>
    ["Tool", "Recipe", "Mode", "Wait after editing"].includes(name)
      ? t.locator(".desk").getByRole("combobox", { name, exact: true })
      : t.locator(".desk").getByLabel(name, { exact: true });
  const settle = async () => {
    await t.waitForTimeout(330);
    assert.deepEqual(errors, []);
  };
  await select("Collection");
  await click("Generate this biome");
  await settle();
  assert.ok(draft.studio.work.values.recipe > 0);
  await select("World");
  await t.locator(".worldMap img").waitFor();
  await field("World seed").fill("245");
  await field("Connect settlements").check();
  await settle();
  assert.equal(draft.studio.work.values.worldSeed, 245);
  await select("Canvas");
  await t.locator(".worldMap img").waitFor();
  await field("Tool").selectOption("9");
  await t.locator(".worldMap").click();
  await field("Bookmark name").fill("Village");
  await inside("Bookmark location");
  await settle();
  assert.equal(Object.values(draft.studio.work.terrain)[0], 9);
  assert.deepEqual(draft.studio.work.bookmarks.Village, [0, 0]);
  await select("Buildings");
  await field("Floors").fill("5");
  await settle();
  assert.equal(draft.studio.work.values.floors, 5);
  await select("Recipes");
  await field("Recipe").selectOption("2");
  await settle();
  assert.equal(draft.studio.work.values.recipe, 2);
  await select("Reference");
  await field("Local reference").setInputFiles("ui/thumb2.png");
  await inside("Apply palette only");
  await settle();
  assert.ok(draft.studio.palette.length > 0);
  await select("Grades");
  await inside("Add adjustment");
  await field("Grade hue").fill("22");
  await settle();
  assert.equal(draft.studio.work.grades[0].hue, 22);
  await select("Motion");
  await inside("Add keyframe");
  await inside("3");
  await field("Shift X").fill("4");
  await field("Mode").selectOption("1");
  await t.locator(".maskEditor").click();
  await settle();
  assert.equal(draft.studio.work.keys[2][0], 4);
  assert.ok(draft.studio.work.mask.includes(-1));
  await field("Mode").selectOption("2");
  const bytes = await t.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 16;
    const g = canvas.getContext("2d");
    g.fillStyle = "#ff0000";
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = "#0000ff";
    g.fillRect(16, 0, 16, 16);
    return canvas.toDataURL().split(",")[1];
  });
  await field("Motion strip").setInputFiles({
    name: "frames.png",
    mimeType: "image/png",
    buffer: Buffer.from(bytes, "base64"),
  });
  await settle();
  assert.deepEqual(
    draft.studio.work.sequence.map((f) => f[0]),
    [0xff0000, 0x0000ff],
  );
  await inside("Remove strip · 2");
  await select("Simulation");
  await inside("Right slope");
  await inside("Apply polygon");
  await settle();
  assert.equal(draft.studio.work.polygon.length, 3);
  await select("Lighting");
  await inside("Normal");
  await t.locator(".bench img").waitFor();
  await select("Batch variations");
  await inside("Look 2");
  await inside("Apply selected look");
  await select("Pack builder");
  await field("Author").fill("Test artist");
  await field("Include editable pack").check();
  await settle();
  assert.equal(draft.studio.work.meta.author, "Test artist");
  await select("Exchange");
  await inside("Save first pack");
  await inside("Favorite");
  await field("Favorites only").check();
  await field("Search packs").fill("zzz");
  await t.getByText(/No matches. Try clearing/).waitFor();
  await field("Search packs").fill("artist");
  await inside("Review");
  await inside("Cancel");
  await inside("Remove");
  await inside("Confirm removal");
  await t.getByText("Start a local library").waitFor();
  await select("Live sync");
  await inside("Refresh now");
  await field("Wait after editing").selectOption("400");
  await inside("Start live sync");
  await select("World");
  for (const value of [321, 432, 567])
    await field("World seed").fill(String(value));
  await t.waitForTimeout(750);
  assert.equal(syncs.length, 2);
  assert.equal(syncs[1].project.studio.work.values.worldSeed, 567);
  await select("Live sync");
  await inside("Pause live sync");
  failSync = true;
  await inside("Refresh now");
  await t
    .locator(".livePanel [role=status]")
    .filter({ hasText: "Test write failed" })
    .waitFor();
  failSync = false;
  await inside("Refresh now");
  await settle();
  assert.equal(syncs.length, 3);
  console.log("Studio tools passed");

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
      "World",
      "Canvas",
      "Buildings",
      "Recipes",
      "Reference",
      "Grades",
      "Lighting",
      "Batch variations",
      "Motion",
      "Simulation",
      "Pack builder",
      "Exchange",
      "Unity transfer",
      "Live sync",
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
            "World",
            "Canvas",
            "Buildings",
            "Recipes",
            "Reference",
            "Grades",
            "Lighting",
            "Batch variations",
            "Motion",
            "Simulation",
            "Pack builder",
            "Exchange",
            "Unity transfer",
            "Live sync",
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
