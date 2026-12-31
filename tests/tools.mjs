import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import { execFileSync, spawn } from "node:child_process";
import assert from "node:assert/strict";
const bin = process.env.STUDIO || "target/release/tilekin-studio";
const out = process.env.QA_OUT || "target/tools";
mkdirSync(out, { recursive: true });
const server = createServer((req, res) => {
  const f = req.url === "/" ? "dist/index.html" : "dist" + req.url;
  if (!/^dist\/(index\.html|assets\/[\w.-]+)$/.test(f)) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader(
    "Content-Type",
    f.endsWith(".js")
      ? "application/javascript"
      : f.endsWith(".css")
        ? "text/css"
        : f.endsWith("png")
          ? "image/png"
          : "text/html",
  );
  res.end(readFileSync(f));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const relay = spawn(process.execPath, ["scripts/relay.mjs"], {
  stdio: ["ignore", "pipe", "inherit"],
});
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  headless: true,
});
const errors = [];
async function session() {
  const p = await browser.newPage({
    viewport: { width: 1330, height: 850 },
    reducedMotion: "reduce",
  });
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(6000);
  await p.exposeFunction("bridge", (cmd, { op, args }) => {
    if (op === "versions") return [];
    if (op === "connection") return { active: false };
    if (op === "draft" || op === "download") return true;
    return JSON.parse(
      execFileSync(bin, ["rpc"], {
        input: JSON.stringify({ op, args }),
        maxBuffer: 16000000,
      }),
    );
  });
  await p.addInitScript(() => {
    window.__TAURI_INTERNALS__ = { invoke: (...a) => window.bridge(...a) };
  });
  await p.goto("http://127.0.0.1:" + server.address().port);
  await p.locator(".field canvas").first().waitFor();
  return p;
}
const btn = (page, name) => page.getByRole("button", { name, exact: true });
let p;
try {
  p = await session();
  const click = (name) => btn(p.locator("dialog"), name).click();
  const snap = async (name) => {
    await p.waitForTimeout(220);
    await p.screenshot({ path: out + "/" + name + ".png" });
  };
  await snap("start");
  await p.keyboard.press("Control+k");
  await p.getByRole("combobox", { name: "Search commands" }).fill("wfc");
  await p.keyboard.press("Enter");
  await p.getByText("Wave Function Collapse", { exact: true }).waitFor();
  await snap("solver");
  await click("Next seed");
  await p
    .getByLabel("Preview with current tiles", { exact: true })
    .first()
    .check();
  await p.waitForFunction(() => {
    const c = document.querySelector(
      'canvas[aria-label="Preview with current tiles"]',
    );
    return (
      c &&
      c
        .getContext("2d")
        .getImageData(0, 0, c.width, c.height)
        .data.some((v) => v)
    );
  });
  await click("Apply map");
  await click("Connected worlds");
  await p.getByLabel("Generate dungeon rooms").check();
  await click("Material graph");
  await snap("graph");
  await click("Apply as source");
  await click("Plugins");
  await click("Run Checker");
  await btn(p, "Use plugin output").waitFor();
  await click("Red channel");
  await click("Run Red channel");
  await click("Save binary");
  await click("Project health");
  await p.getByText("Native project validation passed.").waitFor();
  await click("Seam repair");
  await snap("seams");
  await click("Export inspector");
  await p.getByLabel("Engine", { exact: true }).selectOption("Unreal");
  await btn(p, "Export to Unreal Engine").waitFor();
  await click("Simulator");
  await click("Step");
  await click("Atlas");
  await click("Performance");
  await click("Run benchmark");
  await btn(p, "Save measurements").waitFor();
  await snap("performance");
  await click("Visual history");
  await snap("history");
  await click("Branches");
  await click("Commit to main");
  await p.getByLabel("New branch").fill("shore");
  await click("Branch from current");
  await btn(p, "Commit to shore").waitFor();
  await click("Performance");
  const setExposure = async (value) =>
    p
      .getByRole("slider", { name: "Exposure", exact: true })
      .fill(String(value));
  await setExposure(23);
  await click("Branches");
  await click("Commit to shore");
  await p.getByText(/Saved .* in shore/).waitFor();
  const selectHead = async (name) =>
    p
      .locator("dialog button")
      .filter({ hasText: new RegExp("^" + name + " · [0-9a-f]{6}") })
      .click();
  await selectHead("main");
  await click("Check out selection");
  await click("Performance");
  await setExposure(56);
  await click("Branches");
  await click("Commit to main");
  await p.getByText(/Saved .* in main/).waitFor();
  await selectHead("shore");
  await p.getByLabel("studio.work.values.fxLift").selectOption("Incoming");
  await click("Merge and commit");
  await p.getByText(/Saved Merge .* in main/).waitFor();
  await click("Performance");
  assert.equal(
    await p.getByRole("slider", { name: "Exposure", exact: true }).inputValue(),
    "23",
  );
  await click("Visual history");
  await click("Jump to state");
  await btn(p, "Editor tools").click();
  await p
    .locator("dialog button")
    .filter({ hasText: /Redo 1/ })
    .first()
    .click();
  await click("Jump to state");
  await btn(p, "Editor tools").click();
  await click("Shared map");
  await click("Create room");
  await p.getByText(/Connected · 1 connected/).waitFor();
  const key = await p.getByLabel("Private room key").inputValue();
  const other = await session();
  await btn(other, "Editor tools").click();
  await btn(other, "Shared map").click();
  await other.getByLabel("Private room key").fill(key);
  await btn(other, "Join room").click();
  await p.getByText(/Connected · 2 connected/).waitFor();
  const map = (page) => page.locator('canvas[aria-label="Shared terrain"]');
  const hash = (page) => map(page).evaluate((c) => c.toDataURL());
  const before = await hash(p);
  await Promise.all([
    map(p).click({ position: { x: 100, y: 68 } }),
    map(other).click({ position: { x: 64, y: 68 } }),
  ]);
  await p.waitForTimeout(340);
  assert.equal(await hash(p), await hash(other));
  assert.notEqual(await hash(p), before);
  await other.close();
  await click("Leave room");
  await click("Workspace");
  await p.getByLabel("Controls dock").selectOption("Left");
  await p.getByLabel("Layout name").fill("Drawing");
  await click("Save layout");
  await click("Restore defaults");
  await click("Load Drawing");
  assert.equal(await p.locator("html").getAttribute("data-dock"), "Left");
  await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  for (const width of [1280, 680, 320]) {
    await p.setViewportSize({ width, height: 830 });
    for (const tool of [
      "Terrain solver",
      "Connected worlds",
      "Material graph",
      "Seam repair",
      "Shared map",
      "Export inspector",
      "Branches",
      "Performance",
      "Workspace",
      "Plugins",
      "Simulator",
      "Project health",
      "Visual history",
    ]) {
      if (width === 320)
        await p.getByLabel("Editor tool", { exact: true }).selectOption(tool);
      else await click(tool);
      await p.waitForTimeout(92);
      const spill = await p
        .locator(".toolBody")
        .evaluate((e) => e.scrollWidth - e.clientWidth);
      if (spill > 2)
        errors.push(tool + " overflows by " + spill + " at " + width);
      if (width === 320 && tool === "Material graph") await snap("narrow");
      if (width === 1280) {
        const results = await p.evaluate(async () =>
          (
            await axe.run(".toolDialog", {
              runOnly: {
                type: "tag",
                values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
              },
            })
          ).violations.map((v) => [v.id, v.nodes[0].target]),
        );
        if (results.length) errors.push([tool, results]);
      }
    }
  }
  console.log("Tool findings", JSON.stringify(errors).slice(0, 1400));
  assert.deepEqual(errors, []);
  console.log("Tools passed");
} finally {
  if (p) {
    console.log(
      "Last tool",
      await p
        .locator(".toolTitle")
        .first()
        .textContent({ timeout: 500 })
        .catch(() => ""),
      errors.slice(0, 3),
    );
    await p.screenshot({ path: out + "/last.png" }).catch(() => {});
  }
  relay.kill();
  await browser.close();
  server.close();
}
