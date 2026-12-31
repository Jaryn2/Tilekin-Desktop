import React, { useEffect, useRef, useState } from "react";
import { api, title } from "../model";
import { pixels } from "../studio";
import { Choice, Range, Toggle, type Context } from "./shared";
import { at, health, profile, targets } from "./checks";
import { edges } from "./pixels";
export function Inspector({
  p,
  sheet,
  report,
  target,
  send,
  change,
  simulate,
  open,
}: Context & { simulate: boolean }) {
  const [engine, pick] = useState(target || "Unity"),
    [playing, play] = useState(false),
    [time, seek] = useState(0),
    [atlas, mode] = useState(false),
    [zoom, scale] = useState(100);
  const canvas = useRef<HTMLCanvasElement>(null);
  const data = sheet?.data;
  const ticks = data?.timeline.length || p.frames;
  const selected = profile(p, engine, ticks);
  useEffect(() => {
    if (!sheet || !canvas.current) return;
    const c = canvas.current,
      n = p.size;
    const w = atlas ? 8 : p.w,
      h = atlas ? 8 : p.h;
    // Bound the backing store even when previewing 128 × 128 maps.
    const unit = Math.min(n, Math.floor(2048 / Math.max(w, h)));
    c.width = unit * w;
    c.height = unit * h;
    const g = c.getContext("2d")!;
    g.imageSmoothingEnabled = false;
    const draw = (t: number) => {
      g.clearRect(0, 0, c.width, c.height);
      for (let i = 0; i < w * h; i++) {
        const k = atlas ? i : sheet.data.ids[i],
          f = atlas
            ? selected.playback === "Static"
              ? 0
              : sheet.data.timeline[Math.floor(t * p.fps) % ticks]
            : at(sheet.data, i, selected.playback, t, p.fps);
        g.drawImage(
          sheet.img,
          (k % 8) * n,
          (Math.floor(k / 8) + f * 8) * n,
          n,
          n,
          (i % w) * unit,
          Math.floor(i / w) * unit,
          unit,
          unit,
        );
      }
    };
    draw(time);
    if (!playing) return;
    const start = performance.now();
    const id = setInterval(
      () => draw(time + (performance.now() - start) / 1000),
      1000 / Math.min(30, p.fps * 2),
    );
    return () => clearInterval(id);
  }, [p, playing, sheet, time, atlas, engine]);
  const timer = useRef(0);
  function pause() {
    if (playing) seek(time + (performance.now() - timer.current) / 1000);
    else timer.current = performance.now();
    play(!playing);
  }
  return (
    <div className="duo">
      <section>
        <div className="actions">
          <h2>{simulate ? "Export simulator" : "Compatibility"}</h2>
          <strong>{selected.playback} timing</strong>
        </div>
        <p>
          Grid approximation for {title(engine)}. Atlas mode uses the shared
          clock. Verify projection, rules and collisions in your editor.
        </p>
        <div
          tabIndex={0}
          role="region"
          aria-label="Scrollable preview"
          className="atlasView"
        >
          <canvas
            aria-label="Engine preview"
            ref={canvas}
            style={{ width: zoom + "%" }}
          />
        </div>
        <div className="actions">
          <button aria-pressed={!atlas} onClick={() => mode(false)}>
            Map
          </button>
          <button aria-pressed={atlas} onClick={() => mode(true)}>
            Atlas
          </button>
          <button
            disabled={selected.playback === "Static" || p.frames === 1}
            onClick={pause}
          >
            {playing ? "Pause" : "Play"}
          </button>
          <button
            disabled={playing || selected.playback === "Static"}
            onClick={() =>
              seek((Math.floor(time * p.fps + 0.0001) + 1.001) / p.fps)
            }
          >
            Step
          </button>
          <button
            onClick={() => {
              play(false);
              seek(0);
            }}
          >
            Restart
          </button>
        </div>
        <Range
          label="Zoom %"
          min={50}
          max={300}
          step={25}
          value={zoom}
          set={scale}
        />
        {!simulate && (
          <>
            <h3>Compare targets</h3>
            <div className="profileRows">
              {targets.map((t) => {
                const m = profile(p, t, ticks);
                return (
                  <button
                    key={t}
                    aria-pressed={engine === t}
                    onClick={() => {
                      pick(t);
                      play(false);
                      seek(0);
                    }}
                  >
                    <span>{title(t)}</span>
                    <small>
                      {m.playback} · {m.warnings.length} notes
                    </small>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>
      <section>
        <Choice
          label="Engine"
          list={targets}
          value={engine}
          set={(v) => {
            pick(v);
            play(false);
            seek(0);
          }}
        />
        <p>{selected.guide}</p>
        <h3>
          {8 * p.size} × {8 * p.size * p.frames} px ·{" "}
          {((p.size ** 2 * p.frames) / 4096).toFixed(2)} MiB
        </h3>
        <small>
          Shared RGBA atlas · {ticks} playback ticks · {p.fps} fps
        </small>
        {selected.warnings.map((w) => (
          <p className="notice" key={w}>
            {w}
          </p>
        ))}
        {(selected.fallback || selected.limit) && (
          <button
            onClick={() => {
              change({
                ping: false,
                studio: {
                  ...p.studio,
                  holds: [],
                  effects: { ...p.studio.effects, rest: 0 },
                },
              });
              report(
                "Removed extra holds, ping-pong and rest. Undo to restore.",
              );
            }}
          >
            Shorten timeline
          </button>
        )}
        {selected.playback === "Shared" &&
          (p.random || p.spread > 0 || p.studio.effects.delay > 0) && (
            <button
              onClick={() => {
                change({
                  random: false,
                  spread: 0,
                  studio: {
                    ...p.studio,
                    effects: {
                      ...p.studio.effects,
                      delay: 0,
                      playChance: 100,
                      active: 100,
                      phase: 0,
                      continuous: 0,
                      gust: 0,
                    },
                  },
                });
                report("Tiles now share one clock.");
              }}
            >
              Synchronize project timing
            </button>
          )}
        <details>
          <summary>Expected files · {selected.files.length}</summary>
          {selected.files.map((f) => (
            <div key={f}>
              <code>{f}</code>
            </div>
          ))}
        </details>
        <button
          className="primary"
          disabled={selected.limit}
          onClick={() => send(engine)}
        >
          Export to {title(engine)}
        </button>
        <button onClick={() => open("Project health")}>Check project</button>
      </section>
    </div>
  );
}
export function Health({ p, sheet, go, open }: Context) {
  const [message, set] = useState("Validating project…");
  useEffect(() => {
    let current = true;
    api("validate", { project: p })
      .then(() => current && set("Native project validation passed."))
      .catch((e) => current && set(String(e)));
    return () => {
      current = false;
    };
  }, [p]);
  const flags = health(p, sheet?.data);
  if (sheet && sheet.p === p) {
    const tiles = Array.from({ length: 64 }, (_, i) => pixels(sheet, i, 0));
    const empty = [...new Set(sheet.data.ids)].filter((k) =>
      tiles[k].every((c) => c < 0),
    );
    if (empty.length)
      flags.push({
        msg:
          empty.length +
          " used pieces are transparent in frame one. Check the background and masks.",
        area: "Pixels",
      });
    const seams = edges(tiles, sheet.data.ids, p.w, p.size, 80);
    if (seams.length)
      flags.push({
        msg:
          seams.length +
          " pairs have strong edge changes. Check intentional outlines first.",
        area: "Seam repair",
      });
  }
  return (
    <section>
      <h2>{flags.length} items to review</h2>
      <p role="status">{message}</p>
      {flags.map((f) => (
        <div className="finding" key={f.msg}>
          <span>{f.msg}</span>
          <button
            onClick={() =>
              f.area === "Seam repair" ? open(f.area) : go(f.area)
            }
          >
            {f.area} →
          </button>
        </div>
      ))}
      <p>
        Automated checks cover the first frame and rule coverage. Preview other
        frames in Seam repair.
      </p>
      <button onClick={() => open("Export inspector")}>
        Review engine support
      </button>
    </section>
  );
}
