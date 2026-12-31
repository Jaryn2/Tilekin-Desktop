import React, { useEffect, useState } from "react";
import { api } from "../model";
import { Range, Toggle, useTask, type Context, download } from "./shared";
import { Hint } from "./hints";
type Stats = {
  hits: number;
  misses: number;
  bytes: number;
  last: { backend: string; ms: number; reuse: number } | null;
};
type Benchmark = {
  runs: { device: string; samples: number[]; gpu: boolean }[];
  size: number;
  frames: number;
};
export function Render({ p, change, report, sheet }: Context) {
  const [stats, refresh] = useState<Stats>(),
    [bench, show] = useState<Benchmark>(),
    { busy, run } = useTask(report);
  const w = p.studio.work,
    v = w.values;
  const edit = (k: string, n: number) =>
    change(
      { studio: { ...p.studio, work: { ...w, values: { ...v, [k]: n } } } },
      k,
    );
  const update = async (action = "stats") =>
    refresh(await api<Stats>("performance", { action }));
  useEffect(() => {
    update().catch((e) => report(String(e)));
  }, [sheet]);
  const bytes = p.size * p.size * 64 * p.frames * 4;
  const mib = (n: number) => (n / 1048576).toFixed(2) + " MiB";
  const details = [
    ["Atlas", 8 * p.size + " × " + 8 * p.size * p.frames],
    ["Decoded", mib(bytes)],
    ["GPU buffers ≈", mib(bytes * 3 + 16)],
    ["Cache", mib(stats?.bytes || 0)],
    ["Last raster", stats?.last ? stats.last.ms.toFixed(2) + " ms" : "—"],
    ["Base tiles reused", stats?.last?.reuse ?? 0],
    [
      "Hits / requests",
      stats ? stats.hits + " / " + (stats.hits + stats.misses) : "—",
    ],
    [
      "Cache hit rate",
      stats
        ? Math.round(
            (100 * stats.hits) / Math.max(1, stats.hits + stats.misses),
          ) + "%"
        : "—",
    ],
  ];
  return (
    <div className="duo">
      <section>
        <h2>Atlas finish</h2>
        <p>
          Adjust every frame after drawing. Changes affect saved exports. Reset
          to leave the original colors intact.
        </p>
        <div
          tabIndex={0}
          role="region"
          aria-label="Scrollable preview"
          className="atlasView compact"
        >
          {sheet && <img src={sheet.img.src} alt="Finished atlas" />}
        </div>
        {(
          [
            ["fxLift", "Exposure", -100, 100, 0],
            ["fxContrast", "Contrast", 0, 200, 100],
            ["fxLevels", "Color levels", 2, 256, 256],
            ["fxMono", "Monochrome", 0, 100, 0],
          ] as const
        ).map(([k, label, min, max, d]) => (
          <div key={k} className="hintRow">
            <Range
              label={label}
              value={v[k] ?? d}
              min={min}
              max={max}
              set={(n) => edit(k, n)}
            />
            <Hint name={label} />
          </div>
        ))}
        <Toggle
          name="Use GPU for color changes"
          on={!!v.fxGpu}
          set={(b) => edit("fxGpu", +b)}
        />
        <button
          onClick={() =>
            change({
              studio: {
                ...p.studio,
                work: {
                  ...w,
                  values: {
                    ...v,
                    fxLift: 0,
                    fxContrast: 100,
                    fxLevels: 256,
                    fxMono: 0,
                  },
                },
              },
            })
          }
        >
          Reset finish
        </button>
      </section>
      <section>
        <h2>Performance</h2>
        <p>Last pass · {stats?.last?.backend || "Waiting for preview"}</p>
        <dl>
          {details.map(([key, val]) => (
            <React.Fragment key={key}>
              <dt>{key}</dt>
              <dd>{val}</dd>
            </React.Fragment>
          ))}
        </dl>
        <button onClick={() => run(() => update("clear"))}>
          Clear atlas cache
        </button>
        <h3>Compare processors</h3>
        <p>
          Five timed passes with the same test grade after a warm-up. GPU times
          include transfers and readback. Small images often run faster on CPU.
        </p>
        <button
          className="primary"
          disabled={busy}
          onClick={() =>
            run(async () =>
              show(
                await api<Benchmark>("performance", {
                  action: "bench",
                  project: p,
                }),
              ),
            )
          }
        >
          {busy ? "Testing…" : "Run benchmark"}
        </button>
        {bench && (
          <>
            <p>
              {bench.size} px · {bench.frames} frames · median
            </p>
            {bench.runs.map((r) => (
              <p key={String(r.gpu)}>
                {r.device} ·{" "}
                {r.samples.length === 5
                  ? [...r.samples].sort((a, b) => a - b)[2].toFixed(3) + " ms"
                  : "Unavailable"}
              </p>
            ))}
            <button
              onClick={() => run(() => download("Benchmark", "json", bench))}
            >
              Save measurements
            </button>
          </>
        )}
      </section>
    </div>
  );
}
