import { scenery } from "./scenes";
import { api, type Preview } from "./model";
import React, { useEffect, useRef, useState } from "react";
import { type Tools, type Sheet, pixels } from "./studio";
function contains(points: number[][], x: number, y: number) {
  let hit = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [a, b] = points[i],
      [c, d] = points[j];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) hit = !hit;
  }
  return hit;
}
export function Playtest({ v, p, report }: Tools & { v: Sheet }) {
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
    const paint = scenery(p),
      phaseArt = new Map<number, HTMLImageElement>(),
      failed = new Set<number>();
    let live = true,
      loading = false;
    const atlas = (slot: number) => {
      if (!phaseArt.has(slot) && !loading && !failed.has(slot)) {
        loading = true;
        void api<Preview>("preview", {
          project: p,
          season: (Math.floor(slot / 4) + 1) % 4,
          light: slot % 4,
        })
          .then(async (res) => {
            if (!live) return;
            const im = new Image();
            im.src = "data:image/png;base64," + res.image;
            await im.decode();
            if (phaseArt.size >= 3)
              phaseArt.delete(phaseArt.keys().next().value!);
            phaseArt.set(slot, im);
          })
          .catch((err) => {
            if (live) {
              report(String(err));
              failed.add(slot);
            }
          })
          .finally(() => {
            loading = false;
          });
      }
      return phaseArt.get(slot) ?? v.img;
    };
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
    const settings = p.studio.work.values,
      poly = p.studio.work.polygon;
    const contact = new Map<number, number>(),
      regrow = new Map<number, number>();
    const ids = v.data.ids.slice();
    function update(index: number) {
      const cx = index % w,
        cy = Math.floor(index / w);
      for (let j = Math.max(0, cy - 1); j <= Math.min(h - 1, cy + 1); j++)
        for (let i = Math.max(0, cx - 1); i <= Math.min(w - 1, cx + 1); i++) {
          const k = j * w + i;
          let mask = 0;
          [
            [0, -1],
            [1, -1],
            [1, 0],
            [1, 1],
            [0, 1],
            [-1, 1],
            [-1, 0],
            [-1, -1],
          ].forEach(([dx, dy], bit) => {
            if (i + dx >= 0 && i + dx < w && cells[(j + dy) * w + i + dx])
              mask |= 1 << bit;
          });
          ids[k] = cells[k] ? v.data.lookup[mask] : 56 + (k % 8);
        }
    }
    const hits = new Map<number, number>(),
      trail: { x: number; y: number; t: number }[] = [];
    let lastStep = 0;
    const cache = new Map<number, number[]>();
    hp(100);
    function wall(a: number, b: number, down = false) {
      if (a < 0 || a >= w) return true;
      if (b < 0 || b >= h) return !platform;
      const i = Math.floor(a) + Math.floor(b) * w,
        k = ids[i];
      if (!cells[i] || k === undefined) return false;
      contact.set(i, time + (settings.duration ?? 800) / 1000);
      if (
        platform &&
        e.ladder &&
        (keys.current.has("up") || keys.current.has("down"))
      )
        return false;
      const shape =
        p.studio.shapes[k] || (settings.trace ? 3 : (e.collision ?? 1) + 1);
      if (shape === 1) return false;
      if (platform && e.oneWay && (!down || y + 0.38 > Math.floor(b) + 0.035))
        return false;
      if (
        shape === 3 &&
        !settings.trace &&
        poly.length &&
        !p.studio.shapes[k]
      ) {
        if (!contains(poly, a % 1, 1 - (b % 1))) return false;
      } else if (shape === 3) {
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
            Math.min(
              1,
              step *
                (axis ? 32 : settings.frozen ? 1 : 5 + (e.friction ?? 40) / 2),
            );
          if (platform) {
            const climb =
              e.ladder &&
              (jump || input.has("down")) &&
              (cells[Math.floor(y) * w + Math.floor(x)] ||
                cells[Math.floor(y + 0.41) * w + Math.floor(x)]);
            if (climb) dy = (jump ? -1 : 1) * speed;
            else if (jump && !jumped && grounded) dy = -8;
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
          if (e.destructible && input.delete("repair")) {
            const col = Math.floor(x + face),
              i = Math.floor(y) * w + col;
            if (col >= 0 && col < w && hits.has(i)) {
              cells[i] = true;
              hits.delete(i);
              regrow.delete(i);
              update(i);
            }
          }
          if (e.destructible && input.delete("break")) {
            const col = Math.floor(x + face);
            const i = Math.floor(y) * w + col;
            if (col >= 0 && col < w && cells[i]) {
              const strength = (hits.get(i) ?? 0) + 1;
              hits.set(i, strength);
              if (strength >= (e.damageStages ?? 1)) {
                cells[i] = false;
                update(i);
                if (settings.repairTime)
                  regrow.set(i, time + (settings.regrow ?? 4));
              }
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
      regrow.forEach((t, i) => {
        if (time >= t && Math.floor(x) + Math.floor(y) * w !== i) {
          cells[i] = true;
          hits.delete(i);
          regrow.delete(i);
          update(i);
        }
      });
      const phase =
        (settings.phaseLight ?? 0) +
        (settings.clock
          ? (time * 4) / Math.max(4, settings.dayLength ?? 60)
          : 0);
      const season =
        ((settings.season ?? 0) +
          (settings.seasons ? Math.floor(phase / 4) : 0)) %
        4;
      const seasonal = settings.seasonArt && p.studio.work.advanced,
        art = seasonal ? atlas(season * 4 + (Math.floor(phase) % 4)) : v.img;
      g.clearRect(0, 0, el.width, el.height);
      const seq = v.data.timeline,
        { speeds, offsets, pauses } = v.data.timing;
      cells.forEach((b, i) => {
        const k = b ? ids[i] : 56 + (i % 8),
          u = (i % w) * tile,
          z = Math.floor(i / w) * tile;
        if (k === undefined) return;
        const pos = Math.floor(time * speeds[i]) % (seq.length + pauses[i]);
        const frame =
          settings.contact && (contact.get(i) ?? 0) <= time
            ? 0
            : seq[(Math.min(seq.length - 1, pos) + offsets[i]) % seq.length];
        g.drawImage(
          art,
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
          if (
            !settings.trace &&
            poly.length &&
            !p.studio.shapes[k] &&
            e.collision === 2
          ) {
            g.beginPath();
            poly.forEach(([x, y]) =>
              g.lineTo(u + x * tile, z + (1 - y) * tile),
            );
            g.closePath();
            g.stroke();
          } else g.strokeRect(u + 0.5, z + 0.5, tile - 1, tile - 1);
        }
      });
      const tints = ["#00000000", "#c65a1a50", "#10245699", "#ffbadd45"];
      const cover = (ink: string, amount: number) => {
        g.save();
        g.globalAlpha = amount;
        g.fillStyle = ink;
        g.fillRect(0, 0, el.width, el.height);
        g.restore();
      };
      if (!seasonal) {
        cover(["#00000000", "#ae512751", "#d3f2ff72", "#82ef8940"][season], 1);
        cover(tints[Math.floor(phase) % 4], 1 - (phase % 1));
        cover(tints[(Math.floor(phase) + 1) % 4], phase % 1);
      }
      cells.forEach((solid, i) => {
        if (solid)
          paint(
            g,
            i,
            (i % w) * tile,
            Math.floor(i / w) * tile,
            tile,
            time,
            (contact.get(i) ?? 0) > time,
            true,
          );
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
      live = false;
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
        r: "repair",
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
        {p.studio.effects.destructible
          ? "Press X to hit the next block and R to repair."
          : ""}{" "}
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
          ...(platform && !p.studio.effects.ladder ? [] : ["down"]),
          ...(p.studio.effects.destructible ? ["break", "repair"] : []),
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
