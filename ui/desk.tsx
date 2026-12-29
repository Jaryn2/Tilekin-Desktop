import { SheetTools } from "./scenes";
import { Workspace, pages } from "./work";
import { Junctions } from "./junction";
import React, { useEffect, useState, useRef } from "react";
import { api, color, type Project } from "./model";
import {
  type Tools,
  type Studio,
  type Rule,
  type Sheet,
  useSheet,
  times,
  retime,
  pixels,
  flood,
  usePref,
} from "./studio";
import { Playtest } from "./playtest";
type Props = Tools & {
  v: Sheet;
  k: number;
  f: number;
  tile: (k: number) => void;
  frame: (f: number) => void;
};
function Thumb({
  v,
  k,
  f,
  scale = 48,
}: {
  v: Sheet;
  k: number;
  f: number;
  scale?: number;
}) {
  return (
    <span
      className="thumb"
      style={{
        width: scale,
        height: scale,
        backgroundImage: "url(" + v.img.src + ")",
        backgroundSize: scale * 8 + "px auto",
        backgroundPosition:
          (-k % 8) * scale +
          "px " +
          -(Math.floor(k / 8) + f * 8) * scale +
          "px",
      }}
    />
  );
}
export function Desk({
  page,
  save,
  jump,
  canUndo,
  canRedo,
  livePanel,
  ...tools
}: Tools & {
  page: string;
  save: () => void;
  jump: (back: boolean) => void;
  canUndo: boolean;
  canRedo: boolean;
  livePanel: React.ReactNode;
}) {
  const { p, go, report } = tools,
    v = useSheet(p, report),
    [k, tile] = useState(46),
    [i, frame] = useState(0);
  const f = Math.min(p.frames - 1, i);
  return (
    <section className="desk">
      <div className="bar">
        <h2>{page}</h2>
        <div className="chips">
          <button disabled={!canUndo} onClick={() => jump(true)}>
            Undo
          </button>
          <button disabled={!canRedo} onClick={() => jump(false)}>
            Redo
          </button>
          {["Pixels", "Animation", "Rules", "Quality"]
            .filter((x) => x !== page)
            .map((x) => (
              <button key={x} onClick={() => go(x)}>
                {x}
              </button>
            ))}
        </div>
      </div>
      {page === "Live sync" ? (
        livePanel
      ) : !v || v.p.size !== p.size ? (
        <p>Rendering artwork…</p>
      ) : pages.includes(page) ? (
        <Workspace key={page} page={page} v={v} {...tools} />
      ) : (
        React.createElement(
          (
            {
              Junctions,
              Animation: Film,
              Pixels: Pixels,
              Rules: Rules,
              Quality: Quality,
              Playtest,
              Export: Output,
            } as Record<string, React.ComponentType<Props>>
          )[page],
          { ...tools, k, tile, f, frame, v },
        )
      )}
      {page === "Export" && (
        <button className="primary full" onClick={save}>
          Save sheet PNG
        </button>
      )}
    </section>
  );
}
function TimelineBar({ p, k, f, v, frame }: Props) {
  return (
    <div className="chips">
      {times(p.frames).map((i) => (
        <button
          key={i}
          aria-label={"Select frame " + (i + 1)}
          aria-pressed={i === f}
          onClick={() => frame(i)}
        >
          <Thumb v={v} k={k} f={i} scale={28} />
          {i + 1}
        </button>
      ))}
    </div>
  );
}
function Film(props: Props) {
  const { p, v, k, tile, f, frame, change, go, report } = props,
    s = p.studio,
    [playing, play] = useState(false),
    [rate, speed] = useState(1),
    drag = useRef(-1);
  const [tick, set] = useState(0);
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => set((x) => x + 1), 1000 / p.fps / rate);
    return () => clearInterval(t);
  }, [playing, p.fps, rate]);
  const seq = v.data.timeline,
    active = playing ? seq[tick % seq.length] : f;
  const arrange = (ids: number[], slot: number) => {
    play(false);
    change(retime(p, ids));
    frame(slot);
  };
  const move = (from: number, to: number) => {
    if (from < 0 || from === to || to < 0 || to >= p.frames) return;
    const ids = times(p.frames);
    ids.splice(to, 0, ...ids.splice(from, 1));
    arrange(ids, to);
  };
  const insert = (id: number) => {
    const a = times(p.frames);
    a.splice(f + 1, 0, id);
    arrange(a, f + 1);
  };
  const update = (d: Partial<Studio>) => change({ studio: { ...s, ...d } });
  return (
    <>
      <div className="frameDemo">
        <Thumb v={v} k={k} f={active} scale={128} />
        <div>
          <h2>
            Tile {k} · Frame {active + 1} of {p.frames}
          </h2>
          <p>
            {seq.length} ticks · {(seq.length / p.fps).toFixed(2)} seconds at{" "}
            {p.fps} fps
          </p>
          <div className="chips">
            <button
              onClick={() => {
                set(0);
                play(!playing);
              }}
            >
              {playing ? "Pause" : "Play"}
            </button>
            <select
              aria-label="Preview speed"
              value={rate}
              onChange={(ev) => speed(+ev.target.value)}
            >
              {[0.25, 0.5, 1, 2].map((x) => (
                <option key={x} value={x}>
                  {x}×
                </option>
              ))}
            </select>
            <button
              onClick={async () => {
                const q = await api<{ moving: number[] }>("inspect", {
                  project: p,
                });
                if (q.moving.length)
                  tile(q.moving[(q.moving.indexOf(k) + 1) % q.moving.length]);
                else report("No animated tiles in this set");
              }}
            >
              Find motion
            </button>
          </div>
        </div>
      </div>
      <div className="film">
        {times(p.frames).map((i) => (
          <button
            draggable
            key={i}
            aria-pressed={f === i}
            onClick={() => {
              frame(i);
              play(false);
            }}
            onDragStart={() => (drag.current = i)}
            onDragOver={(ev) => ev.preventDefault()}
            onDrop={() => {
              move(drag.current, i);
              drag.current = -1;
            }}
          >
            <Thumb v={v} k={k} f={i} />
            <b>{i + 1}</b>
            <small>{s.holds[i] ?? 1} ticks</small>
            <i style={{ width: (s.holds[i] ?? 1) * 12.5 + "%" }} />
          </button>
        ))}
      </div>
      <label>
        Hold frame {f + 1} · {s.holds[f] ?? 1} ticks
        <input
          type="range"
          min="1"
          max="8"
          value={s.holds[f] ?? 1}
          onChange={(ev) =>
            update({
              holds: times(p.frames).map((i) =>
                i === f ? +ev.target.value : (s.holds[i] ?? 1),
              ),
            })
          }
        />
      </label>
      <div className="chips">
        <button disabled={f === 0} onClick={() => move(f, f - 1)}>
          Earlier
        </button>
        <button disabled={f === p.frames - 1} onClick={() => move(f, f + 1)}>
          Later
        </button>
        <button disabled={p.frames >= 16} onClick={() => insert(f)}>
          Duplicate
        </button>
        <button disabled={p.frames >= 16} onClick={() => insert(-1)}>
          Insert blank
        </button>
        <button
          disabled={p.frames === 1}
          onClick={() =>
            arrange(
              times(p.frames).filter((i) => i !== f),
              Math.min(f, p.frames - 2),
            )
          }
        >
          Delete frame
        </button>
        <button onClick={() => go("Pixels")}>Edit frame</button>
        <button
          onClick={() =>
            update({
              order: [],
              holds: [],
              effects: { ...s.effects, reverse: 0, rest: 0 },
            })
          }
        >
          Reset timing
        </button>
      </div>
      <div className="chips">
        <button aria-pressed={p.ping} onClick={() => change({ ping: !p.ping })}>
          Ping-pong
        </button>
        <button
          aria-pressed={!!s.effects.reverse}
          onClick={() =>
            update({ effects: { ...s.effects, reverse: +!s.effects.reverse } })
          }
        >
          Reverse
        </button>
        <button
          aria-pressed={p.random}
          onClick={() => change({ random: !p.random })}
        >
          Random starts
        </button>
        <button
          onClick={() =>
            api("gif", { project: p, k })
              .then((path) => path && report("Saved " + path))
              .catch((e) => report(String(e)))
          }
        >
          Save tile GIF
        </button>
      </div>
      <label>
        End pause · {s.effects.rest ?? 0} ticks
        <input
          type="range"
          min="0"
          max="64"
          value={s.effects.rest ?? 0}
          onChange={(ev) =>
            update({ effects: { ...s.effects, rest: +ev.target.value } })
          }
        />
      </label>
      <label>
        Export speed · {p.fps} fps
        <input
          type="range"
          min="1"
          max="60"
          value={p.fps}
          onChange={(ev) => change({ fps: +ev.target.value }, "fps")}
        />
      </label>
      <label>
        Speed variation · ±{p.spread}%
        <input
          type="range"
          min="0"
          max="75"
          value={p.spread}
          onChange={(ev) => change({ spread: +ev.target.value }, "spread")}
        />
      </label>
      <div className="group">
        <h2>Map timing</h2>
        <p>
          Use directional flow for waves. Flow overrides random starts. Pauses
          vary by map cell and seed.
        </p>
        <button
          aria-pressed={!!(s.effects.continuous || s.effects.gust)}
          onClick={() =>
            update({
              effects: {
                ...s.effects,
                continuous: +!(s.effects.continuous || s.effects.gust),
                gust: 0,
              },
            })
          }
        >
          Directional flow
        </button>
        {(
          [
            ["flowX", "Horizontal phase", -16, 16, 1],
            ["flowY", "Vertical phase", -16, 16, 0],
            ["phase", "Start offset", -16, 16, 0],
            ["delay", "Extra pause up to", 0, 32, 0],
            ["active", "Animated tiles %", 0, 100, 100],
            ["playChance", "Loop chance %", 0, 100, 100],
          ] as [string, string, number, number, number][]
        )
          .filter(
            ([key]) =>
              !key.startsWith("flow") || s.effects.continuous || s.effects.gust,
          )
          .map(([key, label, min, max, d]) => (
            <label key={key}>
              {label} · {s.effects[key] ?? d}
              <input
                type="range"
                value={s.effects[key] ?? d}
                min={min}
                max={max}
                onChange={(ev) =>
                  change(
                    {
                      studio: {
                        ...s,
                        effects: { ...s.effects, [key]: +ev.target.value },
                      },
                    },
                    key,
                  )
                }
              />
            </label>
          ))}
      </div>
      <h2>Timing test</h2>
      <div className="timing">
        {times(16).map((j) => (
          <Thumb
            key={j}
            v={v}
            k={k}
            scale={44}
            f={
              playing
                ? seq[
                    (Math.min(
                      seq.length - 1,
                      Math.floor(
                        (tick * (v.data.timing.speeds[j] ?? p.fps)) / p.fps,
                      ) %
                        (seq.length + (v.data.timing.pauses[j] ?? 0)),
                    ) +
                      (v.data.timing.offsets[j] ?? 0)) %
                      seq.length
                  ]
                : f
            }
          />
        ))}
      </div>
    </>
  );
}
function Pixels(props: Props) {
  const { p, v, k, tile, f, change, report } = props,
    n = p.size,
    s = p.studio,
    id = f * 64 + k,
    locked = s.locked.includes(k);
  const [ink, set] = useState(0xffdc78),
    [brush, tool] = useState("Pencil"),
    [radius, width] = useState(1),
    [zoom, scale] = useState(1);
  const [mx, mirror] = useState(false),
    [my, mirrorY] = useState(false),
    [rot, spin] = useState(false),
    [onion, ghost] = useState(0),
    [alpha, opacity] = useState(35),
    [every, all] = useState(false);
  const [saved, store] = usePref<number[]>("inks", []),
    [clip, copy] = useState<{ a: number[]; w: number }>(),
    [box, select] = useState<number[]>([]);
  const ref = useRef<HTMLCanvasElement>(null),
    gesture = useRef({ start: -1, at: -1, key: "", buf: [] as number[] });
  const a = s.edits[id] ?? pixels(v, k, f);
  const patch = (d: Partial<Studio>, key = "") =>
    change({ studio: { ...s, ...d } }, key);
  const apply = (buf: number[], key = "") => {
    if (locked) return;
    const edits = { ...s.edits };
    for (const j of every ? times(p.frames) : [f]) edits[j * 64 + k] = buf;
    patch({ edits }, key);
  };
  const [x0, y0, x1, y1] = box;
  useEffect(() => {
    select([]);
  }, [k, f, n]);
  useEffect(() => {
    const c = ref.current!,
      g = c.getContext("2d")!,
      z = c.width / n;
    g.clearRect(0, 0, c.width, c.height);
    a.forEach((v, i) => {
      if (v >= 0) {
        g.fillStyle = color(v);
        g.fillRect((i % n) * z, Math.floor(i / n) * z, z, z);
      }
    });
    g.imageSmoothingEnabled = false;
    if (onion && p.frames > 1) {
      g.globalAlpha = alpha / 100;
      for (const d of onion === 2 ? [-1, 1] : [onion])
        g.drawImage(
          v.img,
          (k % 8) * n,
          (Math.floor(k / 8) + 8 * ((f + d + p.frames) % p.frames)) * n,
          n,
          n,
          0,
          0,
          c.width,
          c.height,
        );
      g.globalAlpha = 1;
    }
    if (n <= 32) {
      g.strokeStyle = "#0003";
      for (const i of times(n * n))
        g.strokeRect((i % n) * z, Math.floor(i / n) * z, z, z);
    }
    if (box.length) {
      g.strokeStyle = "#ffe467";
      g.lineWidth = 2;
      g.strokeRect(
        x0 * z + 1,
        y0 * z + 1,
        (x1 - x0 + 1) * z - 2,
        (y1 - y0 + 1) * z - 2,
      );
      g.lineWidth = 1;
    }
  });
  const point = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const el = ev.currentTarget;
    if (!el.hasPointerCapture(ev.pointerId)) return;
    const r = el.getBoundingClientRect(),
      x = Math.floor(((ev.clientX - r.left) * n) / r.width),
      y = Math.floor(((ev.clientY - r.top) * n) / r.height),
      i = y * n + x;
    if (x < 0 || y < 0 || x >= n || y >= n) return;
    const g = gesture.current;
    if (i === g.at) return;
    const prev = g.at < 0 ? i : g.at;
    g.at = i;
    if (brush === "Pick" || ev.buttons === 2) {
      if (a[i] >= 0) set(a[i]);
      return;
    }
    if (g.start < 0) g.start = i;
    const u = g.start % n,
      w = Math.floor(g.start / n);
    if (brush === "Select") {
      select([Math.min(x, u), Math.min(y, w), Math.max(x, u), Math.max(y, w)]);
      return;
    }
    if (locked) return;
    const b = g.buf.slice();
    const put = (x: number, y: number, v: number) => {
      if (x >= 0 && y >= 0 && x < n && y < n) b[x + y * n] = v;
    };
    if (brush === "Fill") flood(b, i, n, ink);
    else if (brush === "Replace") {
      const src = b[i];
      b.forEach((q, j) => {
        if (q === src) b[j] = ink;
      });
    } else if (brush === "Stamp" && clip)
      clip.a.forEach((v, j) => {
        if (v >= 0) put(x + (j % clip.w), y + Math.floor(j / clip.w), v);
      });
    else if (brush === "Move" && box.length) {
      for (let ay = y0; ay <= y1; ay++)
        for (let ax = x0; ax <= x1; ax++) b[ay * n + ax] = -1;
      for (let ay = y0; ay <= y1; ay++)
        for (let ax = x0; ax <= x1; ax++)
          put(ax + x - u, ay + y - w, g.buf[ay * n + ax]);
      apply(b, g.key);
      return;
    } else {
      const dx = x - (prev % n),
        dy = y - Math.floor(prev / n),
        steps = Math.max(1, Math.abs(dx), Math.abs(dy));
      for (let t = 0; t < steps; t++)
        for (let ix = 0; ix < radius; ix++)
          for (let iy = 0; iy < radius; iy++) {
            const px = Math.round(x - (t * dx) / steps) + ix,
              py = Math.round(y - (t * dy) / steps) + iy;
            for (const tx of mx ? [px, n - 1 - px] : [px])
              for (const ty of my ? [py, n - 1 - py] : [py]) {
                let xx = tx,
                  yy = ty;
                for (let j = 0; j < (rot ? 4 : 1); j++) {
                  put(xx, yy, brush === "Erase" ? -1 : ink);
                  [xx, yy] = [n - 1 - yy, xx];
                }
              }
          }
    }
    g.buf = b;
    apply(b, g.key);
  };
  return (
    <>
      <SheetTools {...props} />
      <div className="chips">
        <input
          type="color"
          aria-label="Pixel ink"
          value={color(ink)}
          onChange={(ev) => set(parseInt(ev.target.value.slice(1), 16))}
        />
        {[
          "Pencil",
          "Erase",
          "Fill",
          "Replace",
          "Pick",
          "Select",
          "Move",
          "Stamp",
        ].map((x) => (
          <button
            key={x}
            disabled={(x === "Stamp" && !clip) || (x === "Move" && !box.length)}
            aria-pressed={x === brush}
            onClick={() => tool(x)}
          >
            {x}
          </button>
        ))}
        <button
          onClick={() =>
            store([ink, ...saved.filter((v) => v !== ink)].slice(0, 12))
          }
        >
          Keep ink
        </button>
        {saved.map((c) => (
          <button
            key={c}
            style={{ background: color(c) }}
            aria-label={color(c)}
            onClick={() => set(c)}
          />
        ))}
      </div>
      <div className="pixelArea">
        <div className="zoom">
          <canvas
            ref={ref}
            aria-label="Edit tile pixels"
            width={512}
            height={512}
            style={{ width: zoom * 100 + "%" }}
            onContextMenu={(ev) => ev.preventDefault()}
            onPointerDown={(ev) => {
              ev.currentTarget.setPointerCapture(ev.pointerId);
              gesture.current = {
                at: -1,
                start: -1,
                key: "cel" + performance.now(),
                buf: a,
              };
              point(ev);
            }}
            onPointerMove={point}
          />
        </div>
        <div className="gallery">
          {times(64).map((i) => (
            <button
              aria-label={"Tile " + i}
              key={i}
              onClick={() => tile(i)}
              aria-pressed={k === i}
            >
              <Thumb v={v} k={i} f={f} scale={32} />
              {s.locked.includes(i) ? "L" : s.edits[i + 64 * f] ? "•" : ""}
            </button>
          ))}
        </div>
      </div>
      <div className="bar">
        <b>
          Tile {k} · Frame {f + 1}{" "}
          {locked ? "· Locked" : s.edits[id] ? "· Edited" : ""}
        </b>
        <button
          disabled={v.p !== p}
          onClick={() => {
            if (locked) patch({ locked: s.locked.filter((x) => x !== k) });
            else {
              const edits = { ...s.edits };
              for (const j of times(p.frames))
                edits[64 * j + k] = pixels(v, k, j);
              patch({ edits, locked: [...s.locked, k] });
            }
          }}
        >
          {locked ? "Unlock" : "Lock all frames"}
        </button>
      </div>
      <p>
        Unlock keeps captured pixels. Use Restore generated to follow the
        generator again.
      </p>
      <TimelineBar {...props} />
      <div className="chips">
        <button aria-pressed={mx} onClick={() => mirror(!mx)}>
          Mirror X
        </button>
        <button aria-pressed={my} onClick={() => mirrorY(!my)}>
          Mirror Y
        </button>
        <button aria-pressed={rot} onClick={() => spin(!rot)}>
          Fourfold
        </button>
        <button aria-pressed={every} onClick={() => all(!every)}>
          Every frame
        </button>
        <button
          onClick={() => {
            const [l, t, r, b] = box.length ? box : [0, 0, n - 1, n - 1];
            copy({
              a: a.filter(
                (_, i) =>
                  i % n >= l &&
                  i % n <= r &&
                  Math.floor(i / n) >= t &&
                  Math.floor(i / n) <= b,
              ),
              w: r - l + 1,
            });
            tool("Stamp");
            report("Selection copied. Click a tile to stamp.");
          }}
        >
          Copy selection
        </button>
        <button
          disabled={locked}
          onClick={() =>
            apply(
              times(n * n).map(
                (i) => a[(n - 1 - (i % n)) * n + Math.floor(i / n)],
              ),
            )
          }
        >
          Rotate
        </button>
        <button
          disabled={locked}
          onClick={() => {
            const edits = { ...s.edits };
            for (const j of every ? times(p.frames) : [f])
              delete edits[j * 64 + k];
            patch({ edits });
          }}
        >
          Restore generated
        </button>
      </div>
      <div className="options">
        <label>
          Brush · {radius}px
          <input
            type="range"
            min="1"
            max="6"
            value={radius}
            onChange={(ev) => width(+ev.target.value)}
          />
        </label>
        <label>
          Zoom · {zoom}×
          <input
            type="range"
            min="1"
            max="5"
            value={zoom}
            onChange={(ev) => scale(+ev.target.value)}
          />
        </label>
        <label>
          Onion skin
          <select value={onion} onChange={(ev) => ghost(+ev.target.value)}>
            <option value="0">Off</option>
            <option value="-1">Previous</option>
            <option value="1">Next</option>
            <option value="2">Both</option>
          </select>
        </label>
        <label>
          Opacity · {alpha}%
          <input
            type="range"
            min="0"
            max="90"
            value={alpha}
            onChange={(ev) => opacity(+ev.target.value)}
          />
        </label>
        <label>
          Collider
          <select
            value={s.shapes[k] ?? 0}
            onChange={(ev) =>
              patch({
                shapes: times(64).map((i) =>
                  k === i ? +ev.target.value : (s.shapes[i] ?? 0),
                ),
              })
            }
          >
            {["Inherit", "None", "Grid", "Silhouette"].map((v, i) => (
              <option value={i} key={v}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>
    </>
  );
}
function Rules({ p, v, change, report }: Props) {
  const s = p.studio,
    a = s.custom,
    [j, pick] = useState(0),
    i = Math.max(0, Math.min(a.length - 1, j)),
    r = a[i],
    [mask, test] = useState(0);
  const e = s.effects,
    coverage = v.data.coverage;
  const patch = (d: Partial<Studio>) => change({ studio: { ...s, ...d } });
  const edit = (d: Partial<Rule>) =>
    patch({ custom: a.map((t, l) => (i === l ? { ...t, ...d } : t)) });
  const shift = (by: number) => {
    const m = a.slice();
    m.splice(i + by, 0, ...m.splice(i, 1));
    patch({ custom: m });
    pick(i + by);
  };
  const [rules, store] = usePref<Rule[]>("rules", []);
  const next = (keys: number[]) =>
    test(keys[(keys.indexOf(mask) + 1) % keys.length]);
  const grid = (active: boolean) => (
    <div className="neighbors">
      {[7, 0, 1, 6, -1, 2, 5, 4, 3].map((b) => {
        const bit = 1 << b;
        return b === -1 ? (
          <Thumb
            key={b}
            v={v}
            k={active ? r.piece : v.data.lookup[mask]}
            f={0}
            scale={52}
          />
        ) : (
          <button
            key={b}
            aria-label={
              (active ? "Require " : "Test ") +
              ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][b]
            }
            aria-pressed={!!((active ? r.required : mask) & bit)}
            onClick={() =>
              active
                ? edit({
                    required:
                      r.required & bit
                        ? r.required ^ bit
                        : r.excluded & bit
                          ? r.required
                          : r.required | bit,
                    excluded:
                      r.required & bit ? r.excluded | bit : r.excluded & ~bit,
                  })
                : test(mask ^ bit)
            }
          >
            {active
              ? r.required & bit
                ? "Yes"
                : r.excluded & bit
                  ? "No"
                  : "Any"
              : mask & bit
                ? "Yes"
                : "No"}
          </button>
        );
      })}
    </div>
  );
  return (
    <>
      <div className="options">
        <label>
          Automatic connections
          <select
            value={p.rules}
            onChange={(ev) => change({ rules: +ev.target.value })}
          >
            <option value="8">Eight neighbors</option>
            <option value="4">Four sides</option>
            <option value="0">Off · fill only</option>
          </select>
        </label>
        <label>
          Interior
          <select
            value={e.fixed ?? 0}
            onChange={(ev) =>
              patch({ effects: { ...e, fixed: +ev.target.value } })
            }
          >
            <option value="0">Weighted variants</option>
            <option value="1">Fixed fill</option>
          </select>
        </label>
        {!!e.fixed && (
          <label>
            Fill
            <select
              value={e.fill ?? 0}
              onChange={(ev) =>
                patch({ effects: { ...e, fill: +ev.target.value } })
              }
            >
              {times(10).map((t) => (
                <option value={t} key={t}>
                  {t + 1}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="chips">
        {[
          ["only", "Custom only"],
          ["freeze", "Freeze Unity brush"],
        ].map(([k, t]) => (
          <button
            key={k}
            aria-pressed={!!e[k]}
            onClick={() => patch({ effects: { ...e, [k]: +!e[k] } })}
          >
            {t}
          </button>
        ))}
      </div>
      {!!e.only && (
        <label>
          Fallback tile
          <select
            value={e.fallback ?? 0}
            onChange={(ev) =>
              patch({ effects: { ...e, fallback: +ev.target.value } })
            }
          >
            {times(56).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      )}
      <div className="group">
        <div className="bar">
          <h2>Priority · {a.length} / 64</h2>
          <button
            disabled={a.length >= 64}
            onClick={() => {
              patch({
                custom: [
                  ...a,
                  {
                    required: 1,
                    excluded: 0,
                    piece: 0,
                    still: false,
                    muted: false,
                    collision: 0,
                  },
                ],
              });
              pick(a.length);
            }}
          >
            Add rule
          </button>
        </div>
        {!p.rules && <p>Enable automatic connections to use rules.</p>}
        {a.map((c, x) => (
          <button
            className="full"
            key={x}
            aria-pressed={x === i}
            onClick={() => pick(x)}
          >
            {x + 1}. Tile {c.piece}
            <Thumb v={v} k={c.piece} f={0} scale={24} />
            {c.muted ? "Muted" : (coverage.hits[x] ?? 0) + " wins"}
          </button>
        ))}
        {r && (
          <>
            <div className="chips">
              <button disabled={!i} onClick={() => shift(-1)}>
                Higher
              </button>
              <button disabled={i === a.length - 1} onClick={() => shift(1)}>
                Lower
              </button>
              <button
                aria-pressed={r.muted}
                onClick={() => edit({ muted: !r.muted })}
              >
                Mute
              </button>
              <button
                onClick={() => patch({ custom: a.filter((_, x) => x !== i) })}
              >
                Remove
              </button>
            </div>
            <div className="options">
              <div>
                <p>Cycle Yes, No and Any to define neighbors.</p>
                {grid(true)}
              </div>
              <div>
                <label>
                  Output tile
                  <select
                    value={r.piece}
                    onChange={(ev) => edit({ piece: +ev.target.value })}
                  >
                    {times(56).map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Unity collision
                  <select
                    value={r.collision}
                    onChange={(ev) => edit({ collision: +ev.target.value })}
                  >
                    {["Inherit", "None", "Grid"].map((v, j) => (
                      <option key={v} value={j}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="full"
                  aria-pressed={r.still}
                  onClick={() => edit({ still: !r.still })}
                >
                  Static Unity tile
                </button>
              </div>
            </div>
          </>
        )}
        <div className="chips">
          <button
            onClick={() => {
              store(a);
              report("Rules saved locally");
            }}
          >
            Save rules
          </button>
          <button
            disabled={!rules.length}
            onClick={() => patch({ custom: rules })}
          >
            Load rules
          </button>
        </div>
      </div>
      <div className="group">
        <h2>Test 256 masks</h2>
        <p>
          Mask {mask} resolves to tile {v.data.lookup[mask]}. Gaps use{" "}
          {e.only ? "the fallback" : "automatic connections"}.
        </p>
        {grid(false)}
        <div className="chips">
          <button
            disabled={!coverage.overlap.length}
            onClick={() => next(coverage.overlap)}
          >
            Overlaps · {coverage.overlap.length}
          </button>
          <button
            disabled={!coverage.gaps.length}
            onClick={() => next(coverage.gaps)}
          >
            Gaps · {coverage.gaps.length}
          </button>
        </div>
      </div>
    </>
  );
}
function Quality({ p, change, go, tile, v, report }: Props) {
  const [q, update] = useState<{
    seams: { tile: number; pixels: number }[];
    moving: number[];
    empty: number[];
    bytes: number;
  }>();
  useEffect(() => {
    let active = true;
    api<any>("inspect", { project: p })
      .then((x) => {
        if (active) update(x);
      })
      .catch((e) => report(String(e)));
    return () => {
      active = false;
    };
  }, [p, report]);
  const s = p.studio;
  return q ? (
    <>
      <p>
        {(q.bytes / 1024).toFixed(1)} KiB PNG · {q.moving.length} moving tiles ·{" "}
        {q.empty.length} transparent on frame one
      </p>
      <h2>{q.seams.length} fills or bases with unmatched edges</h2>
      <div className="chips">
        {q.seams.map((x) => (
          <button
            key={x.tile}
            onClick={() => {
              tile(x.tile);
              go("Pixels");
            }}
          >
            <Thumb v={v} k={x.tile} f={0} />
            {x.tile} · {x.pixels}px
          </button>
        ))}
      </div>
      <button
        className="full"
        disabled={p.view === "iso"}
        aria-pressed={!!s.effects.repair}
        onClick={() =>
          change({
            studio: {
              ...s,
              effects: { ...s.effects, repair: +!s.effects.repair },
            },
          })
        }
      >
        Match opposite edges
      </button>
      <p>
        Skips hand edits and isometric tiles. Turn off to restore the generated
        edges.
      </p>
      <h2>Project compatibility</h2>
      <p>
        {s.layers.length + (s.work.advanced?.parts.length ?? 0)} layers ·{" "}
        {Object.keys(s.edits).length} custom frames · {s.locked.length} locks ·{" "}
        {v.data.coverage.overlap.length} overlapping rule masks
      </p>
      {p.legacy != null && (
        <p>
          Unity JSON retained. Review layer patterns, custom artwork, materials,
          imported rules and collision settings before export. Unity object
          references remain in the original document.
        </p>
      )}
      <button className="full" onClick={() => go("Rules")}>
        Check rule coverage
      </button>
    </>
  ) : (
    <p>Checking 64 tiles…</p>
  );
}
function Output({ p, change, v }: Props) {
  const hollow = !!p.studio.effects.hollow,
    ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!,
      g = c.getContext("2d")!,
      n = v.p.size,
      w = hollow ? 20 : 8;
    c.width = w * n;
    c.height = 8 * n;
    (hollow ? v.data.hollow : times(64)).forEach((k, i) => {
      if (k >= 0)
        g.drawImage(
          v.img,
          (k % 8) * n,
          Math.floor(k / 8) * n,
          n,
          n,
          (i % w) * n,
          Math.floor(i / w) * n,
          n,
          n,
        );
    });
  }, [v, hollow]);
  return (
    <>
      <div className="chips">
        {["Compact", "Hollow"].map((label, i) => (
          <button
            key={i}
            aria-pressed={!!i === hollow}
            onClick={() =>
              change({
                studio: {
                  ...p.studio,
                  effects: { ...p.studio.effects, hollow: i },
                },
              })
            }
          >
            {label}
          </button>
        ))}
      </div>
      <p>
        {p.size * (hollow ? 20 : 8)} × {p.size * 8 * p.frames} px · {p.frames}{" "}
        frames stacked vertically · Showing frame one
      </p>
      <canvas ref={ref} className="output" aria-label="Sheet preview" />
      <p>
        Hollow includes every logical tile. Engine exports also include
        Hollow.png when selected.
      </p>
      <h3>Additional export files</h3>
      {Object.entries({
        lighting: "Lighting maps and alpha mask",
        manifest: "Editable settings JSON",
        split: "Unity map with three layers",
      }).map(([key, title]) => (
        <label key={key} className="toggle">
          <input
            type="checkbox"
            checked={!!p.studio.work.values[key]}
            onChange={(ev) =>
              change({
                studio: {
                  ...p.studio,
                  work: {
                    ...p.studio.work,
                    values: {
                      ...p.studio.work.values,
                      [key]: +ev.target.checked,
                    },
                  },
                },
              })
            }
          />
          {title}
        </label>
      ))}
      <p>
        Set the emission cutoff in Lighting. Build the Unity palette to create
        Studio Map.prefab with Background, Terrain and Details. Rebuilding
        replaces this generated map. Duplicate it before editing.
      </p>
    </>
  );
}
