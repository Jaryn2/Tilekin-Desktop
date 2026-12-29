import React, { useEffect, useState, useRef } from "react";
import { api, type Project, type Preview, color } from "./model";
import { type Tools, type Sheet, times, pixels } from "./studio";
import { useTool } from "./work";
import "./scenes.css";

function hash(x: number, y: number, seed: number) {
  let h =
    Math.imul(x, 0x9e3779b1) ^
    Math.imul(y, 0x85ebca77) ^
    Math.imul(seed, 0xc2b2ae3d);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) & 0x7fffffff;
}
export function scenery(p: Project) {
  const w = p.studio.work,
    e = w.values,
    fx = p.studio.effects,
    n = p.size;
  const stamp = document.createElement("canvas");
  stamp.width = stamp.height = n;
  if (w.stamp?.length) {
    const c = stamp.getContext("2d")!;
    w.stamp.forEach((v, i) => {
      if (v >= 0) {
        c.fillStyle = color(v);
        c.fillRect(i % n, Math.floor(i / n), 1, 1);
      }
    });
  }
  const patch = Math.max(1, fx.patch || 1),
    step = (e.propSize ?? 2) + (e.spacing ?? 2);
  return (
    g: CanvasRenderingContext2D,
    i: number,
    x: number,
    y: number,
    size: number,
    time: number,
    contact = false,
    live = false,
  ) => {
    const a = i % p.w,
      b = p.h - 1 - Math.floor(i / p.w);
    const seed = hash(
      Math.floor(a / patch),
      Math.floor(b / patch),
      p.seed ^ 173,
    );
    const shift = (bits: number, v: number) =>
      ((((seed >>> bits) & 255) - 128) * v) / 128;
    const wash = (c: string, strength: number) => {
      if (strength <= 0) return;
      g.fillStyle = c;
      g.globalAlpha = Math.min(strength, 1);
      g.fillRect(x, y, size, size);
    };
    g.save();
    if (p.view === "iso" && !live) {
      g.beginPath();
      g.moveTo(x + size / 2, y);
      g.lineTo(x + size, y + size / 2);
      g.lineTo(x + size / 2, y + size);
      g.lineTo(x, y + size / 2);
      g.closePath();
      g.clip();
    }
    if (e.patchHue || e.patchSat || e.patchLight) {
      g.globalCompositeOperation = "source-atop";
      const h = shift(0, e.patchHue || 0),
        s = shift(8, e.patchSat || 0),
        v = shift(16, e.patchLight || 0);
      wash("hsl(" + h + " 95% 50%)", Math.abs(h) / 360);
      wash(s < 0 ? "#808080" : "#ffd86f", Math.abs(s) / 220);
      wash(v < 0 ? "#000" : "#fff", Math.abs(v) / 100);
    }
    if (live) {
      if (
        e.spreadGrowth &&
        hash(a, b, p.seed) % 100 < time * 2 - Math.hypot(a, b)
      )
        wash(fx.corruption ? "#56259a" : "#65c446", 0.44);
      if (e.buildup) wash("#e4f7ff", time * e.buildup * 0.01);
    }
    g.restore();
    if (
      w.stamp?.length &&
      (!e.propTop || !p.cells[i - p.w]) &&
      a % step === 0 &&
      b % step === 0 &&
      hash(a, b, p.seed ^ 879) % 100 < (e.chance ?? 20)
    ) {
      const scale = (e.propSize ?? 2) * size;
      g.save();
      g.translate(x + size / 2, y + size / 2);
      if (e.propFlip && hash(a, b, p.seed ^ 879) % 2 === 1) g.scale(-1, 1);
      if (live)
        g.rotate(
          Math.sin(time * (e.windSpeed ?? 100) * 0.01 + a * 0.48) *
            (fx.wind || 0) *
            0.001 +
            (contact && fx.bend ? 0.35 : 0),
        );
      g.drawImage(stamp, -scale / 2, -scale, scale, scale);
      g.restore();
    }
  };
}

