import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
export async function sceneChecks(t, click, settle, draft, errors) {
  const select = async (label) => {
    await t
      .getByLabel("Workshop section", { exact: true })
      .selectOption({ label });
    await t.locator('[id="studio-' + label + '"]').waitFor();
  };
  await click("Workshop");
  await select("Collection");
  await click("Heartland");
  await settle();
  assert.ok(draft().studio.work.advanced);
  await t.getByText(/Custom batch ·/).click();
  await t.locator(".batchList input").first().check();
  await settle();
  assert.ok(draft().studio.work.meta.selection);
  const search = t.getByLabel("Search workshop");
  await search.fill("slope");
  await search.press("Enter");
  await t.locator('[id="Rise %"]').waitFor();
  await click("Overgrown");
  await settle();
  assert.equal(draft().studio.effects.vines, 7);
  await t.locator('[id="Ledge thickness"]').focus();
  await t.waitForFunction(
    () =>
      document.querySelector(".exampleTitle")?.textContent ===
      "Ledge thickness",
  );
  await t.getByLabel("Pin example").click();
  await t.locator('[id="Hanging roots"]').focus();
  assert.equal(await t.locator(".exampleTitle").innerText(), "Ledge thickness");
  await t.getByLabel("Pin example").click();
  await t.screenshot({ path: "../workshop05.png" });
  let seen = [];
  const source = readFileSync("ui/studio.ts", "utf8")
    .split("export const settings:")[1]
    .split("};")[0];
  const keys = new Map(
    [...source.matchAll(/\[\s*"(\w+)",\s*"([^"]+)",\s*(-?\d+),/g)].map((m) => [
      m[2],
      m[1],
    ]),
  );

  for (const title of [
    "Shape",
    "Details",
    "Color",
    "Environment",
    "Transitions",
    "Variations",
    "Physics",
  ]) {
    await select(title);
    const inputs = t.locator(".workBody label.range input[id]");
    for (const item of await inputs.all()) {
      const label = await item.getAttribute("id");
      await item.focus();
      await t.waitForFunction(
        (l) => document.querySelector(".exampleTitle")?.textContent === l,
        label,
      );
      const checkbox = (await item.getAttribute("type")) === "checkbox";
      const next = checkbox
        ? Number(!(await item.isChecked()))
        : +(await item.inputValue()) === +(await item.getAttribute("max"))
          ? +(await item.getAttribute("min"))
          : +(await item.getAttribute("max"));
      if (checkbox) await item.press("Space");
      else await item.fill(String(next));
      await settle();
      assert.equal(draft().studio.effects[keys.get(label)], next, label);
      seen.push(label);
    }
  }
  assert.equal(seen.length, 44);
  console.log("All 44 previews followed keyboard focus");
  await select("Export");
  for (const [key, label] of Object.entries({
    lighting: "Lighting maps and alpha mask",
    manifest: "Editable settings JSON",
    split: "Unity map with three layers",
  })) {
    await t.getByLabel(label).check();
    await settle();
    assert.equal(draft().studio.work.values[key], 1, key);
  }
  await select("Simulation");
  await t.getByLabel("Use seasonal artwork").check();
  await t.getByLabel("Trace collisions from opaque pixels").check();
  await t.getByText("Patch colors and props", { exact: true }).click();
  const png = async (w, h) => ({
    name: "Test.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      await t.evaluate(
        ([w, h]) => {
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          const g = c.getContext("2d");
          for (let y = 0; y < h; y += 16)
            for (let x = 0; x < w; x += 16) {
              g.fillStyle = "rgb(" + (x % 256) + "," + (y % 256) + ",190)";
              g.fillRect(x, y, 16, 16);
            }
          return c.toDataURL().split(",")[1];
        },
        [w, h],
      ),
      "base64",
    ),
  });
  await t.getByLabel("Import prop PNG").setInputFiles(await png(16, 16));
  await t.getByLabel("Bend on contact").check();
  await settle();
  assert.equal(draft().studio.work.stamp.length, 256);
  assert.equal(draft().studio.work.values.trace, 1);
  await click("Open Playtest");
  await click("Restart");
  await t.waitForTimeout(490);
  await select("Motion");
  await t
    .locator(".desk")
    .getByRole("combobox", { name: "Mode", exact: true })
    .selectOption("2");
  await t.getByLabel("Motion strip").setInputFiles(await png(32, 32));
  await settle();
  assert.equal(draft().studio.work.sequence.length, 4);
  assert.equal(draft().studio.work.advanced.single.enabled, true);
  await select("Pixels");
  await t.getByText("Import sheet and copy frames").click();
  await t
    .getByLabel("Unpack PNG grid to components")
    .setInputFiles(await png(32, 32));
  await settle();
  assert.equal(draft().studio.work.advanced.library.length, 4);
  for (const cols of [8, 20]) {
    await t
      .getByLabel("Import Compact or Hollow PNG")
      .setInputFiles(await png(16 * cols, 256));
    await settle();
    assert.equal(Object.keys(draft().studio.edits).length, 128);
    assert.equal(draft().frames, 2);
    await click("Copy to next frame");
    await settle();
    await click("Undo");
    await settle();
  }
  assert.deepEqual(errors, []);
  console.log(
    "Scene, grid, component library, Compact and Hollow sheet controls passed",
  );
}

export async function courses(t, click) {
  let steps = 0;
  for (let i = 0; i < 24; i++) {
    await click("Tutorials");
    await t.locator(".courses summary").click();
    await t.locator(".routes button").nth(i).click();
    const guide = t.locator(".guide");
    for (let j = 0; j < 42; j++) {
      await t.locator(".teach").first().waitFor();
      const button = guide.locator("button").first();
      const done = (await button.textContent()) === "Done";
      await button.click();
      steps++;
      if (done) break;
    }
  }
  await click("Tutorials");
  await t.getByText("Guided paths · 24 of 24 finished").waitFor();
  await t.keyboard.press("Escape");
  console.log("24 guided paths completed,", steps, "steps");
}
