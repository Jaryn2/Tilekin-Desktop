import React, { useState, useEffect, useRef } from "react";
import { api, color, type Project } from "./model";
import type { Tools } from "./studio";
import data from "./advanced.json";
import catalog from "./catalog.json";
import classic from "./classic.json";
import looks from "./styles.json";
import { materials } from "./collection";
import "./advanced.css";

const edges = new URL("./edges.png", import.meta.url).href,
  walls = new URL("./walls.png", import.meta.url).href;
const biomes = new URL("./biomes.png", import.meta.url).href;
const decor = new URL("./decor.png", import.meta.url).href;
type Bitmap = {
  size: number;
  name: string;
  pixels: number[];
  cell: number;
  frame: number;
};
type Part = Omit<(typeof data.parts)[number]["initial"], "art" | "mask"> & {
  art: Bitmap;
  mask: Bitmap;
};
export type Design = {
  origin?: string;
  parts: Part[];
  library: Bitmap[];
  darkness: number;
  temperature: number;
  limit: number;
  seamless: boolean;
  elevation: number;
  randomFill: boolean;
  effect: number;
  direction: number;
  amplitude: number;
  originalMotion: boolean;
  ppu: number;
  relief: {
    enabled: boolean;
    ramps: boolean;
    turf: number;
    snow: number;
    weathering: number;
    light: number;
    azimuth: number;
    depth: number;
    blend: number;
    biome: number;
  };
  tools: {
    mix: number;
    second: number;
    detail: number;
    gust: boolean;
    ink: number;
    outline: number;
  };
  single: {
    enabled: boolean;
    style: number;
    outer: number;
    inner: number;
    inset: number;
    thickness: number;
    angle: number;
    relief: number;
    fringe: number;
    exactColors: boolean;
    customColors: boolean;
    dark: number;
    bright: number;
  };
};
type Props = Tools & {
  index: number;
  select: (i: number) => void;
  tab: (t: string) => void;
};
function model({ p, change }: Tools) {
  const s = p.studio,
    w = s.work,
    a = w.advanced!;
  const write = (
    patch: Partial<Design>,
    merge = "",
    extra: Partial<Project> = {},
  ) =>
    change(
      {
        ...extra,
        studio: {
          ...(extra.studio ?? s),
          work: { ...w, advanced: { ...a, ...patch } },
        },
      },
      merge,
    );
  return { a, s, write };
}
const layouts = ["terrain", "road", "platform", "iso"];
function thumb(url: string, i: number, n: number) {
  return {
    backgroundImage: "url(" + url + ")",
    backgroundSize: "100% " + n * 100 + "%",
    backgroundPosition: "center " + (100 * i) / (n - 1) + "%",
  };
}
function pages(
  i: number,
  count: number,
  set: (j: number) => void,
  what: string,
) {
  return (
    count > 1 && (
      <div className="advPager">
        <button
          aria-label={"Previous " + what}
          onClick={() => set((i + count - 1) % count)}
        >
          ‹
        </button>
        <span>
          {i + 1} / {count}
        </span>
        <button
          aria-label={"Next " + what}
          onClick={() => set((i + 1) % count)}
        >
          ›
        </button>
      </div>
    )
  );
}
export function Shelf(
  props: Props & { view: string; layout: (v: string) => void },
) {
  const { p, change, view, layout, tab, select, report } = props;
  const s = p.studio,
    a = s.work.advanced;
  const [collapsed, fold] = useState(false),
    [mode, browse] = useState(0),
    [page, turn] = useState(0),
    [keep, retain] = useState(false),
    [pending, wait] = useState(false);
  const latest = useRef(p);
  latest.current = p;
  const start = async (kind: string, index: number) => {
    wait(true);
    try {
      const q = await api<Project>("advanced", { kind, index, project: p });
      if (latest.current !== p) {
        report("Your design changed while loading. Select the set again.");
        return;
      }
      if (keep && kind !== "convert") q.studio.look = s.look;
      if (
        !keep &&
        kind === "preset" &&
        index % 4 === 2 &&
        p.w === 12 &&
        p.h === 9
      ) {
        q.cells = [
          "............",
          ".......####.",
          ".####..####.",
          ".####.......",
          ".........###",
          "....###.....",
          "##..###..###",
          "############",
          "############",
        ]
          .join("")
          .split("")
          .map((x) => x === "#");
      }
      change(q);
      tab("Layers");
      select(
        Math.max(
          0,
          q.studio.work.advanced!.parts.findIndex((x) => x.type === 1),
        ),
      );
      report(
        kind === "convert"
          ? "Editing the same artwork as Advanced layers. Undo restores the previous controls."
          : "Loaded " +
              q.name +
              ". Undo restores your previous design and map.",
      );
    } catch (e) {
      report(String(e));
    } finally {
      wait(false);
    }
  };
  const offset = page * 12;
  useEffect(() => {
    if (a?.origin?.startsWith("preset-"))
      turn(Math.floor(Number(a.origin.slice(7)) / 48) || 0);
  }, [a?.origin]);
  return (
    <div className="advShelf">
      <div className="makerTabs">
        {["Ground", "Path", "Platform", "Isometric"].map((v, j) => (
          <button
            key={v}
            aria-label={"Use " + v + " layout"}
            aria-pressed={layouts[j] === view}
            onClick={() => layout(layouts[j])}
          >
            {v}
          </button>
        ))}
      </div>
      {!collapsed && (
        <>
          <div className="advLine">
            {["Starting sets", "Templates", "Looks"].map((v, i) => (
              <button
                key={v}
                aria-pressed={mode === i}
                onClick={() => browse(i)}
              >
                {v}
              </button>
            ))}
            {mode === 0 && pages(page, 3, turn, "biomes")}
          </div>
          {mode === 0 ? (
            <div className="miniSets" id="terrain">
              {data.biomes.slice(offset, offset + 12).map((b, i) => {
                const j = (i + offset) * 4 + Math.max(0, layouts.indexOf(view));
                return (
                  <button
                    key={b}
                    aria-label={b}
                    title={b + " · " + String(catalog.entries[j][0])}
                    disabled={pending}
                    aria-pressed={a?.origin === "preset-" + j}
                    onClick={() => start("preset", j)}
                  >
                    <i style={thumb(biomes, j, 104)} />
                  </button>
                );
              })}
            </div>
          ) : mode === 1 ? (
            <div className="advTemplates">
              {data.styles.map((v, j) => (
                <button
                  key={v}
                  disabled={pending}
                  onClick={() => start("template", j)}
                >
                  {v}
                </button>
              ))}
            </div>
          ) : (
            <div className="advTemplates looks">
              {Object.entries(looks).map(([title, look]) => (
                <button
                  key={title}
                  onClick={() => {
                    change({ studio: { ...s, look } });
                    tab("Style");
                  }}
                >
                  {title}
                  <span>
                    {look.palette.slice(0, 6).map((c, i) => (
                      <i key={i} style={{ background: color(c) }} />
                    ))}
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
      <div className="advLine">
        <button onClick={() => fold(!collapsed)} aria-expanded={!collapsed}>
          {collapsed ? "Show sets" : "Hide sets"}
        </button>
        {!a &&
        !p.studio.work.sequence.length &&
        (p.preset !== 12 || p.source.length > 0 || s.work.values.recipe > 0) ? (
          <button
            disabled={pending}
            className="advPrimary"
            onClick={() => start("convert", 0)}
          >
            Edit as Advanced layers
          </button>
        ) : (
          <label>
            <input
              type="checkbox"
              checked={keep}
              onChange={(e) => retain(e.target.checked)}
            />{" "}
            Keep style
          </label>
        )}
        <button disabled={pending} onClick={() => start("blank", 0)}>
          Blank set
        </button>
        <button onClick={() => props.go("Collection")}>Browse kits</button>
      </div>
    </div>
  );
}
const options = (p: Part) =>
  p.classic
    ? classic.names[
        ({ 0: 3, 1: 0, 4: 1, 9: 2 } as Record<number, number>)[p.type]
      ]
    : data.parts[p.type].options;
const ramp = (p: Part, i: number) =>
  p.classic
    ? classic.ramps[
        p.type === 4 ? classic.edges[i] : p.type === 9 ? classic.accents[i] : i
      ]
    : data.parts[p.type].ramps[i];
const variant = (p: Part, choice: number) => ({
  ...p,
  choice,
  colors: p.lockColor ? p.colors : (ramp(p, choice) ?? p.colors),
});
const rnd = (n: number) => Math.floor(Math.random() * n);
// Bit positions are shared with the transferable Unity layer settings.
const protectedKeys = [
  "colors",
  "seed",
  "choice",
  "density",
  "roughness",
  "width",
  "angle",
  "scale",
  "radius",
  "noise",
  "grass",
  "cluster",
  "strength",
  "wear",
  "tint",
  "flip",
  "opacity",
  "brightness",
  "temperature",
  "hue",
  "saturation",
  "contrast",
] as const;
function roll(p: Part): Part {
  if (p.locked) return p;
  const needsArt = (p.type === 2 || p.type === 3) && !p.art?.pixels.length;
  const choice = rnd(Math.max(1, options(p).length - Number(needsArt)));
  const next: Part = {
    ...p,
    choice,
    seed: rnd(100000),
    colors: p.lockColor
      ? p.colors
      : (catalog.colors[rnd(catalog.colors.length)][1] as number[]),
    density: 20 + rnd(61),
    width: 1 + rnd(4),
    roughness: 5 + rnd(71),
    scale: 30 + rnd(55),
    angle: rnd(8) * 45,
    radius: 1 + rnd(6),
    noise: 2 + rnd(8),
    grass: 1 + rnd(5),
    cluster: 1 + rnd(4),
    strength: 30 + rnd(60),
    wear: rnd(25),
    flip: p.type === 11 ? !p.flip : p.flip,
    tint:
      !p.lockColor && (p.type === 3 || p.type === 11 || p.art?.pixels.length)
        ? 15 + rnd(55)
        : p.tint,
  };
  protectedKeys.forEach((key, j) => {
    if (p.protectedSettings & (1 << j)) Object.assign(next, { [key]: p[key] });
  });
  return next;
}
function selectBox(
  title: string,
  names: string[],
  val: number,
  set: (v: number) => void,
  disabled = false,
) {
  return (
    <select
      aria-label={title}
      title={title}
      value={val}
      disabled={disabled}
      onChange={(ev) => set(+ev.target.value)}
    >
      {names.map((t, i) => (
        <option key={i} value={i}>
          {t}
        </option>
      ))}
    </select>
  );
}
function slider(
  title: string,
  value: number,
  set: (n: number) => void,
  min = 0,
  max = 100,
) {
  return (
    <label key={title} className="meter">
      <span>{title}</span>
      <input
        type="range"
        aria-label={title}
        min={min}
        max={max}
        value={value}
        onChange={(e) => set(+e.target.value)}
      />
      <output>{value}</output>
    </label>
  );
}
function toggle(title: string, val: boolean, set: (n: boolean) => void) {
  return (
    <label key={title}>
      <input
        type="checkbox"
        checked={!!val}
        onChange={(e) => set(e.target.checked)}
      />{" "}
      {title}
    </label>
  );
}
function ink(title: string, v: number, set: (n: number) => void, lock = false) {
  return (
    <input
      type="color"
      key={title}
      disabled={lock}
      title={title}
      aria-label={title}
      value={color(v)}
      onChange={(e) => set(parseInt(e.target.value.slice(1), 16))}
    />
  );
}
async function bitmap(file: File) {
  const img = new Image();
  const url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    const size = img.naturalWidth;
    if (size < 1 || size > 256 || size !== img.naturalHeight)
      throw Error("Choose a square PNG up to 256 × 256 pixels.");
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d")!;
    g.drawImage(img, 0, 0);
    const a = g.getImageData(0, 0, size, size).data;
    const pixels = Array.from({ length: size * size }, (_, j) =>
      a[j * 4 + 3] < 128
        ? -1
        : a[j * 4] * 65536 + a[j * 4 + 1] * 256 + a[j * 4 + 2],
    );
    if (!pixels.some((x) => x >= 0))
      throw Error("The image is fully transparent.");
    return { pixels, size, name: file.name, cell: -1, frame: -1 };
  } finally {
    URL.revokeObjectURL(url);
  }
}
function upload(
  label: string,
  report: Tools["report"],
  apply: (b: Bitmap) => void,
) {
  return (
    <label className="advFile">
      {label}
      <input
        aria-label={label}
        type="file"
        accept="image/png"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file)
            bitmap(file)
              .then(apply)
              .catch((x) => report(String(x)));
        }}
      />
    </label>
  );
}
type Control = [keyof Part, string, number?, number?];
function controls(l: Part, n: number): Control[] {
  const half = n / 2;
  if (l.classic)
    return l.type === 4
      ? [
          ["width", "Thickness", 1, half],
          ["roughness", "Irregularity"],
        ]
      : l.type === 9
        ? [["density", "Frequency %"]]
        : [];
  switch (l.type) {
    case 2:
      return [
        ["density", "Density"],
        ["noise", "Noise scale", 1, 20],
        ["grain", "Grain"],
        ["smooth", "Smoothness"],
        ["cluster", "Cluster size", 1, 16],
        ["grass", "Blade height", 1, 12],
        ["stone", "Stone size", 2, 32],
        ["shape", "Round stones"],
        ["brickW", "Brick width", 2, 32],
        ["brickH", "Brick height", 2, 24],
        ["gap", "Grout", 0, 5],
        ["cracks", "Cracks"],
        ["wear", "Weathering"],
      ];
    case 3:
      return [
        ["radius", "Radius", 0, half],
        ["sharpness", "Sharpness"],
        ["erosion", "Erosion"],
        ["width", "Blend width", 1, half],
      ];
    case 4:
      return [
        ["width", "Thickness", 1, half],
        ["roughness", "Irregularity"],
      ];
    case 5:
    case 8:
      return [["width", "Thickness", 1, half]];
    case 6:
    case 7:
      return [
        ["angle", "Direction", 0, 359],
        ["width", "Depth", 1, half],
        ["strength", "Intensity"],
        ["softness", "Softness"],
      ];
    case 9:
      return [
        ["density", "Frequency %"],
        ["count", "Max per tile", 1, 16],
        ["scale", "Size %", 5, 100],
        ["rotation", "Rotation", -180, 180],
        ["variation", "Variation"],
        ["spacing", "Spacing", 0, 12],
      ];
    case 10:
      return [
        ["density", "Coverage"],
        ["cluster", "Patch size", 1, 16],
      ];
    default:
      return [];
  }
}
const help = [
  "Fills the space outside the painted terrain.",
  "Sets the ground material. Use Texture for grain, grass and brick size.",
  "The first visible texture shapes the surface. Blade, stone and brick controls follow the material.",
  "Shapes exposed corners. Try Hollow to see inside bends.",
  "Draws the border along exposed sides.",
  "Adds a vertical face below the ground. Try Platform or Isometric.",
  "Light follows the edges facing the selected angle.",
  "Darkens the edges away from the light.",
  "Traces the silhouette. Internal lines follow the wall.",
  "Scatters details on painted tiles.",
  "Adds patches of a second pattern.",
  "Load a square PNG or use a saved component.",
];
export function Layers(props: Props & { colors?: boolean }) {
  const { p, select, index, report, tab, colors } = props;
  const { a, s, write } = model(props);
  const [kind, choose] = useState(9),
    [query, search] = useState(""),
    [page, turn] = useState(0),
    [all, global] = useState(false),
    [saved, pick] = useState(0);
  const stack = useRef<HTMLDivElement>(null);
  const parts = a.parts,
    i = Math.min(parts.length - 1, index),
    l = parts[i],
    type = l.type,
    title = data.types[type],
    opts = options(l),
    lib = a.library ?? [];
  const grouped = !l.classic && [0, 1, 4, 9].includes(type);
  const list = opts
    .map((v, j) => ({ v, j }))
    .filter((x) =>
      grouped && !query.trim()
        ? x.j % 6 === l.choice % 6
        : x.v.toLowerCase().includes(query.trim().toLowerCase()),
    );
  const count = Math.ceil(list.length / 24),
    pg = Math.max(0, Math.min(page, count - 1)),
    n = p.size;
  useEffect(() => {
    search("");
    turn(Math.floor(l.choice / (grouped ? 144 : 24)));
    const row = stack.current?.children[i] as HTMLElement;
    if (row && stack.current) {
      const box = stack.current;
      if (
        row.offsetTop < box.scrollTop ||
        row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight
      )
        box.scrollTop = Math.max(0, row.offsetTop - 50);
    }
  }, [i, type, a.origin]);
  const replace = (j: number, d: Partial<Part>, key = "") =>
    write(
      { parts: parts.map((v, k) => (j === k ? { ...v, ...d } : v)) },
      key ? "part" + j + key : "",
    );
  const set = (d: Partial<Part>, key = "") => replace(i, d, key);
  function use(j: number, id: number) {
    const v = parts[j];
    select(j);
    replace(j, {
      ...variant(v, id),
      visible: true,
      flat: false,
      art:
        (v.type === 2 && id === 7) || (v.type === 3 && id === 5)
          ? v.art
          : data.parts[v.type].initial.art,
    });
    turn(
      Math.floor(id / (!v.classic && [0, 1, 4, 9].includes(v.type) ? 144 : 24)),
    );
    search("");
  }
  const add = (item: Part) => {
    write({ parts: [...parts, item] });
    select(parts.length);
  };
  const move = (j: number) => {
    const copy = parts.slice();
    copy.splice(j, 0, ...copy.splice(i, 1));
    write({ parts: copy });
    select(j);
  };
  const setRamp = (colors: number[]) => set({ colors });
  const blocked = l.locked;
  const val = (k: keyof Part, name: string, min?: number, max?: number) =>
    slider(name, l[k] as number, (x) => set({ [k]: x }, k), min, max);
  const swatches = (row: Part, j: number) => (
    <div className="advRamp">
      {row.colors.map((v, b) =>
        ink(
          data.types[row.type] + " color " + (b + 1),
          v,
          (x) => {
            select(j);
            replace(
              j,
              { colors: row.colors.map((c, r) => (r === b ? x : c)) },
              "ink" + b,
            );
          },
          row.locked,
        ),
      )}
    </div>
  );
  const attach = (art: Bitmap) =>
    set({
      art,
      flat: false,
      visible: true,
      choice: type === 2 ? 7 : type === 3 ? 5 : l.choice,
    });
  const hasArt = !!l.art?.pixels.length,
    canImport = [0, 1, 2, 3, 11].includes(type) && !l.classic;
  const single = a.single;
  const setSingle = (d: Partial<Design["single"]>) =>
    write({ single: { ...single, ...d } });
  const tone = (
    k: "hue" | "saturation" | "brightness" | "contrast" | "temperature",
    name: string,
  ) =>
    slider(
      name,
      (k === "brightness" ? -1 : 1) * l[k],
      (v) => set({ [k]: k === "brightness" ? -v : v }, k),
      k === "hue" ? -180 : -100,
      k === "hue" ? 180 : 100,
    );
  const palette = (r: number[]) => {
    if (all)
      write({ limit: Math.min(32, r.length) }, "", {
        studio: { ...s, palette: r },
      });
    else
      setRamp(
        Array.from(
          { length: 6 },
          (_, i) => r[Math.floor((i * (r.length - 1)) / 5)],
        ),
      );
  };
  return (
    <div className="adv">
      {colors ? (
        <>
          <div className="makerTabs">
            <button aria-pressed={!all} onClick={() => global(false)}>
              Selected layer
            </button>
            <button aria-pressed={all} onClick={() => global(true)}>
              Whole set
            </button>
          </div>
          {!all &&
            selectBox(
              "Layer to grade",
              parts.map((x, i) => i + 1 + " · " + data.types[x.type]),
              i,
              select,
            )}
        </>
      ) : (
        <>
          <div className="makerTitle">
            <h2>Layers</h2>
            <div className="line">
              <button onClick={() => tab("Color")}>Layer color</button>
              <button onClick={() => write({ parts: parts.map(roll) })}>
                Roll unlocked
              </button>
            </div>
          </div>
          {p.view === "platform" && (
            <div className="makerTabs">
              {[1, 5, 4, 3, 9].map((t, j) => {
                const idx = parts.findIndex((x) => x.type === t);
                return (
                  <button
                    key={t}
                    aria-pressed={idx === i}
                    onClick={() =>
                      idx < 0 ? add(data.parts[t].initial) : select(idx)
                    }
                    disabled={idx < 0 && parts.length >= 128}
                  >
                    {idx < 0 ? "+ " : ""}
                    {["Top", "Wall", "Edge", "Corners", "Details"][j]}
                  </button>
                );
              })}
            </div>
          )}
          <div className="advStack" ref={stack}>
            {parts.map((row, j) => {
              const label = data.types[row.type],
                names = options(row);
              return (
                <div
                  className="advPart"
                  key={j}
                  data-active={j === i}
                  onFocus={() => select(j)}
                >
                  <input
                    type="checkbox"
                    aria-label={"Toggle " + label}
                    checked={row.visible}
                    disabled={row.locked}
                    onChange={() => replace(j, { visible: !row.visible })}
                  />
                  <button
                    className="advName"
                    aria-pressed={i === j}
                    onClick={() => select(j)}
                  >
                    {label}
                  </button>
                  {names.length ? (
                    selectBox(
                      label + " material",
                      names,
                      row.choice,
                      (v) => use(j, v),
                      row.locked,
                    )
                  ) : (
                    <span>
                      {row.type === 11
                        ? row.art?.pixels.length
                          ? "Custom PNG"
                          : "Empty"
                        : "Shading"}
                    </span>
                  )}
                  {swatches(row, j)}
                  <button
                    aria-label={
                      (row.locked ? "Unlock " : "Lock ") + label + " material"
                    }
                    aria-pressed={row.locked}
                    onClick={() => replace(j, { locked: !row.locked })}
                  >
                    {row.locked ? "Unlock" : "Lock"}
                  </button>
                  <button
                    aria-label={"Roll " + label}
                    disabled={row.locked}
                    onClick={() => replace(j, roll(row))}
                  >
                    Roll
                  </button>
                </div>
              );
            })}
          </div>
          <div className="advLine">
            {selectBox("New layer type", data.types, kind, choose)}
            <button
              disabled={parts.length >= 128}
              onClick={() => add(data.parts[kind].initial)}
            >
              + Add
            </button>
            <button
              disabled={parts.length === 1 || blocked || l.classic}
              onClick={() => {
                write({ parts: parts.filter((_, j) => j !== i) });
                select(Math.max(0, i - 1));
              }}
            >
              Remove
            </button>
          </div>
          {opts.length > 0 && (
            <>
              <div className="makerTitle">
                <h2>{title} library</h2>
                <input
                  aria-label="Search library"
                  type="search"
                  placeholder="Find a material"
                  value={query}
                  onChange={(ev) => {
                    search(ev.target.value);
                    turn(0);
                  }}
                />
              </div>
              <div
                className={
                  "advChoices" +
                  (!l.classic && [0, 1, 4, 5, 9].includes(type)
                    ? " illustrated"
                    : "")
                }
              >
                {list.slice(pg * 24, pg * 24 + 24).map(({ v, j }) => (
                  <button
                    disabled={blocked}
                    aria-pressed={j === l.choice && !hasArt}
                    key={j}
                    aria-label={"Apply " + v}
                    title={v}
                    onClick={() => use(i, j)}
                  >
                    {!l.classic && [0, 1, 4, 5, 9].includes(type) ? (
                      <i
                        style={thumb(
                          type === 4
                            ? edges
                            : type === 5
                              ? walls
                              : type === 9
                                ? decor
                                : materials,
                          j,
                          opts.length,
                        )}
                      />
                    ) : (
                      v
                    )}
                  </button>
                ))}
              </div>
              {!list.length && (
                <p>
                  No matches.{" "}
                  <button onClick={() => search("")}>Clear filter</button>
                </p>
              )}
              <div className="advLine">
                {pages(pg, count, turn, "materials")}
                {selectBox(
                  "Selected variant",
                  opts,
                  l.choice,
                  (j) => use(i, j),
                  blocked,
                )}
              </div>
            </>
          )}
        </>
      )}
      {!all && blocked && (
        <p>
          {title} is locked.{" "}
          <button onClick={() => set({ locked: false })}>Unlock layer</button>
        </p>
      )}
      <fieldset disabled={!all && blocked}>
        {!all && (
          <>
            <div className="makerTitle">
              <h2>{title} color</h2>
              <button
                onClick={() =>
                  set({
                    hue: 0,
                    brightness: 0,
                    saturation: 0,
                    contrast: 0,
                    temperature: 0,
                  })
                }
              >
                Reset sliders
              </button>
            </div>
            {swatches(l, i)}
            <div className="advChips">
              {[
                0x292e46, 0x647280, 0xa5adbc, 0xfff9db, 0x9c5236, 0xec8044,
                0xffb444, 0xffdb53, 0xa3e04e, 0x62bb62, 0x249467, 0x46c5be,
                0x48c2ed, 0x485bb6, 0x8256be, 0xcc70ca, 0xea527e, 0xe93e47,
              ].map((v) => (
                <button
                  key={v}
                  title={"Build ramp from " + color(v)}
                  aria-label={"Build ramp from " + color(v)}
                  style={{ background: color(v) }}
                  onClick={() => setRamp(fromMid(v))}
                />
              ))}
            </div>
            {tone("hue", "Hue")}
            {tone("saturation", "Saturation")}
            {tone("brightness", "Darkness")}
            {colors && (
              <>
                {tone("contrast", "Layer contrast")}
                {tone("temperature", "Layer temperature")}
                <div className="advLine">
                  <button onClick={() => setRamp(fromMid(l.colors[3]))}>
                    Shade from midtone
                  </button>
                  <button
                    onClick={() =>
                      set({
                        colors: ramp(l, l.choice) ?? l.colors,
                        temperature: 0,
                        brightness: 0,
                        hue: 0,
                        saturation: 0,
                        contrast: 0,
                      })
                    }
                  >
                    Reset layer
                  </button>
                </div>
                {toggle("Lock colors on roll", l.lockColor, (lockColor) =>
                  set({ lockColor }),
                )}
              </>
            )}
          </>
        )}
        {colors ? (
          <>
            <div className="makerTitle">
              <h2>Palette library</h2>
              <div className="advLine">
                <label className="advFile">
                  Load JSON
                  <input
                    type="file"
                    accept=".json"
                    aria-label="Load palette JSON"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      try {
                        if (file.size > 65536) throw Error();
                        const c = JSON.parse(await file.text()).colors;
                        if (
                          !Array.isArray(c) ||
                          !c.length ||
                          c.length > 256 ||
                          c.some(
                            (x) =>
                              !Number.isInteger(x) || x < 0 || x > 0xffffff,
                          )
                        )
                          throw Error();
                        palette(c);
                      } catch {
                        report(
                          "Use a palette JSON containing 1 to 256 RGB colors.",
                        );
                      }
                    }}
                  />
                </label>
                <button
                  onClick={() =>
                    saveJSON(
                      "savePalette",
                      {
                        colors: all && s.palette.length ? s.palette : l.colors,
                      },
                      report,
                    )
                  }
                >
                  Save JSON
                </button>
              </div>
            </div>
            <select
              aria-label="Palette library"
              value=""
              onChange={(e) =>
                palette(catalog.colors[+e.target.value][1] as number[])
              }
            >
              <option disabled value="">
                Apply a palette…
              </option>
              {catalog.colors.map(([name], j) => (
                <option key={j} value={j}>
                  {name}
                </option>
              ))}
            </select>
            {upload("Sample palette from PNG", report, (b) => {
              const counts = new Map<number, number>();
              for (const c of b.pixels)
                if (c >= 0) counts.set(c, (counts.get(c) ?? 0) + 1);
              palette(
                Array.from(counts.keys())
                  .sort((x, y) => counts.get(y)! - counts.get(x)!)
                  .slice(0, all ? 32 : 6)
                  .sort((x, y) => luma(x) - luma(y)),
              );
            })}
            <div className="makerTitle">
              <h2>Whole set</h2>
            </div>
            {slider(
              "Temperature",
              a.temperature,
              (v) => write({ temperature: v }, "temperature"),
              -100,
            )}
            {slider("Global darkness", a.darkness, (v) =>
              write({ darkness: v }, "darkness"),
            )}
            {slider(
              "Max colors",
              a.limit,
              (v) => write({ limit: v }, "limit"),
              0,
              32,
            )}
            <p>
              At zero, output uses all colors. A limit uses your palette or the
              visible layer colors.
            </p>
            <button
              onClick={() =>
                write({ temperature: 0, darkness: 0, limit: 0 }, "", {
                  hue: 0,
                  brightness: 0,
                  contrast: 0,
                  saturation: 0,
                  studio: { ...s, palette: [] },
                })
              }
            >
              Reset whole set grade
            </button>
          </>
        ) : (
          <>
            <div className="makerTitle">
              <h2>Edit / {title}</h2>
            </div>
            {!l.classic && (
              <div className="makerTabs">
                <button
                  disabled={!i || parts[i - 1].classic || parts[i - 1].locked}
                  onClick={() => move(i - 1)}
                >
                  Earlier
                </button>
                <button
                  disabled={i === parts.length - 1 || parts[i + 1].locked}
                  onClick={() => move(i + 1)}
                >
                  Later
                </button>
                <button
                  disabled={parts.length >= 128}
                  onClick={() => add({ ...l })}
                >
                  Duplicate
                </button>
              </div>
            )}
            <p>
              {l.classic
                ? "Classic layers keep their original order. Add more layers above them."
                : help[type]}
            </p>
            {!l.classic && (
              <>
                {[0, 1].includes(type) &&
                  toggle("Flat color", l.flat, (flat) => set({ flat }))}
                {type !== 3 && (
                  <>
                    <label>
                      Layer seed
                      <input
                        type="number"
                        min={0}
                        max={2147483647}
                        value={l.seed}
                        onChange={(ev) =>
                          set(
                            {
                              seed: Math.max(
                                0,
                                Math.min(
                                  2147483647,
                                  Math.trunc(+ev.target.value),
                                ),
                              ),
                            },
                            "seed",
                          )
                        }
                      />
                    </label>
                    {val("opacity", "Opacity")}
                    {selectBox("Blend mode", data.blends, l.blend, (blend) =>
                      set({ blend }),
                    )}
                  </>
                )}
                {(type === 3 || type === 11 || hasArt) &&
                  val("tint", "Ramp tint")}
                {type === 9 &&
                  selectBox("Placement", data.zones, l.placement, (placement) =>
                    set({ placement }),
                  )}
                {type === 8 &&
                  toggle("Internal lines", l.internalLines, (internalLines) =>
                    set({ internalLines }),
                  )}
                {(type === 9 || hasArt) &&
                  toggle("Flip pixels", l.flip, (flip) => set({ flip }))}
              </>
            )}
            {controls(l, n).map(([k, t, min, max]) => val(k, t, min, max))}
            {type === 2 && l.choice === 0 && (
              <p>
                Choose Speckle for density control. Stone and brick sizes snap
                to tile divisors while Seamless is enabled.
              </p>
            )}
            {type === 3 && l.choice === 0 && (
              <p>Choose a patterned corner to see blend width.</p>
            )}
            {canImport && (
              <>
                {upload("Import square PNG", report, attach)}
                {hasArt && (
                  <div className="advLine">
                    <button
                      disabled={lib.length >= 1024}
                      onClick={() => {
                        write({ library: [...lib, l.art] });
                        pick(lib.length);
                      }}
                    >
                      Save component
                    </button>
                    <button
                      onClick={() =>
                        set({
                          art: data.parts[type].initial.art,
                          choice: type === 2 || type === 3 ? 0 : l.choice,
                        })
                      }
                    >
                      Remove PNG
                    </button>
                  </div>
                )}
                {!!lib.length && (
                  <div className="advLine">
                    {selectBox(
                      "Saved components",
                      lib.map((x) => x.name),
                      Math.min(saved, lib.length - 1),
                      pick,
                    )}
                    <button
                      onClick={() =>
                        attach(lib[Math.min(saved, lib.length - 1)])
                      }
                    >
                      Use
                    </button>
                    <button
                      onClick={() =>
                        write({
                          library: lib.filter(
                            (_, j) => j !== Math.min(saved, lib.length - 1),
                          ),
                        })
                      }
                    >
                      Forget
                    </button>
                  </div>
                )}
                {type === 1 && hasArt && single && (
                  <>
                    {toggle(
                      "Generate edges from tile",
                      single.enabled,
                      (enabled) => setSingle({ enabled }),
                    )}
                    {single.enabled && (
                      <>
                        {selectBox(
                          "Edge profile",
                          [
                            "Soft",
                            "Cut stone",
                            "Tufted",
                            "Foam",
                            "Ink",
                            "Unshaded",
                          ],
                          single.style,
                          (style) => setSingle({ style }),
                        )}
                        {(
                          [
                            "outer",
                            "inner",
                            "inset",
                            "thickness",
                            "angle",
                            "relief",
                            "fringe",
                          ] as const
                        ).map((k, j) =>
                          slider(
                            [
                              "Outer",
                              "Inner",
                              "Inset",
                              "Line width",
                              "Light angle",
                              "Relief",
                              "Fringe",
                            ][j],
                            single[k],
                            (x) => setSingle({ [k]: x }),
                            0,
                            j < 4 ? 32 : j === 4 ? 359 : 100,
                          ),
                        )}
                        {toggle(
                          "Keep exact colors",
                          single.exactColors,
                          (exactColors) => setSingle({ exactColors }),
                        )}
                        {toggle(
                          "Custom light and shade",
                          single.customColors,
                          (customColors) => setSingle({ customColors }),
                        )}
                        {single.customColors && (
                          <div className="advLine">
                            {ink("Shadow ink", single.dark, (dark) =>
                              setSingle({ dark }),
                            )}
                            {ink("Highlight ink", single.bright, (bright) =>
                              setSingle({ bright }),
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}
              </>
            )}
            {!l.classic && type !== 3 && (
              <details>
                <summary>Layer mask and motion</summary>
                {upload("Use PNG alpha as mask", report, (mask) =>
                  set({ mask }),
                )}
                {!!l.mask?.pixels.length && (
                  <button
                    onClick={() => set({ mask: data.parts[type].initial.mask })}
                  >
                    Clear mask
                  </button>
                )}
                {val("cycles", "Cycles", 0, 8)}
                {[9, 11].includes(type) && (
                  <>
                    {val("travelX", "Travel X", -n, n)}
                    {val("travelY", "Travel Y", -n, n)}
                  </>
                )}
              </details>
            )}
            <details>
              <summary>Protect settings on roll</summary>
              <p>
                Keep individual values when rolling this layer or the full set.
              </p>
              <div className="twins">
                {protectedKeys.map((key, j) =>
                  toggle(
                    "Keep " + key,
                    !!(l.protectedSettings & (1 << j)),
                    () =>
                      set({
                        protectedSettings: l.protectedSettings ^ (1 << j),
                      }),
                  ),
                )}
              </div>
              <button onClick={() => set({ protectedSettings: 0 })}>
                Clear protected settings
              </button>
            </details>
            <button onClick={() => tab("Color")}>Edit layer colors</button>
          </>
        )}
      </fieldset>
    </div>
  );
}
function fromMid(v: number) {
  return [0.81, 0.54, 0.26, 0, 0.36, 0.74].map((t, j) =>
    [16, 8, 0].reduce(
      (a, b) =>
        a +
        (Math.round(
          ((v >> b) & 255) * (1 - t) +
            (([0x100c28, 0x1d1736, 0x172739, 0, 0xfff19c, 0xffffe5][j] >> b) &
              255) *
              t,
        ) <<
          b),
      0,
    ),
  );
}
function luma(c: number) {
  return (c >> 16) * 3 + ((c >> 8) & 255) * 6 + (c & 255);
}
async function saveJSON(op: string, args: object, report: Tools["report"]) {
  try {
    const file = await api<string | null>(op, args);
    if (file) report("Saved " + file);
  } catch (e) {
    report(String(e));
  }
}
export function AdvancedOptions(props: Tools & { section: string }) {
  const { a, write } = model(props);
  const { section, p } = props,
    r = a.relief,
    t = a.tools;
  const relief = (patch: Partial<Design["relief"]>, key = "") =>
    write({ relief: { ...r, ...patch } }, key);
  const edit = (patch: Partial<Design["tools"]>, key = "") =>
    write({ tools: { ...t, ...patch } }, key);
  if (section === "Motion")
    return (
      <div className="adv">
        <div className="makerTitle">
          <h2>Animation effect</h2>
        </div>
        {a.parts[0].classic &&
          toggle("Classic only", a.originalMotion, (v) =>
            write({ originalMotion: v }),
          )}
        {p.frames === 1 && (
          <button onClick={() => props.change({ frames: 4 })}>
            Enable four frames
          </button>
        )}
        <fieldset disabled={a.originalMotion && a.parts[0].classic}>
          {selectBox("Animation effect", data.effects, a.effect, (v) =>
            write({ effect: v }),
          )}
          {slider(
            "Flow angle",
            a.direction,
            (v) => write({ direction: v }, "angle"),
            0,
            359,
          )}
          {slider(
            "Amplitude",
            a.amplitude,
            (v) => write({ amplitude: v }, "amplitude"),
            1,
            8,
          )}
          <p>
            {p.frames === 4 && a.effect >= 39
              ? "For distinct slow and fast pulses, try seven frames. "
              : ""}
            Effects follow the material and the painted area. Inspect the whole
            sheet for water, edge and surface motion.
          </p>
        </fieldset>
      </div>
    );
  if (section === "Build")
    return (
      <div className="adv">
        <label>
          Pixels per unit
          <input
            type="number"
            min={0}
            max={4096}
            value={a.ppu}
            onChange={(ev) =>
              write(
                {
                  ppu: Math.max(
                    0,
                    Math.min(4096, Math.trunc(+ev.target.value)),
                  ),
                },
                "ppu",
              )
            }
          />
        </label>
        <button
          onClick={() => saveJSON("shareDesign", { project: p }, props.report)}
        >
          Share editable Unity JSON
        </button>
        <p>Zero uses the tile size ({p.size} px) for one Unity unit.</p>
      </div>
    );
  if (section === "Style")
    return (
      <div className="adv">
        <div className="makerTitle">
          <h2>Material mix</h2>
        </div>
        {selectBox("Secondary surface", data.parts[1].options, t.second, (v) =>
          edit({ second: v, mix: t.mix || 35 }),
        )}
        {slider("Mix", t.mix, (v) => edit({ mix: v }, "secondary"))}
        {slider("Detail", t.detail, (v) => edit({ detail: v }, "detail"))}
        {toggle("Wind gusts on decorations", t.gust, (v) => edit({ gust: v }))}
        {slider(
          "Outer outline",
          t.outline,
          (v) => edit({ outline: v }, "borderInk"),
          0,
          4,
        )}
        {t.outline > 0 &&
          ink("Outline ink", t.ink, (v) => edit({ ink: v }, "outlineInk"))}
      </div>
    );
  return (
    <div className="adv">
      <div className="makerTitle">
        <h2>Terrain</h2>
        <button onClick={() => props.change({ seed: rnd(10000000) })}>
          New seed
        </button>
      </div>
      <div className="twins">
        {toggle("Seamless", a.seamless, (v) => write({ seamless: v }))}
        {toggle("Vary interiors", a.randomFill, (v) =>
          write({ randomFill: v }),
        )}
      </div>
      {slider(
        "Elevation",
        a.elevation,
        (v) => write({ elevation: v }, "elevation"),
        0,
        p.size / 4,
      )}
      {r && toggle("Terrain relief", r.enabled, (v) => relief({ enabled: v }))}
      {r?.enabled && (
        <>
          {p.view === "platform" &&
            toggle("Sloped platforms", r.ramps, (v) => relief({ ramps: v }))}
          {(
            [
              "turf",
              "snow",
              "weathering",
              "light",
              "azimuth",
              "depth",
              "blend",
            ] as const
          ).map((k, j) =>
            slider(
              [
                "Turf",
                "Snow cap",
                "Weathering",
                "Sunlight",
                "Azimuth",
                "Cliff depth",
                "Biome blend",
              ][j],
              r[k],
              (x) => relief({ [k]: x }, "relief" + k),
              0,
              k === "azimuth" ? 359 : k === "depth" ? p.size : 100,
            ),
          )}
          {selectBox("Neighbor biome", data.biomes, r.biome, (biome) =>
            relief({ biome }),
          )}
        </>
      )}
    </div>
  );
}
