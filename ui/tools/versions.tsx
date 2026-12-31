import React, { useEffect, useState, useRef, useMemo } from "react";
import { get, update } from "idb-keyval";
import { api, type Project } from "../model";
import { useSheet } from "../studio";
import { type Context, Grid, Range, Choice, Toggle, useTask } from "./shared";
import { ancestor, different, merge, type Tree } from "./merge";
function MapThumb({ p }: { p: Project }) {
  return (
    <Grid
      label={p.name + " map"}
      w={p.w}
      colors={p.cells.map((v) => (v ? p.ink : p.ground))}
    />
  );
}
function Wipe({ ctx, base }: { ctx: Context; base: Project }) {
  const other = useSheet(base, ctx.report);
  const [amount, slide] = useState(50),
    [zoom, scale] = useState(100),
    [diff, mark] = useState(false),
    [swap, flip] = useState(false),
    [count, total] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const current = ctx.sheet;
  useEffect(() => {
    if (!canvas.current || !current || !other || other.p !== base) return;
    const n = Math.max(ctx.p.size, base.size) * 8,
      c = canvas.current;
    c.width = c.height = n;
    const g = c.getContext("2d")!;
    g.imageSmoothingEnabled = false;
    const read = (v: typeof current) => {
      g.clearRect(0, 0, n, n);
      g.drawImage(v.img, 0, 0, v.p.size * 8, v.p.size * 8, 0, 0, n, n);
      return g.getImageData(0, 0, n, n);
    };
    const first = read(swap ? current : other),
      last = read(swap ? other : current);
    const a = new Uint32Array(first.data.buffer),
      b = new Uint32Array(last.data.buffer);
    let changed = 0;
    for (let i = 0; i < a.length; i++) {
      const mismatch = a[i] !== b[i];
      if (mismatch) changed++;
      if (diff) {
        first.data.set(
          mismatch ? [255, 165, 77, 255] : [30, 40, 52, 255],
          4 * i,
        );
      } else if (i % n >= (amount * n) / 100) a[i] = b[i];
    }
    total(changed);
    g.putImageData(first, 0, 0);
    if (!diff) {
      g.fillStyle = "white";
      g.fillRect(Math.round((amount * n) / 100), 0, 1, n);
    }
  }, [amount, swap, diff, current, other, ctx.p, base]);
  return (
    <section>
      <div className="actions">
        <b>{swap ? "Current" : "Baseline"}</b>
        <span>· {count.toLocaleString()} changed pixels ·</span>
        <b>{swap ? "Baseline" : "Current"}</b>
      </div>
      <p>
        First frame at a shared resolution. Drag across the sheet or move the
        split with the arrow keys.
      </p>
      <div
        tabIndex={0}
        role="region"
        aria-label="Scrollable preview"
        className="atlasView"
      >
        <canvas
          ref={canvas}
          aria-label="Compared first frames"
          style={{
            width: zoom + "%",
            cursor: "ew-resize",
            touchAction: "none",
          }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            const r = e.currentTarget.getBoundingClientRect();
            slide(Math.round((100 * (e.clientX - r.left)) / r.width));
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              const r = e.currentTarget.getBoundingClientRect();
              slide(
                Math.max(
                  0,
                  Math.min(
                    100,
                    Math.round((100 * (e.clientX - r.left)) / r.width),
                  ),
                ),
              );
            }
          }}
        />
      </div>
      {!diff && <Range label="Split %" value={amount} set={slide} />}
      <Range
        label="Zoom %"
        min={50}
        max={300}
        step={25}
        value={zoom}
        set={scale}
      />
      <Toggle name="Show differences in orange" on={diff} set={mark} />
      <div className="actions">
        <button onClick={() => flip(!swap)}>Swap sides</button>
        <button
          onClick={() => {
            slide(50);
            scale(100);
            mark(false);
            flip(false);
          }}
        >
          Reset view
        </button>
      </div>
    </section>
  );
}
export function Timeline(ctx: Context) {
  const { past, p, future, jump } = ctx;
  const states = [...past, p, ...future.slice().reverse()];
  const [idx, select] = useState(Math.max(0, past.length - 1));
  const k = Math.min(idx, states.length - 1);
  return (
    <div className="duo">
      <Wipe ctx={ctx} base={states[k]} />
      <section>
        <h2>Session history</h2>
        {!past.length && !future.length && (
          <p>
            Make a change in the editor to compare it with this starting state.
          </p>
        )}
        <div className="scrollList">
          {states
            .map((v, i) => (
              <button key={i} aria-pressed={k === i} onClick={() => select(i)}>
                <MapThumb p={v} />
                <span>
                  {i === past.length
                    ? "Current"
                    : i < past.length
                      ? "Undo " + (past.length - i)
                      : "Redo " + (i - past.length)}{" "}
                  ·{" "}
                  {i
                    ? different(states[i - 1], v)
                        .slice(0, 3)
                        .join(", ") || "Edit"
                    : v.name}
                </span>
              </button>
            ))
            .reverse()}
        </div>
        <button
          className="primary"
          disabled={k === past.length}
          onClick={() => jump(k - past.length)}
        >
          Jump to state
        </button>
        <p>
          Jumping keeps the later states available for redo until you make a new
          edit.
        </p>
      </section>
    </div>
  );
}
const initial: Tree = { heads: {}, commits: {} };
export function Versions(ctx: Context) {
  const { p, report, change } = ctx;
  const [space] = useState("tilekin.branches." + p.name);
  const [tree, load] = useState<Tree>(initial),
    [branch, branchTo] = useState("main"),
    [name, type] = useState(""),
    [label, title] = useState(""),
    [ref, choose] = useState(""),
    [decisions, resolve] = useState<Record<string, boolean>>({});
  const { busy, run } = useTask(report);
  useEffect(() => {
    get<Tree>(space)
      .then((v) => {
        if (v) {
          load(v);
          const last = sessionStorage.getItem(space + ".active") || "main";
          const current = Object.hasOwn(v.heads, last) ? last : "main";
          branchTo(current);
          choose(v.heads[current]);
        }
      })
      .catch((e) => report(String(e)));
  }, [space]);
  const head = tree.heads[branch],
    base = ancestor(tree, head, ref);
  const other = tree.commits[ref];
  const plan = useMemo(
    () =>
      base && other
        ? merge(tree.commits[base].project, p, other.project, decisions)
        : undefined,
    [base, tree, p, other, decisions],
  );
  const save = (mergeCommit = false, newBranch = false) =>
    run(async () => {
      const next = newBranch ? name.trim() : branch;
      if (
        !/^[\w .-]{1,48}$/.test(next) ||
        next in Object.prototype ||
        (newBranch && tree.heads[next])
      )
        throw Error(
          "Use a unique branch name with letters, numbers, spaces, dots or dashes.",
        );
      const project = mergeCommit && plan ? plan.project : p;
      await api("validate", { project });
      const id = crypto.randomUUID();
      const commit = {
        id,
        name:
          label.trim() ||
          (mergeCommit
            ? "Merge " + other.name
            : next + " · " + new Date().toLocaleString()),
        parents: mergeCommit ? [head, ref] : head ? [head] : [],
        project,
      };
      const updated = {
        heads: { ...tree.heads, [next]: id },
        commits: { ...tree.commits, [id]: commit },
      };
      await update<Tree>(space, (previous) => {
        if (
          JSON.stringify(previous?.heads || {}) !== JSON.stringify(tree.heads)
        )
          throw Error("Library changed. Reopen Branches.");
        return updated;
      });
      load(updated);
      branchTo(next);
      sessionStorage.setItem(space + ".active", next);
      choose(id);
      title("");
      type("");
      resolve({});
      if (mergeCommit) change(project);
      report("Saved " + commit.name + " in " + next + ".");
    });
  return (
    <div className="duo">
      <section>
        <h2>Local branches</h2>
        <p>
          Stored on this device under the project name “{space.slice(17)}”. Save
          a checkpoint before switching branches.
        </p>
        <label>
          Checkpoint name
          <input
            value={label}
            placeholder="Before changing the shoreline"
            maxLength={60}
            onChange={(e) => title(e.target.value)}
          />
        </label>
        <button disabled={busy} className="primary" onClick={() => save()}>
          Commit to {branch}
        </button>
        {head && (
          <>
            <div className="actions">
              <label>
                New branch
                <input value={name} onChange={(e) => type(e.target.value)} />
              </label>
              <button disabled={busy} onClick={() => save(false, true)}>
                Branch from current
              </button>
            </div>
            <div className="actions">
              {Object.entries(tree.heads).map(([b, id]) => (
                <button
                  key={b}
                  aria-pressed={id === ref}
                  title={b === branch ? "Active branch" : "Compare this branch"}
                  onClick={() => {
                    choose(id);
                    resolve({});
                  }}
                >
                  {b} · {id.slice(0, 6)}
                  {b === branch ? " · active" : ""}
                </button>
              ))}
            </div>
            <div className="scrollList">
              {Object.values(tree.commits)
                .reverse()
                .map((c) => (
                  <button
                    key={c.id}
                    aria-pressed={ref === c.id}
                    onClick={() => {
                      choose(c.id);
                      resolve({});
                    }}
                  >
                    <MapThumb p={c.project} />
                    <span>
                      {c.name}
                      <br />
                      <small>
                        {c.id.slice(0, 6)}{" "}
                        {c.parents.length
                          ? "← " +
                            c.parents.map((s) => s.slice(0, 6)).join(" + ")
                          : "· root"}
                      </small>
                    </span>
                  </button>
                ))}
            </div>
          </>
        )}
      </section>
      <section>
        {other ? (
          <>
            <h3>{other.name}</h3>
            <p>
              Changed fields ·{" "}
              {different(p, other.project).join(", ") || "Identical"}
            </p>
            <button
              onClick={() => {
                const b = Object.keys(tree.heads).find(
                  (k) => tree.heads[k] === ref,
                );
                if (b) {
                  branchTo(b);
                  sessionStorage.setItem(space + ".active", b);
                }
                change(other.project);
                resolve({});
                report(
                  b
                    ? "Checked out " + b
                    : "Restored this state. Branch head is unchanged.",
                );
              }}
            >
              Check out selection
            </button>
            {plan && head !== ref && (
              <>
                <h3>Merge into {branch}</h3>
                <p>
                  Shared ancestor · {base?.slice(0, 6)}. Resolve overlapping
                  fields before merging.
                </p>
                {plan.conflicts.map((k) => (
                  <Choice
                    key={k}
                    label={k}
                    value={
                      k in decisions
                        ? decisions[k]
                          ? "Incoming"
                          : "Current"
                        : "Choose"
                    }
                    list={["Choose", "Current", "Incoming"]}
                    set={(v) => {
                      const next = { ...decisions };
                      if (v === "Choose") delete next[k];
                      else next[k] = v === "Incoming";
                      resolve(next);
                    }}
                  />
                ))}
                <button
                  disabled={
                    busy || plan.conflicts.some((k) => !(k in decisions))
                  }
                  onClick={() => save(true)}
                >
                  Merge and commit
                </button>
              </>
            )}
            <Wipe ctx={ctx} base={other.project} />
          </>
        ) : (
          <p>
            Commit the current project to create the first revision. Branches
            are separate from the normal project file.
          </p>
        )}
      </section>
    </div>
  );
}
