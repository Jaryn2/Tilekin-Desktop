import assert from "node:assert/strict";
export async function layers(t, click, wait, read, errors) {
  const pick = (k, v) =>
    t.getByLabel(k, { exact: true }).selectOption(String(v));
  const slide = (k, v) =>
    t.getByRole("slider", { name: k, exact: true }).fill(String(v));
  const tab = (name) =>
    t
      .locator(".sectionTabs")
      .getByRole("button", { name, exact: true })
      .click();
  const image = () => t.locator(".field canvas").evaluate((c) => c.toDataURL());
  await click("Clover Coast");
  await t.locator(".advChoices.illustrated").waitFor();
  await wait();
  assert.equal(read().origin, "preset-0");
  const first = await image();
  await t.screenshot({ path: "../advanced04.png" });
  await click("Hide sets");
  await click("Show sets");
  await t.getByText("Protect settings on roll", { exact: true }).click();
  await t.getByLabel("Keep seed", { exact: true }).check();
  const beforeRoll = read().parts[1].seed;
  await click("Roll Surface");
  await wait();
  assert.equal(read().parts[1].seed, beforeRoll);
  await click("Undo");
  await wait();
  await click("Next materials");
  await click("Previous materials");
  await t.getByLabel("Search library").fill("Lava");
  await t.locator(".advChoices button").first().click();
  await wait();
  assert.notEqual(first, await image());
  await click("Texture");
  await slide("Blade height", 7);
  await wait();
  assert.equal(read().parts[2].grass, 7);
  await pick("New layer type", 11);
  await click("+ Add");
  await t.getByLabel("Import square PNG").setInputFiles("ui/thumb2.png");
  await click("Save component");
  await click("Remove PNG");
  await click("Use");
  await click("Duplicate");
  await click("Earlier");
  await click("Later");
  await click("Remove");
  await wait();
  assert.ok(read().parts.at(-1).art.pixels.length);
  await tab("Color");
  await click("Whole set");
  await pick("Palette library", 5);
  await wait();
  assert.equal(read().limit, 6);
  await tab("Style");
  await slide("Mix", 41);
  await tab("Motion");
  await pick("Animation effect", 13);
  await slide("Amplitude", 6);
  await tab("Setup");
  await t.getByLabel("Terrain relief", { exact: true }).check();
  await slide("Weathering", 60);
  await slide("Elevation", 3);
  await wait();
  assert.equal(read().tools.mix, 41);
  assert.equal(read().amplitude, 6);
  assert.equal(read().relief.weathering, 60);
  await tab("Build");
  await t.getByLabel("Pixels per unit").fill("24");
  await tab("Layers");
  await click("Tile");
  await pick("Preview tile", 12);
  await pick("Preview season", 3);
  await pick("Preview light", 2);
  await wait();
  assert.equal(read().ppu, 24);
  assert.equal(await t.locator(".field canvas").evaluate((c) => c.width), 16);
  await click("Map");
  await click("Next biomes");
  await click("Previous biomes");
  await click("Use Platform layout");
  await click("Clover Coast");
  await wait();
  assert.equal(read().origin, "preset-2");
  await click("Templates");
  await t.locator(".advTemplates button").first().click();
  await wait();
  assert.equal(read().origin, "template-0");
  await click("Looks");
  await t.locator(".advTemplates button").first().click();
  await tab("Layers");
  await click("Blank set");
  await wait();
  assert.equal(read().origin, "blank-0");
  await click("Starting sets");
  await click("Use Ground layout");
  await click("Clover Coast");
  await wait();
  for (const width of [1340, 980, 820, 680, 420, 320]) {
    await t.setViewportSize({ width, height: 800 });
    const overflow = await t.evaluate(() =>
      [
        ...document.querySelectorAll(
          ".advStack,.advShelf,.advChoices,.controlPane,.paintPane",
        ),
      ]
        .filter((n) => n.scrollWidth > n.clientWidth + 3)
        .map((n) => [n.className, n.scrollWidth - n.clientWidth]),
    );
    assert.deepEqual(overflow, [], String(width) + JSON.stringify(overflow));
  }
  await t.setViewportSize({ width: 1340, height: 825 });
  assert.deepEqual(errors, []);
  console.log(
    "Advanced shelf, layers, controls, components and responsive layout passed",
  );
}
