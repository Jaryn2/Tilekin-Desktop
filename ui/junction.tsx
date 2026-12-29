import React, { useEffect, useState } from "react";
import { type Tools, type Sheet, pixels, times } from "./studio";
import { api, color } from "./model";
import { sample, materials } from "./collection";
import catalog from "./catalog.json";

type Pair = {
  a: number;
  b: number;
  width: number;
  amount: number;
  edge: number;
};
export type Junction = {
  surfaces: number[][];
  pairs: Pair[];
  map: number[];
  sides: boolean;
  fps: number;
};
export function Junctions({ p, v, change, report }: Tools & { v: Sheet }) {
  const j = p.studio.junction,
    n = j.surfaces.length;
  const [lib, pick] = useState(0),
    [sel, select] = useState(0),
    [brush, choose] = useState(0),
    [imgs, show] = useState<string[]>([]),
    [t, tick] = useState(0),
    [play, start] = useState(false);
  const a = Math.min(brush, n - 1),
    idx = Math.min(sel, j.pairs.length - 1),
    pair = j.pairs[idx];
  const set = (d: Partial<Junction>, key = "") =>
    change({ studio: { ...p.studio, junction: { ...j, ...d } } }, key);
  const edit = (d: Partial<Pair>, key = "") =>
    set(
      { pairs: j.pairs.map((r, i) => (i === idx ? { ...r, ...d } : r)) },
      key,
    );
  const stripe = (len: number) =>
    times(49).map((i) => Math.floor(((i % 7) * len) / 7));
  const map = j.map.length ? j.map : stripe(n);
  const add = (art: number[]) => {
    const pairs = j.pairs.slice();
    for (let i = 0; i < n; i++)
      pairs.push({
        a: i,
        b: n,
        width: Math.min(4, p.size),
        amount: 65,
        edge: 5,
      });
    set({
      surfaces: [...j.surfaces, art],
      pairs,
      map: n < 2 ? stripe(n + 1) : map,
    });
    choose(n);
    select(j.pairs.length);
  };
  const foam = j.pairs.some((r) => r.edge === 2);
  useEffect(() => {
    if (n < 2) {
      show([]);
      return;
    }
    let alive = true;
    const timer = setTimeout(async () => {
      try {
        const result = [];
        for (const frame of times(foam ? 4 : 1)) {
          result.push(
            "data:image/png;base64," +
              (await api("junction", { project: p, frame })),
          );
          if (!alive) return;
        }
        show(result);
      } catch (err) {
        if (alive) report(String(err));
      }
    }, 60);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [p, n, foam, report]);
  useEffect(() => {
    if (play && foam) {
      const id = setInterval(
        () => tick((t) => (t + 1) % 4),
        1000 / (j.fps || 5),
      );
      return () => clearInterval(id);
    }
  }, [play, j.fps, foam]);
  return (
    <>
      <h2>Transition brushes · {n}/8</h2>
      <p>
        Add two or more surfaces. Pick a brush and paint the test grid. Unity
        builds a palette brush for each surface.
      </p>
      <div className="chips">
        <button
          disabled={n >= 8 || v.p !== p}
          onClick={() => add(pixels(v, 46, 0))}
        >
          Capture current fill
        </button>
        <select
          aria-label="Transition material"
          value={lib}
          onChange={(ev) => pick(+ev.target.value)}
        >
          {catalog.materials.map((m, i) => (
            <option key={i} value={i}>
              {m}
            </option>
          ))}
        </select>
        <button
          disabled={n >= 8}
          onClick={() =>
            sample(materials, lib, p.size)
              .then(add)
              .catch((e) => report(String(e)))
          }
        >
          Add surface
        </button>
        <button
          disabled={!n}
          onClick={() =>
            set({
              surfaces: j.surfaces.slice(0, -1),
              pairs: j.pairs.filter((r) => r.a < n - 1 && r.b < n - 1),
              map: n > 1 ? map.map((k) => (k === n - 1 ? 0 : k)) : [],
            })
          }
        >
          Remove last
        </button>
      </div>
      <div className="chips">
        {j.surfaces.map((art, i) => (
          <button key={i} aria-pressed={a === i} onClick={() => choose(i)}>
            <i
              style={{
                backgroundColor: color(art.find((x) => x >= 0) ?? 0),
                width: 18,
                height: 18,
              }}
            />
            Brush {i + 1}
          </button>
        ))}
      </div>
      {n >= 2 && (
        <div className="options">
          <div>
            <div
              className="joinGrid"
              style={{
                backgroundImage: imgs.length
                  ? "url(" + imgs[foam ? t : 0] + ")"
                  : "none",
              }}
            >
              {map.map((k, i) => (
                <button
                  aria-label={"Cell " + (i + 1) + " brush " + (k + 1)}
                  key={i}
                  onClick={() =>
                    set({ map: map.map((c, x) => (x === i ? a : c)) })
                  }
                />
              ))}
            </div>
            <div className="chips">
              <button onClick={() => set({ map: stripe(n) })}>Stripes</button>
              <button
                onClick={() =>
                  set({
                    map: times(49).map(
                      (i) => (Math.floor(i / 7) + (i % 7)) % n,
                    ),
                  })
                }
              >
                Checkerboard
              </button>
              <button
                onClick={() =>
                  set({
                    map: times(49).map(
                      (i) =>
                        Math.max(
                          Math.abs((i % 7) - 3),
                          Math.abs(Math.floor(i / 7) - 3),
                        ) % n,
                    ),
                  })
                }
              >
                Island
              </button>
            </div>
          </div>
          <div>
            {pair && (
              <>
                <label>
                  Material pair
                  <select
                    value={idx}
                    onChange={(ev) => select(+ev.target.value)}
                  >
                    {j.pairs.map((q, i) => (
                      <option key={i} value={i}>
                        Brush {q.a + 1} + {q.b + 1}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Seam
                  <select
                    value={pair.edge}
                    onChange={(ev) => edit({ edge: +ev.target.value })}
                  >
                    {[
                      "Scatter",
                      "Moss",
                      "Foam",
                      "Mud",
                      "Wet rock",
                      "Fade",
                      "Hard edge",
                    ].map((v, i) => (
                      <option key={v} value={i}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Width · {pair.width}px
                  <input
                    type="range"
                    value={pair.width}
                    min={1}
                    max={p.size}
                    onChange={(ev) =>
                      edit({ width: +ev.target.value }, "join-width")
                    }
                  />
                </label>
                <label>
                  Mix · {pair.amount}%
                  <input
                    type="range"
                    value={pair.amount}
                    min={0}
                    max={100}
                    onChange={(ev) =>
                      edit({ amount: +ev.target.value }, "join-mix")
                    }
                  />
                </label>
              </>
            )}
            <button
              aria-pressed={!j.sides}
              onClick={() => set({ sides: !j.sides })}
            >
              Blend diagonals
            </button>
            {foam && (
              <>
                <button onClick={() => start(!play)}>
                  {play ? "Pause foam" : "Play foam"}
                </button>
                <label>
                  Foam · {j.fps || 5} fps
                  <input
                    type="range"
                    min={1}
                    max={60}
                    value={j.fps || 5}
                    onChange={(ev) => set({ fps: +ev.target.value }, "foam")}
                  />
                </label>
              </>
            )}
            <p>
              Engine folders include Transitions.png and the surface rules in
              Terrain.json. The main map stays unchanged.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
