import React, { useRef, useEffect, useState } from "react";
import { api, type Project } from "../model";
import type { Change, Sheet } from "../studio";
export type Context = {
  p: Project;
  change: Change;
  sheet?: Sheet;
  report: (msg: string) => void;
  open: (tool: string) => void;
  go: (area: string) => void;
  send: (target: string) => void;
  target: string;
  past: Project[];
  future: Project[];
  jump: (n: number) => void;
};
export async function download(name: string, type: string, value: unknown) {
  const bytes =
    value instanceof Uint8Array
      ? value
      : new TextEncoder().encode(
          typeof value === "string" ? value : JSON.stringify(value, null, 2),
        );
  let str = "";
  for (let i = 0; i < bytes.length; i += 16384)
    str += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return api<boolean>("download", { name, type, payload: btoa(str) });
}
export function source(
  p: Project,
  pixels: number[],
  graph?: string,
): Partial<Project> {
  const w = p.studio.work;
  return {
    source: pixels,
    preset: 12,
    studio: {
      ...p.studio,
      effects: { ...p.studio.effects, legacyEdge: 0, catalog: 0 },
      work: {
        ...w,
        advanced: null,
        values: { ...w.values, recipe: 0 },
        sequence: [],
        meta: { ...w.meta, materialGraph: graph ?? "" },
      },
    },
  };
}
export function Grid({
  colors,
  w,
  select,
  label = "Tile preview",
  zoom = 1,
}: {
  colors: number[];
  w: number;
  select?: (k: number) => void;
  label?: string;
  zoom?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    h = Math.ceil(colors.length / w);
  const [current, focus] = useState(0);
  useEffect(() => {
    const c = ref.current!,
      g = c.getContext("2d")!,
      img = g.createImageData(w, h);
    colors.forEach((v, i) => {
      if (v >= 0)
        img.data.set([(v >> 16) & 255, (v >> 8) & 255, v & 255, 255], i * 4);
    });
    g.putImageData(img, 0, 0);
  }, [colors, w, h]);
  const mark = select
    ? (i: number) => {
        focus(i);
        select(i);
      }
    : undefined;
  return (
    <div className="pixelView" style={{ width: zoom * 100 + "%" }}>
      <canvas
        width={w}
        height={h}
        ref={ref}
        aria-label={label}
        role="img"
        onClick={
          mark
            ? (e) => {
                const r = e.currentTarget.getBoundingClientRect();
                mark(
                  Math.floor(((e.clientX - r.left) * w) / r.width) +
                    w * Math.floor(((e.clientY - r.top) * h) / r.height),
                );
              }
            : undefined
        }
      />
      {mark && (
        <button
          className="gridCursor"
          aria-label={
            "Cell " +
            ((current % w) + 1) +
            ", " +
            (Math.floor(current / w) + 1) +
            ". Move with arrows and press Enter to edit."
          }
          style={{
            left: ((current % w) / w) * 100 + "%",
            top: (Math.floor(current / w) / h) * 100 + "%",
            width: 100 / w + "%",
            height: 100 / h + "%",
          }}
          onKeyDown={(e) => {
            const n = (
              {
                ArrowRight: 1,
                ArrowLeft: -1,
                ArrowDown: w,
                ArrowUp: -w,
              } as Record<string, number>
            )[e.key];
            if (n) {
              e.preventDefault();
              focus(Math.max(0, Math.min(colors.length - 1, current + n)));
            }
          }}
          onClick={() => mark(Math.min(current, colors.length - 1))}
        />
      )}
    </div>
  );
}
export function Range({
  label,
  value,
  min = 0,
  max = 100,
  set,
  step = 1,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  set: (n: number) => void;
}) {
  return (
    <label className="toolRange">
      <span>{label}</span>
      <output>{value}</output>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  );
}
export function Choice({
  label,
  value,
  list,
  set,
}: {
  label: string;
  value: string;
  list: string[];
  set: (n: string) => void;
}) {
  return (
    <label>
      {label}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {list.map((t) => (
          <option key={t}>{t}</option>
        ))}
      </select>
    </label>
  );
}
export function Toggle({
  name,
  on,
  set,
}: {
  name: string;
  on: boolean;
  set: (b: boolean) => void;
}) {
  return (
    <label className="toolToggle">
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => set(e.target.checked)}
      />
      {name}
    </label>
  );
}
export function useTask(report: Context["report"]) {
  const [busy, start] = useState(false);
  return {
    busy,
    run: async (fn: () => Promise<unknown>) => {
      if (busy) return;
      start(true);
      try {
        await fn();
      } catch (e) {
        report(String(e));
      } finally {
        start(false);
      }
    },
  };
}
