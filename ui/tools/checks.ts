import type { Project, Preview } from "../model";
import profiles from "./profiles.json";
export const targets = Object.keys(profiles);
export function profile(p: Project, target: string, ticks: number) {
  const [type, files, guide] =
    profiles[target as keyof typeof profiles] || profiles.Universal;
  const warnings: string[] = [];
  const span = p.size * ticks;
  const fallback = target === "GDevelop" && span > 8192;
  const limit = target === "Godot" && span * 8 > 16384;
  const playback = fallback ? "Static" : type;
  if (fallback)
    warnings.push(
      "Animated sheet exceeds 8,192 px. Only frame zero will export.",
    );
  if (limit)
    warnings.push(
      "Godot export is blocked above 16,384 px. Shorten holds or reduce tile size.",
    );
  if (p.frames > 1 && playback === "Static")
    warnings.push("Map uses the first frame only.");
  if (
    p.frames > 1 &&
    playback !== "Independent" &&
    (p.random || p.spread || p.studio.effects.delay)
  )
    warnings.push("Independent tile timing differs from this project.");
  if (target === "RPGMaker" && p.size !== 48)
    warnings.push("Tiles will be resampled to 48 px.");
  if (target !== "Unity" && p.studio.custom.length)
    warnings.push(
      "Custom rules are exported as data. Native rule painting requires setup.",
    );
  if (p.view === "iso" && target !== "Unity")
    warnings.push(
      "Check projection in the engine. The simulator uses the rectangular cell grid.",
    );
  return {
    playback,
    files: ("Terrain.json Atlas.png Map.json README.txt " + files).split(" "),
    guide,
    warnings,
    limit,
    fallback,
  };
}
export function health(p: Project, d?: Preview) {
  const flags: { msg: string; area: string }[] = [];
  const check = (bad: unknown, msg: string, area: string) => {
    if (bad) flags.push({ msg, area });
  };
  check(!p.name.trim(), "Give the project a name.", "Basics");
  check(
    p.cells.length !== p.w * p.h || !p.cells.some(Boolean),
    "Check map dimensions or paint some terrain.",
    "Basics",
  );
  check(
    (p.source.length && p.source.length !== p.size * p.size) ||
      (p.preset === 12 && !p.source.length && !p.studio.work.sequence.length),
    "Check source tile size.",
    "Draw",
  );
  check(
    p.studio.work.sequence.some((t) => t.length !== p.size * p.size),
    "A strip frame has the wrong dimensions.",
    "Motion",
  );
  check(
    p.frames > 1 && d && new Set(d.timeline).size < 2,
    "Only one distinct timeline frame plays.",
    "Motion",
  );
  if (d && p.studio.custom.length) {
    const c = d.coverage;
    check(
      c.gaps.length,
      c.gaps.length + " masks fall back to standard rules.",
      "Rules",
    );
    check(
      c.overlap.length,
      c.overlap.length + " masks match multiple rules. First match wins.",
      "Rules",
    );
    c.hits.forEach((hits, i) =>
      check(
        !hits && !p.studio.custom[i].muted,
        "Rule " + (i + 1) + " never wins.",
        "Rules",
      ),
    );
  }
  return flags;
}
export function at(
  d: Preview,
  i: number,
  playback: string,
  seconds: number,
  fps: number,
) {
  if (playback === "Static") return 0;
  if (playback === "Shared")
    return d.timeline[Math.floor(seconds * fps) % d.timeline.length];
  const n = d.timeline.length,
    t = d.timing;
  return d.timeline[
    (Math.min(n - 1, Math.floor(seconds * t.speeds[i]) % (n + t.pauses[i])) +
      t.offsets[i]) %
      n
  ];
}
