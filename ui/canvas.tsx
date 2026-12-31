import { scenery } from "./scenes";
import { flood } from "./studio";
import React, { useRef, useState, useEffect } from "react";
import { type Project, type Preview, color, api } from "./model";
import {
  Pause,
  Play,
  Grid3x3,
  Pencil,
  Eraser,
  Undo2,
  Redo2,
} from "lucide-react";
type Update = (a: Partial<Project>, merge?: string) => void;
function stroke(
  w: number,
  h: number,
  write: (indices: number[], id: string) => void,
  enabled = true,
  iso = false,
) {
  const ref = useRef({ at: -1, id: "", key: -1 }),
    [key, setKey] = useState(-1);
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!enabled || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const b = e.currentTarget.getBoundingClientRect(),
      cols = iso ? (w + h) / 2 : w,
      rows = iso ? cols : h;
    const z = Math.min(b.width / cols, b.height / rows),
      u = (e.clientX - b.left - (b.width - cols * z) / 2) / z,
      v = (e.clientY - b.top - (b.height - rows * z) / 2) / z;
    const x = Math.floor(iso ? u + v - h / 2 : u),
      y = Math.floor(iso ? v - u + h / 2 : v);
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const r = ref.current,
      from = r.at < 0 ? x + y * w : r.at,
      dx = x - (from % w),
      dy = y - Math.floor(from / w),
      steps = Math.max(1, Math.abs(dx), Math.abs(dy)),
      out = [];
    if (r.at === x + y * w) return;
    for (let i = 0; i < steps; i++)
      out.push(
        Math.round(x - (dx * i) / steps) + w * Math.round(y - (dy * i) / steps),
      );
    r.at = x + y * w;
    write(out, r.id);
  }
  return {
    key,
    props: {
      tabIndex: enabled ? 0 : -1,
      onPointerDown: (e: React.PointerEvent<HTMLCanvasElement>) => {
        if (!enabled || e.button !== 0) return;
        ref.current.at = -1;
        ref.current.id = "stroke" + performance.now();
        setKey(-1);
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      },
      onPointerMove: move,
      onBlur: () => setKey(-1),
      onKeyDown: (e: React.KeyboardEvent) => {
        const d = (
          {
            ArrowUp: -w,
            ArrowDown: w,
            ArrowLeft: -1,
            ArrowRight: 1,
            " ": 0,
          } as Record<string, number>
        )[e.key];
        if (!enabled || d === undefined) return;
        e.preventDefault();
        const k = Math.max(
          0,
          Math.min(
            w * h - 1,
            key < 0 ? Math.floor(h / 2) * w + Math.floor(w / 2) : key + d,
          ),
        );
        setKey(k);
        if (d === 0) write([k], "key" + performance.now());
      },
    },
  };
}
export function Source({
  p,
  change,
  report,
}: {
  p: Project;
  change: Update;
  report: (s: string) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    [ink, setInk] = useState("#fbe58a"),
    [erase, setErase] = useState(false);
  const n = p.size,
    buf = p.source.length ? p.source : Array(n * n).fill(p.ink);
  const edit = stroke(n, n, (ids, id) => {
    const a = buf.slice();
    for (const i of ids) a[i] = erase ? -1 : parseInt(ink.slice(1), 16);
    change({ source: a }, id);
  });
  useEffect(() => {
    const c = ref.current!.getContext("2d")!;
    c.clearRect(0, 0, n, n);
    buf.forEach((v, i) => {
      if (v < 0) return;
      c.fillStyle = color(v);
      c.fillRect(i % n, Math.floor(i / n), 1, 1);
    });
    if (edit.key >= 0) {
      c.fillStyle = "#fff";
      c.fillRect(edit.key % n, Math.floor(edit.key / n), 1, 1);
    }
  });
  async function load(f?: File) {
    if (!f) return;
    try {
      if (f.type !== "image/png" || f.size > 8000000)
        throw Error("Choose a PNG under 8 MB.");
      const head = new DataView(await f.slice(0, 24).arrayBuffer());
      if (
        head.byteLength < 24 ||
        head.getUint32(0) !== 0x89504e47 ||
        head.getUint32(16) > 4096 ||
        head.getUint32(20) > 4096
      )
        throw Error("Choose a valid PNG up to 4096 px per side.");
      const image = await createImageBitmap(f),
        c = document.createElement("canvas");
      c.width = c.height = n;
      const ctx = c.getContext("2d")!;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(image, 0, 0, n, n);
      image.close();
      const d = ctx.getImageData(0, 0, n, n).data;
      change({
        source: Array.from({ length: n * n }, (_, i) =>
          d[i * 4 + 3] < 128
            ? -1
            : d[i * 4] * 65536 + d[i * 4 + 1] * 256 + d[i * 4 + 2],
        ),
      });
      report(
        "Imported a " +
          n +
          " px source. Use Undo to restore the previous tile.",
      );
    } catch (e) {
      report(String(e));
    }
  }
  return (
    <div id="art">
      <h2>Draw one tile</h2>
      <p>
        Edges and corners update automatically. The eraser leaves transparent
        pixels.
      </p>
      <canvas
        className="source"
        width={n}
        height={n}
        aria-label="Source tile. Arrows and Space draw pixels."
        {...edit.props}
        ref={ref}
      />
      <div className="line">
        <input
          aria-label="Brush color"
          type="color"
          value={ink}
          onChange={(e) => {
            setInk(e.target.value);
            setErase(false);
          }}
        />
        <button
          aria-label="Pencil"
          aria-pressed={!erase}
          onClick={() => setErase(false)}
        >
          <Pencil />
        </button>
        <button
          aria-label="Erase pixels"
          aria-pressed={erase}
          onClick={() => setErase(true)}
        >
          <Eraser />
        </button>
        <button
          onClick={() =>
            change({ source: Array(n * n).fill(parseInt(ink.slice(1), 16)) })
          }
        >
          Fill
        </button>
      </div>
      <label className="upload">
        Import PNG
        <input
          type="file"
          accept="image/png"
          onChange={(e) => {
            load(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      <p>
        PNG files are scaled to {n} × {n} px with sharp edges.
      </p>
      <button
        disabled={!p.source.length}
        onClick={() => change({ source: [] })}
      >
        Use terrain again
      </button>
      <Borders p={p} change={change} />
    </div>
  );
}
export function Stage({
  p,
  change,
  report,
  undo,
  redo,
  canUndo,
  canRedo,
  compare,
}: {
  p: Project;
  change: Update;
  report: (s: string) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  compare: boolean;
}) {
  const [atlas, showAtlas] = useState(false),
    [tile, setTile] = useState(false),
    [cell, chooseCell] = useState(46),
    [season, setSeason] = useState(1),
    [phase, setPhase] = useState(0);
  const sheet = atlas || tile,
    setSheet = (on: boolean) => {
      showAtlas(on);
      setTile(false);
    },
    [grid, setGrid] = useState(false),
    [paint, setPaint] = useState(true),
    [play, setPlay] = useState(
      !matchMedia("(prefers-reduced-motion: reduce)").matches &&
        document.documentElement.dataset.still !== "true",
    );
  useEffect(() => {
    function pref() {
      if (document.documentElement.dataset.still === "true") setPlay(false);
    }
    window.addEventListener("tilekin:layout", pref);
    return () => window.removeEventListener("tilekin:layout", pref);
  }, []);
  const [swatches, palette] = useState<string[]>([]);
  const [frame, setFrame] = useState(0),
    [render, setRender] = useState<{
      img: HTMLImageElement;
      data: Preview;
      p: Project;
    } | null>(null);
  const ref = useRef<HTMLCanvasElement>(null),
    strip = useRef<HTMLDivElement>(null);
  const [shape, choose] = useState("Brush");
  const start = useRef({ id: "", first: 0, cells: [] as boolean[] });
  const edit = stroke(
    p.w,
    p.h,
    (ids, id) => {
      if (start.current.id !== id)
        start.current = { id, first: ids[0], cells: p.cells };
      const a = (shape === "Brush" ? p.cells : start.current.cells).slice();
      if (shape === "Fill") flood(a, ids[0], p.w, paint);
      else if (shape === "Brush") ids.forEach((i) => (a[i] = paint));
      else {
        const at = start.current.first,
          end = ids[0],
          x = at % p.w,
          y = Math.floor(at / p.w),
          dx = (end % p.w) - x,
          dy = Math.floor(end / p.w) - y;
        const n = Math.max(1, Math.abs(dx), Math.abs(dy));
        if (shape === "Line") {
          for (let j = 0; j <= n; j++)
            a[
              Math.round(x + (dx * j) / n) + p.w * Math.round(y + (dy * j) / n)
            ] = paint;
        } else
          for (let j = 0; j <= Math.abs(dy); j++)
            for (let i = 0; i <= Math.abs(dx); i++)
              a[x + Math.sign(dx) * i + (y + Math.sign(dy) * j) * p.w] = paint;
      }
      change({ cells: a }, id);
    },
    !compare && !sheet,
    p.view === "iso",
  );
  useEffect(() => {
    let live = true;
    let timer = setTimeout(async () => {
      try {
        const data = await api<Preview>("preview", {
          project: p,
          season,
          light: phase,
        });
        if (!live) return;
        const img = new Image();
        img.src = "data:image/png;base64," + data.image;
        await img.decode();
        if (live) {
          const tmp = document.createElement("canvas");
          tmp.width = tmp.height = p.size * 8;
          const g = tmp.getContext("2d")!;
          g.drawImage(img, 0, 0);
          const bytes = g.getImageData(0, 0, tmp.width, tmp.height).data,
            counts = new Map<number, number>();
          for (let i = 0; i < bytes.length; i += 4) {
            if (!bytes[i + 3]) continue;
            const k = bytes[i] * 65536 + bytes[i + 1] * 256 + bytes[i + 2];
            counts.set(k, (counts.get(k) || 0) + 1);
          }
          const light = (n: number) =>
            0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
          palette(
            [...counts.keys()]
              .sort((a, b) => counts.get(b)! - counts.get(a)!)
              .slice(0, 7)
              .sort((a, b) => light(a) - light(b))
              .map(color),
          );
          setRender({ img, data, p });
        }
      } catch (e) {
        if (live) report(String(e));
      }
    }, 20);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [p, season, phase]);
  useEffect(() => {
    if (!render) return;
    const { img, data, p: r } = render,
      n = r.size,
      c = ref.current!,
      ctx = c.getContext("2d")!,
      w = tile ? 1 : sheet ? 8 : r.w,
      h = tile ? 1 : sheet ? 8 : r.h;
    const scale = Math.min(n, 2 * Math.floor(1024 / Math.max(w, h))),
      iso = r.view === "iso" && !sheet;
    const paintProps = scenery(r);
    c.width = iso ? ((w + h) * scale) / 2 : w * scale;
    c.height = iso ? c.width : h * scale;
    ctx.imageSmoothingEnabled = false;
    strip.current?.querySelectorAll("canvas").forEach((t, i) => {
      const g = t.getContext("2d")!;
      g.imageSmoothingEnabled = false;
      g.drawImage(
        img,
        n,
        ((i % r.frames) * 8 + 6) * n,
        n * 5,
        n * 2,
        0,
        0,
        80,
        32,
      );
    });
    let last = -1,
      raf = 0,
      base = performance.now();
    function draw(now: number) {
      let time = (now - base) * 0.001 * r.fps,
        playing = play && r.frames > 1;
      let tick = playing ? Math.floor(time * (r.spread > 0 ? 2 : 1)) : 0;
      if (tick !== last) {
        last = tick;
        ctx.clearRect(0, 0, c.width, c.height);
        const seq = data.timeline,
          active = playing
            ? seq[Math.floor(time) % seq.length]
            : Math.min(r.frames - 1, frame);
        strip.current
          ?.querySelectorAll("button")
          .forEach((b, i) =>
            b.setAttribute("aria-pressed", String(i === active)),
          );
        for (let j = 0; j < w * h; j++) {
          const x = j % w,
            y = Math.floor(j / w),
            k = tile ? cell : sheet ? j : data.ids[j];
          let f = active;
          if (!sheet && playing) {
            const { speeds, offsets, pauses } = data.timing;
            const pos =
              Math.floor((time * speeds[j]) / r.fps) % (seq.length + pauses[j]);
            f = seq[(Math.min(seq.length - 1, pos) + offsets[j]) % seq.length];
          }
          const left = iso ? ((h - 1 + x - y) * scale) / 2 : x * scale,
            top = iso ? ((x + y) * scale) / 2 : y * scale;
          ctx.drawImage(
            img,
            (k % 8) * n,
            (f * 8 + Math.floor(k / 8)) * n,
            n,
            n,
            left,
            top,
            scale,
            scale,
          );
          if (grid || (edit.key === j && !sheet)) {
            ctx.strokeStyle = edit.key === j && !sheet ? "#fff" : "#08162060";
            if (iso) {
              ctx.beginPath();
              ctx.moveTo(left + scale / 2, top);
              ctx.lineTo(left + scale, top + scale / 2);
              ctx.lineTo(left + scale / 2, top + scale);
              ctx.lineTo(left, top + scale / 2);
              ctx.closePath();
              ctx.stroke();
            } else ctx.strokeRect(left + 0.5, top + 0.5, scale - 1, scale - 1);
          }
        }
        if (!sheet && !tile)
          r.cells.forEach((occupied, j) => {
            if (!occupied) return;
            const x = j % w,
              y = Math.floor(j / w);
            paintProps(
              ctx,
              j,
              iso ? ((h - 1 + x - y) * scale) / 2 : x * scale,
              iso ? ((x + y) * scale) / 2 : y * scale,
              scale,
              0,
            );
          });
      }
      if (playing) raf = requestAnimationFrame(draw);
    }
    draw(base);
    return () => cancelAnimationFrame(raf);
  }, [render, play, frame, tile, cell, sheet, grid, edit.key, p.frames]);
  return (
    <section className="stage">
      {(!!p.studio.work.advanced || tile) && (
        <div className="advLine previewWeather">
          {tile && (
            <select
              aria-label="Preview tile"
              value={cell}
              onChange={(e) => chooseCell(+e.target.value)}
            >
              {Array.from({ length: 64 }, (_, i) => (
                <option value={i} key={i}>
                  Tile {i + 1}
                </option>
              ))}
            </select>
          )}
          {p.studio.work.advanced && (
            <>
              <span>Preview only</span>
              <select
                aria-label="Preview season"
                value={season}
                onChange={(e) => setSeason(+e.target.value)}
              >
                {["Spring", "Summer", "Autumn", "Winter"].map((v, i) => (
                  <option value={i} key={v}>
                    {v}
                  </option>
                ))}
              </select>
              <select
                aria-label="Preview light"
                value={phase}
                onChange={(e) => setPhase(+e.target.value)}
              >
                {["Day", "Dusk", "Night", "Dawn"].map((v, i) => (
                  <option value={i} key={v}>
                    {v}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
      )}
      <div className="bar">
        <div className="line">
          <button aria-pressed={!sheet} onClick={() => setSheet(false)}>
            Map
          </button>
          <button aria-pressed={atlas} onClick={() => setSheet(true)}>
            Atlas
          </button>
          <button
            aria-pressed={tile}
            onClick={() => {
              setTile(true);
              showAtlas(false);
            }}
          >
            Tile
          </button>
        </div>
        <div className="line" id="brush">
          <button
            disabled={compare}
            title="Paint"
            aria-label="Paint"
            aria-pressed={!sheet && paint}
            onClick={() => {
              setPaint(true);
              setSheet(false);
            }}
          >
            <Pencil />
          </button>
          <button
            disabled={compare}
            title="Erase"
            aria-label="Erase"
            aria-pressed={!sheet && !paint}
            onClick={() => {
              setPaint(false);
              setSheet(false);
            }}
          >
            <Eraser />
          </button>
          <button
            title="Grid"
            aria-label="Grid"
            aria-pressed={grid}
            onClick={() => setGrid(!grid)}
          >
            <Grid3x3 />
          </button>
          <button
            disabled={!canUndo || compare}
            title="Undo"
            aria-label="Undo"
            onClick={undo}
          >
            <Undo2 />
          </button>
          <button
            disabled={!canRedo || compare}
            title="Redo"
            aria-label="Redo"
            onClick={redo}
          >
            <Redo2 />
          </button>
        </div>
      </div>
      <div className="field">
        <canvas
          ref={ref}
          className={sheet ? "sheet" : ""}
          style={{
            aspectRatio: sheet || p.view === "iso" ? "1" : p.w + "/" + p.h,
            width:
              "min(100%, calc((100dvh - 340px) * " +
              (sheet || p.view === "iso" ? 1 : p.w / p.h) +
              "))",
          }}
          aria-label={
            tile
              ? "Single tile preview"
              : atlas
                ? "Atlas preview"
                : "Terrain map. Arrow keys and Space paint."
          }
          {...edit.props}
        />
      </div>
      <div className="bar sub">
        <span>
          {compare
            ? "Read-only preview"
            : sheet
              ? "64 cells per frame"
              : (paint ? "Paint" : "Erase") + " · " + p.w + " × " + p.h}
        </span>
        <div className="swatches" aria-label="Most used colors">
          {swatches.map((s) => (
            <span key={s} style={{ background: s }} title={s} />
          ))}
        </div>
        <span>
          {p.size} px · {p.rules ? p.rules + " neighbors" : "Rules off"}
        </span>
      </div>
      <div className="timeline">
        <div className="chips mapTools" aria-label="Map tools">
          {["Brush", "Line", "Rectangle", "Fill"].map((k) => (
            <button
              key={k}
              disabled={compare}
              aria-label={"Map " + k}
              aria-pressed={shape === k && !sheet}
              onClick={() => {
                choose(k);
                setSheet(false);
              }}
            >
              {k}
            </button>
          ))}
        </div>
        <div className="bar">
          <div className="line">
            <button
              disabled={p.frames === 1}
              aria-label={play ? "Pause" : "Play"}
              onClick={() => setPlay(!play)}
            >
              {play && p.frames > 1 ? <Pause /> : <Play />}
            </button>
            <b>{p.frames === 1 ? "Static" : p.frames + " frames"}</b>
          </div>
          <label className="line">
            Speed
            <select
              disabled={compare}
              value={p.fps}
              onChange={(e) => change({ fps: +e.target.value })}
            >
              {Array.from({ length: 60 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1} fps
                </option>
              ))}
            </select>
          </label>
        </div>
        <div ref={strip} className="strip">
          {Array.from({ length: p.frames }, (_, i) => (
            <button
              key={i}
              aria-label={"Frame " + (i + 1)}
              onClick={() => {
                setFrame(i);
                setPlay(false);
              }}
            >
              <canvas width="80" height="32" />
              {i + 1}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function Borders({ p, change }: { p: Project; change: Update }) {
  const s = p.studio,
    e = s.effects;
  const set = (k: string, v: number) =>
    change({ studio: { ...s, effects: { ...e, [k]: v } } }, k);
  return (
    <div className="group">
      <h2>Generated edges</h2>
      <p>
        Draw or import one tile to preview corners. Use Atlas to see every
        shape.
      </p>
      {!!e.legacyEdge && (
        <button onClick={() => set("legacyEdge", 0)}>
          Use new edge controls
        </button>
      )}
      <fieldset disabled={!!e.legacyEdge}>
        <label>
          Edge treatment
          <select
            value={e.edgeStyle ?? 0}
            onChange={(ev) => set("edgeStyle", +ev.target.value)}
          >
            {["Soft", "Cut stone", "Tufted", "Foam", "Ink", "Unshaded"].map(
              (v, i) => (
                <option key={v} value={i}>
                  {v}
                </option>
              ),
            )}
          </select>
        </label>
        {[
          "outer",
          "inner",
          "edgeWidth",
          "inset",
          "relief",
          "fringe",
          "angle",
          "roadWidth",
        ].map((k, i) => {
          const v = e[k] ?? [4, 2, 2, 1, 70, 22, 225, 55][i];
          return i === 7 && !e.road ? null : (
            <label key={k} className="range">
              {
                [
                  "Outer radius",
                  "Inner radius",
                  "Thickness",
                  "Inset",
                  "Relief",
                  "Fringe",
                  "Light angle",
                  "Road width",
                ][i]
              }{" "}
              · {v}
              <input
                type="range"
                min={i === 7 ? 1 : 0}
                max={i < 4 ? p.size / 2 : i === 6 ? 360 : 100}
                value={v}
                onChange={(ev) => set(k, +ev.target.value)}
              />
            </label>
          );
        })}
        {["dark", "bright"].map((k, i) => (
          <label className="bar" key={k}>
            {i ? "Light" : "Shade"}
            <input
              type="color"
              value={color(e[k] ?? (i ? 0xffefbc : 0x172333))}
              onChange={(ev) => set(k, parseInt(ev.target.value.slice(1), 16))}
            />
          </label>
        ))}
        <div className="chips">
          <button aria-pressed={!!e.road} onClick={() => set("road", +!e.road)}>
            Road mode
          </button>
          <button
            aria-pressed={!!e.exactColors}
            onClick={() => set("exactColors", +!e.exactColors)}
          >
            Match source inks
          </button>
        </div>
      </fieldset>
    </div>
  );
}
