import { Evidence } from "./evidence";
import { Navigator, pages } from "./work";
import features from "./features.json";
import { Collection } from "./collection";
import { ArtEditor } from "./style-editor";
import React, { useEffect, useRef, useState } from "react";
import {
  Star,
  Search,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Trash2,
  Copy,
  Plus,
} from "lucide-react";
import { api, color, type Project } from "./model";
import {
  type Studio,
  type Layer,
  type Tools,
  sections,
  settings,
  usePref,
  newLayer,
  kinds,
  blends,
  times,
  resizeStudio,
} from "./studio";
export const desks = [
  ...pages,
  "Junctions",
  "Animation",
  "Pixels",
  "Rules",
  "Quality",
  "Playtest",
  "Export",
];
export function Workshop({
  p,
  change,
  go,
  report,
  page,
  basics,
  inline,
  open,
}: Tools & {
  page: string;
  inline?: boolean;
  basics: React.ReactNode;
  open: (name: string) => void;
}) {
  const [cursor, point] = useState(0),
    [active, hover] = useState(""),
    [pin, hold] = useState("");
  useEffect(() => {
    hold("");
    hover("");
  }, [page]);
  const [search, query] = useState(""),
    [stars, favorite] = usePref<string[]>("favorites", []),
    [recent, record] = usePref<string[]>("recent", []);
  const s = p.studio,
    e = s.effects;
  const set = (d: Partial<Studio>, group = "") =>
    change(
      {
        studio: {
          ...s,
          ...d,
          ...(d.palette && s.work.advanced
            ? {
                work: {
                  ...s.work,
                  advanced: {
                    ...s.work.advanced,
                    limit: Math.min(32, d.palette.length),
                  },
                },
              }
            : {}),
        },
      },
      group,
    );
  const fx = (d: Record<string, number>, group = "") =>
    set({ effects: { ...e, ...d } }, group);
  const select = (k: string) => {
    query("");
    point(0);
    go(k);
    record([k, ...recent.filter((v) => v !== k)].slice(0, 4));
  };
  const items = sections
    .flatMap((k) => [
      [k, k],
      ...(settings[k] || []).map(([, label]) => [label, k]),
    ])
    .concat(
      Object.entries(features).flatMap(([k, a]) =>
        a.map((label) => [label, k === "Variations" ? "Batch variations" : k]),
      ),
    )
    .filter(([label]) =>
      (
        label +
        " " +
        ((
          {
            "Rise %": "slope ramp",
            Ripples: "water",
            Friction: "ice grip",
            "Ledge thickness": "platform size",
            "Border width": "transitions",
            "Particle density": "atmosphere",
            Highlights: "dots",
          } as Record<string, string>
        )[label] ?? "")
      )
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
    );
  const picker = (key: string, label: string, options: string[]) => (
    <label>
      {label}
      <select
        value={e[key] ?? (key === "collision" ? 1 : 0)}
        onChange={(ev) => fx({ [key]: +ev.target.value })}
      >
        {options.map((o, i) => (
          <option key={o} value={i}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
  const ink = (key: string, label: string) => (
    <label className="bar">
      {label}
      <input
        type="color"
        value={color(
          e[key] ??
            (
              {
                left: 0x5a4131,
                right: 0x372b32,
                rail: 0xc38849,
                ambientColor: 0xffedaf,
                glowInk: 0xffcb54,
              } as Record<string, number>
            )[key] ??
            0,
        )}
        onChange={(ev) =>
          fx({ [key]: parseInt(ev.target.value.slice(1), 16) }, key)
        }
      />
    </label>
  );
  const [target, focus] = useState("");
  useEffect(() => {
    if (target) {
      document.getElementById(target)?.focus();
      setTimeout(() => focus(""), 100);
    }
  }, [target, page]);
  return (
    <div className="work">
      {!inline && (
        <>
          <div className="bar">
            <h2>Workshop</h2>
            <button
              title="Favorite this section"
              aria-label="Favorite this section"
              aria-pressed={stars.includes(page)}
              onClick={() =>
                favorite(
                  stars.includes(page)
                    ? stars.filter((k) => k !== page)
                    : [...stars, page],
                )
              }
            >
              <Star />
            </button>
          </div>
          <div className="searchbox">
            <Search />
            <input
              aria-label="Search workshop"
              type="search"
              placeholder="Find a setting"
              value={search}
              onChange={(ev) => {
                point(0);
                query(ev.target.value);
              }}
              onKeyDown={(ev) => {
                if (ev.key === "Escape") query("");
                if (
                  search &&
                  items.length &&
                  ["ArrowUp", "ArrowDown"].includes(ev.key)
                ) {
                  ev.preventDefault();
                  const next =
                    (cursor + (ev.key === "ArrowUp" ? -1 : 1) + items.length) %
                    items.length;
                  point(next);
                  document
                    .getElementById("result" + next)
                    ?.scrollIntoView({ block: "nearest" });
                }
                if (ev.key === "Enter" && items[cursor]) {
                  select(items[cursor][1]);
                  focus(items[cursor][0]);
                }
              }}
            />
          </div>
          {search && (
            <div className="results">
              {items.map(([label, key], i) => (
                <button
                  key={label + key + i}
                  data-current={i === cursor}
                  id={"result" + i}
                  onClick={() => {
                    select(key);
                    focus(label);
                  }}
                >
                  {label}
                  <small>{key}</small>
                </button>
              ))}
              {!items.length && <p>No match. Try rain or slope.</p>}
            </div>
          )}
          <select
            aria-label="Workshop section"
            value={page}
            onChange={(ev) => select(ev.target.value)}
          >
            {stars.length > 0 && (
              <optgroup label="Favorites">
                {stars.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </optgroup>
            )}
            <optgroup label="All tools">
              {sections.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </optgroup>
          </select>
        </>
      )}
      <div id={"studio-" + page} className="workBody">
        {pages.includes(page) && <Navigator page={page} go={select} />}
        {page === "Basics" && (
          <div className="group">
            <h2>Studio tools</h2>
            <div className="chips">
              {[
                "World",
                "Recipes",
                "Reference",
                "Motion",
                "Pack builder",
                "Live sync",
              ].map((k) => (
                <button key={k} onClick={() => select(k)}>
                  {k}
                </button>
              ))}
            </div>
          </div>
        )}
        {page === "Basics" && (
          <>
            {basics}
            <div className="group">
              <h2>Explore</h2>
              <div className="chips">
                {[
                  ...new Set([
                    ...stars,
                    ...recent,
                    "Collection",
                    "Styles",
                    "Materials",
                    "Pixels",
                    "Animation",
                    "Rules",
                    "Playtest",
                    "Quality",
                  ]),
                ]
                  .filter((k) => k !== "Basics")
                  .map((k) => (
                    <button key={k} onClick={() => select(k)}>
                      {k}
                    </button>
                  ))}
              </div>
            </div>
          </>
        )}
        {page === "Collection" && <Collection {...{ p, change, go, report }} />}
        {page === "Styles" && <ArtEditor {...{ p, change, go, report }} />}
        {page === "Materials" && (
          <button className="full" onClick={() => go("Grades")}>
            Layer masks and adjustments
          </button>
        )}
        {page === "Physics" && (
          <button className="full" onClick={() => go("Simulation")}>
            Edit collision polygon
          </button>
        )}
        {page === "Variations" && (
          <button className="full" onClick={() => go("Batch variations")}>
            Generate a batch
          </button>
        )}
        {page === "Materials" && <Layers {...{ p, change, go, report }} />}
        {page === "Shape" && (
          <button
            className="full"
            aria-pressed={p.view === "platform"}
            onClick={() =>
              change({ view: p.view === "platform" ? "terrain" : "platform" })
            }
          >
            {p.view === "platform" ? "Platformer on" : "Enable platformer"}
          </button>
        )}
        {page === "Shape" && (
          <>
            <label className="toggle">
              <input
                type="checkbox"
                checked={!e.disableShape}
                onChange={(ev) => fx({ disableShape: +!ev.target.checked })}
              />
              Apply ledge settings
            </label>
            <p>
              Choose a profile to set the ledge, walls and cracks. Undo restores
              your previous shape.
            </p>
            <div className="chips">
              {["Clean", "Natural", "Rocky", "Ruined", "Overgrown"].map(
                (name, i) => (
                  <button
                    key={name}
                    onClick={() => {
                      const roots = [0, 3, 0, 0, 5][i],
                        vines = [0, 1, 0, 2, 7][i],
                        rock = i === 2;
                      change({
                        view: "platform",
                        studio: {
                          ...s,
                          effects: {
                            ...e,
                            disableShape: 0,
                            roots,
                            vines,
                            bricks: 0,
                            round: 0,
                            floating: 0,
                            overhang: [0, 3, 0, 1, 5][i],
                            ends: [0, 1, 2, 2, 1][i],
                            underside: i ? 2 : 0,
                            wallWidth: rock ? 3 : 1,
                            thickness: Math.max(
                              1,
                              p.size - Math.max(roots, vines),
                            ),
                            ladder: 0,
                            slope: 0,
                            cracks: i === 3 ? 90 : 0,
                            left: rock ? 0xb5b3b3 : 0x966249,
                            right: rock ? 0x464257 : 0x4c3340,
                          },
                        },
                      });
                    }}
                  >
                    {name}
                  </button>
                ),
              )}
            </div>
            {picker("ends", "Ledge finish", ["Even", "Rounded", "Broken"])}
            {e.wallWidth > 0 && (
              <>
                {ink("left", "Left wall")}
                {ink("right", "Right wall")}
              </>
            )}
            {!!e.ladder && ink("rail", "Ladder ink")}
          </>
        )}
        {page === "Environment" && (
          <>
            {picker("ambient", "Atmosphere", [
              "None",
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
            ])}
            {!!e.ambient && ink("ambientColor", "Particle ink")}
            {!!e.glow && ink("glowInk", "Glow ink")}
          </>
        )}
        {page === "Transitions" && (
          <>
            <button className="full" onClick={() => go("Junctions")}>
              Blend two surfaces
            </button>
            <label>
              Border material
              <select
                value={e.join ?? 0}
                onChange={(ev) =>
                  fx({
                    join: +ev.target.value,
                    border: e.border || 3,
                    mix: e.mix || 65,
                  })
                }
              >
                {["Tint", "Moss", "Foam", "Mud", "Wet rock"].map((o, i) => (
                  <option key={o} value={i}>
                    {o}
                  </option>
                ))}
              </select>
            </label>
            {!e.join && ink("tint", "Border ink")}
          </>
        )}
        {page === "Physics" && (
          <>
            {picker("collision", "Default collider", [
              "None",
              "Grid",
              "Silhouette",
            ])}
            <label>
              Footstep tag
              <input
                type="text"
                maxLength={32}
                value={s.footstep}
                onChange={(ev) => set({ footstep: ev.target.value }, "step")}
              />
            </label>
            <button className="full" onClick={() => select("Playtest")}>
              Play this map
            </button>
            <p>
              Per-piece overrides are in Pixels. Movement and damage are preview
              settings and export metadata.
            </p>
          </>
        )}
        {page === "Environment" && (
          <div className="chips">
            {Object.entries({
              Winter: [85, 0, 0, 8],
              Spring: [0, 30, 65, 0],
              Summer: [0, 0, 0, 22],
              Autumn: [0, 20, 20, 5],
            }).map(([name, [snow, rain, moss, glow]]) => (
              <button
                key={name}
                onClick={() =>
                  fx({
                    snow,
                    rain,
                    moss,
                    glow,
                    warmth: name === "Autumn" ? 25 : 0,
                  })
                }
              >
                {name}
              </button>
            ))}
          </div>
        )}
        {settings[page] && <Evidence {...{ page, active, pin, hold }} />}
        {(settings[page] || []).map(([key, label, lo, hi, hint]) => {
          const tune = (value: number, group = "") => {
            const next: Record<string, number> = { [key]: value };
            if (value && key === "border" && !e.mix) next.mix = 65;
            if (value && key === "mix" && !e.border) next.border = 3;
            if (value && key === "rungGap") next.ladder = 1;
            if (value && key === "tolerance") next.replace = 1;
            if (value && key === "density" && !e.ambient) next.ambient = 1;
            if (value && key === "damageStages") next.destructible = 1;
            fx(next, group);
          };
          const def =
            (
              {
                movement: 100,
                friction: 40,
                rungGap: 4,
                density: 15,
              } as Record<string, number>
            )[key] ?? Math.max(0, lo);
          return (
            <label
              key={key}
              className="range"
              onPointerMove={() => hover(key)}
              onFocus={() => hover(key)}
            >
              {hi === 1 ? (
                <span className="toggle">
                  <input
                    id={label}
                    type="checkbox"
                    checked={!!e[key]}
                    onChange={(ev) => tune(+ev.target.checked)}
                  />
                  {label}
                </span>
              ) : (
                <>
                  <span className="bar">
                    {label}
                    <output>{e[key] ?? def}</output>
                  </span>
                  <input
                    id={label}
                    type="range"
                    min={lo}
                    max={hi}
                    value={e[key] ?? def}
                    onChange={(ev) => tune(+ev.target.value, key)}
                  />
                </>
              )}
              <small>{hint}</small>
            </label>
          );
        })}
        {settings[page] && (
          <button
            className="full"
            onClick={() =>
              set({
                effects: Object.fromEntries(
                  Object.entries(e).filter(
                    ([k]) =>
                      !settings[page].some(([v]) => k === v) &&
                      !(
                        (
                          {
                            Shape: [
                              "disableShape",
                              "ends",
                              "rail",
                              "left",
                              "right",
                            ],
                            Environment: ["ambient", "ambientColor", "glowInk"],
                            Transitions: ["tint", "join"],
                            Color: ["from", "to"],
                            Physics: ["collision"],
                          } as Record<string, string[]>
                        )[page] ?? []
                      ).includes(k),
                  ),
                ),
              })
            }
          >
            Reset section
          </button>
        )}
        {page === "Color" && (
          <>
            {ink("from", "Replace this")}
            {ink("to", "With this")}
            <button
              className="full"
              onClick={async () => {
                try {
                  const palette = await api<number[]>("palette", {
                    project: { ...p, studio: { ...s, palette: [] } },
                  });
                  set({ palette });
                } catch (err) {
                  report(String(err));
                }
              }}
            >
              Extract six inks
            </button>
            <div className="chips">
              {s.palette.map((c, i) => (
                <input
                  type="color"
                  key={i}
                  aria-label={"Ink " + (i + 1)}
                  value={color(c)}
                  onChange={(ev) =>
                    set({
                      palette: s.palette.map((n, j) =>
                        i === j ? parseInt(ev.target.value.slice(1), 16) : n,
                      ),
                    })
                  }
                />
              ))}
            </div>
            {s.palette.length > 0 && (
              <button className="full" onClick={() => set({ palette: [] })}>
                Clear palette limit
              </button>
            )}
          </>
        )}
        {page === "Variations" && (
          <>
            <h2>Fill weights</h2>
            {times(10).map((i) => (
              <label className="range" key={i}>
                Fill {i + 1} · {s.weights[i] ?? 10}
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={s.weights[i] ?? 10}
                  onChange={(ev) =>
                    set(
                      {
                        weights: times(10).map((j) =>
                          j === i ? +ev.target.value : (s.weights[j] ?? 10),
                        ),
                      },
                      "weight" + i,
                    )
                  }
                />
              </label>
            ))}
            <button className="full" onClick={() => set({ weights: [] })}>
              Equal weights
            </button>
          </>
        )}
        {page === "Library" && <Library {...{ p, change, go, report }} />}
        {page === "Settings" && <Preferences />}
        {desks.includes(page) && (
          <>
            <p>
              {
                (
                  {
                    Junctions:
                      "Blend two materials where they meet. Use Transitions for exposed edges.",
                    Animation:
                      "Drag frames to reorder. Adjust the hold for longer poses.",
                    Rules:
                      "First match wins. Test all 256 patterns before exporting.",
                    Quality:
                      "Review the first frame and all rule masks. Textured fills can have intentional seams.",
                    Pixels:
                      "Pick one of 64 pieces. Edits replace the rendered pixels on this frame.",
                    Playtest:
                      "Try movement and collisions on a temporary copy of the map.",
                    Export:
                      "The Hollow sheet groups paths and corners. Engine exports always keep a compact atlas.",
                  } as Record<string, string>
                )[page]
              }
            </p>
            <button className="full" onClick={() => open("Versions")}>
              Save a checkpoint
            </button>
            <button className="full" onClick={() => select("Basics")}>
              Back to map
            </button>
          </>
        )}
      </div>
    </div>
  );
}
function Layers({ p, change, report }: Tools) {
  const s = p.studio,
    a = s.layers,
    [index, pick] = useState(0),
    i = Math.max(0, Math.min(index, a.length - 1)),
    l = a[i];
  const save = (layers: Layer[], merge = "") =>
    change({ studio: { ...s, layers } }, merge);
  const patch = (d: Partial<Layer>, merge = "") =>
    save(
      a.map((v, j) => (i === j ? { ...v, ...d } : v)),
      merge,
    );
  const move = (from: number, to: number) => {
    if (to < 0 || to >= a.length || a[from]?.locked || a[to]?.locked) return;
    const next = a.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    save(next);
    pick(to);
  };
  const drag = useRef(-1);
  const [saved, store] = usePref<Layer[]>("materials", []);
  return (
    <>
      <p>Layers paint from first to last. Drag to reorder or use the arrows.</p>
      <div className="results">
        {a.map((v, j) => (
          <button
            key={j}
            draggable={!v.locked}
            onDragStart={() => (drag.current = j)}
            onDragOver={(ev) => ev.preventDefault()}
            onDrop={() => {
              if (drag.current >= 0) move(drag.current, j);
              drag.current = -1;
            }}
            aria-pressed={i === j}
            onClick={() => pick(j)}
          >
            <i style={{ background: color(v.color) }} />
            {v.name}
            {v.locked ? <Lock /> : v.hidden ? <EyeOff /> : <Eye />}
          </button>
        ))}
      </div>
      <button
        className="full"
        disabled={a.length >= 32}
        onClick={() => {
          save([...a, newLayer()]);
          pick(a.length);
        }}
      >
        <Plus />
        Add layer
      </button>
      {l && (
        <>
          <div className="chips">
            {[
              [
                "Move earlier",
                <ArrowUp />,
                () => move(i, i - 1),
                !i || l.locked,
              ],
              [
                "Move later",
                <ArrowDown />,
                () => move(i, i + 1),
                i === a.length - 1 || l.locked,
              ],
              [
                "Visibility",
                l.hidden ? <EyeOff /> : <Eye />,
                () => patch({ hidden: !l.hidden }),
                l.locked,
              ],
              [
                "Lock layer",
                l.locked ? <Lock /> : <Unlock />,
                () => patch({ locked: !l.locked }),
                false,
              ],
              [
                "Duplicate layer",
                <Copy />,
                () => {
                  save([...a, { ...l, locked: false }]);
                  pick(a.length);
                },
                a.length >= 32,
              ],
              [
                "Remove layer",
                <Trash2 />,
                () => save(a.filter((_, j) => i !== j)),
                l.locked,
              ],
            ].map(([name, icon, act, off]) => (
              <button
                key={String(name)}
                title={String(name)}
                aria-label={String(name)}
                disabled={!!off}
                onClick={act as () => void}
              >
                {icon as React.ReactNode}
              </button>
            ))}
          </div>
          <fieldset disabled={l.locked}>
            <label>
              Name
              <input
                type="text"
                maxLength={32}
                value={l.name}
                onChange={(ev) =>
                  patch({ name: ev.target.value }, "layerName" + i)
                }
              />
            </label>
            <label>
              Material
              <select
                value={l.kind}
                onChange={(ev) => {
                  const kind = +ev.target.value;
                  patch({
                    kind,
                    name: kinds[kind],
                    art: kind === 11 ? p.source : [],
                  });
                }}
              >
                {kinds.map((k, j) => (
                  <option
                    value={j}
                    key={k}
                    disabled={j === 11 && !p.source.length && !l.art.length}
                  >
                    {k}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Blend
              <select
                value={l.blend}
                onChange={(ev) => patch({ blend: +ev.target.value })}
              >
                {blends.map((v, j) => (
                  <option key={j} value={j}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="bar">
              Ink
              <input
                type="color"
                value={color(l.color)}
                onChange={(ev) =>
                  patch(
                    { color: parseInt(ev.target.value.slice(1), 16) },
                    "color" + i,
                  )
                }
              />
            </label>
            {(["opacity", "density", "width", "travel", "seed"] as const).map(
              (key) => (
                <label key={key} className="range">
                  {key} · {l[key]}
                  <input
                    type="range"
                    min={key === "travel" ? -16 : key === "width" ? 1 : 0}
                    max={
                      key === "travel"
                        ? 16
                        : key === "width"
                          ? p.size
                          : key === "seed"
                            ? 999
                            : 100
                    }
                    value={l[key]}
                    onChange={(ev) =>
                      patch({ [key]: +ev.target.value }, key + i)
                    }
                  />
                </label>
              ),
            )}
          </fieldset>
          <button
            className="full"
            onClick={() =>
              save(
                a.map((v) =>
                  v.locked
                    ? v
                    : {
                        ...v,
                        seed: Math.floor(Math.random() * 999),
                        color: Math.floor(Math.random() * 0xffffff),
                      },
                ),
              )
            }
          >
            Shuffle unlocked
          </button>
          <button
            className="full"
            onClick={() => {
              try {
                store([l, ...saved].slice(0, 24));
                report("Material saved locally");
              } catch {
                report("Material library is full");
              }
            }}
          >
            Save material
          </button>
        </>
      )}
      {saved.length > 0 && (
        <label>
          Load material
          <select
            value=""
            disabled={a.length >= 32}
            onChange={(ev) => {
              const v = saved[+ev.target.value];
              save([
                ...a,
                resizeStudio(
                  {
                    ...p,
                    studio: { ...s, layers: [v] },
                    size: Math.sqrt(v.art.length) || p.size,
                  },
                  p.size,
                ).layers[0],
              ]);
              pick(a.length);
            }}
          >
            <option disabled value="">
              Select a material
            </option>
            {saved.map((v, i) => (
              <option key={i} value={i}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
function Library({ p, change, report }: Tools) {
  const [saved, store] = usePref<
    {
      label: string;
      style: Partial<Project>;
      size: number;
      studio: Partial<Studio>;
    }[]
  >("styles", []);
  const [name, label] = useState(p.name);
  return (
    <>
      <label>
        Project notes
        <textarea
          value={p.studio.notes}
          maxLength={1800}
          onChange={(ev) =>
            change({ studio: { ...p.studio, notes: ev.target.value } }, "notes")
          }
        />
      </label>
      <label>
        Style name
        <input
          type="text"
          value={name}
          onChange={(ev) => label(ev.target.value)}
        />
      </label>
      <button
        className="full"
        disabled={!name.trim()}
        onClick={() => {
          const {
              hue,
              brightness,
              saturation,
              contrast,
              grain,
              shadow,
              rim,
              outline,
              ground,
              ink,
            } = p,
            { layers, palette, effects, weights, look } = p.studio;
          try {
            store(
              [
                {
                  label: name,
                  size: p.size,
                  style: {
                    hue,
                    brightness,
                    saturation,
                    contrast,
                    grain,
                    shadow,
                    rim,
                    outline,
                    ground,
                    ink,
                  },
                  studio: {
                    layers,
                    palette,
                    effects: { ...effects, catalog: 0 },
                    weights,
                    look,
                  },
                },
                ...saved,
              ].slice(0, 32),
            );
            report("Style saved on this device");
          } catch {
            report("Remove a saved style to free space");
          }
        }}
      >
        Save style
      </button>
      <p>
        Styles include layers and Workshop settings. Applying a style preserves
        your map and hand edits.
      </p>
      {saved.map((v, i) => (
        <div key={i} className="chips">
          <button
            onClick={() => {
              const q = resizeStudio(
                {
                  ...p,
                  size: v.size,
                  studio: { ...p.studio, ...v.studio, edits: {} },
                },
                p.size,
              );
              change({
                ...v.style,
                studio: {
                  ...p.studio,
                  ...v.studio,
                  layers: q.layers,
                  effects: {
                    ...v.studio.effects,
                    catalog: p.studio.effects.catalog ?? 0,
                  },
                },
              });
            }}
          >
            {v.label}
          </button>
          <button
            aria-label="Remove style"
            onClick={() => store(saved.filter((_, j) => i !== j))}
          >
            <Trash2 />
          </button>
        </div>
      ))}
    </>
  );
}
export function applyPrefs() {
  const el = document.documentElement;
  el.dataset.theme = localStorage.getItem("tilekin-theme") || "dark";
  el.style.setProperty("--scale", localStorage.getItem("tilekin-scale") || "1");
  el.style.setProperty(
    "--accent",
    localStorage.getItem("tilekin-accent") || "#94ebcc",
  );
}
function Preferences() {
  const [theme, set] = useState(
      localStorage.getItem("tilekin-theme") || "dark",
    ),
    [scale, size] = useState(localStorage.getItem("tilekin-scale") || "1"),
    [accent, ink] = useState(
      localStorage.getItem("tilekin-accent") || "#94ebcc",
    );
  const [shortcut, key] = usePref("shortcut", "k");
  function write(k: string, v: string) {
    localStorage.setItem("tilekin-" + k, v);
    applyPrefs();
  }
  return (
    <>
      <label>
        Theme
        <select
          value={theme}
          onChange={(ev) => {
            set(ev.target.value);
            write("theme", ev.target.value);
          }}
        >
          <option value="dark">Midnight</option>
          <option value="light">Daylight</option>
        </select>
      </label>
      <label>
        Interface size · {Math.round(+scale * 100)}%
        <input
          type="range"
          min=".8"
          max="1.5"
          step=".05"
          value={scale}
          onChange={(ev) => {
            size(ev.target.value);
            write("scale", ev.target.value);
          }}
        />
      </label>
      <label className="bar">
        Accent
        <input
          type="color"
          value={accent}
          onChange={(ev) => {
            ink(ev.target.value);
            write("accent", ev.target.value);
          }}
        />
      </label>
      <label>
        Find tools · Ctrl / ⌘ +
        <select value={shortcut} onChange={(ev) => key(ev.target.value)}>
          {["k", "j", "l", "b"].map((k) => (
            <option key={k} value={k}>
              {k.toUpperCase()}
            </option>
          ))}
        </select>
      </label>
      <button
        className="full"
        onClick={() => {
          set("dark");
          write("theme", "dark");
          size("1");
          write("scale", "1");
          ink("#94ebcc");
          write("accent", "#94ebcc");
          key("k");
        }}
      >
        Restore defaults
      </button>
    </>
  );
}
