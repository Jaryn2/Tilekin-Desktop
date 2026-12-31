import { Hint, hasHint } from "./tools/hints";
import { Layers, Shelf, AdvancedOptions } from "./advanced";
import { Lock, Unlock } from "lucide-react";
import React, { useState, useRef, useEffect } from "react";
import { type Tools, times } from "./studio";
import { api, color, type Project } from "./model";
import { Workshop } from "./workshop";
import { Desk } from "./desk";
import library from "./library.json";
import classic from "./classic.json";
import { ArtEditor } from "./style-editor";
import "./maker.css";

const picker = new URL("./picker.png", import.meta.url).href;
const channels = ["Surface", "Edge", "Accent", "Base"];
const sections = [
  "Layers",
  "Color",
  "Style",
  "Motion",
  "Pixels",
  "Build",
  "Setup",
];
const swatches = [
  0x292e46, 0x647280, 0xa5adbc, 0xfff9db, 0x9c5236, 0xec8044, 0xffb444,
  0xffdb53, 0xa3e04e, 0x62bb62, 0x249467, 0x46c5be, 0x48c2ed, 0x485bb6,
  0x8256be, 0xcc70ca, 0xea527e, 0xe93e47,
];
type Options = Tools & {
  advanced: boolean;
  images: string[];
  tab: string;
  showTab: (s: string) => void;
  size: (n: number) => void;
  children: React.ReactNode;
  project: React.ReactNode;
  save: () => void;
  build: (unity: boolean) => void;
  jump: (back: boolean) => void;
  canUndo: boolean;
  canRedo: boolean;
  history: () => void;
};
function Slider({
  name,
  value,
  lo,
  hi,
  set,
}: {
  name: string;
  value: number;
  lo: number;
  hi: number;
  set: (n: number) => void;
}) {
  return (
    <div className="meterWithHint">
      <label className="meter">
        <span>{name}</span>
        <input
          aria-label={name}
          type="range"
          min={lo}
          max={hi}
          value={value}
          onChange={(ev) => set(+ev.target.value)}
        />
        <output>{value}</output>
      </label>
      {hasHint(name) && <Hint name={name} />}
    </div>
  );
}
export function Maker(props: Options) {
  // A read-only projection keeps opening a tab out of project history.
  // The first actual Advanced edit commits the projected stack as one undo step.
  const { go, advanced, tab, showTab, report } = props;
  const [projection, project] = useState<{
    source: Project;
    result: Project;
  }>();
  const source = props.p;
  const projectClassic =
    advanced &&
    !source.studio.work.advanced &&
    !source.source.length &&
    !source.studio.work.sequence.length &&
    !source.studio.work.values.recipe &&
    source.preset < 12 &&
    (!source.legacy || !!source.studio.work.values.classic);
  useEffect(() => {
    if (!projectClassic) return;
    let live = true;
    api<Project>("advanced", { kind: "convert", index: 0, project: source })
      .then((result) => {
        if (live) project({ source, result });
      })
      .catch((e) => {
        if (live) report(String(e));
      });
    return () => {
      live = false;
    };
  }, [projectClassic, source]);
  const p =
    projectClassic && projection?.source === source
      ? projection.result
      : source;
  const change: Tools["change"] = (delta, merge) =>
    props.change(p === source ? delta : { ...p, ...delta }, merge);

  const [layer, focus] = useState(0),
    [all, global] = useState(false),
    [partIndex, selectPart] = useState(1);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    panel.current?.scrollTo(0, 0);
  }, [tab, advanced]);
  const s = p.studio,
    w = s.work,
    e = w.values,
    k = Math.min(p.preset, 11),
    preset = classic.presets[k];
  const foreign = !!(
    w.advanced ||
    (p.legacy && !e.classic) ||
    p.source.length ||
    w.sequence.length ||
    p.preset === 12 ||
    s.effects.catalog ||
    e.recipe
  );
  const tools = { p, change, go, report };
  const pro = { ...tools, index: partIndex, select: selectPart, tab: showTab };
  const inline = (page: string) => (
    <Workshop
      key={page}
      {...tools}
      inline
      page={page}
      basics={null}
      open={props.history}
    />
  );
  const desktop = (page: string) => (
    <Desk
      key={page}
      {...tools}
      page={page}
      jump={props.jump}
      save={props.save}
      canUndo={props.canUndo}
      canRedo={props.canRedo}
      livePanel={null}
    />
  );
  function update(
    d: Record<string, number>,
    key = "",
    delta: Partial<Project> = {},
  ) {
    change(
      { ...delta, studio: { ...s, work: { ...w, values: { ...e, ...d } } } },
      key,
    );
  }
  const fx = (d: Record<string, number>, delta: Partial<Project> = {}) =>
    change({ ...delta, studio: { ...s, effects: { ...s.effects, ...d } } });
  const pick = (i: number) => {
    focus(0);
    global(false);
    if (advanced) showTab("Layers");
    const values = Object.fromEntries(
      Object.entries(e).filter(
        ([key]) =>
          !/^(material[0-3]|ink[0-4]|hideEdge|hideSurface|lock[0-3]|hideAccent|depth$|roughness$|accents$)/.test(
            key,
          ),
      ),
    );
    change({
      preset: i,
      seed: 72 + i * 37,
      source: [],
      frames: library.sets[i].frames,
      transparent: false,
      studio: {
        ...s,
        effects: { ...s.effects, catalog: 0 },
        work: {
          ...w,
          sequence: [],
          values: { ...values, classic: 1, recipe: 0 },
        },
        order: [],
        holds: [],
      },
      ...(library.sets.some((t) => t.name === p.name)
        ? { name: library.sets[i].name }
        : {}),
    });
  };
  const id = (i: number) => e["material" + i] ?? preset[i];
  const ramp = (i: number) => {
    const j = id(i);
    const a =
      i === 1 && k === 10 && j === 4
        ? classic.rift
        : i === 2 && k === 2 && j === 6
          ? classic.ember
          : classic.ramps[
              i === 1 ? classic.edges[j] : i === 2 ? classic.accents[j] : j
            ];
    return (a ?? classic.ramps[0]).map(
      (v, n) => e["ink" + i + "stop" + n] ?? v,
    );
  };
  function material(i: number, j: number) {
    focus(i);
    global(false);
    const values = { ...e, classic: 1, ["material" + i]: j };
    for (let b = 0; b < 6; b++) delete values["ink" + i + "stop" + b];
    if (i === 0) values.hideSurface = 0;
    if (i === 1) values.hideEdge = 0;
    if (i === 2) {
      values.hideAccent = 0;
      if (!(e.accents ?? preset[4])) values.accents = 35;
    }
    change({
      ...(i === 3 ? { transparent: false } : {}),
      studio: { ...s, work: { ...w, values } },
    });
  }
  const applyColor = (i: number, j: number, v: number) =>
    update({ classic: 1, ["ink" + i + "stop" + j]: v }, "stop" + i + j);
  const prefix = "ink" + (all ? 4 : layer);
  function dye(v: number) {
    const d: Record<string, number> = { classic: 1 };
    for (const i of all ? [0, 1, 2, 3] : [layer])
      if (!e["lock" + i])
        for (let j = 0; j < 6; j++) {
          const t = (Math.abs(j - 3) * 0.88) / 3,
            b = j < 3 ? 0x100f26 : 0xfffdda;
          d["ink" + i + "stop" + j] = [0, 8, 16].reduce(
            (c, z) =>
              c +
              (Math.round(((v >> z) & 255) * (1 - t) + ((b >> z) & 255) * t) <<
                z),
            0,
          );
        }
    update(d);
  }
  const layout = (view: string) => {
    fx(
      { road: +(view === "road") },
      { view: view === "road" ? "terrain" : view },
    );
    if (view === "platform" && advanced) showTab("Setup");
  };
  const view = s.effects.road ? "road" : p.view;
  const toggle = (i: number) =>
    i === 3
      ? change({ transparent: !p.transparent })
      : update({
          classic: 1,
          [["hideSurface", "hideEdge", "hideAccent"][i]]: +!enabledHidden(i),
          ...(i === 2 && !(e.accents ?? preset[4]) ? { accents: 35 } : {}),
        });
  const enabledHidden = (i: number) =>
    i === 3
      ? p.transparent
      : i === 1
        ? !!e.hideEdge
        : i === 2
          ? !!e.hideAccent || !(e.accents ?? preset[4])
          : !!e.hideSurface;
  const libraryControls = (
    <>
      <div className="makerTitle">
        <h2>{channels[layer]} library</h2>
        <small>{classic.names[layer].length} choices</small>
      </div>
      <div className="textureGrid">
        {classic.names[layer].map((name, i) => {
          const offset = [0, 24, 32, 0][layer] + i;
          return (
            <button
              key={name}
              title={name}
              disabled={!!e["lock" + layer]}
              aria-label={"Choose " + name}
              aria-pressed={id(layer) === i}
              onClick={() => material(layer, i)}
            >
              <span
                style={{
                  backgroundImage: "url(" + picker + ")",
                  backgroundPosition: "center " + (offset / 43) * 100 + "%",
                }}
              />
            </button>
          );
        })}
      </div>
    </>
  );
  const layerControls = (
    <>
      <div className="makerTitle">
        <h2>Layers</h2>
        <small>Select a color to edit its stop</small>
      </div>
      {channels.map((name, i) => (
        <div key={name} className="layerLine" data-current={layer === i}>
          {
            <button
              disabled={!!e["lock" + i]}
              aria-label={"Toggle " + name}
              aria-pressed={!enabledHidden(i)}
              onClick={() => toggle(i)}
            >
              {enabledHidden(i) ? "Off" : "On"}
            </button>
          }
          <button
            aria-pressed={i === layer}
            onClick={() => {
              focus(i);
              global(false);
            }}
          >
            {name}
          </button>
          <select
            disabled={!!e["lock" + i]}
            aria-label={name + " material"}
            value={id(i)}
            onChange={(ev) => material(i, +ev.target.value)}
          >
            {classic.names[i].map((n, j) => (
              <option key={n} value={j}>
                {n}
              </option>
            ))}
          </select>
          <div className="stops">
            {ramp(i).map((c, j) => (
              <input
                disabled={!!e["lock" + i]}
                type="color"
                title={name + " stop " + (j + 1)}
                aria-label={name + " stop " + (j + 1)}
                key={j}
                value={color(c)}
                onChange={(ev) =>
                  applyColor(i, j, parseInt(ev.target.value.slice(1), 16))
                }
              />
            ))}
          </div>
          {(advanced || !!e["lock" + i]) && (
            <div className="layerActions">
              <button
                title="Lock material choice and ink stops"
                aria-label={"Lock " + name + " material"}
                aria-pressed={!!e["lock" + i]}
                onClick={() => update({ ["lock" + i]: +!e["lock" + i] })}
              >
                {e["lock" + i] ? <Lock /> : <Unlock />}
              </button>
              {advanced && (
                <button
                  disabled={!!e["lock" + i]}
                  aria-label={"Roll " + name}
                  onClick={() =>
                    material(
                      i,
                      (id(i) +
                        1 +
                        Math.floor(
                          Math.random() * (classic.names[i].length - 1),
                        )) %
                        classic.names[i].length,
                    )
                  }
                >
                  Roll
                </button>
              )}
            </div>
          )}
        </div>
      ))}
    </>
  );
  const tones = (
    <>
      <div className="makerTitle">
        <h2>{all ? "All layers" : channels[layer]} color</h2>
        <div className="line">
          <button aria-pressed={all} onClick={() => global(!all)}>
            {all ? "Layer color" : "All layers"}
          </button>
          <button
            onClick={() => {
              const values = { ...e };
              for (const key of Object.keys(values))
                if (
                  (all ? key.startsWith("ink") : key.startsWith(prefix)) &&
                  !(key.includes("stop") && e["lock" + key[3]])
                )
                  delete values[key];
              change({ studio: { ...s, work: { ...w, values } } });
            }}
          >
            Reset color
          </button>
        </div>
      </div>
      <div className="inkShelf">
        {swatches.map((c) => (
          <button
            key={c}
            disabled={!all && !!e["lock" + layer]}
            title={"Dye " + color(c)}
            aria-label={"Dye " + color(c)}
            style={{ background: color(c) }}
            onClick={() => dye(c)}
          />
        ))}
      </div>
      {["Hue", "Saturation", "Darkness"].map((name, i) => {
        const key = prefix + ["hue", "sat", "dark"][i],
          hi = i === 0 ? 180 : 100;
        return (
          <Slider
            key={key}
            name={name}
            lo={-hi}
            hi={hi}
            value={e[key] ?? 0}
            set={(v) => update({ classic: 1, [key]: v }, key)}
          />
        );
      })}
    </>
  );
  const style = (
    <>
      {" "}
      <div className="makerTitle">
        <h2>Texture &amp; output</h2>
      </div>
      <div className="twins">
        <Slider
          name="Edge width"
          lo={1}
          hi={12}
          value={e.depth ?? preset[5]}
          set={(depth) => update({ classic: 1, depth, hideEdge: 0 }, "depth")}
        />
        <Slider
          name="Roughness"
          lo={0}
          hi={100}
          value={e.roughness ?? 45}
          set={(roughness) => update({ classic: 1, roughness }, "roughness")}
        />
        <Slider
          name="Accents %"
          lo={0}
          hi={100}
          value={enabledHidden(2) ? 0 : (e.accents ?? preset[4])}
          set={(accents) =>
            update({ classic: 1, accents, hideAccent: 0 }, "accents")
          }
        />
        <Slider
          name="Speed"
          lo={1}
          hi={60}
          value={p.fps}
          set={(fps) => change({ fps }, "fps")}
        />
      </div>
    </>
  );
  const colorControls = (
    <>
      {(["hue", "saturation", "brightness", "contrast"] as const).map(
        (key, i) => (
          <Slider
            key={key}
            name={
              ["Global hue", "Global saturation", "Brightness", "Contrast"][i]
            }
            lo={i === 0 ? -180 : -100}
            hi={i === 0 ? 180 : 100}
            value={p[key]}
            set={(v) => change({ [key]: v }, key)}
          />
        ),
      )}
      <button
        onClick={() =>
          change({ hue: 0, saturation: 0, brightness: 0, contrast: 0 })
        }
      >
        Reset global color
      </button>
    </>
  );
  const common = w.advanced ? (
    <Layers
      {...pro}
      tab={(v) => {
        if (!advanced) go("Advanced");
        showTab(v);
      }}
    />
  ) : foreign ? (
    <>
      <div className="makerTitle">
        <h2>
          {p.source.length
            ? "Drawn surface"
            : w.sequence.length
              ? "Imported frames"
              : s.effects.catalog
                ? "Biome artwork"
                : "Procedural surface"}
        </h2>
      </div>
      <p>
        Editing your current artwork. Choose a starting set to switch to the
        four Classic layers.
      </p>
      {p.preset === 12 && (
        <div className="twins">
          {(["ink", "ground"] as const).map((key) => (
            <label key={key}>
              {key === "ink" ? "Surface" : "Background"}
              <input
                type="color"
                value={color(p[key])}
                onChange={(ev) =>
                  change({ [key]: parseInt(ev.target.value.slice(1), 16) }, key)
                }
              />
            </label>
          ))}
        </div>
      )}
      {colorControls}
      {inline("Materials")}
    </>
  ) : (
    <>
      {!advanced && libraryControls}
      {layerControls}
      {advanced && libraryControls}
      {tones}
      {style}
    </>
  );
  const animation = (
    <div id="motion">
      <div className="makerTitle">
        <h2>Animation</h2>
        <button
          aria-pressed={p.frames > 1}
          onClick={() =>
            update(
              {
                rememberFrames:
                  p.frames > 1 ? p.frames : (e.rememberFrames ?? 4),
              },
              "",
              { frames: p.frames > 1 ? 1 : Math.max(2, e.rememberFrames ?? 4) },
            )
          }
        >
          {p.frames > 1 ? "Animation on" : "Animation off"}
        </button>
      </div>
      <div className="twins">
        <Slider
          name="Frames"
          lo={1}
          hi={16}
          value={p.frames}
          set={(frames) => change({ frames }, "frames")}
        />
        <Slider
          name="Playback"
          lo={1}
          hi={60}
          value={p.fps}
          set={(fps) => change({ fps }, "fps")}
        />
      </div>
      <Slider
        name="Speed variation ± %"
        lo={0}
        hi={75}
        value={p.spread}
        set={(spread) => change({ spread }, "spread")}
      />
      <div className="twins">
        {(["random", "ping"] as const).map((key) => (
          <label key={key} className="toggle">
            <input
              checked={p[key]}
              type="checkbox"
              onChange={() => change({ [key]: !p[key] })}
            />
            {key === "ping" ? "Ping-pong" : "Random starts"}
          </label>
        ))}
      </div>
    </div>
  );
  const shape = (
    <>
      {view === "platform" && (
        <>
          <div className="makerTitle">
            <h2>Platformer</h2>
            {!w.advanced ? (
              <label className="toggle">
                Wall color
                <input
                  type="color"
                  value={color(p.ground)}
                  onChange={(ev) =>
                    change(
                      { ground: parseInt(ev.target.value.slice(1), 16) },
                      "wall",
                    )
                  }
                />
              </label>
            ) : (
              <button
                onClick={() => {
                  const i = w.advanced!.parts.findIndex((l) => l.type === 5);
                  if (i !== -1) {
                    selectPart(i);
                    showTab("Layers");
                    panel.current?.scrollTo(0, 0);
                  } else report("Under Layers, choose Wall and click + Add.");
                }}
              >
                Wall settings
              </button>
            )}
          </div>
          {inline("Shape")}
        </>
      )}
      {view === "road" && (
        <Slider
          name="Path width"
          lo={15}
          hi={100}
          value={s.effects.roadWidth ?? 55}
          set={(roadWidth) => fx({ roadWidth })}
        />
      )}
    </>
  );
  const rules = (
    <>
      <div className="makerTitle">
        <h2>Rules &amp; collision</h2>
      </div>
      <div className="twins">
        <button
          aria-pressed={p.rules !== 0}
          onClick={() =>
            update({ rememberRules: p.rules || e.rememberRules || 8 }, "", {
              rules: p.rules ? 0 : e.rememberRules || 8,
            })
          }
        >
          Rule Tiles {p.rules ? "on" : "off"}
        </button>
        <button
          aria-pressed={(s.effects.collision ?? 1) > 0}
          onClick={() => fx({ collision: (s.effects.collision ?? 1) ? 0 : 1 })}
        >
          {
            ["No collider", "Grid collider", "Sprite collider"][
              s.effects.collision ?? 1
            ]
          }
        </button>
        <button onClick={() => go("Rules")}>Edit rule priorities</button>
        <button onClick={() => go("Simulation")}>Edit collider</button>
      </div>
    </>
  );
  const seed = (
    <div className="twins">
      <label>
        Seed
        <input
          aria-label="Seed"
          type="number"
          min={0}
          max={4294967295}
          value={p.seed}
          onChange={(ev) =>
            update({ classic: 1 }, "seed", {
              seed: Math.abs(Math.trunc(+ev.target.value)) >>> 0,
            })
          }
        />
      </label>
      <label className="toggle">
        <input
          type="checkbox"
          checked={p.transparent}
          onChange={() => change({ transparent: !p.transparent })}
        />
        Transparent background
      </label>
    </div>
  );
  const name = (
    <label>
      Name
      <input
        type="text"
        maxLength={42}
        value={p.name}
        onChange={(ev) => change({ name: ev.target.value }, "name")}
        onBlur={() => {
          if (!p.name.trim()) change({ name: "Untitled" });
        }}
      />
    </label>
  );
  return (
    <main className="maker">
      <div className="paintPane">
        {advanced ? (
          <Shelf {...pro} view={view} layout={layout} />
        ) : (
          <>
            <div className="makerTitle">
              <h2>{advanced ? p.name : "Starting sets"}</h2>
              <div className="line">
                <button onClick={() => go("Collection")}>
                  Browse 26 biomes
                </button>
                <button
                  onClick={() =>
                    update({ classic: 1 }, "", {
                      seed: Math.floor(Math.random() * 10000000),
                    })
                  }
                >
                  New seed
                </button>
              </div>
            </div>
            <div className="miniSets" id="terrain">
              {library.sets.map((t, i) => (
                <button
                  title={t.name}
                  aria-label={t.name}
                  key={t.name}
                  aria-pressed={!foreign && i === k}
                  onClick={() => pick(i)}
                >
                  <img alt="" src={props.images[i]} />
                </button>
              ))}
            </div>
          </>
        )}
        {p !== source && React.isValidElement<{ p: Project }>(props.children)
          ? React.cloneElement(props.children, { p })
          : props.children}
        <div className="layouts">
          {["Islands", "Path", "Hollow", "Fill", "Clear"].map((title, i) => (
            <button
              key={title}
              onClick={() =>
                change({
                  w: i < 3 ? 12 : p.w,
                  h: i < 3 ? 9 : p.h,
                  cells:
                    i < 3 ? library.maps[i] : Array(p.w * p.h).fill(i === 3),
                })
              }
            >
              {title}
            </button>
          ))}
        </div>
        <div className="makerRow">
          <label id="view">
            Game type
            <select value={view} onChange={(ev) => layout(ev.target.value)}>
              <option value="terrain">Top-down</option>
              <option value="road">Path</option>
              <option value="platform">Platformer</option>
              <option value="iso">Isometric</option>
            </select>
          </label>
          <label>
            Tile size
            <select
              value={p.size}
              onChange={(ev) => props.size(+ev.target.value)}
            >
              {[8, 16, 24, 32, 48, 64].map((n) => (
                <option key={n} value={n}>
                  {n} px
                </option>
              ))}
            </select>
          </label>
          <label id="rules">
            Auto-tiling
            <select
              value={p.rules}
              onChange={(ev) => change({ rules: +ev.target.value })}
            >
              <option value={8}>8 neighbors</option>
              <option value={4}>4 neighbors</option>
              <option value={0}>Off · fill only</option>
            </select>
          </label>
        </div>
        <div className="makerTabs makerActions">
          <button onClick={props.save}>Save PNG</button>
          <button onClick={() => props.build(false)}>Build set</button>
          <button className="primary" onClick={() => props.build(true)}>
            Unity palette
          </button>
        </div>
      </div>
      <aside ref={panel} className="controlPane">
        {advanced && (
          <div className="makerTabs sectionTabs">
            {sections.map((k) => (
              <button
                key={k}
                aria-pressed={tab === k}
                onClick={() => showTab(k)}
              >
                {k}
              </button>
            ))}
          </div>
        )}
        {!advanced ? (
          <>
            {common}
            {seed}
            {animation}
            {rules}
            {shape}
            <details>
              <summary>Global color and effects</summary>
              {!foreign && colorControls}
              {inline("Details")}
            </details>
            <details>
              <summary>Project and export settings</summary>
              {props.project}
            </details>
          </>
        ) : tab === "Layers" ? (
          <>
            {common}
            {seed}
            {shape}
            {!foreign && (
              <>
                <div className="makerTitle">
                  <h2>Additional layers</h2>
                </div>
                {inline("Materials")}
              </>
            )}
          </>
        ) : tab === "Color" ? (
          <>
            {w.advanced && <Layers {...pro} colors />}
            {!foreign && tones}
            {colorControls}
            {inline("Color")}
            {desktop("Grades")}
          </>
        ) : tab === "Style" ? (
          <>
            <ArtEditor {...tools} />
            {w.advanced && <AdvancedOptions {...tools} section={tab} />}
            {inline("Details")}
            {inline("Environment")}
            {inline("Transitions")}
          </>
        ) : tab === "Motion" ? (
          <>
            {animation}
            {w.advanced && <AdvancedOptions {...tools} section={tab} />}
            {desktop("Animation")}
            {desktop("Motion")}
          </>
        ) : tab === "Pixels" ? (
          desktop("Pixels")
        ) : tab === "Build" ? (
          <>
            {rules}
            {props.project}
            {w.advanced && <AdvancedOptions {...tools} section={tab} />}
            {desktop("Export")}
            {desktop("Rules")}
          </>
        ) : (
          <>
            {name}
            {w.advanced && <AdvancedOptions {...tools} section={tab} />}
            {seed}
            {shape}
            {inline("Physics")}
            {inline("Variations")}
            {desktop("Simulation")}
          </>
        )}
      </aside>
    </main>
  );
}
