import React, { useState } from "react";
import styles from "./styles.json";
import { api, color } from "./model";
import { type Tools, times } from "./studio";
export type Art = typeof styles.Woodcut;
type Pattern = Art["layers"][number];
const marks = [
  "Painted",
  "Solid",
  "Flecks",
  "Pebbles",
  "Waves",
  "Scales",
  "Weave",
  "Diamonds",
  "Stripes",
  "Patches",
  "Bricks",
  "Hatching",
];
export function ArtEditor({ p, change, report }: Tools) {
  const [idx, pick] = useState(0),
    [ink, select] = useState(4),
    s = p.studio,
    a = s.look;
  const apply = (look: Art | null, group = "") =>
    change({ studio: { ...s, look } }, group);
  const set = (d: Partial<Art>, group = "") =>
    a && apply({ ...a, ...d }, group);
  const layers = a?.layers ?? [],
    i = Math.max(0, Math.min(idx, layers.length - 1)),
    l = layers[i];
  const edit = (d: Partial<Pattern>, group = "") =>
    set(
      { layers: layers.map((q, j) => (i === j ? { ...q, ...d } : q)) },
      group + i,
    );
  const ramp = (inks: number[], patch: (v: number[]) => void) => (
    <div className="chips">
      {inks.map((v, j) => (
        <input
          key={j}
          aria-label={"Color " + (j + 1)}
          type="color"
          value={color(v)}
          onChange={(ev) =>
            patch(
              inks.map((t, k) =>
                k === j ? parseInt(ev.target.value.slice(1), 16) : t,
              ),
            )
          }
        />
      ))}
    </div>
  );
  function slider(key: string, lo: number, hi: number, layer = false) {
    const obj = (layer ? l : a) as unknown as Record<string, number>;
    return (
      <label className="range" key={key}>
        {key} · {obj[key]}
        <input
          type="range"
          min={lo}
          max={hi}
          value={obj[key]}
          onChange={(ev) =>
            (layer ? edit : set)({ [key]: +ev.target.value }, key)
          }
        />
      </label>
    );
  }
  return (
    <>
      <p>
        Apply a starting style, then edit its contour, inks and repeating
        patterns.
      </p>
      <div className="chips">
        {Object.entries(styles).map(([name, style]) => (
          <button
            key={name}
            onClick={() => {
              apply(style);
              pick(0);
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="chips">
        <button
          onClick={async () => {
            try {
              const look = await api<Art | null>("importStyle");
              if (look) {
                apply(look);
                pick(0);
                report("Style imported. Undo to restore the previous look.");
              }
            } catch (err) {
              report(String(err));
            }
          }}
        >
          Import style
        </button>
        <button
          disabled={!a}
          onClick={() =>
            api("exportStyle", { project: p })
              .then((path) => path && report("Style saved to " + path))
              .catch((e) => report(String(e)))
          }
        >
          Export style
        </button>
      </div>
      {a && (
        <>
          <div className="chips">
            <button
              aria-pressed={a.enabled}
              onClick={() => set({ enabled: !a.enabled })}
            >
              {a.enabled ? "Style on" : "Style off"}
            </button>
            <button onClick={() => apply(null)}>Remove</button>
          </div>
          <details open>
            <summary>Patterns · {layers.length}</summary>
            <div className="results">
              {layers.map((v, j) => (
                <button key={j} aria-pressed={j === i} onClick={() => pick(j)}>
                  {v.name || marks[v.mark]}
                  <small>{v.visible ? v.opacity + "%" : "Hidden"}</small>
                </button>
              ))}
            </div>
            <button
              className="full"
              disabled={layers.length >= 32}
              onClick={() => {
                set({ layers: [...layers, l ?? styles.Woodcut.layers[0]] });
                pick(layers.length);
              }}
            >
              {l ? "Duplicate pattern" : "Add pattern"}
            </button>
            {l && (
              <>
                <div className="chips">
                  <button onClick={() => edit({ visible: !l.visible })}>
                    {l.visible ? "Hide" : "Show"}
                  </button>
                  <button
                    onClick={() =>
                      set({ layers: layers.filter((_, j) => j !== i) })
                    }
                  >
                    Delete
                  </button>
                  <button
                    disabled={!i}
                    onClick={() => {
                      const b = layers.slice();
                      b.splice(i - 1, 0, ...b.splice(i, 1));
                      set({ layers: b });
                      pick(i - 1);
                    }}
                  >
                    Earlier
                  </button>
                </div>
                <label>
                  Pattern
                  <select
                    value={l.mark}
                    onChange={(ev) => edit({ mark: +ev.target.value })}
                  >
                    {marks.map((m, j) => (
                      <option value={j} key={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Placement
                  <select
                    value={l.zone}
                    onChange={(ev) => edit({ zone: +ev.target.value })}
                  >
                    {[
                      "Surface",
                      "Interior",
                      "Border",
                      "North",
                      "East",
                      "South",
                      "West",
                      "Background",
                      "Everywhere",
                    ].map((m, j) => (
                      <option value={j} key={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Pattern blend
                  <select
                    value={l.blend}
                    onChange={(ev) => edit({ blend: +ev.target.value })}
                  >
                    {[
                      "Normal",
                      "Multiply",
                      "Screen",
                      "Overlay",
                      "Darken",
                      "Lighten",
                      "Cutout",
                    ].map((m, j) => (
                      <option value={j} key={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>
                {ramp(l.inks, (inks) => edit({ inks }, "inks"))}
                {l.mark === 0 && (
                  <>
                    <label>
                      Drawing ink
                      <select
                        value={ink}
                        onChange={(ev) => select(+ev.target.value)}
                      >
                        {times(7).map((n) => (
                          <option value={n} key={n}>
                            {n ? color(l.inks[n - 1]) : "Erase"}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div
                      className="pattern"
                      style={{
                        gridTemplateColumns: "repeat(" + l.grid + ",1fr)",
                      }}
                    >
                      {l.pixels.map((c, j) => (
                        <button
                          key={j}
                          aria-label={"Pattern pixel " + j}
                          style={{
                            background: c
                              ? color(l.inks[c - 1])
                              : "var(--raised)",
                          }}
                          onClick={() =>
                            edit({
                              pixels: l.pixels.map((k, h) =>
                                h === j ? ink : k,
                              ),
                            })
                          }
                        />
                      ))}
                    </div>
                  </>
                )}
                {[
                  "opacity",
                  "width",
                  "coverage",
                  "warp",
                  "across",
                  "down",
                  "rotation",
                  "band",
                  "inset",
                  "driftX",
                  "driftY",
                  "shiftX",
                  "shiftY",
                  "seed",
                ].map((k, j) =>
                  slider(
                    k,
                    [0, 1, 0, 0, 1, 1, 0, 1, 0, -64, -64, -64, -64, 0][j],
                    [
                      100, 100, 100, 100, 16, 16, 3, 64, 64, 64, 64, 64, 64,
                      999,
                    ][j],
                    true,
                  ),
                )}
                <div className="chips">
                  {(["mirror", "stagger", "followEdge"] as const).map((k) => (
                    <button
                      key={k}
                      aria-pressed={l[k]}
                      onClick={() => edit({ [k]: !l[k] })}
                    >
                      {k}
                    </button>
                  ))}
                </div>
              </>
            )}
          </details>
          <details>
            <summary>Contour and light</summary>
            <label>
              Contour
              <select
                value={a.contour}
                onChange={(ev) => set({ contour: +ev.target.value })}
              >
                {["Straight", "Scalloped", "Sawtooth", "Chipped", "Drawn"].map(
                  (x, j) => (
                    <option key={x} value={j}>
                      {x}
                    </option>
                  ),
                )}
              </select>
            </label>
            {a.contour === 4 &&
              a.profile.map((t, j) => (
                <label key={j}>
                  Point {j + 1}
                  <input
                    type="range"
                    min="0"
                    max="8"
                    value={t}
                    onChange={(ev) =>
                      set(
                        {
                          profile: a.profile.map((k, h) =>
                            h === j ? +ev.target.value : k,
                          ),
                        },
                        "point" + j,
                      )
                    }
                  />
                </label>
              ))}
            {(["ink", "light", "shade"] as const).map((k) => (
              <label className="bar" key={k}>
                {k}
                <input
                  type="color"
                  value={color(a[k])}
                  onChange={(ev) =>
                    set({ [k]: parseInt(ev.target.value.slice(1), 16) }, k)
                  }
                />
              </label>
            ))}
            {[
              "line",
              "depth",
              "repeats",
              "inset",
              "bevel",
              "angle",
              "relief",
            ].map((k, j) =>
              slider(k, j === 2 ? 1 : 0, [32, 32, 8, 32, 32, 360, 100][j]),
            )}
          </details>
          <details>
            <summary>Palette and dithering</summary>
            {ramp(a.palette, (palette) => set({ palette }, "inks"))}
            <label>
              Screen
              <select
                value={a.screen}
                onChange={(ev) => set({ screen: +ev.target.value })}
              >
                {["None", "Bayer", "Dots", "Diagonal", "Noise"].map((x, j) => (
                  <option key={x} value={j}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
            {slider("remap", 0, 100)}
            {slider("dither", 0, 100)}
            {slider("block", 1, 8)}
          </details>
        </>
      )}
    </>
  );
}
