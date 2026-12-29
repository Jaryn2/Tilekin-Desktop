import React, { useEffect, useRef, useState } from "react";
import { api, type Project } from "./model";
type Request = { project: Project; targets: string[]; folder: string };
export function useLive(
  p: Project,
  chosen: string[],
  folder: string,
  report: (v: string) => void,
) {
  const [on, start] = useState(false),
    [delay, wait] = useState(1200),
    [status, set] = useState("Idle"),
    [count, total] = useState(0),
    [busy, working] = useState(false);
  const q = useRef<Request | undefined>(undefined),
    running = useRef(false),
    root = useRef(folder),
    last = useRef<Request | undefined>(undefined);
  root.current = folder;
  function pause() {
    start(false);
    q.current = undefined;
    set("Paused");
  }
  async function flush() {
    if (running.current) return;
    running.current = true;
    working(true);
    try {
      while (q.current) {
        const job: Request = q.current;
        q.current = undefined;
        if (job.folder !== root.current) continue;
        set("Updating…");
        await api("sync", job);
        last.current = job;
        total((n) => n + 1);
        set("Updated " + new Date().toLocaleTimeString());
      }
    } catch (err) {
      pause();
      set(String(err));
      report("Refresh paused · " + String(err));
    } finally {
      working(false);
      running.current = false;
    }
  }
  function refresh() {
    if (!folder || !chosen.length) return;
    q.current = { project: p, targets: chosen, folder };
    void flush();
  }
  useEffect(() => {
    if (
      !on ||
      !folder ||
      !chosen.length ||
      (last.current?.project === p &&
        last.current.folder === folder &&
        last.current.targets === chosen)
    )
      return;
    set("Waiting for edits to settle…");
    const timer = setTimeout(refresh, delay);
    return () => clearTimeout(timer);
  }, [on, p, folder, chosen, delay]);
  const reset = () => {
    pause();
    last.current = undefined;
    set("Idle");
    total(0);
  };
  const control = (
    <div className="livePanel">
      <h3>Export destination</h3>
      <p>{folder || "Choose a destination in Export to enable refresh."}</p>
      <p>{chosen.join(" · ") || "Choose one or more engine targets."}</p>
      <div className="chips">
        <button disabled={!folder || !chosen.length || busy} onClick={refresh}>
          Refresh now
        </button>
        <button
          className="primary"
          disabled={!folder || !chosen.length}
          onClick={() => (on ? pause() : start(true))}
        >
          {on ? "Pause live sync" : "Start live sync"}
        </button>
      </div>
      <label>
        Wait after editing
        <select value={delay} onChange={(ev) => wait(+ev.target.value)}>
          {[400, 1200, 3000, 8000].map((ms) => (
            <option key={ms} value={ms}>
              {ms / 1000} seconds
            </option>
          ))}
        </select>
      </label>
      <p role="status">
        {on ? "Live" : "Manual"} · {busy ? "Updating…" : status} · {count}{" "}
        refreshes
      </p>
      <p>
        Studio updates generated files only in this export folder. Save your
        edits in the project. A running export finishes when paused. Failed
        refreshes stop automatic writes until you restart.
      </p>
      <p>
        For Unity, keep the exported folder under Assets and enable automatic
        rebuilding in the Tilekin Desktop menu. Other engines use their own file
        refresh systems.
      </p>
    </div>
  );
  return { on, busy, control, pause, reset };
}