async function grid(file: File, n: number, mode: string, slots: number[]) {
  if (file.size > 64000000) throw Error("Choose a PNG under 64 MB.");
  const img = await createImageBitmap(file);
  try {
    const cols = img.width / n,
      rows = img.height / n;
    if (
      !Number.isInteger(rows) ||
      !Number.isInteger(cols) ||
      cols * rows > 2560
    )
      throw Error("Use a PNG without padding and match the current tile size.");
    if (
      mode === "sheet" &&
      (![8, 20].includes(cols) || rows % 8 !== 0 || rows > 128)
    )
      throw Error(
        "Choose an 8-column Compact or 20-column Hollow sheet with 8 rows per frame.",
      );
    if (mode === "library" && cols * rows > 1024)
      throw Error("Choose up to 1,024 tiles.");
    const c = document.createElement("canvas");
    c.width = c.height = n;
    const g = c.getContext("2d", { willReadFrequently: true })!;
    const out: number[][] = [];
    for (let j = 0; j < cols * rows; j++) {
      const k = mode === "sheet" && cols === 20 ? slots[j % 160] : j;
      if (k < 0) continue;
      const pos =
        cols === 20 && mode === "sheet" ? k + 64 * Math.floor(j / 160) : k;
      if (out[pos]) continue;
      g.clearRect(0, 0, n, n);
      g.drawImage(
        img,
        (j % cols) * n,
        Math.floor(j / cols) * n,
        n,
        n,
        0,
        0,
        n,
        n,
      );
      const a = g.getImageData(0, 0, n, n).data;
      out[pos] = times(n * n).map((i) =>
        a[i * 4 + 3] < 128
          ? -1
          : (a[i * 4] << 16) + (a[i * 4 + 1] << 8) + a[i * 4 + 2],
      );
    }
    if (
      mode === "sheet" &&
      (out.length !== rows * 8 || Array.from(out).some((x) => !x))
    )
      throw Error("This sheet is missing cells.");
    return out;
  } finally {
    img.close();
  }
}

export function SheetTools({
  v,
  p,
  report,
  change,
  k,
  f,
  frame,
}: Tools & { v: Sheet; k: number; f: number; frame: (n: number) => void }) {
  const s = p.studio,
    w = s.work,
    a = w.advanced,
    active = useRef(p);
  active.current = p;
  const [busy, working] = useState(false);
  const read = async (file: File, mode: string) => {
    working(true);
    try {
      const cells = await grid(file, p.size, mode, v.data.hollow);
      if (active.current !== p)
        throw Error(
          "The design changed while importing. Choose the file again.",
        );
      if (mode === "sheet") {
        const edits = Object.fromEntries(cells.map((c, j) => [j, c]));
        change({
          frames: cells.length / 64,
          studio: {
            ...s,
            edits,
            order: [],
            holds: [],
            locked: [],
            work: { ...w, keys: {}, sequence: [] },
          },
        });
        frame(0);
        report(
          "Imported " +
            cells.length +
            " tiles as pixel overrides. Undo restores the old timeline.",
        );
      } else if (a) {
        if (a.library.length + cells.length > 1024)
          throw Error("The component library holds up to 1,024 pieces.");
        const more = cells.map((pixels, i) => ({
          name: file.name + " · " + (i + 1),
          size: p.size,
          pixels,
          frame: -1,
          cell: -1,
        }));
        change({
          studio: {
            ...s,
            work: {
              ...w,
              advanced: { ...a, library: [...a.library, ...more] },
            },
          },
        });
        report("Components added. Choose Artwork in Layers to use them.");
      }
    } catch (e) {
      report(String(e));
    } finally {
      working(false);
    }
  };
  const picker = (label: string, mode: string) => (
    <label className="pickFile">
      {label}
      <input
        type="file"
        accept="image/png"
        disabled={busy}
        aria-label={label}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void read(file, mode);
        }}
      />
    </label>
  );
  const next = (f + 1) % p.frames;
  return (
    <details className="since">
      <summary>Import sheet and copy frames</summary>
      <p>
        Use {p.size} px tiles without padding. Importing a sheet replaces the
        timeline, locks and pixel edits. Undo restores them.
      </p>
      {picker("Import Compact or Hollow PNG", "sheet")}
      {a && picker("Unpack PNG grid to components", "library")}
      <div className="chips">
        <button onClick={() => frame((f + p.frames - 1) % p.frames)}>
          Previous cel
        </button>
        <button onClick={() => frame(next)}>Next cel</button>
        <button
          disabled={s.locked.includes(k) || p.frames < 2 || busy}
          onClick={async () => {
            try {
              change({
                studio: {
                  ...s,
                  edits: { ...s.edits, [next * 64 + k]: pixels(v, k, f) },
                },
              });
              frame(next);
            } catch (e) {
              report(String(e));
            }
          }}
        >
          Copy to next frame
        </button>
      </div>
    </details>
  );
}

