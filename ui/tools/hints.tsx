import React, { useState, useEffect, useRef } from "react";
import { CircleHelp } from "lucide-react";
import { Grid } from "./shared";
import { mix } from "./graph";
const tips: Record<string, string> = {
  Exposure: "Start at +12 for a small lift. Watch the brightest patches.",
  Contrast: "Try 115 to separate shadows from the ground.",
  "Color levels": "Try 8 for strong bands or 256 for smooth color.",
  Monochrome:
    "Try 30% to quiet competing colors. At 100% only lightness remains.",
  "Edge width":
    "Start with two pixels at 16 px. The rim grows toward the center.",
  Roughness: "Start near 20 for subtle variation along the top.",
  "Accents %": "Use 10% for scattered flecks, then raise it for busy ground.",
  "Path width": "Try 50% to leave ground visible on both sides.",
  Saturation: "Lower the intensity to make foreground shapes stand out.",
  Brightness: "Use a small lift for dark ground.",
};
function sample(name: string, t: number) {
  return Array.from({ length: 144 }, (_, i) => {
    const x = i % 12,
      y = Math.floor(i / 12),
      q = ((x * 37 + y * 71) ^ (i * 57)) % 101;
    const edge =
      name === "Edge width"
        ? 1 + t * 4
        : name === "Roughness"
          ? 2 + q * t * 0.04
          : 2;
    let c =
      y < edge
        ? 0x98e788
        : y < edge + 2
          ? 0x398863
          : mix(0x3e3443, 0xb97654, q / 101);
    if (name === "Path width" && Math.abs(x - 5.5) < t * 5) c = 0xf5c180;
    if (name === "Accents %" && q < t * 65) c = 0xffdf78;
    if (name === "Exposure" || name === "Brightness")
      return mix(c, 0xffffff, t * 0.44);
    if (name === "Contrast") return mix(c, y < 3 ? 0xffffff : 0, t * 0.45);
    if (name === "Color levels") return t > 0.45 ? c & 0xc0c0c0 : c;
    if (name === "Saturation" || name === "Monochrome")
      return mix(c, ((c >> 8) & 255) * 65793, t);
    return c;
  });
}
export const hasHint = (n: string) => n in tips;
export function Hint({ name }: { name: string }) {
  const [open, toggle] = useState(false),
    [pinned, pin] = useState(false),
    [paused, pause] = useState(false),
    [frame, tick] = useState(1);
  const ref = useRef<HTMLDivElement>(null);
  const reduced =
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.dataset.still === "true";
  const visible = open || pinned;
  useEffect(() => {
    if (!visible || paused || reduced) return;
    const id = setInterval(() => tick((t) => (t + 0.2) % 1.2), 280);
    return () => clearInterval(id);
  }, [visible, paused, reduced]);
  function close() {
    pin(false);
    toggle(false);
  }
  return (
    <div
      className="exampleHint"
      ref={ref}
      onKeyDown={(e) => {
        if (e.key === "Escape" && visible) {
          e.preventDefault();
          e.stopPropagation();
          close();
        }
      }}
      onPointerEnter={() => toggle(true)}
      onPointerLeave={() => toggle(false)}
      onFocus={() => toggle(true)}
      onBlur={(e) => {
        if (!ref.current?.contains(e.relatedTarget)) toggle(false);
      }}
    >
      <button
        aria-label={"Pin example for " + name}
        aria-expanded={visible}
        aria-pressed={pinned}
        onClick={() => pin(!pinned)}
      >
        <CircleHelp />
      </button>
      {visible && (
        <div className="examplePanel">
          <b>{name}</b>
          <div className="actions">
            {["Before", "Example"].map((s, i) => (
              <div key={s}>
                <Grid
                  colors={sample(
                    name,
                    i ? (reduced ? 1 : Math.min(frame, 1)) : 0,
                  )}
                  w={12}
                />
                {s}
              </div>
            ))}
          </div>
          <p>{tips[name]}</p>
          <div className="actions">
            {!reduced && (
              <button onClick={() => pause(!paused)}>
                {paused ? "Play" : "Pause"}
              </button>
            )}
            <button onClick={close}>Dismiss</button>
          </div>
        </div>
      )}
    </div>
  );
}
