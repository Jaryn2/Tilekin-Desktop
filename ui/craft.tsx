import { SceneTools } from "./scenes";
import React, { useEffect, useRef, useState } from "react";
import {
  Panel,
  Range,
  useTool,
  type Props,
  type Grade,
  type Point,
} from "./work";
import { pixels, times } from "./studio";
import { api, color } from "./model";
export function Art({ a, n }: { a: number[]; n: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current!.getContext("2d")!;
    g.clearRect(0, 0, n, n);
    a.forEach((c, i) => {
      if (c >= 0) {
        g.fillStyle = color(c);
        g.fillRect(i % n, Math.floor(i / n), 1, 1);
      }
    });
  }, [n, a]);
  return <canvas width={n} height={n} ref={ref} />;
}
function Grid({
  p,
  n,
  mask,
  set,
}: {
  p: number[];
  n: number;
  mask: number[];
  set: (a: number[], key: string) => void;
}) {
  const [draw, paint] = useState(false),
    [cursor, move] = useState(0);
  const stroke = useRef({ a: [] as number[], key: "" });
  const begin = () => {
    stroke.current = {
      a: mask.length ? mask.slice() : times(n * n).fill(0),
      key: "mask" + performance.now(),
    };
  };
  const mark = (i: number) => {
    const g = stroke.current;
    if (i < 0 || i >= n * n) return;
    move(i);
    g.a[i] = draw ? 0 : -1;
    set(g.a.slice(), g.key);
  };
  const drag = (ev: React.PointerEvent<HTMLDivElement>) => {
    if (!ev.currentTarget.hasPointerCapture(ev.pointerId)) return;
    const r = ev.currentTarget.getBoundingClientRect(),
      u = Math.floor(((ev.clientX - r.left) * n) / r.width),
      v = Math.floor(((ev.clientY - r.top) * n) / r.height);
    if (u >= 0 && u < n && v >= 0 && v < n) mark(u + n * v);
  };
  return (
    <>
      <div
        className="maskEditor"
        tabIndex={0}
        role="group"
        aria-label="Mask canvas"
        onPointerDown={(ev) => {
          ev.currentTarget.setPointerCapture(ev.pointerId);
          begin();
          drag(ev);
        }}
        onPointerMove={drag}
        onKeyDown={(ev) => {
          const keys: Record<string, number> = {
            ArrowLeft: -1,
            ArrowRight: 1,
            ArrowUp: -n,
            ArrowDown: n,
          };
          if (ev.key in keys) {
            ev.preventDefault();
            move(Math.min(n * n - 1, Math.max(0, cursor + keys[ev.key])));
          }
          if (ev.key === " ") {
            ev.preventDefault();
            begin();
            mark(cursor);
          }
        }}
      >
        <Art
          a={p.map((c, i) =>
            mask[i] < 0 ? ((c >> 2) & 0x3f3f3f) + 0x341323 : c,
          )}
          n={n}
        />
        <i
          style={{
            width: 100 / n + "%",
            height: 100 / n + "%",
            left: ((cursor % n) * 100) / n + "%",
            top: (Math.floor(cursor / n) * 100) / n + "%",
          }}
        />
      </div>
      <div className="chips">
        <button aria-pressed={!draw} onClick={() => paint(false)}>
          Mask pixels
        </button>
        <button aria-pressed={draw} onClick={() => paint(true)}>
          Reveal pixels
        </button>
        <button onClick={() => set([], "reset" + performance.now())}>
          Clear mask
        </button>
        <button
          onClick={() =>
            set(
              times(n * n).map((i) => (mask[i] < 0 ? 0 : -1)),
              "invert" + performance.now(),
            )
          }
        >
          Invert mask
        </button>
      </div>
      <p>Paint or use the arrow keys and Space. Dark areas are masked.</p>
    </>
  );
}
export function Recipes(props: Props) {
  const { p, v, change, go } = props,
    { s, w, e, write, range, ink } = useTool(props);
  const recipes = [
    "Grass",
    "Masonry",
    "Waves",
    "Crystal",
    "Checkers",
    "Bark",
    "Lava",
    "Pebbles",
    "Hatching",
    "Steel",
    "Blooms",
    "Patches",
  ];
  const active = e.recipe ?? 0;
  const set = (recipe: number) =>
    write({ values: { ...e, recipe }, sequence: [] }, "", {
      preset: 12,
      source: [],
    });
  const [slot, choose] = useState(0),
    n = p.size;
  return (
    <Panel
      title="Surface recipe"
      tools={
        <>
          <label>
            Recipe
            <select value={active} onChange={(ev) => set(+ev.target.value)}>
              <option value={0} disabled>
                Choose a generator
              </option>
              {recipes.map((r, i) => (
                <option key={r} value={i + 1}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <p>
            Choosing a recipe replaces the source and motion strip. Layers and
            edits stay. Undo restores the previous base.
          </p>
          {active > 0 && (
            <>
              <label className="bar">
                Surface ink
                <input
                  type="color"
                  value={color(p.ink)}
                  onChange={(ev) =>
                    change(
                      { ink: parseInt(ev.target.value.slice(1), 16) },
                      "recipeInk",
                    )
                  }
                />
              </label>
              {ink("accent", "Detail ink", 0xffd279)}
              {range("scale", "Pattern size", 1, 32, 4)}
              {range("detail", "Detail density", 0, 100, 30)}
              {range("rough", "Relief", 0, 100, 28)}
              {range("drift", "Motion per frame", -8, 8, 1)}
              <button onClick={() => change({ seed: (p.seed + 1) >>> 0 })}>
                Next seed
              </button>
            </>
          )}
          <h3>Linked edge art</h3>
          <label>
            Apply to
            <select value={slot} onChange={(ev) => choose(+ev.target.value)}>
              {[
                "North",
                "East",
                "South",
                "West",
                "Outer NE",
                "Outer SE",
                "Outer SW",
                "Outer NW",
                "Inner NE",
                "Inner SE",
                "Inner SW",
                "Inner NW",
              ].map((k, i) => (
                <option value={i} key={i}>
                  {k}
                </option>
              ))}
            </select>
          </label>
          <p>
            Draw a transparent overlay in Draw first. Visible pixels repeat on
            matching pieces.
          </p>
          <button
            disabled={!p.source.length}
            onClick={() =>
              write({
                links: times(Math.max(slot + 1, w.links.length)).map((i) =>
                  i === slot ? p.source : (w.links[i] ?? times(n * n).fill(-1)),
                ),
              })
            }
          >
            Link source artwork
          </button>
          <button
            disabled={!w.links.length}
            onClick={() => write({ links: [] })}
          >
            Clear links
          </button>
        </>
      }
    >
      <div className="coverFrame">
        <img src={v.img.src} alt="Generated atlas" />
      </div>
      <div className="chips">
        <button onClick={() => go("Batch variations")}>
          Generate variations
        </button>
        <button onClick={() => go("Materials")}>Edit layers</button>
      </div>
      <p>
        Seed {p.seed} · {n}px · {s.layers.length} material layers
      </p>
    </Panel>
  );
}
export function Motion(props: Props) {
  const { p, change, report, v } = props,
    { w, e, fx, write, range, toggle, select, s } = useTool(props);
  const [index, at] = useState(0),
    [play, start] = useState(false),
    [cell, tile] = useState(46),
    [tab, show] = useState(0);
  const f = Math.min(index, p.frames - 1),
    key = w.keys[f] ?? [0, 0, 0, 0],
    n = p.size;
  useEffect(() => {
    if (play) {
      const t = setInterval(() => at((i) => (i + 1) % p.frames), 1000 / p.fps);
      return () => clearInterval(t);
    }
  }, [play, p.frames, p.fps]);
  const strip = async (file: File) => {
    const img = await createImageBitmap(file);
    try {
      const grid =
          img.width % n === 0 &&
          img.height % n === 0 &&
          Math.min(img.width, img.height) > n &&
          img.width * img.height <= 16 * n * n,
        h = grid ? n : Math.min(img.width, img.height),
        cols = img.width / h,
        count = cols * (img.height / h);
      if (!Number.isInteger(count) || count < 2 || count > 16)
        throw Error(
          "Choose 2–16 square frames in a strip or a grid at the current tile size.",
        );
      const c = document.createElement("canvas");
      c.width = n;
      c.height = n;
      const g = c.getContext("2d")!;
      g.imageSmoothingEnabled = false;
      const sequence = times(count).map((i) => {
        g.clearRect(0, 0, n, n);
        g.drawImage(
          img,
          (i % cols) * h,
          Math.floor(i / cols) * h,
          h,
          h,
          0,
          0,
          n,
          n,
        );
        const a = g.getImageData(0, 0, n, n).data;
        return times(n * n).map((j) =>
          a[j * 4 + 3] < 128
            ? -1
            : (a[j * 4] << 16) + (a[j * 4 + 1] << 8) + a[j * 4 + 2],
        );
      });
      const a = w.advanced,
        master = a?.parts.find((l) => l.type === 1 && !l.classic && l.visible);
      const advanced =
        a && master
          ? {
              ...a,
              parts: a.parts.map((l) =>
                l === master
                  ? {
                      ...l,
                      flat: false,
                      art: {
                        name: file.name,
                        size: n,
                        cell: -1,
                        frame: -1,
                        pixels: sequence[0],
                      },
                    }
                  : l,
              ),
              single: { ...a.single, enabled: true },
            }
          : null;
      change({
        ...(advanced ? {} : { source: sequence[0] }),
        frames: count,
        studio: {
          ...s,
          holds: [],
          order: [],
          effects: { ...s.effects, catalog: 0 },
          work: { ...w, advanced, sequence, values: { ...e, recipe: 0 } },
        },
      });
      start(false);
      at(0);
      report("Loaded " + count + " source frames");
    } finally {
      img.close();
    }
  };
  return (
    <Panel
      title="Motion tools"
      tools={
        <>
          <label>
            Mode
            <select
              value={tab}
              onChange={(ev) => {
                show(+ev.target.value);
                start(false);
              }}
            >
              {["Keyframes", "Motion mask", "Source strip", "Particles"].map(
                (s, j) => (
                  <option value={j} key={s}>
                    {s}
                  </option>
                ),
              )}
            </select>
          </label>
          {tab === 0 && (
            <>
              {select("ease", "Interpolation", ["Linear", "Hold", "Smooth"])}
              <p>
                Each key shifts pixels within each tile. Edits and locks take
                precedence.
              </p>
              <button
                disabled={play}
                onClick={() => write({ keys: { ...w.keys, [f]: key } })}
              >
                {w.keys[f] ? "Update key" : "Add keyframe"}
              </button>
              {["Shift X", "Shift Y", "Lightness", "Fade %"].map((label, i) => (
                <Range
                  key={i}
                  {...{ label }}
                  min={i === 3 ? 0 : i < 2 ? -n : -100}
                  max={i < 2 ? n : 100}
                  value={key[i]}
                  set={(x) => {
                    start(false);
                    write(
                      {
                        keys: {
                          ...w.keys,
                          [f]: key.map((v, j) => (i === j ? x : v)),
                        },
                      },
                      "key" + f + "_" + i,
                    );
                  }}
                />
              ))}
              <button
                disabled={!w.keys[f]}
                onClick={() => {
                  const keys = { ...w.keys };
                  delete keys[f];
                  write({ keys });
                }}
              >
                Remove key
              </button>
            </>
          )}
          {tab === 1 && (
            <p>
              The mask freezes selected pixels at frame one across all generated
              tiles.
            </p>
          )}
          {tab === 2 && (
            <>
              <p>
                Import 2–16 square frames in a strip or a grid at the current
                tile size. This sets the source, order and holds. A stack
                without a visible Advanced surface switches to single-tile mode.
                Undo restores the previous stack.
              </p>
              <input
                type="file"
                accept="image/png"
                aria-label="Motion strip"
                onChange={(ev) => {
                  const file = ev.target.files?.[0];
                  if (file) strip(file).catch((err) => report(String(err)));
                  ev.target.value = "";
                }}
              />
              <button
                disabled={!w.sequence.length}
                onClick={() => write({ sequence: [] })}
              >
                Remove strip · {w.sequence.length}
              </button>
            </>
          )}
          {tab === 3 && (
            <>
              <label>
                Emitter
                <select
                  value={s.effects.ambient ?? 0}
                  onChange={(ev) =>
                    change({
                      studio: {
                        ...s,
                        effects: { ...s.effects, ambient: +ev.target.value },
                      },
                    })
                  }
                >
                  {[
                    "Off",
                    "Petals",
                    "Leaves",
                    "Sparks",
                    "Bubbles",
                    "Embers",
                    "Pollen",
                    "Fireflies",
                    "Sand",
                    "Ash",
                    "Splashes",
                  ].map((a, i) => (
                    <option value={i} key={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </label>
              {(["wind", "density"] as const).map((k) => (
                <Range
                  key={k}
                  label={k === "wind" ? "Wind drift" : "Particle density"}
                  value={s.effects[k] ?? (k === "wind" ? 0 : 15)}
                  min={k === "wind" ? -100 : 0}
                  max={100}
                  set={(x) =>
                    change(
                      { studio: { ...s, effects: { ...s.effects, [k]: x } } },
                      k,
                    )
                  }
                />
              ))}{" "}
            </>
          )}
          {toggle("contact", "Play on contact")}
          {!!e.contact &&
            range("duration", "Contact duration · ms", 100, 5000, 800)}
          <p>
            Test contact in Playtest or with the exported Unity scene component.
          </p>
          <button onClick={() => props.go("Animation")}>Frame timing</button>
        </>
      }
    >
      {tab === 1 ? (
        <Grid
          p={pixels(v, cell, 0)}
          n={n}
          mask={w.mask}
          set={(mask, key) => write({ mask }, key)}
        />
      ) : (
        <div className="artboard">
          <Art n={n} a={pixels(v, cell, f)} />
        </div>
      )}
      <div className="chips">
        <button
          disabled={p.frames === 1 || tab === 1}
          onClick={() => start(!play)}
        >
          {play ? "Pause preview" : "Play preview"}
        </button>
        {times(p.frames).map((i) => (
          <button
            key={i}
            aria-pressed={f === i}
            onClick={() => {
              start(false);
              at(i);
            }}
          >
            {i + 1}
            {w.keys[i] ? " ◆" : ""}
          </button>
        ))}
      </div>
      <Range label="Preview tile" min={0} max={63} value={cell} set={tile} />
      <Range
        label="Motion frames"
        min={1}
        max={16}
        value={p.frames}
        set={(frames) => change({ frames }, "frames")}
      />
    </Panel>
  );
}
export function Grades(props: Props) {
  const { p, change, v, go } = props,
    { s, w, write } = useTool(props);
  const [index, choose] = useState(0),
    [layer, pick] = useState(0);
  const a = w.grades,
    i = Math.min(index, a.length - 1),
    g = a[i],
    j = Math.min(layer, s.layers.length - 1),
    l = s.layers[j];
  const patch = (d: Partial<Grade>, key = "") =>
    write({ grades: a.map((q, k) => (i === k ? { ...q, ...d } : q)) }, key);
  const layerChange = (d: Partial<typeof l>, key = "") =>
    change(
      {
        studio: {
          ...s,
          layers: s.layers.map((q, k) => (j === k ? { ...q, ...d } : q)),
        },
      },
      key,
    );
  return (
    <Panel
      title="Adjustment stack"
      tools={
        <>
          <button
            disabled={a.length >= 32}
            onClick={() => {
              choose(a.length);
              write({
                grades: [
                  ...a,
                  {
                    visible: true,
                    hue: 0,
                    saturation: 0,
                    contrast: 0,
                    light: 0,
                    warmth: 0,
                  },
                ],
              });
            }}
          >
            Add adjustment
          </button>
          {g && (
            <>
              <label>
                Adjustment
                <select value={i} onChange={(ev) => choose(+ev.target.value)}>
                  {a.map((q, k) => (
                    <option value={k} key={k}>
                      Grade {k + 1}
                      {q.visible ? "" : " · Off"}
                    </option>
                  ))}
                </select>
              </label>
              <div className="chips">
                <button
                  aria-pressed={g.visible}
                  onClick={() => patch({ visible: !g.visible })}
                >
                  Enabled
                </button>
                <button
                  disabled={!i}
                  onClick={() => {
                    const b = a.slice();
                    b.splice(i - 1, 0, ...b.splice(i, 1));
                    write({ grades: b });
                    choose(i - 1);
                  }}
                >
                  Move up
                </button>
                <button
                  onClick={() => write({ grades: a.filter((_, k) => k !== i) })}
                >
                  Remove grade
                </button>
              </div>
              {(
                ["hue", "light", "saturation", "contrast", "warmth"] as const
              ).map((k) => (
                <Range
                  key={k}
                  label={"Grade " + k}
                  min={k === "hue" ? -180 : -100}
                  max={k === "hue" ? 180 : 100}
                  value={g[k]}
                  set={(x) => patch({ [k]: x }, k + i)}
                />
              ))}
            </>
          )}
          <h3>Layer placement</h3>
          {l ? (
            <>
              <label>
                Layer
                <select value={j} onChange={(ev) => pick(+ev.target.value)}>
                  {s.layers.map((m, k) => (
                    <option value={k} key={k}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset disabled={l.locked}>
                <label>
                  Placement
                  <select
                    value={l.zone ?? 0}
                    onChange={(ev) => layerChange({ zone: +ev.target.value })}
                  >
                    {[
                      "Everywhere",
                      "Center",
                      "Rim",
                      "Upper half",
                      "Lower half",
                      "Interior",
                    ].map((m, k) => (
                      <option value={k} key={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>
                <Range
                  label="Vertical travel"
                  value={l.rise ?? 0}
                  min={-16}
                  max={16}
                  set={(x) => layerChange({ rise: x }, "rise")}
                />
                <div className="chips">
                  <button
                    onClick={() =>
                      layerChange({ turn: ((l.turn ?? 0) + 1) % 4 })
                    }
                  >
                    Turn 90°
                  </button>
                  <button
                    aria-pressed={!!l.flip}
                    onClick={() => layerChange({ flip: !l.flip })}
                  >
                    Flip layer
                  </button>
                </div>
              </fieldset>
              {l.locked && <p>Unlock this layer in Materials to edit it.</p>}
            </>
          ) : (
            <button onClick={() => go("Materials")}>
              Add a material first
            </button>
          )}
        </>
      }
    >
      {l && !l.locked ? (
        <Grid
          p={pixels(v, 46, 0)}
          n={p.size}
          mask={l.mask ?? []}
          set={(mask, key) => layerChange({ mask }, key)}
        />
      ) : (
        <div className="artboard">
          <Art n={p.size} a={pixels(v, 46, 0)} />
        </div>
      )}
      <p>
        Preview of fill 46. Layer masks hide only the selected layer. Grades are
        applied in order to the full set.
      </p>
    </Panel>
  );
}
export function Simulation(props: Props) {
  const { p, v, report, go } = props,
    { w, e, write, fx, toggle, range, select } = useTool(props);
  const [poly, plot] = useState<Point[]>(w.polygon),
    [x, setX] = useState(50),
    [y, setY] = useState(50);
  useEffect(() => plot(w.polygon), [w.polygon]);
  const apply = async (polygon: Point[]) => {
    try {
      const studio = {
        ...p.studio,
        work: { ...w, polygon },
        effects: { ...p.studio.effects, collision: polygon.length ? 2 : 1 },
      };
      await api("validate", { project: { ...p, studio } });
      props.change({ studio });
      plot(polygon);
      report("Collider saved");
    } catch (e) {
      report(String(e));
    }
  };
  return (
    <Panel
      title="Scene behavior"
      tools={
        <>
          {select("season", "Season", ["Summer", "Autumn", "Winter", "Spring"])}
          {select("phaseLight", "Time", ["Day", "Dusk", "Night", "Dawn"])}
          {toggle("clock", "Cycle day and night")}
          {!!e.clock && (
            <>
              {range("dayLength", "Day length · seconds", 4, 300, 60)}
              {toggle("seasons", "Advance season each day")}
            </>
          )}
          {toggle("frozen", "Frozen ground")}
          <SceneTools {...props} />
          {toggle("contact", "Play on contact")}
          {toggle("repairTime", "Regrow broken tiles")}
          {!!e.repairTime && range("regrow", "Regrowth · seconds", 1, 60, 4)}
          <p>
            Scene controls run in Playtest. In Unity, add StudioWorld to the
            Tilemap and assign the exported brush.
          </p>
          <button className="primary full" onClick={() => go("Playtest")}>
            Open Playtest
          </button>
        </>
      }
    >
      <h3>Custom collider</h3>
      <p>
        Place points in order around the solid area, then apply. Origin is
        bottom left.
      </p>
      <svg
        className="poly"
        viewBox="0 0 100 100"
        aria-label="Collider editor"
        onClick={(ev) => {
          const r = ev.currentTarget.getBoundingClientRect();
          if (poly.length < 32)
            plot([
              ...poly,
              [
                Math.round(((ev.clientX - r.left) / r.width) * 100) / 100,
                Math.round(((r.bottom - ev.clientY) / r.height) * 100) / 100,
              ],
            ]);
        }}
      >
        <image
          href={v.img.src}
          width={800}
          height={800 * v.p.frames}
          x={-600}
          y={-500}
        />
        <polygon
          points={poly
            .map(([x, y]) => [x * 100, 100 - y * 100].join(","))
            .join(" ")}
          fill="#ffbd4255"
          stroke="#fdba49"
          strokeWidth={1}
        />
        {poly.map(([x, y], i) => (
          <circle key={i} cx={100 * x} cy={100 - y * 100} r={1.7} fill="#fff" />
        ))}
      </svg>
      <div className="chips">
        <button
          onClick={() =>
            plot([
              [0, 0],
              [1, 0],
              [1, 1],
            ])
          }
        >
          Right slope
        </button>
        <button
          onClick={() =>
            plot([
              [0, 0],
              [1, 0],
              [0, 1],
            ])
          }
        >
          Left slope
        </button>
        <button
          onClick={() =>
            plot([
              [0, 0.8],
              [1, 0.8],
              [1, 1],
              [0, 1],
            ])
          }
        >
          Thin ledge
        </button>
      </div>
      <details>
        <summary>Enter a vertex by position</summary>
        <Range label="X percent" value={x} set={setX} min={0} max={100} />
        <Range label="Y percent" value={y} set={setY} min={0} max={100} />
        <button
          disabled={poly.length >= 32}
          onClick={() => plot([...poly, [x / 100, y / 100]])}
        >
          Add vertex
        </button>
      </details>
      <div className="chips">
        <button disabled={!poly.length} onClick={() => plot(poly.slice(0, -1))}>
          Undo point
        </button>
        <button disabled={poly.length < 3} onClick={() => apply(poly)}>
          Apply polygon
        </button>
        <button onClick={() => apply([])}>Use grid</button>
      </div>
      <p>
        {w.polygon.length
          ? w.polygon.length + " vertices saved"
          : "Grid or sprite collision"}{" "}
        · {poly.length} draft points
      </p>
    </Panel>
  );
}
