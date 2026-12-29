import React, { useEffect, useRef, useState } from "react";
import { api, color, type Project } from "./model";
import { type Tools, type Sheet, times, pixels, usePref } from "./studio";
import { Motion, Recipes, Grades, Simulation } from "./craft";
import { Reference, Lighting, Variations, Exchange, Packs } from "./resources";
import features from "./features.json";
import "./work.css";
export type Grade = {
  visible: boolean;
  hue: number;
  light: number;
  contrast: number;
  saturation: number;
  warmth: number;
};
export type Point = [number, number];
export type Work = {
  advanced: import("./advanced").Design | null;
  values: Record<string, number>;
  meta: Record<string, string>;
  stamp?: number[];
  mask: number[];
  keys: Record<number, number[]>;
  sequence: number[][];
  links: number[][];
  grades: Grade[];
  polygon: Point[];
  terrain: Record<string, number>;
  bookmarks: Record<string, Point>;
};
export type Props = Tools & { v: Sheet };
export const groups: Record<string, string[]> = {
  Terrain: ["World", "Canvas", "Buildings", "Recipes"],
  Artwork: ["Reference", "Grades", "Lighting", "Batch variations"],
  "In motion": ["Motion", "Simulation"],
  Deliver: ["Pack builder", "Exchange", "Unity transfer", "Live sync"],
};
export const pages = Object.values(groups).flat();
export function useTool({ p, change, report }: Tools) {
  const s = p.studio,
    w = s.work,
    e = w.values;
  const write = (d: Partial<Work>, key = "", delta: Partial<Project> = {}) =>
    change({ ...delta, studio: { ...s, work: { ...w, ...d } } }, key);
  const fx = (a: Record<string, number>, key = "") =>
    write({ values: { ...e, ...a } }, key);
  const range = (
    key: string,
    label: string,
    min: number,
    max: number,
    def: number,
  ) => (
    <Range
      key={key}
      {...{ min, max, label }}
      value={e[key] ?? def}
      set={(x) => fx({ [key]: x }, key)}
    />
  );
  const toggle = (key: string, label: string) => (
    <label className="toggle">
      <input
        type="checkbox"
        checked={!!e[key]}
        onChange={(ev) => fx({ [key]: +ev.target.checked })}
      />
      {label}
    </label>
  );
  const ink = (key: string, label: string, def: number) => (
    <label className="bar">
      {label}
      <input
        type="color"
        value={color(e[key] ?? def)}
        onChange={(ev) =>
          fx({ [key]: parseInt(ev.target.value.slice(1), 16) }, key)
        }
      />
    </label>
  );
  const select = (key: string, label: string, options: string[]) => (
    <label>
      {label}
      <select
        value={e[key] ?? 0}
        onChange={(ev) => fx({ [key]: +ev.target.value })}
      >
        {options.map((item, i) => (
          <option value={i} key={item}>
            {item}
          </option>
        ))}
      </select>
    </label>
  );
  const [busy, wait] = useState(false);
  const deliver = (kind: string, title: string) => (
    <button
      disabled={busy}
      className="primary full"
      onClick={async () => {
        try {
          wait(true);
          const path = await api("deliver", { project: p, kind });
          if (path) report("Saved to " + path);
        } catch (err) {
          report(String(err));
        } finally {
          wait(false);
        }
      }}
    >
      {busy ? "Preparing files…" : title}
    </button>
  );
  return { s, w, e, write, fx, range, toggle, ink, select, deliver };
}
export function Range({
  label,
  value,
  min,
  max,
  set,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  set: (v: number) => void;
}) {
  return (
    <label className="range">
      <span className="bar">
        {label}
        <output>{value}</output>
      </span>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(ev) => set(+ev.target.value)}
      />
    </label>
  );
}
export function useRender<T>({ p, report }: Tools, op: string) {
  const [result, render] = useState<T>();
  useEffect(() => {
    let skip = false;
    const timer = setTimeout(
      () =>
        api<T>(op, { project: p })
          .then((v) => {
            if (!skip) render(v);
          })
          .catch((err) => {
            if (!skip) report(String(err));
          }),
      85,
    );
    return () => {
      skip = true;
      clearTimeout(timer);
    };
  }, [p, op, report]);
  return result;
}
export const image = (data: string) => "data:image/png;base64," + data;
export function Panel({
  title,
  children,
  tools,
}: {
  title: string;
  children: React.ReactNode;
  tools: React.ReactNode;
}) {
  return (
    <div className="bench">
      <div className="benchArt">{children}</div>
      <div className="benchTools">
        <h2>{title}</h2>
        {tools}
      </div>
    </div>
  );
}
type Region = {
  image: string;
  map: {
    size: number;
    origin: Point;
    cells: number[];
    counts: number[];
    legend: string[];
  };
};
function World(props: Props & { edit?: boolean }) {
  const { p, report, change, go, edit } = props,
    { w, fx, write, e, select, toggle, range, deliver } = useTool(props);
  const result = useRender<Region>(props, "region"),
    map = result?.map;
  const [brush, tool] = useState(-2),
    [radius, size] = useState(0),
    [name, title] = useState(""),
    [pos, point] = useState<Point>([0, 0]),
    [cursor, move] = useState<Point>([0, 0]);
  const x = e.cx ?? 0,
    y = e.cy ?? 0,
    n = e.span ?? 32;
  const clamp = (k: number) =>
    Math.min(16000000, Math.max(-16000000, Math.trunc(k) || 0));
  const jump = (a: number, b: number) => fx({ cx: clamp(a), cy: clamp(b) });
  const gesture = useRef({
    a: 0,
    b: 0,
    cx: 0,
    cy: 0,
    id: "",
    last: "",
    cells: { ...w.terrain },
  });
  const paint = (u: number, v: number) => {
    const g = gesture.current;
    if (!map || g.last === u + "," + v) return;
    g.last = u + "," + v;
    const a = { ...g.cells };
    for (let i = -radius; i <= radius; i++)
      for (let j = -radius; j <= radius; j++) {
        if (i * i + j * j > radius * radius) continue;
        const id = [u + i, v + j].join(",");
        if (brush < 0) delete a[id];
        else a[id] = brush;
      }
    if (Object.keys(a).length > 100000) {
      report("This project holds up to 100,000 manually painted cells.");
      return;
    }
    g.cells = a;
    write({ terrain: a }, g.id);
  };
  const drag = (ev: React.PointerEvent<HTMLDivElement>) => {
    const rect = ev.currentTarget.getBoundingClientRect(),
      g = gesture.current;
    const cell = rect.width / n;
    const u = Math.floor((ev.clientX - rect.left) / cell),
      v = Math.floor((ev.clientY - rect.top) / cell);
    move([Math.max(0, Math.min(n - 1, u)), Math.max(0, Math.min(n - 1, v))]);
    if (!ev.currentTarget.hasPointerCapture(ev.pointerId)) return;
    if (brush === -2)
      fx(
        {
          cx: clamp(g.cx - Math.round((ev.clientX - g.a) / cell)),
          cy: clamp(g.cy - Math.round((ev.clientY - g.b) / cell)),
        },
        g.id,
      );
    else if (map && u >= 0 && v >= 0 && u < n && v < n)
      paint(map.origin[0] + u, map.origin[1] + v);
  };
  return (
    <Panel
      title={edit ? "Paint the world" : "Landscape"}
      tools={
        <>
          {edit ? (
            <>
              <label>
                Tool
                <select value={brush} onChange={(ev) => tool(+ev.target.value)}>
                  <option value={-2}>Pan</option>
                  <option value={-1}>Restore generated</option>
                  {map?.legend.map((v, i) => (
                    <option key={i} value={i}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <Range
                label="Brush radius"
                value={radius}
                min={0}
                max={5}
                set={size}
              />
              <p>
                Drag to pan or paint. Arrow keys move the cursor. Space paints
                the focused cell.
              </p>
              <h3>Jump to coordinates</h3>
              <div className="options">
                {["X", "Y"].map((label, i) => (
                  <label key={label}>
                    {label}
                    <input
                      type="number"
                      value={pos[i]}
                      onChange={(ev) =>
                        point(
                          i === 0
                            ? [+ev.target.value, pos[1]]
                            : [pos[0], +ev.target.value],
                        )
                      }
                    />
                  </label>
                ))}
              </div>
              <button onClick={() => jump(...pos)}>Go to coordinates</button>
              <label>
                Bookmark name
                <input
                  type="text"
                  maxLength={24}
                  value={name}
                  onChange={(ev) => title(ev.target.value)}
                />
              </label>
              <button
                disabled={!name.trim() || Object.keys(w.bookmarks).length >= 64}
                onClick={() => {
                  write({
                    bookmarks: { ...w.bookmarks, [name.trim()]: [x, y] },
                  });
                  title("");
                }}
              >
                Bookmark location
              </button>
              {Object.entries(w.bookmarks).map(([key, pt]) => (
                <div className="chips" key={key}>
                  <button onClick={() => jump(...pt)}>{key}</button>
                  <button
                    aria-label={"Remove " + key}
                    onClick={() => {
                      const marks = { ...w.bookmarks };
                      delete marks[key];
                      write({ bookmarks: marks });
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </>
          ) : (
            <>
              {range("worldSeed", "World seed", 0, 9999, 1634)}
              {select("biome", "Biome", [
                "Mixed regions",
                "Desert",
                "Woodland",
                "Tundra",
              ])}
              {range("continent", "Region size", 4, 64, 14)}
              {toggle("island", "Island falloff at origin")}
              {range("sea", "Sea level", 0, 100, 39)}
              {range("summit", "Mountain threshold", 0, 100, 74)}
              {range("river", "River width", 0, 15, 3)}
              {toggle("roads", "Connect settlements")}
              {!!e.roads && (
                <>
                  {range("roadGap", "Road spacing", 8, 64, 24)}
                  {range("towns", "Village chance", 0, 100, 80)}
                </>
              )}
              <button className="full" onClick={() => go("Canvas")}>
                Paint and explore
              </button>
            </>
          )}
          <p>
            Export preserves every terrain type. The main map uses land and
            water only.
          </p>
          <button
            disabled={!map}
            className="full"
            onClick={() => {
              if (map) {
                change({
                  w: map.size,
                  h: map.size,
                  cells: map.cells.map((k) => ![0, 1, 7].includes(k)),
                });
                go("Basics");
                report("Region copied into the main map. Undo to restore.");
              }
            }}
          >
            Use as main map
          </button>
          {deliver("world", "Export region")}
        </>
      }
    >
      <div className="bar">
        <b>
          Center {x}, {y}
        </b>
        <div className="chips">
          <button
            aria-label="Zoom out"
            disabled={n >= 96}
            onClick={() => fx({ span: Math.min(96, n + 8) })}
          >
            −
          </button>
          <output>
            {n} × {n}
          </output>
          <button
            aria-label="Zoom in"
            disabled={n <= 8}
            onClick={() => fx({ span: Math.max(8, n - 8) })}
          >
            +
          </button>
          <button onClick={() => jump(0, 0)}>Origin</button>
        </div>
      </div>
      {result && map ? (
        <>
          <div
            className="worldMap"
            role="group"
            tabIndex={0}
            aria-label="Region canvas"
            onPointerDown={(ev) => {
              ev.currentTarget.setPointerCapture(ev.pointerId);
              gesture.current = {
                a: ev.clientX,
                b: ev.clientY,
                cx: x,
                cy: y,
                id: "world" + ev.timeStamp,
                last: "",
                cells: w.terrain,
              };
              drag(ev);
            }}
            onPointerMove={drag}
            onKeyDown={(ev) => {
              const dirs: Record<string, Point> = {
                ArrowRight: [1, 0],
                ArrowLeft: [-1, 0],
                ArrowUp: [0, -1],
                ArrowDown: [0, 1],
              };
              if (dirs[ev.key]) {
                ev.preventDefault();
                const [u, v] = dirs[ev.key];
                if (brush === -2) jump(x + u, y + v);
                else
                  move([
                    Math.max(0, Math.min(n - 1, cursor[0] + u)),
                    Math.max(0, Math.min(n - 1, cursor[1] + v)),
                  ]);
              }
              if (ev.key === " " && brush !== -2) {
                ev.preventDefault();
                gesture.current.cells = w.terrain;
                gesture.current.id = "key" + ev.timeStamp;
                gesture.current.last = "";
                paint(map.origin[0] + cursor[0], map.origin[1] + cursor[1]);
              }
            }}
          >
            <img
              draggable={false}
              src={image(result.image)}
              alt="Generated terrain region"
            />
            <i
              style={{
                left: (cursor[0] * 100) / map.size + "%",
                top: (cursor[1] * 100) / map.size + "%",
                width: 100 / map.size + "%",
                height: 100 / map.size + "%",
              }}
            />
          </div>
          <p>
            {cursor[0] + map.origin[0]}, {cursor[1] + map.origin[1]} ·{" "}
            {map.legend[map.cells[cursor[1] * map.size + cursor[0]]]} ·{" "}
            {Object.keys(w.terrain).length} painted cells
          </p>
          <div className="legend">
            {map.legend.map((l, j) => (
              <span key={l}>
                <i
                  style={{
                    background: [
                      "#245286",
                      "#46a9bc",
                      "#dab267",
                      "#79b05b",
                      "#37674c",
                      "#81828c",
                      "#dfeff6",
                      "#428fa9",
                      "#c38148",
                      "#ac5038",
                    ][j],
                  }}
                />
                {l} {map.counts[j]}
              </span>
            ))}
          </div>
        </>
      ) : (
        <p>Generating region…</p>
      )}
    </Panel>
  );
}
function Buildings(props: Props) {
  const img = useRender<string>(props, "building"),
    { range, ink, select, e, deliver } = useTool(props);
  return (
    <Panel
      title="Facade"
      tools={
        <>
          {range("houseSeed", "Building seed", 0, 999, 42)}
          {range("houseWidth", "Width in tiles", 3, 16, 7)}
          {range("floors", "Floors", 1, 12, 3)}
          {select("roof", "Roof", ["Gable", "Flat", "Sloped", "Hipped"])}
          {ink("roofInk", "Roof color", 0x984451)}
          {select("facade", "Material", [
            "Brick",
            "Planks",
            "Panels",
            "Timber",
          ])}
          {ink("wallInk", "Wall color", 0xd19966)}
          {range("windowGap", "Window spacing", 1, 4, 1)}
          {range("lit", "Lit windows", 0, 100, 65)}
          {range("door", "Door position", 0, 100, 50)}
          {deliver("building", "Export transparent PNG")}
        </>
      }
    >
      <div className="artboard">
        {img && <img src={image(img)} alt="Generated building" />}
      </div>
      <p>
        {(e.houseWidth ?? 7) * props.p.size} ×{" "}
        {((e.floors ?? 3) + 2) * props.p.size} pixels · {props.p.size}px grid
      </p>
    </Panel>
  );
}
function Transfer(props: Props) {
  const { deliver } = useTool(props);
  return (
    <>
      <h3>Send a design to Tilekin for Unity</h3>
      <p>
        In Unity, use Load design with one of these JSON files. This creates
        files in a folder you choose. It leaves your Unity installation alone.
      </p>
      <div className="options">
        <div>
          <h3>Editable</h3>
          <p>
            Includes translated layers, palette, grades, animation data and
            collision settings. The Unity renderer can interpret effects
            differently.
          </p>
        </div>
        <div>
          <h3>Pixel copy</h3>
          <p>
            Freezes the rendered tiles across all frames. Unlock a tile in Unity
            to resume procedural edits. Partial transparency becomes a cutout.
          </p>
        </div>
      </div>
      <p>
        Unity uses a 12 × 9 sample map. Larger or smaller maps are resampled.
        The included Source.tilekin keeps the full desktop project, including
        private notes. Keep it private.
      </p>
      {deliver("unity", "Create transfer folder")}
    </>
  );
}
export function Workspace({ page, ...props }: Props & { page: string }) {
  if (page === "World" || page === "Canvas")
    return <World {...props} edit={page === "Canvas"} />;
  const C: React.ComponentType<Props> = (
    {
      Buildings,
      Motion,
      Recipes,
      Grades,
      Simulation,
      Reference,
      Lighting,
      "Batch variations": Variations,
      Exchange,
      "Pack builder": Packs,
      "Unity transfer": Transfer,
    } as Record<string, React.ComponentType<Props>>
  )[page];
  return C ? <C {...props} /> : null;
}
export function Navigator({ go, page }: { go: Tools["go"]; page: string }) {
  const list = (features as Record<string, string[]>)[
    page === "Batch variations" ? "Variations" : page
  ];
  return (
    <div className="labNav">
      {Object.entries(groups).map(([title, items]) => (
        <div key={title}>
          <h3>{title}</h3>
          {items.map((k) => (
            <button key={k} aria-pressed={page === k} onClick={() => go(k)}>
              {k}
            </button>
          ))}
        </div>
      ))}
      {list && (
        <details>
          <summary>What you can do here</summary>
          <ul>
            {list.map((v) => (
              <li key={v}>{v}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
