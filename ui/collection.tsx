import React, { useState } from "react";
import catalog from "./catalog.json";
import { type Tools, type Layer, newLayer, times } from "./studio";
import { api, color, type Project } from "./model";
export const materials = new URL("./materials.png", import.meta.url).href;
const decor = new URL("./decor.png", import.meta.url).href;
export async function sample(url: string, i: number, n: number) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, i * 16, 16, 16, 0, 0, n, n);
  const b = g.getImageData(0, 0, n, n).data;
  return times(n * n).map((j) =>
    b[j * 4 + 3] ? (b[j * 4] << 16) + (b[j * 4 + 1] << 8) + b[j * 4 + 2] : -1,
  );
}
export function Collection({ p, change, go, report }: Tools) {
  const s = p.studio,
    id = s.effects.catalog ?? 0;
  const [biome, choose] = useState(
      id > 104
        ? Math.floor((id - 105) / 37)
        : id
          ? Math.floor((id - 1) / 4)
          : 0,
    ),
    [kit, browse] = useState(id > 104),
    [busy, wait] = useState(false);
  const start = kit ? 104 + biome * 37 : biome * 4;
  const [group, select] = useState<"materials" | "decor" | "colors">(
      "materials",
    ),
    [index, pick] = useState(0);
  const names = catalog[group],
    img = group === "materials" ? materials : decor,
    idx = Math.min(names.length - 1, index);
  const chooseSet = async (j: number) => {
    wait(true);
    try {
      const q = await api<Project>("advanced", {
        project: p,
        kind: j < 104 ? "preset" : "kit",
        index: j < 104 ? j : j - 104,
      });
      change({
        ...q,
        studio: {
          ...q.studio,
          layers: s.layers,
          edits: s.edits,
          locked: s.locked,
        },
      });
      report("Editable layers loaded. Open Advanced to edit individual parts.");
    } catch (e) {
      report(String(e));
    } finally {
      wait(false);
    }
  };
  function generate() {
    const ramp = catalog.colors[biome * 3][1] as number[];
    const recipe = [
      1, 8, 7, 11, 2, 12, 8, 6, 6, 8, 4, 9, 1, 3, 10, 3, 10, 12, 2, 11, 9, 10,
      5, 4, 2, 8,
    ][biome];
    change({
      preset: 12,
      source: [],
      ink: ramp[3],
      ground: ramp[0],
      studio: {
        ...s,
        effects: { ...s.effects, catalog: 0 },
        work: {
          ...s.work,
          sequence: [],
          values: {
            ...s.work.values,
            recipe,
            accent: ramp[5],
            scale: Math.max(2, Math.floor(p.size / 4)),
            rough: 24,
          },
        },
      },
    });
    go("Recipes");
    report(
      "Created a procedural surface. Adjust the recipe or undo to restore your base.",
    );
  }
  const apply = async () => {
    if (group === "colors") {
      const palette = catalog.colors[idx][1] as number[];
      change({
        studio: {
          ...s,
          palette,
          work: {
            ...s.work,
            advanced: s.work.advanced
              ? { ...s.work.advanced, limit: Math.min(32, palette.length) }
              : null,
          },
        },
      });
      return;
    }
    const art = await sample(img, idx, p.size);
    if (group === "materials") change({ source: art });
    else {
      const layer: Layer = {
        ...newLayer(9),
        name: String(names[idx]),
        art,
        opacity: 100,
        density: 45,
      };
      change({ studio: { ...s, layers: [...s.layers, layer] } });
      go("Materials");
    }
  };
  return (
    <>
      <label>
        Biome
        <select value={biome} onChange={(ev) => choose(+ev.target.value)}>
          {times(26).map((i) => (
            <option value={i} key={i}>
              {String(catalog.entries[i * 4][0]).split(" · ")[0]}
            </option>
          ))}
        </select>
      </label>
      <button className="full" onClick={generate}>
        Generate this biome
      </button>
      <p>
        Start with a procedural surface in this biome’s colors. Replaces the
        source and motion strip.
      </p>
      <div className="chips">
        <button aria-pressed={!kit} onClick={() => browse(false)}>
          Presets
        </button>
        <button aria-pressed={kit} onClick={() => browse(true)}>
          Kit · 37
        </button>
      </div>
      <p>
        Replaces the base, source and frame order. Existing edits and layers
        stay on top. Undo to restore.
      </p>
      <div className="results optionsList">
        {times(kit ? 37 : 4).map((i) => (
          <button
            key={i}
            aria-pressed={id === start + i + 1 && !p.source.length}
            onClick={() => chooseSet(start + i)}
          >
            {String(catalog.entries[start + i][0]).replace(/^.*? · /, "")}
          </button>
        ))}
      </div>
      <button
        disabled={busy}
        className="full"
        onClick={async () => {
          wait(true);
          try {
            const path = await api("kit", { project: p, biome });
            if (path) report("37 sets saved to " + path);
          } catch (err) {
            report(String(err));
          } finally {
            wait(false);
          }
        }}
      >
        {busy ? "Exporting…" : "Export 37-piece kit"}
      </button>
      <Batch {...{ p, change, report, go, start, kit, busy, wait }} />
      <p>
        Writes PNGs and editable projects in a new folder with your map and
        style. Individual hand edits stay in this project.
      </p>
      <div className="group">
        <h2>Material library</h2>
        <label>
          Collection
          <select
            value={group}
            onChange={(ev) => {
              select(ev.target.value as typeof group);
              pick(0);
            }}
          >
            <option value="materials">Surfaces · 156</option>
            <option value="decor">Decorations · 312</option>
            <option value="colors">Palettes · 78</option>
          </select>
        </label>
        <label>
          Selection
          <select value={idx} onChange={(ev) => pick(+ev.target.value)}>
            {names.map((v, j) => (
              <option key={j} value={j}>
                {Array.isArray(v) ? v[0] : v}
              </option>
            ))}
          </select>
        </label>
        {group === "colors" ? (
          <div className="bar">
            {(catalog.colors[idx][1] as number[]).map((v, j) => (
              <i
                key={j}
                style={{ background: color(v), height: 30, flex: 1 }}
              />
            ))}
          </div>
        ) : (
          <div className="chips">
            {times(6).map((j) => {
              const k = idx - (idx % 6) + j;
              return (
                <button
                  key={j}
                  aria-label={String(names[k])}
                  aria-pressed={idx === k}
                  onClick={() => pick(k)}
                >
                  <span
                    className="thumb"
                    style={{
                      height: 32,
                      width: 32,
                      backgroundImage: "url(" + img + ")",
                      backgroundSize: "32px auto",
                      backgroundPosition: "0 -" + k * 32 + "px",
                    }}
                  />
                </button>
              );
            })}
          </div>
        )}
        <button
          className="full"
          disabled={group === "decor" && s.layers.length >= 32}
          onClick={() => apply().catch((e) => report(String(e)))}
        >
          {group === "materials"
            ? "Use as source tile"
            : group === "decor"
              ? "Add decoration layer"
              : "Apply palette"}
        </button>
      </div>
    </>
  );
}

