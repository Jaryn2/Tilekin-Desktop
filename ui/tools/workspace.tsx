import React, { useState, useEffect } from "react";
import { usePref } from "../studio";
import { Range, Choice, Toggle, type Context } from "./shared";
const base = {
  dock: "Right",
  width: 54,
  hidden: false,
  nav: false,
  contrast: false,
  scale: 100,
  vision: "Standard",
  still: false,
};
type Layout = typeof base;
export function applyLayout(o: Layout) {
  const el = document.documentElement;
  el.dataset.dock = o.dock;
  el.dataset.vision = o.vision;
  el.dataset.still = String(o.still);
  el.dataset.bold = String(o.contrast);
  el.dataset.controls = String(o.hidden);
  el.dataset.rail = String(o.nav);
  el.style.setProperty("--panel-w", o.width + "fr");
  el.style.setProperty("--art-w", 100 - o.width + "fr");
  el.style.setProperty("--tool-scale", String(o.scale / 100));
  window.dispatchEvent(new CustomEvent("tilekin:layout", { detail: o }));
}
export function getLayout(): Layout {
  try {
    return {
      ...base,
      ...JSON.parse(localStorage.getItem("studio.layout") || "{}"),
    };
  } catch {
    return base;
  }
}
export function RestorePanel() {
  const [layout, set] = useState(getLayout);
  useEffect(() => {
    function listener(e: Event) {
      set((e as CustomEvent).detail);
    }
    window.addEventListener("tilekin:layout", listener);
    return () => window.removeEventListener("tilekin:layout", listener);
  }, []);
  if (!layout.hidden) return null;
  return (
    <button
      onClick={() => {
        const next = { ...layout, hidden: false };
        localStorage.setItem("studio.layout", JSON.stringify(next));
        applyLayout(next);
      }}
    >
      Show controls
    </button>
  );
}
export function Workspace({ report }: Context) {
  const [o, put] = usePref("layout", base),
    [presets, save] = usePref<Record<string, Layout>>("layouts", {}),
    [name, type] = useState("");
  function edit(delta: Partial<Layout>) {
    const v = { ...o, ...delta };
    put(v);
    applyLayout(v);
  }
  return (
    <div className="duo">
      <section>
        <h2>Classic and Advanced</h2>
        <Choice
          label="Controls dock"
          list={["Right", "Left"]}
          value={o.dock}
          set={(dock) => edit({ dock })}
        />
        <Range
          label="Controls width %"
          min={32}
          max={65}
          value={o.width}
          set={(width) => edit({ width })}
        />
        <p>Use the arrow keys to resize. Narrow windows stack the panels.</p>
        <Toggle
          name="Focus on artwork"
          on={o.hidden}
          set={(hidden) => edit({ hidden })}
        />
        <Toggle
          name="Compact tool navigation"
          on={o.nav}
          set={(nav) => edit({ nav })}
        />
        <label>
          Layout name
          <input
            value={name}
            maxLength={36}
            onChange={(e) => type(e.target.value)}
            placeholder="Drawing desk"
          />
        </label>
        <button
          onClick={() => {
            if (!name.trim() || name.trim() in presets) {
              report("Use a new layout name.");
              return;
            }
            save({ ...presets, [name.trim()]: o });
            type("");
            report("Layout saved.");
          }}
        >
          Save layout
        </button>
        {Object.entries(presets).map(([k, v]) => (
          <button key={k} onClick={() => edit(v)}>
            Load {k}
          </button>
        ))}
      </section>
      <section>
        <h2>Accessibility</h2>
        <Range
          label="Interface size %"
          value={o.scale}
          min={100}
          max={160}
          step={10}
          set={(scale) => edit({ scale })}
        />
        <Toggle
          name="High contrast"
          on={o.contrast}
          set={(contrast) => edit({ contrast })}
        />
        <Toggle
          name="Reduce movement"
          on={o.still}
          set={(still) => edit({ still })}
        />
        <Choice
          label="Color vision preview"
          value={o.vision}
          list={["Standard", "Protan", "Deutan", "Tritan", "Grayscale"]}
          set={(vision) => edit({ vision })}
        />
        <p>
          Approximate color filters affect editor previews only. Exported colors
          stay unchanged.
        </p>
        <div className="visionDemo">
          {["#b35350", "#4f965c", "#4f91c2", "#e9be5d", "#c082b5"].map((c) => (
            <div key={c} style={{ background: c }} />
          ))}
        </div>
        <button onClick={() => edit(base)}>Restore defaults</button>
      </section>
    </div>
  );
}
export function Vision() {
  return (
    <svg className="visionFilters" aria-hidden="true">
      <defs>
        {Object.entries({
          Protan:
            ".152 .948 -.1 0 0 .115 .786 .099 0 0 -.004 -.048 1.052 0 0 0 0 0 1 0",
          Deutan:
            ".367 .861 -.228 0 0 .28 .673 .047 0 0 -.012 .043 .969 0 0 0 0 0 1 0",
          Tritan:
            "1.256 -.077 -.179 0 0 -.078 .931 .147 0 0 .005 .691 .304 0 0 0 0 0 1 0",
        }).map(([id, values]) => (
          <filter id={"vision" + id} key={id} colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values={values} />
          </filter>
        ))}
      </defs>
    </svg>
  );
}
