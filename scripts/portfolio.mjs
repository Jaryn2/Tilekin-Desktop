import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
const folder = "docs/engineering/";
const data = JSON.parse(readFileSync(folder + "bench.json", "utf8"));
const svg = readFileSync(folder + "architecture.svg", "utf8");
const js = (
  await build({
    entryPoints: ["scripts/demo.ts"],
    bundle: true,
    write: false,
    minify: true,
  })
).outputFiles[0].text;
const fmt = (n) => (n == null ? "Unavailable" : n.toFixed(3) + " ms");
const max = Math.max(
  ...data.flatMap((item) => item.runs.map((run) => run.medianMs)),
);
const rows = data
  .map(
    (item) =>
      `<tr><th scope="row">${item.size} px × ${item.frames} frames</th>${item.runs.map((r) => `<td>${fmt(r.medianMs)}<i style="width:${max ? (100 * r.medianMs) / max : 0}%"></i></td>`).join("")}</tr>`,
  )
  .join("");
const device = data[0].runs[1].device.replace(/[<>&"]/g, "");
const groups = readFileSync("ENGINEERING-PLAN.md", "utf8")
  .split(/^## /m)
  .slice(1);
const list = groups
  .map((group, i) => {
    const title = group.match(/^\d+\. \[(.+?)\]/)[1];
    const items = [...group.matchAll(/^- \*\*([\d.]+)\*\* (.+)$/gm)];
    if (items.length !== 10) throw Error("Expected ten criteria in " + title);
    return (
      "<details><summary>" +
      String(i + 1).padStart(2, "0") +
      " · " +
      title +
      " <span></span></summary>" +
      items
        .map(
          ([, id, label]) =>
            '<label><input type="checkbox" value="' +
            id +
            '"><b>' +
            id +
            "</b>" +
            label +
            "</label>",
        )
        .join("") +
      "</details>"
    );
  })
  .join("");
const html = readFileSync("scripts/portfolio.html", "utf8")
  .replace("<!--DIAGRAM-->", () => svg)
  .replace("<!--LIST-->", () => list)
  .replace("<!--ROWS-->", () => rows)
  .replace("<!--DEVICE-->", () => device)
  .replace("<!--DEMO-->", () => "<script>" + js + "</script>");
writeFileSync(folder + "index.html", html);
