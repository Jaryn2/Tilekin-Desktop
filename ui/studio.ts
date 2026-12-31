import { api, type Project, type Preview } from "./model";
import { useEffect, useRef, useState } from "react";
export type Layer = {
  rise?: number;
  mask?: number[];
  turn?: number;
  flip?: boolean;
  zone?: number;
  name: string;
  kind: number;
  blend: number;
  color: number;
  opacity: number;
  width: number;
  density: number;
  seed: number;
  locked: boolean;
  hidden: boolean;
  travel: number;
  art: number[];
};
export type Rule = {
  required: number;
  excluded: number;
  piece: number;
  muted: boolean;
  still: boolean;
  collision: number;
};
export type Studio = {
  work: import("./work").Work;
  junction: import("./junction").Junction;
  look: import("./style-editor").Art | null;
  effects: Record<string, number>;
  custom: Rule[];
  layers: Layer[];
  weights: number[];
  edits: Record<number, number[]>;
  locked: number[];
  shapes: number[];
  palette: number[];
  order: number[];
  holds: number[];
  footstep: string;
  notes: string;
};
export type Change = (delta: Partial<Project>, merge?: string) => void;
export type Tools = {
  p: Project;
  change: Change;
  report: (s: string) => void;
  go: (s: string) => void;
};
export type Sheet = { img: HTMLImageElement; data: Preview; p: Project };
export const sections = [
  "Basics",
  "Collection",
  "Styles",
  "Materials",
  "Shape",
  "Details",
  "Color",
  "Variations",
  "Transitions",
  "Junctions",
  "Animation",
  "Environment",
  "Pixels",
  "Physics",
  "Export",
  "Library",
  "Rules",
  "Quality",
  "Playtest",
  "Settings",
  "World",
  "Canvas",
  "Buildings",
  "Recipes",
  "Reference",
  "Grades",
  "Lighting",
  "Batch variations",
  "Motion",
  "Simulation",
  "Pack builder",
  "Exchange",
  "Unity transfer",
  "Live sync",
];
export const kinds = [
  "Background",
  "Surface",
  "Texture",
  "Corners",
  "Edge",
  "Wall",
  "Highlight",
  "Shadow",
  "Outline",
  "Decoration",
  "Overlay",
  "Artwork",
];
export const blends = [
  "Normal",
  "Multiply",
  "Screen",
  "Overlay",
  "Soft light",
  "Add",
  "Difference",
  "Darken",
  "Lighten",
];
export const newLayer = (kind = 2): Layer => ({
  name: kinds[kind],
  kind,
  blend: 0,
  color: 0xffdf86,
  opacity: 60,
  width: 1,
  density: 20,
  seed: 42,
  hidden: false,
  locked: false,
  travel: 0,
  art: [],
});
export const settings: Record<
  string,
  [string, string, number, number, string][]
