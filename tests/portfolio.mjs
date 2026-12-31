import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  headless: true,
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(
    new URL("../docs/engineering/index.html", import.meta.url).href,
  );
  await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  assert.equal(await page.locator("tbody tr").count(), 3);
  for (const width of [1150, 360]) {
    await page.setViewportSize({ width, height: 980 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    const image = () => page.locator("canvas").evaluate((c) => c.toDataURL());
    await page.click("#reset");
    const first = await image();
    await page.click("#next");
    assert.notEqual(first, await image());
    await page.locator("#step").fill("24");
    assert.match(await page.locator("#readout").textContent(), /24 \/ 448/);
    for (const type of ["land", "rooms"]) {
      await page.selectOption("#mode", type);
      assert.match(await page.locator("#readout").textContent(), /8 sites/);
    }
    await page.click("#reset");
    assert.equal(first, await image());
    await page.evaluate(() => scrollTo(0, 0));
    if (process.env.QA_OUT)
      await page.screenshot({
        path: process.env.QA_OUT + "/page-" + width + ".png",
      });
    const violations = await page.evaluate(async () =>
      (
        await axe.run(document, {
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
          },
        })
      ).violations.map((v) => [v.id, v.nodes[0].target]),
    );
    assert.deepEqual(violations, []);
  }
  assert.equal(await page.locator("details input").count(), 200);
  await page.fill("#query", "02.04");
  const item = page.locator("details input:visible");
  assert.equal(await item.count(), 1);
  await item.check();
  await page.reload();
  assert.match(await page.locator("#counts").textContent(), /1 of 200/);
  assert.deepEqual(errors, []);
  console.log(
    "Offline demo passed · two widths, three generators, keyboard range, seed and reset",
  );
} finally {
  await browser.close();
}