export function SceneTools(props: Tools) {
  const { p, report } = props,
    { s, w, e, write, range, toggle } = useTool(props);
  const [busy, working] = useState(false);
  const load = async (file: File) => {
    working(true);
    try {
      const im = await createImageBitmap(file);
      try {
        if (im.width !== im.height || im.width > 1024)
          throw Error("Choose a square prop PNG up to 1024 px.");
        const c = document.createElement("canvas");
        c.width = c.height = p.size;
        const g = c.getContext("2d")!;
        g.imageSmoothingEnabled = false;
        g.drawImage(im, 0, 0, p.size, p.size);
        const a = g.getImageData(0, 0, p.size, p.size).data;
        const stamp = times(p.size ** 2).map((i) =>
          a[i * 4 + 3] < 128
            ? -1
            : (a[i * 4] << 16) + (a[i * 4 + 1] << 8) + a[i * 4 + 2],
        );
        if (stamp.every((x) => x === -1))
          throw Error("The prop has no visible pixels.");
        write({ stamp });
      } finally {
        im.close();
      }
    } catch (e) {
      report(String(e));
    } finally {
      working(false);
    }
  };
  return (
    <div className="since">
      {w.advanced && toggle("seasonArt", "Use seasonal artwork")}
      {w.advanced && !!e.seasonArt && (
        <p>
          Playtest and Unity swap the artwork at each phase. Adds 15 sheets to
          your Unity export. Attach StudioWorld and assign Brush.asset.
        </p>
      )}
      {toggle("trace", "Trace collisions from opaque pixels")}
      <details>
        <summary>Weather over time</summary>
        {range("buildup", "Snow per second %", 0, 10, 0)}
        {toggle("spreadGrowth", "Spread vegetation or corruption")}
        {range("windSpeed", "Wind speed %", 0, 500, 100)}
        <p>
          Use wind in Environment to move placed props. Spread uses corruption
          when it is above zero.
        </p>
      </details>
      <details>
        <summary>Patch colors and props</summary>
        {range("patchHue", "Patch hue", 0, 180, 0)}
        {range("patchSat", "Patch saturation", 0, 100, 0)}
        {range("patchLight", "Patch lightness", 0, 100, 0)}
        <p>
          Patch colors vary by map position. Use Variations for patch size.
          Props appear on painted cells.
        </p>
        <label className="pickFile">
          Import prop PNG
          <input
            type="file"
            accept="image/png"
            aria-label="Import prop PNG"
            disabled={busy}
            onChange={(ev) => {
              const f = ev.target.files?.[0];
              ev.target.value = "";
              if (f) void load(f);
            }}
          />
        </label>
        {!!w.stamp?.length && (
          <>
            {range("propSize", "Prop size in tiles", 1, 8, 2)}
            {range("spacing", "Prop spacing", 0, 16, 2)}
            {range("chance", "Prop chance %", 0, 100, 20)}
            {toggle("propTop", "Exposed tops only")}
            {toggle("propFlip", "Mirror some props")}
            <label className="toggle">
              <input
                type="checkbox"
                checked={!!s.effects.bend}
                onChange={(ev) =>
                  props.change({
                    studio: {
                      ...s,
                      effects: { ...s.effects, bend: +ev.target.checked },
                    },
                  })
                }
              />
              Bend on contact
            </label>
            <button onClick={() => write({ stamp: [] })}>Remove prop</button>
          </>
        )}
      </details>
    </div>
  );
}
