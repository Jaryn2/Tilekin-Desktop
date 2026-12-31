import { solve, world, masks } from "../ui/tools/generate";
const element = (id: string) => document.getElementById(id)!;
const input = (id: string) => element(id) as HTMLInputElement;
const canvas = element("map") as HTMLCanvasElement;
const g = canvas.getContext("2d")!;
const w = 28,
  h = 16;
const colors = [
  "#28648e",
  "#f3cf8d",
  "#49a579",
  "#b9cdd1",
  "#9f6b47",
  "#ff8b70",
];
let cells: number[] = [],
  sequence: number[] = [],
  route = new Set<number>(),
  summary = "";
function draw() {
  const count = Number(input("step").value);
  const shown = new Set(sequence.slice(0, count));
  g.fillStyle = "#101a24";
  g.fillRect(0, 0, canvas.width, canvas.height);
  cells.forEach((t, i) => {
    const x = (i % w) * 24,
      y = Math.floor(i / w) * 24;
    g.fillStyle = shown.has(i) ? colors[t] : "#233646";
    g.fillRect(x + 1, y + 1, 22, 22);
    if (shown.has(i) && route.has(i)) {
      g.fillStyle = "#fff6bd";
      g.fillRect(x + 6, y + 6, 12, 12);
    }
  });
  element("readout").textContent =
    count + " / " + cells.length + " cells · " + summary;
}
function generate() {
  const seed = Number(input("seed").value) >>> 0;
  input("seed").value = String(seed);
  const mode = input("mode").value;
  route.clear();
  if (mode === "shore") {
    const s = solve(w, h, seed, [3, 1, 6], masks, { 0: 0, [w * h - 1]: 2 });
    cells = s.tiles;
    sequence = s.sequence;
    summary = s.work + " propagation steps · " + s.backtracks + " backtracks";
    element("guide").textContent =
      "Water (blue) and land (green) start locked at opposite corners. A sandy shore must separate them. Scrub through the order in which the final cells were fixed.";
  } else {
    const s = world(w, h, seed, 44, 8, mode === "rooms");
    cells = s.tiles;
    sequence = cells.map((_, i) => i);
    route = new Set(s.route);
    summary =
      s.sites.length +
      " sites · " +
      (s.route.length - 1) +
      " steps to the goal";
    element("guide").textContent =
      "Peach squares mark settlements. Brown roads link them. The yellow path runs from the first site to the last. Change the seed to generate a new route.";
  }
  element("scrub").hidden = mode !== "shore";
  input("step").max = String(cells.length);
  input("step").value = String(cells.length);
  draw();
}
input("step").oninput = draw;
input("mode").onchange = generate;
input("seed").onchange = generate;
element("next").onclick = () => {
  input("seed").value = String(Number(input("seed").value) + 1);
  generate();
};
element("reset").onclick = () => {
  input("seed").value = "72";
  input("mode").value = "shore";
  generate();
};
generate();

const boxes = Array.from(
  document.querySelectorAll<HTMLInputElement>("details input"),
);
const key = "tilekin.manualChecks.06";
try {
  const saved = JSON.parse(localStorage.getItem(key) || "[]");
  for (const box of boxes) box.checked = saved.includes(box.value);
} catch {}
function filter() {
  const term = input("query").value.trim().toLowerCase();
  let n = 0;
  for (const group of document.querySelectorAll("details")) {
    const title = group
      .querySelector("summary")!
      .firstChild!.textContent!.toLowerCase();
    const fields = Array.from(group.querySelectorAll("label"));
    for (const field of fields)
      field.hidden = !(title + " " + field.textContent!.toLowerCase()).includes(
        term,
      );
    const count = fields.filter((f) => !f.hidden).length;
    n += count;
    group.hidden = !count;
    group.querySelector("span")!.textContent =
      group.querySelectorAll("input:checked").length + " / 10";
    if (term) group.open = !!count;
  }
  element("counts").textContent =
    boxes.filter((b) => b.checked).length +
    " of " +
    boxes.length +
    " tested" +
    (term ? " · " + n + " results" : "");
}
input("query").oninput = filter;
element("list").onchange = () => {
  filter();
  try {
    localStorage.setItem(
      key,
      JSON.stringify(boxes.filter((b) => b.checked).map((b) => b.value)),
    );
  } catch {
    element("counts").textContent += " · session only";
  }
};
filter();
