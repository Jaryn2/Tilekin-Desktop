import React, { useEffect, useRef, useState } from "react";
import { type Tools, type Sheet, pixels } from "./studio";
export function Playtest({ v, p }: Tools & { v: Sheet }) {
  const c = useRef<HTMLCanvasElement>(null),
    keys = useRef(new Set<string>());
  const [reset, restart] = useState(0),
    [colliders, show] = useState(true),
    [health, hp] = useState(100),
    [paused, pause] = useState(false);
  const flags = useRef({ paused, colliders });
  flags.current = { paused, colliders };
  const platform = p.view === "platform";
  useEffect(() => {
    const el = c.current!,
      g = el.getContext("2d")!,
      n = p.size,
      w = p.w,
      h = p.h,
      cells = p.cells.slice(),
      e = p.studio.effects;
    const tile = Math.min(48, Math.floor(2048 / Math.max(w, h)));
    el.width = w * tile;
    el.height = h * tile;
    g.imageSmoothingEnabled = false;
    const entry = cells.findIndex((b, i) => !b && (!platform || cells[i + w]));
    const start = entry < 0 ? 0 : entry;
    let x = (start % w) + 0.5,
      y = Math.floor(start / w) + 0.55,
      dx = 0,
      dy = 0,
      grounded = false,
      life = 100,
      time = 0,
      damage = 0,
      jumped = false,
      face = 1;
    const hits = new Map<number, number>(),
      trail: { x: number; y: number; t: number }[] = [];
    let lastStep = 0;
    const cache = new Map<number, number[]>();
    hp(100);
    function wall(a: number, b: number, down = false) {
      if (a < 0 || a >= w) return true;
      if (b < 0 || b >= h) return !platform;
      const i = Math.floor(a) + Math.floor(b) * w,
        k = v.data.ids[i];
      if (!cells[i] || k === undefined) return false;
      const shape = p.studio.shapes[k] || (e.collision ?? 1) + 1;
      if (shape === 1) return false;
      if (platform && e.oneWay && (!down || y + 0.38 > Math.floor(b) + 0.035))
        return false;
      if (shape === 3) {
        if (!cache.has(k)) cache.set(k, pixels(v, k, 0));
        if (
          cache.get(k)![Math.floor((a % 1) * n) + Math.floor((b % 1) * n) * n] <
          0
        )
          return false;
      }
      if (e.damage && time >= damage) {
        life = Math.max(0, life - e.damage);
        hp(life);
        damage = time + 0.8;
      }
      return true;
    }
    let prev = performance.now(),
      raf = 0;
    function draw(now: number) {
      const input = keys.current,
        dt = Math.min(0.04, (now - prev) / 1000);
      prev = now;
      if (!flags.current.paused && life > 0) {
        const axis = +input.has("right") - +input.has("left"),
          jump = input.has("up"),
          speed = (4 * (e.movement ?? 100)) / 100;
        if (axis) face = axis;
        for (let z = 0; z < 6; z++) {
          const step = dt / 6;
          time += step;
          dx +=
            (axis * speed - dx) *
            Math.min(1, step * (axis ? 32 : 5 + (e.friction ?? 40) / 2));
          if (platform) {
            if (jump && !jumped && grounded) dy = -8;
            dy = Math.min(14, dy + 20 * step);
          } else dy = (+input.has("down") - +jump) * speed;
          jumped = jump;
          const tx = x + dx * step,
            edge = tx + Math.sign(dx) * 0.24;
          if (!wall(edge, y - 0.345) && !wall(edge, y + 0.345)) x = tx;
          else dx = 0;
          const ty = y + dy * step,
            base = ty + Math.sign(dy) * 0.38;
          grounded = false;
          if (wall(x - 0.21, base, dy >= 0) || wall(x + 0.21, base, dy >= 0)) {
            grounded = dy > 0;
            dy = 0;
          } else y = ty;
          if (y > h + 1) {
            x = (start % w) + 0.5;
            y = Math.floor(start / w) + 0.55;
            dy = 0;
          }
          if (e.destructible && input.delete("break")) {
            const col = Math.floor(x + face);
            const i = Math.floor(y) * w + col;
            if (col >= 0 && col < w && cells[i]) {
              const strength = (hits.get(i) ?? 0) + 1;
              hits.set(i, strength);
              if (strength >= (e.damageStages ?? 1)) cells[i] = false;
            }
          }
        }
      }
      if (
        time - lastStep > 0.16 &&
        (Math.abs(dx) > 0.2 || (!platform && Math.abs(dy) > 0.2)) &&
        (e.footprints || e.ripples)
      ) {
        trail.push({ x, y: y + 0.35, t: time });
        lastStep = time;
      }
      while (trail.length && time - trail[0].t > 1.2) trail.shift();
      g.clearRect(0, 0, el.width, el.height);
      const seq = v.data.timeline,
        { speeds, offsets, pauses } = v.data.timing;
      cells.forEach((b, i) => {
        const k = b ? v.data.ids[i] : 56 + (i % 8),
          u = (i % w) * tile,
          z = Math.floor(i / w) * tile;
        if (k === undefined) return;
        const pos = Math.floor(time * speeds[i]) % (seq.length + pauses[i]);
        const frame =
          seq[(Math.min(seq.length - 1, pos) + offsets[i]) % seq.length];
        g.drawImage(
          v.img,
          (k % 8) * n,
          (Math.floor(k / 8) + frame * 8) * n,
          n,
          n,
          u,
          z,
          tile,
          tile,
        );
        if (b && hits.has(i)) {
          g.fillStyle = "#271c29";
          g.fillRect(u, z, (tile * hits.get(i)!) / (e.damageStages ?? 1), 3);
        }
        if (
          b &&
          flags.current.colliders &&
          (p.studio.shapes[k] || (e.collision ?? 1) + 1) !== 1
        ) {
          g.strokeStyle = "#ffb755";
          g.strokeRect(u + 0.5, z + 0.5, tile - 1, tile - 1);
        }
      });
      for (const q of trail) {
        const age = time - q.t;
        g.save();
        g.globalAlpha = Math.max(0.05, 0.8 - age * 0.65);
        if (e.footprints) {
          g.fillStyle = "#261e19";
          g.fillRect(q.x * tile, q.y * tile, tile * 0.13, tile * 0.2);
        }
        if (e.ripples) {
          g.strokeStyle = "#acffff";
          g.beginPath();
          g.ellipse(
            q.x * tile,
            q.y * tile,
            age * tile,
            age * tile * 0.48,
            0,
            0,
            Math.PI * 2,
          );
          g.stroke();
        }
        g.restore();
      }
      g.save();
      g.translate(x * tile, y * tile);
      g.scale(face * tile, tile);
      g.fillStyle = "#191d2d";
      g.fillRect(-0.24, -0.38, 0.48, 0.76);
      g.fillStyle = time < damage ? "#ff7d62" : "#ffdc78";
      g.fillRect(-0.19, -0.33, 0.38, 0.31);
      g.fillStyle = "#191d2d";
      g.fillRect(0.08, -0.26, 0.06, 0.09);
      g.fillStyle = "#92ebd4";
      g.fillRect(-0.18, 0.02, 0.36, 0.25);
      g.restore();
      raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      keys.current.clear();
    };
  }, [p, v, reset, platform]);
  const key = (ev: React.KeyboardEvent, on: boolean) => {
    const k = (
      {
        ArrowLeft: "left",
        ArrowRight: "right",
        ArrowUp: "up",
        ArrowDown: "down",
        " ": "up",
        x: "break",
      } as Record<string, string>
    )[ev.key];
    if (k) {
      ev.preventDefault();
      if (on) keys.current.add(k);
      else keys.current.delete(k);
    }
  };
  return (
    <>
      <p>
        Focus the map. Use arrow keys{" "}
        {platform ? "and Space to jump" : "to move"}.{" "}
        {p.studio.effects.destructible ? "Press X to break a block." : ""}{" "}
        Changes stay in this test.
      </p>
      <div className="chips">
        <button
          onClick={() => {
            restart(reset + 1);
            pause(false);
            c.current?.focus();
          }}
        >
          Restart
        </button>
        <button aria-pressed={paused} onClick={() => pause(!paused)}>
          {paused ? "Resume" : "Pause"}
        </button>
        <button aria-pressed={colliders} onClick={() => show(!colliders)}>
          Collider bounds
        </button>
        <b>Health {health}</b>
      </div>
      <canvas
        className="output"
        aria-label="Play map"
        tabIndex={0}
        ref={c}
        onBlur={() => keys.current.clear()}
        onKeyDown={(ev) => key(ev, true)}
        onKeyUp={(ev) => key(ev, false)}
      />
      <div className="chips">
        {[
          "left",
          platform ? "jump" : "up",
          "right",
          ...(platform ? [] : ["down"]),
          ...(p.studio.effects.destructible ? ["break"] : []),
        ].map((label) => {
          const act = label === "jump" ? "up" : label;
          return (
            <button
              key={act}
              onPointerDown={(ev) => {
                ev.currentTarget.setPointerCapture(ev.pointerId);
                keys.current.add(act);
              }}
              onLostPointerCapture={() => keys.current.delete(act)}
            >
              {label}
            </button>
          );
        })}
      </div>
      <p>
        Rectangular test grid. Unset colliders use a full cell in the simulator.
        Choose None in Physics to disable them. Paint some empty space for a
        spawn point.
      </p>
    </>
  );
}