function Batch({
  p,
  change,
  report,
  start,
  kit,
  busy,
  wait,
}: Tools & {
  start: number;
  kit: boolean;
  busy: boolean;
  wait: (v: boolean) => void;
}) {
  const s = p.studio,
    w = s.work;
  const chosen = new Set(
    (w.meta.selection || "").split(",").filter(Boolean).map(Number),
  );
  const save = () =>
    change({
      studio: {
        ...s,
        work: { ...w, meta: { ...w.meta, selection: [...chosen].join(",") } },
      },
    });
  const send = async (kind: string) => {
    wait(true);
    try {
      const path = await api("deliver", { project: p, kind });
      if (path) report("Saved editable sets to " + path);
    } catch (err) {
      report(String(err));
    } finally {
      wait(false);
    }
  };
  return (
    <details className="since">
      <summary>Custom batch · {chosen.size} selected</summary>
      <p>
        Keep choosing across biomes. Each set includes a PNG and editable
        project.
      </p>
      <div className="batchList">
        {times(kit ? 37 : 4)
          .map((i) => start + i)
          .map((j) => (
            <label className="toggle" key={j}>
              <input
                type="checkbox"
                disabled={busy}
                checked={chosen.has(j)}
                onChange={(ev) => {
                  if (ev.target.checked) chosen.add(j);
                  else chosen.delete(j);
                  save();
                }}
              />
              {String(catalog.entries[j][0]).replace(/^.*? · /, "")}
            </label>
          ))}
      </div>
      <div className="chips">
        <button
          disabled={busy || !chosen.size}
          onClick={() => send("selection")}
        >
          Export selection
        </button>
        <button
          disabled={busy || !chosen.size}
          onClick={() => {
            chosen.clear();
            save();
          }}
        >
          Clear selection
        </button>
      </div>
      <button className="full" disabled={busy} onClick={() => send("starters")}>
        Export all 104 starters
      </button>
    </details>
  );
}
