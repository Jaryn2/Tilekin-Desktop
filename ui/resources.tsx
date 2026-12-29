import React, { useEffect, useState, useRef } from "react";
import { image, Panel, Range, type Props, useRender, useTool } from "./work";
import { api, color, type Project } from "./model";
import { times } from "./studio";
type Match = {
  primary: number;
  palette: number[];
  light: number;
  contrast: number;
  edges: number;
};
export function Reference(props: Props) {
  const { p, report, change } = props,
    { s, w } = useTool(props);
  const [src, load] = useState<HTMLImageElement>(),
    [x, horiz] = useState(50),
    [y, vert] = useState(50),
    [width, crop] = useState(100),
    [count, number] = useState(6),
    [result, match] = useState<Match>(),
    [err, error] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  async function read(file: File) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      load(img);
    } catch {
      load(undefined);
      match(undefined);
      error("Choose a PNG, JPEG or WebP image.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  useEffect(() => {
    const c = canvas.current;
    if (!src || !c) return;
    let active = true;
    match(undefined);
    error("");
    const size = Math.max(
      1,
      Math.floor((Math.min(src.width, src.height) * width) / 100),
    );
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, 128, 128);
    g.imageSmoothingEnabled = false;
    g.drawImage(
      src,
      ((src.width - size) * x) / 100,
      ((src.height - size) * y) / 100,
      size,
      size,
      0,
      0,
      128,
      128,
    );
    const a = g.getImageData(0, 0, 128, 128).data;
    const pixels = times(16384).map((i) =>
      a[i * 4 + 3] === 0
        ? -1
        : (a[i * 4] << 16) + (a[i * 4 + 1] << 8) + a[i * 4 + 2],
    );
    const id = setTimeout(
      () =>
        api<Match>("reference", { pixels, size: 128, count })
          .then((q) => {
            if (active) match(q);
          })
          .catch((e) => {
            if (active) error(String(e));
          }),
      90,
    );
    return () => {
      active = false;
      clearTimeout(id);
    };
  }, [src, x, y, count, width]);
  const apply = (style: boolean) => {
    if (!result) return;
    const palette = result.palette;
    if (!style) {
      change({ studio: { ...s, palette } });
      return;
    }
    const dark = palette[0],
      foreground =
        result.primary === dark
          ? palette[Math.floor(palette.length / 2)]
          : result.primary;
    change({
      preset: 12,
      source: [],
      ink: foreground,
      ground: dark,
      grain: Math.min(result.edges, 100),
      contrast: Math.min(70, Math.round(result.contrast / 2)),
      studio: {
        ...s,
        palette,
        work: {
          ...w,
          sequence: [],
          values: {
            ...w.values,
            recipe: result.edges > 30 ? 1 : 12,
            detail: Math.min(result.edges, 100),
            scale: result.edges > 30 ? 2 : 5,
            rough: Math.min(100, result.contrast),
            accent: palette.at(-1)!,
          },
        },
      },
    });
    report(
      "Applied reference colors and surface texture. Undo restores the previous artwork.",
    );
  };
  return (
    <Panel
      title="Sample an image"
      tools={
        <>
          <label>
            Local reference
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(ev) => {
                const f = ev.target.files?.[0];
                if (f) read(f);
                ev.target.value = "";
              }}
            />
          </label>
          <p>
            Only the colors and settings you apply are saved. Fully transparent
            pixels are ignored.
          </p>
          <Range
            label="Sample width %"
            value={width}
            min={5}
            max={100}
            set={crop}
          />
          <Range
            label="Horizontal position"
            value={x}
            min={0}
            max={100}
            set={horiz}
          />
          <Range
            label="Vertical position"
            value={y}
            min={0}
            max={100}
            set={vert}
          />
          <Range
            label="Maximum colors"
            min={2}
            max={16}
            value={count}
            set={number}
          />
          <button
            className="full"
            disabled={!result}
            onClick={() => apply(false)}
          >
            Apply palette only
          </button>
          <button
            className="primary full"
            disabled={!result}
            onClick={() => apply(true)}
          >
            Match surface and ground
          </button>
          <p>
            Matching replaces the base with a procedural texture. It keeps
            layers and manual edits.
          </p>
        </>
      }
    >
      <div className="artboard">
        {src ? (
          <canvas
            width="128"
            height="128"
            ref={canvas}
            aria-label="Reference sample"
          />
        ) : (
          <p>
            Choose a reference image to sample its palette, brightness, contrast
            and texture.
          </p>
        )}
      </div>
      {err && <p role="alert">{err}</p>}
      {result && (
        <>
          <div className="swatches">
            {result.palette.map((v) => (
              <span key={v} title={color(v)} style={{ background: color(v) }} />
            ))}
          </div>
          <p>
            Dominant {color(result.primary)} · Brightness {result.light}/255 ·
            Contrast {result.contrast} · Edge density {result.edges}%
          </p>
        </>
      )}
    </Panel>
  );
}
type Maps = { images: string[]; base: string };
export function Lighting(props: Props) {
  const data = useRender<Maps>(props, "lights"),
    { range, toggle, deliver } = useTool(props);
  const [mode, choose] = useState(4),
    [move, play] = useState(false),
    [direction, orient] = useState(45);
  const c = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = c.current;
    if (!data || !el || mode !== 4) return;
    let active = true,
      raf = 0;
    const g = el.getContext("2d")!;
    const sample = async (s: string) => {
      const img = new Image();
      img.src = image(s);
      await img.decode();
      const a = document.createElement("canvas");
      a.width = a.height = img.width;
      const ctx = a.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      return ctx.getImageData(0, 0, a.width, a.height);
    };
    Promise.all([data.base, ...data.images.slice(1)].map(sample))
      .then(([base, normal, emission, ao]) => {
        if (!active) return;
        el.width = el.height = base.width;
        const out = g.createImageData(el.width, el.height);
        const draw = (t: number) => {
          const theta = (direction * Math.PI) / 180 + (move ? t / 1200 : 0),
            u = Math.cos(theta),
            v = Math.sin(theta);
          for (let i = 0; i < base.data.length; i += 4) {
            const light = Math.max(
              0,
              ((normal.data[i] - 128) * u +
                (normal.data[i + 1] - 128) * v +
                (normal.data[i + 2] - 128) * 0.75) /
                159,
            );
            for (let j = 0; j < 3; j++)
              out.data[i + j] =
                (base.data[i + j] * (0.25 + light) * ao.data[i]) / 255 +
                emission.data[i + j] * 0.5;
            out.data[i + 3] = base.data[i + 3];
          }
          g.putImageData(out, 0, 0);
          if (move) raf = requestAnimationFrame(draw);
        };
        draw(0);
      })
      .catch((err) => props.report(String(err)));
    return () => {
      active = false;
      cancelAnimationFrame(raf);
    };
  }, [data, mode, direction, move]);
  return (
    <Panel
      title="Material maps"
      tools={
        <>
          {range("height", "Height contrast", 1, 300, 100)}
          {range("normal", "Normal strength", 1, 32, 6)}
          {toggle("invert", "Invert green channel")}
          {range("cutoff", "Emission cutoff", 0, 255, 180)}
          <p>
            Each tile samples its own boundaries. Preview shows fill 46. PNGs
            cover the complete animation atlas.
          </p>
          {deliver("lights", "Export four maps")}
        </>
      }
    >
      <div className="artboard">
        {mode === 4 ? (
          <canvas ref={c} aria-label="Moving light preview" />
        ) : (
          data && (
            <img alt="Selected material map" src={image(data.images[mode])} />
          )
        )}
      </div>
      <div className="chips">
        {["Height", "Normal", "Emission", "Occlusion", "Lit"].map(
          (label, i) => (
            <button
              key={label}
              aria-pressed={mode === i}
              onClick={() => choose(i)}
            >
              {label}
            </button>
          ),
        )}
      </div>
      {mode === 4 && (
        <>
          <Range
            label="Light angle"
            min={0}
            max={360}
            set={orient}
            value={direction}
          />
          <button aria-pressed={move} onClick={() => play(!move)}>
            {move ? "Pause light" : "Move light"}
          </button>
        </>
      )}
    </Panel>
  );
}
type Variant = Pick<Project, "seed" | "brightness" | "grain" | "hue"> & {
  image: string;
};
export function Variations(props: Props) {
  const { range, deliver, toggle, e, fx } = useTool(props);
  const results = useRender<Variant[]>(props, "batch");
  const [index, choose] = useState(0),
    v = results?.[index];
  return (
    <Panel
      title="Variation batch"
      tools={
        <>
          {range("count", "Looks", 2, 36, 12)}
          {range("batchSeed", "Batch seed", 0, 9999, 28)}
          <button
            onClick={() => fx({ batchSeed: ((e.batchSeed ?? 28) + 1) % 10000 })}
          >
            Next batch
          </button>
          {toggle("keepColor", "Keep hue and brightness")}
          {!e.keepColor && (
            <>
              {range("hueRange", "Hue range", 0, 180, 30)}
              {range("lightRange", "Lightness range", 0, 100, 20)}
            </>
          )}
          {range("grainRange", "Texture range", 0, 100, 25)}
          {toggle("keepSeed", "Keep placement seed")}
          <button
            className="full"
            disabled={!v}
            onClick={() => {
              if (v) {
                const { seed, hue, grain, brightness } = v;
                props.change({ seed, hue, grain, brightness });
                props.go("Basics");
                props.report("Applied look " + (index + 1));
              }
            }}
          >
            Apply selected look
          </button>
          {deliver("variants", "Export variation batch")}
          <p>
            Export includes editable projects and full PNG sheets. Locked cells
            can reduce visible differences.
          </p>
        </>
      }
    >
      {results ? (
        <div className="shelf">
          {results.map((r, i) => (
            <button
              key={i}
              aria-label={"Look " + (i + 1)}
              aria-pressed={index === i}
              onClick={() => choose(i)}
            >
              <img src={image(r.image)} alt="" />
              Look {i + 1}
              <small>
                Hue {r.hue}° · Grain {r.grain}
              </small>
            </button>
          ))}
        </div>
      ) : (
        <p>Rendering sample patches…</p>
      )}
    </Panel>
  );
}
type Item = {
  id: number;
  name: string;
  author: string;
  tags: string;
  image: string;
  star: boolean;
};
export function Exchange(props: Props) {
  const { p, change, report, go } = props,
    { deliver } = useTool(props);
  const [items, show] = useState<Item[]>([]),
    [query, find] = useState(""),
    [tag, restrict] = useState(""),
    [order, sort] = useState("Recent"),
    [only, filter] = useState(false),
    [preview, inspect] = useState<Project>(),
    [remove, confirm] = useState(0);
  const run = async (action: string, id = 0) => {
    try {
      const q = await api<Item[] | Project | null>("exchange", {
        action,
        id,
        project: action === "install" ? p : undefined,
      });
      if (Array.isArray(q)) show(q);
      else if (q) inspect(q);
      confirm(0);
    } catch (err) {
      report(String(err));
    }
  };
  useEffect(() => {
    run("list");
  }, []);
  const tags = (q: Item) =>
    q.tags
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
  const visible = items.filter(
    (k) =>
      (!only || k.star) &&
      (!tag || tags(k).includes(tag)) &&
      [k.name, k.author, k.tags].some((s) =>
        s.toLowerCase().includes(query.toLowerCase()),
      ),
  );
  if (order === "Name") visible.sort((a, b) => a.name.localeCompare(b.name));
  const card = items.find((q) => q.id === remove);
  return (
    <Panel
      title="Local exchange"
      tools={
        <>
          <button className="full" onClick={() => run("import")}>
            Import a pack
          </button>
          <button className="full" onClick={() => run("install")}>
            Keep current design
          </button>
          <p>
            Install a .tilepack or .tilekin file locally. Share creates a file
            and leaves distribution up to you.
          </p>
          <label>
            Search packs
            <input
              type="search"
              value={query}
              onChange={(ev) => find(ev.target.value)}
            />
          </label>
          <label>
            Tag
            <select value={tag} onChange={(ev) => restrict(ev.target.value)}>
              <option value="">All tags</option>
              {Array.from(new Set(items.flatMap(tags))).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Sort packs
            <select value={order} onChange={(ev) => sort(ev.target.value)}>
              <option>Recent</option>
              <option>Name</option>
            </select>
          </label>
          <label className="toggle">
            <input
              type="checkbox"
              checked={only}
              onChange={(ev) => filter(ev.target.checked)}
            />
            Favorites only
          </label>
          {deliver("share", "Create shareable copy")}
          <p>
            Includes editable artwork, map and pack metadata. Excludes private
            notes, bookmarks and imported Unity JSON.
          </p>
          <button onClick={() => go("Pack builder")}>Edit pack credits</button>
        </>
      }
    >
      {preview && (
        <div className="group">
          <h2>{preview.studio.work.meta.pack || preview.name}</h2>
          <p>
            {preview.size}px · {preview.frames} frames ·{" "}
            {preview.studio.layers.length} layers
          </p>
          <p>
            {preview.studio.work.meta.license || "No license notes supplied."}
          </p>
          <div className="chips">
            <button
              onClick={() => {
                change(preview);
                inspect(undefined);
                go("Basics");
                report(
                  "Applied to the current project. Undo restores your work.",
                );
              }}
            >
              Apply to current project
            </button>
            <button onClick={() => inspect(undefined)}>Cancel</button>
          </div>
        </div>
      )}
      {card && (
        <div className="group">
          <p>
            Remove {card.name} from this library? The original file stays where
            it is.
          </p>
          <div className="chips">
            <button onClick={() => run("remove", remove)}>
              Confirm removal
            </button>
            <button onClick={() => confirm(0)}>Keep pack</button>
          </div>
        </div>
      )}
      {items.length ? (
        <p role="status">
          {visible.length
            ? visible.length + " matching packs"
            : "No matches. Try clearing the search or filters."}
        </p>
      ) : (
        <div className="group">
          <h2>Start a local library</h2>
          <p>
            Save a copy of {p.name} here or import a pack from another artist.
            Nothing is uploaded.
          </p>
          <div className="coverFrame">
            <img src={props.v.img.src} alt={"First frame of " + p.name} />
          </div>
          <p>
            {p.size}px · {p.frames} frames · {p.studio.layers.length} layers
          </p>
          <button className="primary" onClick={() => run("install")}>
            Save first pack
          </button>
        </div>
      )}
      <div className="shelf">
        {visible.map((q) => (
          <article key={q.id}>
            <img src={image(q.image)} alt={q.name} />
            <b>{q.name}</b>
            <small>
              {q.author || "No author"} · {q.tags}
            </small>
            <button onClick={() => run("get", q.id)}>Review</button>
            <button aria-pressed={q.star} onClick={() => run("star", q.id)}>
              Favorite
            </button>
            <button onClick={() => confirm(q.id)}>Remove</button>
          </article>
        ))}
      </div>
    </Panel>
  );
}
export function Packs(props: Props) {
  const { w, write, deliver, toggle, e } = useTool(props),
    { p, v } = props;
  const c = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = c.current!.getContext("2d")!,
      n = v.p.size;
    g.clearRect(0, 0, 12 * n, 9 * n);
    v.data.ids
      .slice(0, 108)
      .forEach((id, i) =>
        g.drawImage(
          v.img,
          (id % 8) * n,
          Math.floor(id / 8) * n,
          n,
          n,
          (i % 12) * n,
          Math.floor(i / 12) * n,
          n,
          n,
        ),
      );
  }, [v]);
  return (
    <Panel
      title="Pack details"
      tools={
        <>
          {Object.entries({
            pack: "Pack name",
            author: "Author",
            version: "Version",
            tags: "Tags, comma separated",
            license: "License notes",
          }).map(([key, label]) => (
            <label key={key}>
              {label}
              {key === "license" ? (
                <textarea
                  maxLength={1800}
                  value={w.meta[key] ?? ""}
                  onChange={(ev) =>
                    write({ meta: { ...w.meta, [key]: ev.target.value } }, key)
                  }
                />
              ) : (
                <input
                  type="text"
                  placeholder={key === "pack" ? p.name : ""}
                  maxLength={100}
                  value={w.meta[key] ?? ""}
                  onChange={(ev) =>
                    write({ meta: { ...w.meta, [key]: ev.target.value } }, key)
                  }
                />
              )}
            </label>
          ))}
          {toggle("editable", "Include editable pack")}
          {toggle("includeMaps", "Include four lighting maps")}
          {deliver("pack", "Build asset pack")}
        </>
      }
    >
      <div className="artboard">
        <canvas
          aria-label="Pack preview"
          ref={c}
          width={p.size * 12}
          height={p.size * 9}
        />
      </div>
      <h3>{w.meta.pack || p.name}</h3>
      <p>
        {w.meta.author || "Add author credit"} ·{" "}
        {w.meta.version || "No version"}
      </p>
      <p>
        Atlas, preview sheet, terrain data, license notes and file manifest
        {e.editable ? " · Editable project" : ""}
        {e.includeMaps ? " · Lighting maps" : ""}
      </p>
      <p>
        Private notes, bookmarks and the original Unity document are excluded.
        Review visible artwork and the rights to share it before distributing.
      </p>
    </Panel>
  );
}
