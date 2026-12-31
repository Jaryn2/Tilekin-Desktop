import React, { useEffect, useRef, useMemo, useState } from "react";
import {
  type Context,
  Range,
  Grid,
  Toggle,
  Choice,
  download,
  source,
  useTask,
} from "./shared";
import { masks, solve, world, type Locks } from "./generate";
import {
  startGraph,
  block,
  evaluate,
  type GraphCache,
  type Block,
  type NodeKind,
} from "./graph";
import { color, api } from "../model";
import { pixels, useSheet } from "../studio";
import { edges, fix } from "./pixels";
import checker from "../../examples/plugins/checker.wat?raw";
import invert from "../../examples/plugins/invert.wat?raw";
import red from "../../examples/plugins/red.wat?raw";
const waters = [0x265379, 0xe1bf78, 0x4ba37f, 0xb5c6ca, 0x926543, 0xff8e67];
function ArtPreview({
  p,
  tiles,
  w,
  h,
}: {
  p: Context["p"];
  tiles: number[];
  w: number;
  h: number;
}) {
  const project = useMemo(
    () => ({ ...p, w, h, cells: tiles.map((k) => k !== 0) }),
    [p, w, h, tiles],
  );
  const [error, set] = useState("");
  const view = useSheet(project, set),
    ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (view?.p !== project || !ref.current) return;
    set("");
    const g = ref.current.getContext("2d")!,
      n = p.size;
    g.clearRect(0, 0, n * w, n * h);
    view.data.ids.forEach((k, i) =>
      g.drawImage(
        view.img,
        (k % 8) * n,
        Math.floor(k / 8) * n,
        n,
        n,
        (i % w) * n,
        Math.floor(i / w) * n,
        n,
        n,
      ),
    );
  }, [project, view]);
  return (
    <div className="pixelView">
      {error && <p role="alert">{error}</p>}
      <canvas
        ref={ref}
        width={p.size * w}
        height={p.size * h}
        aria-label="Preview with current tiles"
      />
    </div>
  );
}
export function Generator({
  p,
  change,
  report,
  solver,
}: Context & { solver: boolean }) {
  const [art, preview] = useState(false);
  const [seed, reseed] = useState(p.seed),
    [rules, allow] = useState(masks),
    [weights, weigh] = useState([3, 1, 6]),
    [locks, lock] = useState<Locks>(() =>
      solver && p.w + p.h > 4
        ? { 0: 0, [Math.min(40, p.w) * Math.min(40, p.h) - 1]: 2 }
        : ({} as Locks),
    ),
    [step, replay] = useState(100),
    [sea, flood] = useState(38),
    [count, settle] = useState(5),
    [dungeon, dig] = useState(false),
    [show, trace] = useState(true),
    [brush, paint] = useState("Land");
  const w = Math.min(40, p.w),
    h = Math.min(40, p.h);
  const scene = useMemo<{
    error?: string;
    tiles?: number[];
    sequence?: number[];
    route?: number[];
    summary?: string;
  }>(() => {
    try {
      if (solver) {
        const s = solve(w, h, seed, weights, rules, locks);
        return {
          ...s,
          route: [],
          summary:
            s.work + " propagation steps · " + s.backtracks + " backtracks",
        };
      }
      const s = world(w, h, seed, sea, count, dungeon);
      return {
        ...s,
        sequence: s.tiles.map((_, i) => i),
        summary:
          s.sites.length +
          " sites · " +
          (s.route.length - 1) +
          " steps to the goal",
      };
    } catch (e) {
      return { error: String(e) };
    }
  }, [seed, w, h, rules, weights, locks, sea, count, dungeon, solver]);
  const names = ["Water", "Shore", "Land"];
  const visible = new Set(
    scene.sequence?.slice(0, Math.ceil((scene.sequence.length * step) / 100)),
  );
  const { run } = useTask(report);
  return (
    <div className="duo">
      <section>
        <h2>
          {solver
            ? "Wave Function Collapse"
            : dungeon
              ? "Dungeon plan"
              : "Connected landscape"}
        </h2>
        <p>
          {solver
            ? "Paint required cells with the lock brush. Brighter squares are locked. Clear locks to start from scratch."
            : "The route connects the first settlement to the last. Water crossings become bridges."}
        </p>
        {scene.error && <p role="alert">{scene.error}</p>}
        <div
          tabIndex={0}
          role="region"
          aria-label="Scrollable preview"
          className="sceneGrid"
        >
          <Grid
            key={w + "-" + h}
            label="Terrain plan"
            w={w}
            colors={Array.from({ length: w * h }, (_, i) =>
              locks[i] !== undefined
                ? [0x479bd6, 0xffdf98, 0x97f5ad][locks[i]]
                : !visible.has(i)
                  ? 0x24303c
                  : show && scene.route?.includes(i)
                    ? 0xfff1ae
                    : waters[scene.tiles?.[i] ?? 0],
            )}
            select={
              solver
                ? (i) => {
                    const next = { ...locks };
                    if (brush === "Erase") delete next[i];
                    else next[i] = names.indexOf(brush);
                    lock(next);
                  }
                : undefined
            }
          />
        </div>
        <div className="legend">
          {(solver
            ? names
            : ["Water", "Shore", "Land", "Peak", "Road", "Site"]
          ).map((name, i) => (
            <span key={name}>
              <i style={{ background: color(waters[i]) }} />
              {name}
            </span>
          ))}
        </div>
        <p>
          {scene.summary} · {w} × {h}
        </p>
        {solver ? (
          <Range label="Replay decisions %" value={step} set={replay} />
        ) : (
          <Toggle name="Trace objective path" on={show} set={trace} />
        )}
        <Toggle name="Preview with current tiles" on={art} set={preview} />
        {art && scene.tiles && (
          <ArtPreview p={p} w={w} h={h} tiles={scene.tiles} />
        )}
        <p>
          Apply replaces the test map with land and water. Save the plan to keep
          all terrain types.
          {w !== p.w || h !== p.h
            ? " This tool crops the test area to 40 × 40."
            : ""}
        </p>
        <div className="actions">
          <button
            className="primary"
            disabled={!scene.tiles}
            onClick={() => {
              if (scene.tiles) {
                change({ w, h, cells: scene.tiles.map((k) => k !== 0) });
                report(
                  "Applied the complete map. Undo restores the previous layout.",
                );
              }
            }}
          >
            Apply map
          </button>
          <button
            disabled={!scene.tiles}
            onClick={() =>
              run(() =>
                download("Terrain-plan", "json", {
                  ...scene,
                  w,
                  h,
                  seed,
                  locks,
                  rules,
                  weights,
                  sea,
                  count,
                  dungeon,
                }),
              )
            }
          >
            Save plan
          </button>
        </div>
      </section>
      <section>
        <div className="actions">
          <label>
            Seed
            <input
              type="number"
              value={seed}
              onChange={(e) => reseed(+e.target.value >>> 0)}
            />
          </label>
          <button onClick={() => reseed((seed + 1) >>> 0)}>Next seed</button>
        </div>
        {solver ? (
          <>
            <Choice
              label="Lock brush"
              list={[...names, "Erase"]}
              value={brush}
              set={paint}
            />
            <button onClick={() => lock({})}>
              Clear locks ({Object.keys(locks).length})
            </button>
            <h3>Relative weights</h3>
            {names.map((v, i) => (
              <Range
                key={v}
                label={v}
                min={1}
                max={20}
                value={weights[i]}
                set={(n) => weigh(weights.map((k, j) => (i === j ? n : k)))}
              />
            ))}
            <h3>Allowed neighbors</h3>
            {names.flatMap((a, i) =>
              names.map((b, j) =>
                j < i ? null : (
                  <Toggle
                    key={i + "-" + j}
                    name={a + " + " + b.toLowerCase()}
                    on={!!(rules[i] & (1 << j))}
                    set={() =>
                      allow(
                        rules.map((k, t) =>
                          t === i ? k ^ (1 << j) : t === j ? k ^ (1 << i) : k,
                        ),
                      )
                    }
                  />
                ),
              ),
            )}
            <button
              onClick={() => {
                allow(masks);
                weigh([3, 1, 6]);
                lock({});
                replay(100);
              }}
            >
              Reset constraints
            </button>
          </>
        ) : (
          <>
            <Toggle name="Generate dungeon rooms" on={dungeon} set={dig} />
            {!dungeon && (
              <Range label="Sea level" value={sea} max={90} set={flood} />
            )}
            <Range
              label={dungeon ? "Rooms" : "Settlements"}
              value={count}
              min={2}
              max={18}
              set={settle}
            />
            <p>
              Roads prefer existing paths and avoid steep terrain. Light yellow
              marks a traversable route.
            </p>
          </>
        )}
      </section>
    </div>
  );
}
const kinds: NodeKind[] = ["Noise", "Cells", "Ramp", "Blend", "Edge", "Solid"];
export function Graph({ p, change, report }: Context) {
  const [nodes, put] = useState<Block[]>(() => {
    try {
      const a = JSON.parse(p.studio.work.meta.materialGraph);
      evaluate(a, p.size, p.seed);
      return a;
    } catch {
      return startGraph;
    }
  });
  const [selected, pick] = useState(nodes.at(-1)!.id);
  const current = nodes.find((n) => n.id === selected)!;
  const update = (v: Partial<Block>) =>
    put(nodes.map((n) => (n.id === selected ? { ...n, ...v } : n)));
  const cache = useRef<GraphCache>(new Map());
  const result = useMemo(() => {
    try {
      const before = new Map(cache.current);
      const images = evaluate(nodes, p.size, p.seed, cache.current);
      return {
        images,
        reused: nodes.filter(
          (n) => before.get(n.id)?.pixels === images.get(n.id),
        ).length,
      };
    } catch (e) {
      return { error: String(e) };
    }
  }, [nodes, p]);
  const image = result.images?.get(selected);
  const changeGraph = async (f: File) => {
    if (f.size > 8192) throw Error("Use a graph smaller than 8 KiB.");
    const obj = JSON.parse(await f.text());
    evaluate(obj, p.size, p.seed);
    put(obj);
    pick(obj.at(-1).id);
  };
  const { run } = useTask(report);
  return (
    <div className="duo">
      <section>
        <h2>Material graph</h2>
        {result.images && (
          <small>
            Reused {result.reused} of {nodes.length} node previews
          </small>
        )}
        <p>
          Choose a node to edit its inputs. Applying its output replaces the
          source and active recipe. Save the graph or apply it before switching
          tools.
        </p>
        <div className="nodeList">
          <svg
            aria-hidden="true"
            className="wires"
            preserveAspectRatio="none"
            viewBox={"0 0 44 " + (nodes.length * 58 - 6)}
          >
            {nodes.flatMap((n, i) =>
              (n.kind === "Blend"
                ? [n.a, n.b]
                : ["Edge", "Ramp"].includes(n.kind)
                  ? [n.a]
                  : []
              ).map((id, k) => {
                const j = nodes.findIndex((b) => b.id === id);
                if (j < 0) return null;
                const dx = 8 + ((i + k * 3) % 6) * 5,
                  y = i * 58 + 22 + k * 9;
                return (
                  <path
                    key={i + "-" + k}
                    d={
                      "M44 " +
                      (j * 58 + 26) +
                      " H" +
                      dx +
                      " V" +
                      y +
                      " H44 m-6 -4 l6 4 -6 4"
                    }
                    fill="none"
                    stroke={
                      selected === n.id
                        ? "#8edec7"
                        : selected === id
                          ? "#ffcc81"
                          : "#69889c"
                    }
                    strokeWidth="2"
                  />
                );
              }),
            )}
          </svg>
          {nodes.map((n) => (
            <button
              key={n.id}
              aria-pressed={selected === n.id}
              onClick={() => pick(n.id)}
            >
              {result.images?.get(n.id) && (
                <Grid colors={result.images.get(n.id)!} w={p.size} />
              )}
              <strong>
                {n.id} · {n.kind}
              </strong>
              <small>
                {["Blend", "Edge", "Ramp"].includes(n.kind)
                  ? "← " + n.a + (n.kind === "Blend" ? " + " + n.b : "")
                  : "Source"}
              </small>
            </button>
          ))}
        </div>
        <div className="actions">
          {kinds.map((k) => (
            <button
              key={k}
              disabled={nodes.length >= 24}
              onClick={() => {
                const id = Math.max(...nodes.map((n) => n.id)) + 1;
                put([...nodes, block(id, k, selected, nodes[0].id)]);
                pick(id);
              }}
            >
              + {k}
            </button>
          ))}
        </div>
        <div className="actions">
          <button
            onClick={() => run(() => download("Material", "json", nodes))}
          >
            Save graph
          </button>
          <label>
            Open graph
            <input
              type="file"
              accept=".json"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) run(() => changeGraph(f));
              }}
            />
          </label>
        </div>
      </section>
      <section>
        <h2>
          {current.kind} · {selected}
        </h2>
        {result.error && <p role="alert">{result.error}</p>}
        {image && <Grid colors={image} w={p.size} />}
        {(["a", "b"] as const).map(
          (key) =>
            (key === "b"
              ? current.kind === "Blend"
              : ["Blend", "Ramp", "Edge"].includes(current.kind)) && (
              <label key={key}>
                Input {key.toUpperCase()}
                <select
                  value={current[key]}
                  onChange={(e) => update({ [key]: +e.target.value })}
                >
                  <option value={-1}>Choose a node</option>
                  {nodes
                    .filter((n) => n.id !== selected)
                    .map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.id} · {n.kind}
                      </option>
                    ))}
                </select>
              </label>
            ),
        )}
        {current.kind !== "Solid" && (
          <Range
            label={
              current.kind === "Edge"
                ? "Width"
                : current.kind === "Blend"
                  ? "Mix"
                  : current.kind === "Ramp"
                    ? "Curve"
                    : "Frequency"
            }
            value={current.amount}
            set={(amount) => update({ amount })}
          />
        )}
        {(["low", "high"] as const).map(
          (key) =>
            (current.kind === "Ramp" ||
              (key === "low" && ["Solid", "Edge"].includes(current.kind))) && (
              <label key={key}>
                {key === "low" ? "Color" : "Highlight"}
                <input
                  type="color"
                  value={color(current[key])}
                  onChange={(e) =>
                    update({ [key]: parseInt(e.target.value.slice(1), 16) })
                  }
                />
              </label>
            ),
        )}
        <button
          className="primary"
          disabled={!image}
          onClick={() => {
            if (image) {
              change(source(p, image, JSON.stringify(nodes)));
              report(
                "Source and graph applied. Undo restores the previous design.",
              );
            }
          }}
        >
          Apply as source
        </button>
        <button
          disabled={
            nodes.length === 1 ||
            nodes.some(
              (n) =>
                n !== current &&
                ((n.a === selected &&
                  ["Blend", "Ramp", "Edge"].includes(n.kind)) ||
                  (n.b === selected && n.kind === "Blend")),
            )
          }
          onClick={() => {
            const next = nodes.filter((n) => n !== current);
            put(next);
            pick(next[0].id);
          }}
        >
          Remove unused node
        </button>
        <button
          onClick={() => {
            put(startGraph);
            pick(5);
          }}
        >
          Reload example
        </button>
      </section>
    </div>
  );
}
export function Seams({ sheet, p, change, report }: Context) {
  const [threshold, set] = useState(80),
    [idx, select] = useState(0),
    [frame, seek] = useState(0),
    [overlay, mark] = useState(true);
  const tiles = useMemo(
    () =>
      sheet
        ? Array.from({ length: 64 }, (_, k) => pixels(sheet, k, frame))
        : [],
    [sheet, frame],
  );
  if (!sheet || sheet.p !== p) return <p>Rendering current map…</p>;
  const joins = edges(tiles, sheet.data.ids, p.w, p.size, threshold),
    s = joins[idx] || joins[0];
  const n = p.size;
  return (
    <div className="duo">
      <section>
        <h2>Check neighboring edges</h2>
        <p>
          Intentional outlines can also appear here. Inspect each pair before
          averaging the flagged pixels.
        </p>
        {s ? (
          <>
            <div className={"seam " + (s.vertical ? "stacked" : "")}>
              {[s.first, s.second].map((k, j) => (
                <Grid
                  key={j}
                  w={n}
                  colors={tiles[k].map((c, i) =>
                    overlay &&
                    s.distances[s.vertical ? i % n : Math.floor(i / n)] >
                      threshold &&
                    (s.vertical ? Math.floor(i / n) : i % n) === (j ? 0 : n - 1)
                      ? 0xff4361
                      : c,
                  )}
                />
              ))}
            </div>
            <Toggle name="Mark mismatches in red" on={overlay} set={mark} />
            <p>
              {s.distances.filter((v) => v > threshold).length} flagged pixels ·{" "}
              {s.count} occurrences. This changes every use of the two tiles in
              this frame.
            </p>
            <button
              className="primary"
              onClick={() => {
                const edited = { ...p.studio.edits };
                for (const [k, v] of Object.entries(
                  fix(tiles, s, n, threshold),
                ))
                  edited[frame * 64 + Number(k)] = v;
                change({ studio: { ...p.studio, edits: edited } });
                select(0);
                report("Edges blended. Use Undo to restore both tiles.");
              }}
            >
              Blend marked edges
            </button>
          </>
        ) : (
          <p>No joins exceed this threshold.</p>
        )}
      </section>
      <section>
        <Range
          label="Difference threshold"
          max={255}
          value={threshold}
          set={(v) => {
            set(v);
            select(0);
          }}
        />
        {p.frames > 1 && (
          <Range
            label="Frame"
            value={frame + 1}
            min={1}
            max={p.frames}
            set={(v) => seek(v - 1)}
          />
        )}
        <h3>{joins.length} suspect pairs</h3>
        <div className="scrollList">
          {joins.map((v, i) => (
            <button key={i} aria-pressed={s === v} onClick={() => select(i)}>
              Tile {v.first} {v.vertical ? "↓" : "→"} {v.second} · {v.score}/255
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
export function Plugins({ p, change, sheet, report }: Context) {
  const [tile, pick] = useState(0),
    [file, load] = useState({ name: "Checker", module: btoa(checker) }),
    [result, set] = useState<{
      pixels: number[];
      bytes: boolean;
      fuel: number;
    }>();
  const { busy, run } = useTask(report);
  const input = sheet && pixels(sheet, tile, 0);
  return (
    <div className="duo">
      <section>
        <h2>WebAssembly plugins</h2>
        <p>
          Choose a generator, a filter or a byte exporter. Each module runs
          locally with no host imports, up to 1 MiB of memory and a two-million
          instruction fuel budget.
        </p>
        <div className="actions">
          {Object.entries({
            Checker: checker,
            Invert: invert,
            "Red channel": red,
          }).map(([name, src]) => (
            <button
              disabled={busy}
              key={name}
              aria-pressed={file.name === name}
              onClick={() => {
                load({ name, module: btoa(src) });
                set(undefined);
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <label>
          Local module · .wasm or .wat
          <input
            disabled={busy}
            type="file"
            accept=".wasm,.wat"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f)
                run(async () => {
                  if (f.size > 65536) throw Error("Use a module below 64 KiB.");
                  load({
                    name: f.name,
                    module: btoa(
                      String.fromCharCode(
                        ...new Uint8Array(await f.arrayBuffer()),
                      ),
                    ),
                  });
                  set(undefined);
                });
            }}
          />
        </label>
        <Range
          label="Input tile"
          value={tile}
          max={63}
          set={(t) => {
            if (!busy) {
              pick(t);
              set(undefined);
            }
          }}
        />
        <p>
          Using a pixel result replaces the current source and active recipe.
          Byte results save to a separate file.
        </p>
        <button
          className="primary"
          disabled={busy || !input}
          onClick={() =>
            run(async () => {
              set(undefined);
              set(
                await api("module", {
                  module: file.module,
                  pixels: input,
                  size: p.size,
                }),
              );
            })
          }
        >
          Run {file.name}
        </button>
      </section>
      <section>
        {result ? (
          <>
            <Grid
              colors={
                result.bytes
                  ? result.pixels.map((v) => v * 65793)
                  : result.pixels
              }
              w={p.size}
            />
            <p>
              {result.fuel.toLocaleString()} fuel used ·{" "}
              {result.bytes ? "Raw bytes" : "Generated tile"}
            </p>
            {result.bytes ? (
              <button
                onClick={() =>
                  run(() =>
                    download("Channel", "bin", Uint8Array.from(result.pixels)),
                  )
                }
              >
                Save binary
              </button>
            ) : (
              <button
                onClick={() => {
                  change(source(p, result.pixels));
                  report("Plugin result applied as a source tile.");
                }}
              >
                Use plugin output
              </button>
            )}
          </>
        ) : (
          input && (
            <>
              <h3>Input · frame 1</h3>
              <Grid colors={input} w={p.size} />
            </>
          )
        )}
      </section>
    </div>
  );
}