> = {
  Shape: [
    ["slope", "Rise %", -100, 100, "Positive slopes climb right."],
    ["thickness", "Ledge thickness", 0, 64, "Zero keeps the full wall."],
    [
      "roots",
      "Hanging roots",
      0,
      100,
      "Extends the underside of a thin ledge.",
    ],
    ["bricks", "Brick joints", 0, 1, "Add staggered masonry."],
    ["round", "Round ends", 0, 1, "Trim the outermost corners."],
    ["ladder", "Ladder", 0, 1, "Draw rails and rungs."],
    ["rungGap", "Rung spacing", 2, 32, "Distance between ladder rungs."],
    ["floating", "Floating island", 0, 1, "Taper the base."],
    ["overhang", "Overhang", 0, 16, "Recess the wall below the ledge."],
    ["underside", "Underside", 0, 16, "Darken the bottom of the ledge."],
    ["wallWidth", "Wall width", 0, 16, "Paint the sides of cliffs."],
    [
      "vines",
      "Hanging vines",
      0,
      100,
      "Extend green strands below a thin ledge.",
    ],
  ],
  Details: [
    ["depth", "Detail depth", 1, 32, "How far details extend from an edge."],
    ["dots", "Highlights", 0, 100, "Scatter bright flecks."],
    ["cracks", "Cracks", 0, 100, "Break up the surface."],
    ["block", "Pixel blocks", 1, 16, "Group adjacent pixels."],
  ],
  Color: [
    ["warmth", "Warmth", -100, 100, "Shift between blue and amber."],
    ["levels", "Channel levels", 0, 32, "Use two or more levels to posterize."],
    ["replace", "Replace ink", 0, 1, "Remap matching colors."],
    ["tolerance", "Tolerance", 0, 100, "Include similar colors."],
  ],
  Variations: [
    ["patch", "Patch size", 1, 32, "Group interior variants."],
    ["offset", "Seed offset", 0, 999, "Change placement without repainting."],
    [
      "separate",
      "Separate repeats",
      0,
      1,
      "Avoid duplicate adjacent fills where possible.",
    ],
    ["diagonal", "Diagonal patches", 0, 1, "Slant the distribution."],
  ],
  Transitions: [
    ["border", "Border width", 0, 32, "Blend along exposed edges and corners."],
    ["mix", "Strength", 0, 100, "Increase the second material."],
  ],
  Environment: [
    ["snow", "Snow", 0, 100, "Dust exposed tops."],
    ["rain", "Rain", 0, 100, "Animate falling droplets."],
    ["wet", "Wet stone", 0, 100, "Darken surfaces."],
    ["moss", "Moss", 0, 100, "Grow along borders."],
    ["glow", "Glow", 0, 100, "Lift the lighting."],
    ["sparks", "Fireflies", 0, 100, "Scatter drifting light."],
    ["wind", "Wind", -100, 100, "Shift rain and particles across frames."],
    ["growth", "Growth", 0, 100, "Add new leaves along the rim."],
    ["corruption", "Corruption", 0, 100, "Spread patches of dark violet."],
    ["density", "Particle density", 0, 100, "Amount of atmospheric particles."],
    ["footprints", "Footprints", 0, 1, "Leave tracks during playtesting."],
    ["ripples", "Ripples", 0, 1, "Disturb water while moving in Playtest."],
  ],
  Physics: [
    ["movement", "Move speed %", 20, 300, "Applies in Playtest."],
    ["friction", "Friction", 0, 100, "Slow down on contact."],
    ["oneWay", "One-way platforms", 0, 1, "Jump through platform floors."],
    ["destructible", "Destructible", 0, 1, "Break blocks during playtesting."],
    ["damageStages", "Hits to break", 1, 8, "Number of blows per block."],
    ["damage", "Damage", 0, 100, "Health lost on contact."],
  ],
};
export function useSheet(p: Project, report: Tools["report"]) {
  const [v, set] = useState<Sheet>();
  // Only one render can be in flight. Keep the latest request during a drag.
  const queue = useRef<{ active: boolean; next?: () => Promise<void> }>({
    active: false,
  });
  useEffect(() => {
    let live = true;
    const job = async () => {
      if (!live) return;
      try {
        const data = await api<Preview>("preview", { project: p });
        if (!live) return;
        const img = new Image();
        img.src = "data:image/png;base64," + data.image;
        await img.decode();
        if (live) set({ img, p, data });
      } catch (e) {
        if (live) report(String(e));
      }
    };
    const t = setTimeout(async () => {
      const q = queue.current;
      q.next = job;
      if (q.active) return;
      q.active = true;
      try {
        while (q.next) {
          const task = q.next;
          q.next = undefined;
          await task();
        }
      } finally {
        q.active = false;
      }
    }, 40);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [p, report]);
  return v;
}
export function pixels(v: Sheet, k: number, f: number) {
  const n = v.p.size,
    c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d")!;
  g.drawImage(
    v.img,
    (k % 8) * n,
    (Math.floor(k / 8) + 8 * f) * n,
    n,
    n,
    0,
    0,
    n,
    n,
  );
  const a = g.getImageData(0, 0, n, n).data;
  return Array.from({ length: n * n }, (_, i) =>
    a[i * 4 + 3] ? (a[i * 4] << 16) + (a[i * 4 + 1] << 8) + a[i * 4 + 2] : -1,
  );
}
export const times = (n: number) => Array.from({ length: n }, (_, i) => i);
export function retime(p: Project, ids: number[]): Partial<Project> {
  const s = p.studio,
    edits: Studio["edits"] = {};
  ids.forEach((i, j) => {
    for (let k = 0; k < 64; k++) {
      const a =
        s.edits[i * 64 + k] ?? (s.locked.includes(k) ? s.edits[k] : undefined);
      if (a) edits[j * 64 + k] = a;
    }
  });
  return {
    frames: ids.length,
    studio: {
      ...s,
      edits,
      work: {
        ...s.work,
        keys: Object.fromEntries(
          ids.flatMap((i, j) => (s.work.keys[i] ? [[j, s.work.keys[i]]] : [])),
        ),
      },
      order: ids.map((i) => s.order[i] ?? i),
      holds: ids.map((i) => s.holds[i] ?? 1),
    },
  };
}
export function resizeStudio(p: Project, n: number) {
  const resample = (a: number[]) =>
    a.length
      ? times(n * n).map(
          (i) =>
            a[
              Math.floor(((i % n) * p.size) / n) +
                Math.floor((Math.floor(i / n) * p.size) / n) * p.size
            ],
        )
      : [];
  return {
    ...p.studio,
    work: {
      ...p.studio.work,
      stamp: resample(p.studio.work.stamp ?? []),
      mask: resample(p.studio.work.mask),
      sequence: p.studio.work.sequence.map(resample),
      links: p.studio.work.links.map(resample),
    },
    junction: {
      ...p.studio.junction,
      surfaces: p.studio.junction.surfaces.map(resample),
    },
    edits: Object.fromEntries(
      Object.entries(p.studio.edits).map(([k, a]) => [k, resample(a)]),
    ),
    layers: p.studio.layers.map((l) => ({
      ...l,
      art: resample(l.art),
      mask: resample(l.mask ?? []),
    })),
  };
}
export function flood<T>(a: T[], i: number, w: number, v: T) {
  const old = a[i];
  if (old === v) return;
  const todo = [i];
  while (todo.length) {
    const j = todo.pop()!;
    if (a[j] !== old) continue;
    a[j] = v;
    if (j % w) todo.push(j - 1);
    if (j % w < w - 1) todo.push(j + 1);
    if (j >= w) todo.push(j - w);
    if (j + w < a.length) todo.push(j + w);
  }
}
export function usePref<T>(key: string, def: T): [T, (v: T) => void] {
  const [v, set] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem("studio." + key) ?? "null") ?? def;
    } catch {
      return def;
    }
  });
  return [
    v,
    (a: T) => {
      localStorage.setItem("studio." + key, JSON.stringify(a));
      set(a);
    },
  ];
}
