import { Maker } from "./maker";
import { paths } from "./paths";
import { useLive } from "./sync";
import { Connect, Comparison, VariantList } from "./connect";
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  ChevronDown,
  Download,
  History,
  Save,
  X,
  Check,
  Shuffle,
  ArrowRight,
} from "lucide-react";
import {
  api,
  engines,
  lessons,
  title,
  color,
  type Project,
  type Version,
} from "./model";
import { Stage, Source } from "./canvas";
import library from "./library.json";
import "./style.css";
import { Workshop, desks, applyPrefs } from "./workshop";
import { Desk } from "./desk";
import { resizeStudio, sections, usePref } from "./studio";
import "./studio.css";
import { Palette, tools } from "./tools/palette";
import {
  applyLayout,
  getLayout,
  RestorePanel,
  Vision,
} from "./tools/workspace";
import { Search, PanelsTopLeft } from "lucide-react";
import "./tools/tools.css";
const Toolbox = React.lazy(() => import("./tools/index"));
applyPrefs();
applyLayout(getLayout());
const images = library.sets.map(
  (s, i) => new URL(`./thumb${i}.png`, import.meta.url).href,
);
const modes = ["Classic", "Advanced", "Draw", "Workshop", "AI"];
function Dialog({
  name,
  close,
  children,
}: {
  name: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      className={
        name === "Editor tools"
          ? "toolDialog"
          : name === "Commands"
            ? "commandsDialog"
            : undefined
      }
      ref={ref}
      onCancel={close}
      aria-labelledby="dialogTitle"
    >
      <div className="bar">
        <h1 id="dialogTitle">{name}</h1>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function App({ initial, recover }: { initial: Project; recover: boolean }) {
  const [tool, openTool] = useState("Terrain solver");
  const [page, section] = useState("Basics"),
    [split, wipe] = useState(false),
    [recent, remember] = useState<{ name: string; p: Project }[]>([]),
    [fresh, blank] = useState(false),
    [linked, link] = useState(false);
  function preview(q: Project) {
    setCandidate(q);
    setBefore(false);
    wipe(false);
    show("");
  }

  function go(k: string) {
    if (k === "Advanced") {
      setMode("Advanced");
      return;
    }
    section(k);
    setMode("Workshop");
    teach(-1);
    document.querySelector("main aside")?.scrollTo(0, 0);
  }
  const [p, set] = useState(initial),
    [mode, setMode] = useState("Classic"),
    [modal, show] = useState(""),
    [message, report] = useState(
      recover
        ? "Recovered the last local draft. Save As to choose a project file."
        : "Ready to paint. Start with a terrain or draw one tile.",
    );
  const [filter, find] = useState(""),
    [pins, pin] = usePref<number[]>("versionPins", []),
    [undoList, listUndo] = useState(false);
  const [versions, setVersions] = useState<Version[]>([]),
    [label, setLabel] = useState(""),
    [candidate, setCandidate] = useState<Project>(),
    [before, setBefore] = useState(false);
  const [prompt, promptSet] = useState(""),
    [online, useOnline] = useState(false),
    [busy, working] = useState(""),
    [chosen, choose] = useState<string[]>(["Unity"]),
    [sync, auto] = useState(false),
    [folder, setFolder] = useState(""),
    [guide, teach] = useState(-1),
    [course, follow] = useState(-1),
    [step, moveTo] = useState(0),
    [search, query] = useState(""),
    [completed, complete] = usePref<number[]>("guidedPaths", []),
    [tab, showTab] = useState("Layers");
  const live = useLive(p, chosen, folder, report);
  const [dims, dimensions] = useState([p.w, p.h]),
    [dirty, mark] = useState(recover);
  useEffect(() => {
    api<{ active: boolean }>("connection")
      .then((s) => link(s.active))
      .catch(() => {});
  }, [modal]);
  const hist = useRef<{ past: Project[]; future: Project[]; merge: string }>({
    past: [],
    future: [],
    merge: "",
  });
  const cur = useRef(p);
  const change = (delta: Partial<Project>, merge = "") => {
    const h = hist.current,
      n = { ...cur.current, ...delta };
    if (
      !delta.schema &&
      !delta.size &&
      (delta.source !== undefined || delta.preset !== undefined) &&
      n.studio.work.advanced
    )
      n.studio = { ...n.studio, work: { ...n.studio.work, advanced: null } };
    if (
      !delta.schema &&
      (delta.source !== undefined || delta.preset !== undefined) &&
      (!delta.studio || delta.studio.work === cur.current.studio.work)
    ) {
      const w = n.studio.work;
      if (w.values.recipe || w.sequence.length)
        n.studio = {
          ...n.studio,
          work: { ...w, values: { ...w.values, recipe: 0 }, sequence: [] },
        };
    }
    if (
      !delta.schema &&
      (delta.preset !== undefined || delta.source !== undefined) &&
      n.studio.effects.legacyEdge
    )
      n.studio = {
        ...n.studio,
        effects: { ...n.studio.effects, legacyEdge: 0 },
      };
    if (!merge || merge !== h.merge) {
      h.past.push(cur.current);
      if (h.past.length > 80) h.past.shift();
    }
    h.future = [];
    h.merge = merge;
    cur.current = n;
    set(n);
    mark(true);
  };
  const jump = (back: boolean) => {
    const h = hist.current,
      d = (back ? h.past : h.future).pop();
    if (!d) return;
    (back ? h.future : h.past).push(cur.current);
    h.merge = "";
    cur.current = d;
    set(d);
    mark(true);
  };
  const discard = () => {
    setCandidate(undefined);
    wipe(false);
    setBefore(false);
  };
  const load = (d: Project) => {
    hist.current = { past: [], future: [], merge: "" };
    set(d);
    cur.current = d;
    mark(!!d.legacy);
    live.reset();
    setFolder("");
    auto(false);
    discard();
    teach(-1);
    setMode("Classic");
  };
  const [problem, error] = useState("");
  async function run(msg: string, fn: () => Promise<void>) {
    if (busy) return;
    working(msg);
    error("");
    try {
      await fn();
    } catch (e) {
      error(String(e));
      report(String(e));
    } finally {
      working("");
    }
  }
  useEffect(() => {
    dimensions([p.w, p.h]);
  }, [p.w, p.h]);
  useEffect(() => {
    if (!p.name.trim()) return;
    let active = true;
    const write = () =>
      api("draft", { project: p }).catch((e) => {
        if (active) report("Draft failed · " + e);
      });
    const t = setTimeout(write, 120);
    const flush = () => {
      clearTimeout(t);
      void write();
    };
    window.addEventListener("pagehide", flush);
    return () => {
      active = false;
      clearTimeout(t);
      window.removeEventListener("pagehide", flush);
    };
  }, [p]);
  useEffect(() => {
    document
      .querySelectorAll(".teach")
      .forEach((e) => e.classList.remove("teach"));
    if (guide >= 0) {
      let el = document.getElementById(lessons[guide][2]);
      el?.classList.add("teach");
      if (el?.id.startsWith("studio-"))
        document.querySelector(".desk .benchTools")?.classList.add("teach");
      el?.scrollIntoView({ block: "nearest" });
    }
  }, [guide, mode]);
  const file = (op: string) =>
    run("Working…", async () => {
      show("");
      if (["new", "open"].includes(op)) {
        const q = await api<Project | null>(op);
        if (!q) return;
        load(q);
        report(
          q.legacy
            ? "Unity design converted. The original JSON is preserved."
            : "Opened " + q.name,
        );
        if (q.legacy) show("Migration");
        return;
      }
      const path = await api<string | null>(op, { project: p });
      if (!path) return;
      if (op !== "png") {
        mark(false);
        if (op === "copy") {
          live.reset();
          setFolder("");
          auto(false);
        } else if (sync && !live.on && folder && chosen.length) {
          try {
            await api("sync", { project: p, targets: chosen });
            report("Saved and updated " + chosen.length + " exports.");
          } catch (e) {
            report("Project saved. Export refresh failed · " + String(e));
          }
          return;
        }
      }
      report("Saved " + path);
    });
  const switchFile = (op: string) =>
    dirty ? show(op === "new" ? "New project" : "Open project") : file(op);
  const history = () =>
    run("Loading versions…", async () => {
      find("");
      listUndo(false);
      setVersions(await api<Version[]>("versions"));
      setLabel(p.name + " · " + new Date().toLocaleTimeString());
      show("Versions");
    });
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (busy || modal || candidate || !(e.metaKey || e.ctrlKey)) return;
      const k = e.key.toLowerCase();
      if (
        k === JSON.parse(localStorage.getItem("studio.shortcut") ?? '"k"') ||
        k === "k"
      ) {
        e.preventDefault();
        show("Commands");
        return;
      }
      if (k === "f") {
        e.preventDefault();
        setMode("Workshop");
        teach(-1);
        requestAnimationFrame(() =>
          document.querySelector<HTMLInputElement>(".searchbox input")?.focus(),
        );
        return;
      }
      if (k === "s") {
        e.preventDefault();
        file(e.shiftKey ? "copy" : "save");
      }
      if (
        k === "z" &&
        !candidate &&
        !["TEXTAREA", "INPUT"].includes((e.target as HTMLElement).tagName)
      ) {
        e.preventDefault();
        jump(!e.shiftKey);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function start(i: number, path = -1, index = 0) {
    follow(path);
    moveTo(index);
    query("");
    teach(i);
    if (i >= 0) {
      setMode(lessons[i][1]);
      showTab(i === 6 ? "Motion" : "Layers");
      section(lessons[i][2].split("-")[1] ?? "Basics");
    }
    show("");
  }
  const atEnd =
    course < 0
      ? guide === lessons.length - 1
      : step === paths[course][1].length - 1;
  function advance() {
    if (course < 0) return start(atEnd ? -1 : guide + 1);
    if (!atEnd) return start(paths[course][1][step + 1], course, step + 1);
    if (!completed.includes(course)) complete([...completed, course]);
    start(-1);
    report("Finished " + paths[course][0] + ". Find more paths in Tutorials.");
  }
  function resize(w: number, h: number) {
    if (
      !Number.isInteger(w) ||
      !Number.isInteger(h) ||
      w < 1 ||
      h < 1 ||
      w > 128 ||
      h > 128
    ) {
      report("Use whole numbers from 1 to 128.");
      return;
    }
    change({
      w,
      h,
      cells: Array.from({ length: w * h }, (_, i) =>
        i % w < p.w && Math.floor(i / w) < p.h
          ? p.cells[(i % w) + Math.floor(i / w) * p.w]
          : false,
      ),
    });
  }
  function size(n: number) {
    let source = p.source.length
      ? Array.from(
          { length: n * n },
          (_, i) =>
            p.source[
              Math.floor(((i % n) * p.size) / n) +
                Math.floor((Math.floor(i / n) * p.size) / n) * p.size
            ],
        )
      : [];
    change({ size: n, source, studio: resizeStudio(p, n) });
  }
  const range = (
    key: keyof Project,
    text: string,
    min: number,
    max: number,
    unit = "",
  ) => (
    <label key={key} className="range">
      <span className="bar">
        {text}
        <output>
          {String(p[key])}
          {unit}
        </output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={Number(p[key])}
        onPointerDown={() => (hist.current.merge = "")}
        onChange={(e) => change({ [key]: +e.target.value }, key)}
      />
    </label>
  );
  const toggle = (k: keyof Project, text: string) => (
    <label className="toggle">
      <input
        type="checkbox"
        checked={Boolean(p[k])}
        onChange={(e) => change({ [k]: e.target.checked })}
      />
      {text}
    </label>
  );
  const colors = (k: "ink" | "ground", text: string) => (
    <label className="bar">
      {text}
      <input
        type="color"
        value={color(p[k])}
        onChange={(e) =>
          change({ [k]: parseInt(e.target.value.slice(1), 16) }, k)
        }
      />
    </label>
  );
  const seed = (
    <div className="line">
      <label>
        Seed
        <input
          type="number"
          min="0"
          max="4294967295"
          value={p.seed}
          onChange={(e) =>
            change(
              { seed: Math.abs(Math.trunc(+e.target.value)) >>> 0 },
              "seed",
            )
          }
        />
      </label>
      <button
        title="New seed"
        aria-label="New seed"
        onClick={() => change({ seed: Math.floor(Math.random() * 1e8) })}
      >
        <Shuffle />
      </button>
    </div>
  );
  const generate = () =>
    run(online ? "Asking Codex…" : "Preparing preview…", async () => {
      show("");
      const input = fresh
        ? (await api<{ project: Project }>("catalog")).project
        : p;
      const q = await api<Project>(online ? "codex" : "propose", {
        project: input,
        prompt,
      });
      if (JSON.stringify(q) === JSON.stringify(p)) {
        report("No change. Try “dark snowy platform, 4 frames at 8 fps”.");
        return;
      }
      setCandidate(q);
      setBefore(false);
      remember([{ name: prompt, p: q }, ...recent].slice(0, 16));
      report("Preview only. Compare or apply to your project.");
    });
  const workshop = (
    <div id="tools">
      <h2>Quick effects</h2>
      <p>
        See each adjustment on the map. Switch to Atlas to inspect individual
        edges.
      </p>
      {range("outline", "Darken outline", 0, 100)}
      <p>Deepens exposed edges.</p>
      {range("rim", "Rim light", 0, 100)}
      <p>Lights the strip just inside the border.</p>
      {range("shadow", "Edge shading", 0, 100)}
      <p>Extends shadows toward the center.</p>
      {range("grain", "Grain", 0, 100)}
      <p>Varies pixels by seed.</p>
      {seed}
      <button
        className="full"
        onClick={() => change({ rim: 0, grain: 0, shadow: 0, outline: 0 })}
      >
        Reset effects
      </button>
    </div>
  );
  const ai = (
    <div id="prompt">
      <div className="bar">
        <h2>AI workspace</h2>
        <button onClick={() => show("Connect")}>
          {linked ? "Live" : "Connect"}
        </button>
      </div>
      <label>
        Start from
        <select value={+fresh} onChange={(ev) => blank(!!+ev.target.value)}>
          <option value="0">Current design</option>
          <option value="1">New tileset</option>
        </select>
      </label>
      <div className="line mt">
        <button aria-pressed={!online} onClick={() => useOnline(false)}>
          Offline
        </button>
        <button aria-pressed={online} onClick={() => useOnline(true)}>
          Codex
        </button>
      </div>
      <label>
        What would you change?
        <textarea
          placeholder="Dark snowy platform, 4 frames at 8 fps"
          value={prompt}
          maxLength={2000}
          onChange={(e) => promptSet(e.target.value)}
        />
      </label>
      <p>
        {online
          ? "Uses your signed-in Codex CLI. Account limits apply."
          : "Offline uses keyword matching. Try a terrain, mood, frame count or speed."}
      </p>
      {[
        "Dark moon marsh, slow animation",
        "Bright lava platform with grain",
        "Snow, 6 frames at 8 fps",
      ].map((s) => (
        <button className="example" key={s} onClick={() => promptSet(s)}>
          {s}
        </button>
      ))}
      <button
        className="primary full"
        disabled={!prompt.trim()}
        onClick={() => (online ? show("Send to Codex?") : generate())}
      >
        {online ? "Review request" : "Preview changes"}
        <ArrowRight />
      </button>
      <VariantList {...{ p, preview, report }} />
      <button className="full" onClick={() => go("Quality")}>
        Check artwork
      </button>
      {recent.length > 0 && (
        <div className="group">
          <h2>Session history</h2>
          {recent.map((v, j) => (
            <div key={j} className="chips">
              <button onClick={() => preview(v.p)}>
                {v.name.slice(0, 40)}
              </button>
              <button onClick={() => promptSet(v.name)}>Reuse prompt</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
  const current = candidate && !before ? candidate : p;
  const changes = candidate
    ? Object.keys(p)
        .filter(
          (k) =>
            k !== "legacy" &&
            JSON.stringify(p[k as keyof Project]) !==
              JSON.stringify(candidate[k as keyof Project]),
        )
        .map((k) =>
          k === "preset"
            ? "terrain"
            : k === "w"
              ? "width"
              : k === "h"
                ? "height"
                : k === "cells"
                  ? "map"
                  : k === "spread"
                    ? "speed variation"
                    : k,
        )
        .join(", ")
    : "";
  function launch(name: string) {
    error("");
    if (tools.includes(name)) {
      openTool(name);
      show("Editor tools");
      return;
    }
    show("");
    if (name === "Save project" || name === "Save as") {
      void file(name === "Save as" ? "copy" : "save");
      return;
    }
    if (name === "Open project") {
      switchFile("open");
      return;
    }
    if (name === "Export") {
      live.pause();
      show("Export");
      return;
    }
    if (name === "Versions") {
      void history();
      return;
    }
    if (name === "Tutorials") {
      show(name);
      return;
    }
    if (name === "Undo" || name === "Redo") {
      jump(name === "Undo");
      return;
    }
    teach(-1);
    if (name.startsWith("Advanced · ")) {
      setMode("Advanced");
      showTab(name.slice(11));
      return;
    }
    if (name.startsWith("Workshop · ")) {
      go(name.slice(11));
      return;
    }
    if (modes.includes(name)) {
      setMode(name);
      return;
    }
    go(name);
  }
  const close = () => {
    show("");
    error("");
  };
  return (
    <>
      <Vision />
      <header>
        <div className="brand">
          <img src={images[0]} alt="" />
          Tilekin
        </div>
        <button onClick={() => show("Project")} disabled={!!candidate}>
          File
          <ChevronDown />
        </button>
        <nav>
          {modes.map((m) => (
            <button
              key={m}
              disabled={!!candidate}
              onClick={() => {
                setMode(m);
                if (m === "Advanced") showTab("Layers");
                if (m === "Workshop") section("Basics");
                teach(-1);
              }}
              aria-pressed={mode === m}
            >
              {m}
            </button>
          ))}
        </nav>
        <div className="line end">
          <RestorePanel />
          <button
            disabled={!!candidate}
            onClick={() => launch(tool)}
            aria-label="Editor tools"
            title="Editor tools"
          >
            <PanelsTopLeft />
            <span className="toolText">Tools</span>
          </button>
          <button
            disabled={!!candidate}
            onClick={() => show("Commands")}
            aria-label="Search commands"
            title="Search commands (Ctrl or ⌘ + K)"
          >
            <Search />
          </button>
          <button
            title="Tutorials"
            aria-label="Tutorials"
            onClick={() => show("Tutorials")}
            disabled={!!candidate}
          >
            <BookOpen />
          </button>
          <button
            id="versions"
            title="Versions"
            aria-label="Versions"
            onClick={history}
            disabled={!!candidate}
          >
            <History />
          </button>
          <button
            disabled={!!candidate}
            aria-label="Save project"
            title="Save project"
            onClick={() => file("save")}
          >
            <Save />
          </button>
          <button
            id="export"
            className="primary"
            onClick={() => {
              live.pause();
              show("Export");
            }}
            disabled={!!candidate}
          >
            <Download />
            Export
          </button>
        </div>
      </header>
      {guide >= 0 && (
        <div className="guide">
          <b>
            {course < 0
              ? guide + 1 + "/" + lessons.length
              : step + 1 + "/" + paths[course][1].length}{" "}
            · {lessons[guide][0]}
          </b>
          <span>{lessons[guide][3]}</span>
          <button onClick={advance}>{atEnd ? "Done" : "Next"}</button>
          <button aria-label="End tutorial" onClick={() => teach(-1)}>
            <X />
          </button>
        </div>
      )}
      {candidate && (
        <div className="guide">
          <b>Preview · {candidate.name}</b>
          <span className="changes" title={changes}>
            Changes · {changes || "None"}
          </span>
          <button
            aria-pressed={before && !split}
            onClick={() => {
              wipe(false);
              setBefore(true);
            }}
          >
            Current
          </button>
          <button
            aria-pressed={!before && !split}
            onClick={() => {
              wipe(false);
              setBefore(false);
            }}
          >
            Proposed
          </button>
          <button aria-pressed={split} onClick={() => wipe(!split)}>
            Split
          </button>
          <button onClick={discard}>Discard</button>
          <button
            className="primary"
            onClick={() => {
              change(candidate);
              discard();
              report("Applied. Undo restores the previous design.");
            }}
          >
            Apply
          </button>
        </div>
      )}
      {!candidate && (mode === "Classic" || mode === "Advanced") ? (
        <Maker
          {...{
            p,
            change,
            go,
            report,
            tab,
            showTab,
            images,
            history,
            jump,
            size,
          }}
          advanced={mode === "Advanced"}
          canUndo={!!hist.current.past.length}
          canRedo={!!hist.current.future.length}
          save={() => file("png")}
          build={(unity) => {
            live.pause();
            if (unity) choose(["Unity"]);
            show("Export");
          }}
          project={
            <fieldset disabled={!!candidate}>
              <div className="bar">
                <h2>Project</h2>
                <small>{dirty ? "Edited" : "Local"}</small>
              </div>
              <label>
                Name
                <input
                  type="text"
                  value={p.name}
                  maxLength={42}
                  onChange={(e) => change({ name: e.target.value }, "name")}
                  onBlur={() => {
                    if (!p.name.trim()) change({ name: "Untitled" });
                  }}
                />
              </label>
              <div className="group">
                <h2>Test map</h2>
                <div className="line dims">
                  {["Columns", "Rows"].map((s, i) => (
                    <label key={s}>
                      {s}
                      <input
                        type="number"
                        min="1"
                        max="128"
                        value={dims[i]}
                        onChange={(e) =>
                          dimensions(
                            i
                              ? [dims[0], +e.target.value]
                              : [+e.target.value, dims[1]],
                          )
                        }
                      />
                    </label>
                  ))}
                  <button
                    aria-label="Resize"
                    title="Resize"
                    onClick={() => resize(dims[0], dims[1])}
                  >
                    <Check />
                  </button>
                </div>
              </div>
              <div className="group">
                <h2>Export targets</h2>
                <div className="targets">
                  {chosen.map((t) => (
                    <button
                      key={t}
                      onClick={() => {
                        live.pause();
                        show("Export");
                      }}
                    >
                      {title(t)}
                    </button>
                  ))}
                  <button
                    className="quiet"
                    onClick={() => {
                      live.pause();
                      show("Export");
                    }}
                  >
                    Edit
                  </button>
                </div>
                <p>{engines.find((e) => e[0] === chosen[0])?.[1]}</p>
                <button className="full" onClick={() => file("png")}>
                  Save atlas PNG
                </button>
                {folder && (
                  <label className="toggle">
                    <input
                      type="checkbox"
                      checked={sync}
                      onChange={(e) => auto(e.target.checked)}
                    />
                    Refresh exports on Save
                  </label>
                )}
              </div>
            </fieldset>
          }
        >
          {
            <Stage
              p={current}
              change={change}
              report={report}
              undo={() => jump(true)}
              redo={() => jump(false)}
              canUndo={!!hist.current.past.length}
              canRedo={!!hist.current.future.length}
              compare={!!candidate}
            />
          }
        </Maker>
      ) : (
        <main>
          <aside>
            <fieldset disabled={!!candidate}>
              {mode === "Draw" ? (
                <Source p={p} change={change} report={report} />
              ) : mode === "Workshop" ? (
                <Workshop
                  {...{ p, change, go, report, page }}
                  basics={workshop}
                  open={() => history()}
                />
              ) : (
                ai
              )}
            </fieldset>
          </aside>
          {candidate && split ? (
            <Comparison p={p} other={candidate} report={report} />
          ) : mode === "Workshop" && desks.includes(page) && !candidate ? (
            <Desk
              {...{ p, change, go, report, page, jump }}
              livePanel={
                <>
                  {live.control}
                  <button
                    disabled={live.busy}
                    onClick={() => {
                      live.pause();
                      show("Export");
                    }}
                  >
                    Choose destination and targets
                  </button>
                </>
              }
              canUndo={!!hist.current.past.length}
              canRedo={!!hist.current.future.length}
              save={() => file("png")}
            />
          ) : (
            <Stage
              p={current}
              change={change}
              report={report}
              undo={() => jump(true)}
              redo={() => jump(false)}
              canUndo={!!hist.current.past.length}
              canRedo={!!hist.current.future.length}
              compare={!!candidate}
            />
          )}
          <aside className="inspector">
            <fieldset disabled={!!candidate}>
              <div className="bar">
                <h2>Project</h2>
                <small>{dirty ? "Edited" : "Local"}</small>
              </div>
              <label>
                Name
                <input
                  type="text"
                  value={p.name}
                  maxLength={42}
                  onChange={(e) => change({ name: e.target.value }, "name")}
                  onBlur={() => {
                    if (!p.name.trim()) change({ name: "Untitled" });
                  }}
                />
              </label>
              <label>
                Tile size
                <select value={p.size} onChange={(e) => size(+e.target.value)}>
                  {[8, 16, 24, 32, 48, 64].map((n) => (
                    <option key={n} value={n}>
                      {n} × {n} px
                    </option>
                  ))}
                </select>
              </label>
              <div className="group">
                <h2>Test map</h2>
                <div className="layouts">
                  {["Islands", "Path", "Hollow", "Fill", "Clear"].map(
                    (s, i) => (
                      <button
                        key={i}
                        onClick={() =>
                          change({
                            w: i < 3 ? 12 : p.w,
                            h: i < 3 ? 9 : p.h,
                            cells:
                              i < 3
                                ? library.maps[i]
                                : Array(p.w * p.h).fill(i === 3),
                          })
                        }
                      >
                        {s}
                      </button>
                    ),
                  )}
                </div>
                <div className="line dims">
                  {["Columns", "Rows"].map((s, i) => (
                    <label key={s}>
                      {s}
                      <input
                        type="number"
                        min="1"
                        max="128"
                        value={dims[i]}
                        onChange={(e) =>
                          dimensions(
                            i
                              ? [dims[0], +e.target.value]
                              : [+e.target.value, dims[1]],
                          )
                        }
                      />
                    </label>
                  ))}
                  <button
                    aria-label="Resize"
                    title="Resize"
                    onClick={() => resize(dims[0], dims[1])}
                  >
                    <Check />
                  </button>
                </div>
              </div>
              <div className="group">
                <h2>Export targets</h2>
                <div className="targets">
                  {chosen.map((t) => (
                    <button
                      key={t}
                      onClick={() => {
                        live.pause();
                        show("Export");
                      }}
                    >
                      {title(t)}
                    </button>
                  ))}
                  <button
                    className="quiet"
                    onClick={() => {
                      live.pause();
                      show("Export");
                    }}
                  >
                    Edit
                  </button>
                </div>
                <p>{engines.find((e) => e[0] === chosen[0])?.[1]}</p>
                <button className="full" onClick={() => file("png")}>
                  Save atlas PNG
                </button>
                {folder && (
                  <label className="toggle">
                    <input
                      type="checkbox"
                      checked={sync}
                      onChange={(e) => auto(e.target.checked)}
                    />
                    Refresh exports on Save
                  </label>
                )}
              </div>
            </fieldset>
            <p className="tip">
              {candidate
                ? "Apply to edit the preview or discard it to return."
                : mode === "Classic"
                  ? "Start here → Paint on the map or choose Draw to build a tileset from a single tile."
                  : "Your map and settings travel with you across workspaces."}
            </p>
          </aside>
        </main>
      )}
      <footer role="status">
        <span>{busy || message}</span>
        {linked ? (
          <button onClick={() => show("Connect")}>Local session active</button>
        ) : (
          <span>{live.on ? "Sync on · " : ""}Tilekin Studio · 0.6 preview</span>
        )}
      </footer>
      {busy && (
        <div className="busy" role="status">
          {busy}
        </div>
      )}
      {modal && (
        <Dialog name={modal} close={close}>
          {modal === "Commands" && <Palette run={launch} />}
          {modal === "Editor tools" && (
            <React.Suspense fallback={<p role="status">Loading tools…</p>}>
              <Toolbox
                {...{ p, change, report, tool }}
                past={hist.current.past}
                future={hist.current.future}
                jump={(n) => {
                  for (let i = 0; i < Math.abs(n); i++) jump(n < 0);
                  close();
                }}
                open={launch}
                go={launch}
                target={chosen[0] || "Unity"}
                send={(name) => {
                  choose([name]);
                  launch("Export");
                }}
              />
            </React.Suspense>
          )}
          {modal === "Connect" && <Connect {...{ p, preview, report }} />}
          {modal === "Project" && (
            <div className="list">
              {[
                ["New project", "new"],
                ["Open .tilekin or Unity JSON", "open"],
                ["Save", "save"],
                ["Save as…", "copy"],
                ["Save atlas PNG", "png"],
              ].map(([s, k]) => (
                <button
                  key={k}
                  onClick={() =>
                    k === "new" || k === "open" ? switchFile(k) : file(k)
                  }
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          {["New project", "Open project"].includes(modal) && (
            <>
              <p>
                Save your changes first to keep this version. Continuing
                replaces your current draft.
              </p>
              <div className="line">
                <button onClick={() => file("save")}>Save first</button>
                <button
                  onClick={() => file(modal === "New project" ? "new" : "open")}
                >
                  Continue without saving
                </button>
              </div>
            </>
          )}
          {modal === "Migration" && (
            <>
              <p>
                Imported a Unity blueprint as a new desktop draft.{" "}
                {p.studio.layers.length} layers, {p.studio.custom.length} custom
                rules and {Object.keys(p.studio.edits).length} individual edits
                converted. The map, supported settings and original JSON are
                retained. Preset matches are approximate. Unity objects, custom
                layers and overrides may look different.
              </p>
              <button onClick={close}>Review draft</button>
            </>
          )}
          {modal === "Tutorials" && (
            <>
              <label>
                Find a tutorial
                <input
                  type="search"
                  value={search}
                  onChange={(ev) => query(ev.target.value)}
                  placeholder="Try water, lighting or palette"
                />
              </label>
              <details className="courses" open={!!search}>
                <summary>
                  Guided paths · {completed.length} of {paths.length} finished
                </summary>
                <div className="routes">
                  {paths.map(
                    ([name, ids], i) =>
                      name
                        .toLowerCase()
                        .includes(search.trim().toLowerCase()) && (
                        <button key={name} onClick={() => start(ids[0], i)}>
                          {name}
                          <small>
                            {completed.includes(i)
                              ? "Finished"
                              : ids.length + " steps"}
                          </small>
                        </button>
                      ),
                  )}
                </div>
              </details>
              <h3>Individual lessons</h3>
              <div className="list">
                {lessons.map(
                  ([s], i) =>
                    s.toLowerCase().includes(search.trim().toLowerCase()) && (
                      <button key={i} onClick={() => start(i)}>
                        {i + 1}. {s}
                        <ArrowRight />
                      </button>
                    ),
                )}
              </div>
              {![...paths, ...lessons].some(([name]) =>
                name.toLowerCase().includes(search.trim().toLowerCase()),
              ) && <p>No matching tutorials. Try a shorter search.</p>}
            </>
          )}
          {modal === "Send to Codex?" && (
            <>
              <p>
                Send your prompt, project name, appearance and animation
                settings through the signed-in CLI. Source pixels, project files
                and map cells stay local. Your account usage limits apply.
              </p>
              <p>{prompt}</p>
              <button className="primary" onClick={generate}>
                Send request
              </button>
            </>
          )}
          {modal === "Versions" && (
            <>
              <div className="actions">
                <button onClick={() => launch("Visual history")}>
                  Visual history
                </button>
                <button onClick={() => launch("Branches")}>Branches</button>
              </div>
              <p>
                Saved locally on this computer. Compare a snapshot or reuse its
                colors and effects on your current map.
              </p>
              <div className="line">
                <input
                  aria-label="Snapshot name"
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                />
                <button
                  className="primary"
                  disabled={!label.trim()}
                  onClick={() =>
                    run("Saving snapshot…", async () => {
                      await api("snapshot", { project: p, label });
                      close();
                      report("Snapshot saved.");
                    })
                  }
                >
                  Save version
                </button>
              </div>
              <div className="chips">
                <button
                  aria-pressed={!undoList}
                  onClick={() => listUndo(false)}
                >
                  Saved versions
                </button>
                <button aria-pressed={undoList} onClick={() => listUndo(true)}>
                  Undo history
                </button>
              </div>
              {undoList ? (
                hist.current.past
                  .slice(-25)
                  .reverse()
                  .map((q, i) => (
                    <button
                      className="example"
                      key={i}
                      onClick={() => preview(q)}
                    >
                      {i + 1} edits back · {q.name} · {q.view} · {q.size}px
                    </button>
                  ))
              ) : (
                <input
                  type="search"
                  placeholder="Find a version"
                  aria-label="Find a version"
                  value={filter}
                  onChange={(ev) => find(ev.target.value)}
                />
              )}
              {!undoList &&
                versions
                  .filter(
                    (v) =>
                      v.id !== 0 &&
                      v.label.toLowerCase().includes(filter.toLowerCase()),
                  )
                  .sort((a, b) => +pins.includes(b.id) - +pins.includes(a.id))
                  .map((v) => (
                    <div key={v.id} className="version">
                      <b>{v.label}</b>
                      <button
                        aria-pressed={pins.includes(v.id)}
                        onClick={() =>
                          pin(
                            pins.includes(v.id)
                              ? pins.filter((id) => id !== v.id)
                              : [...pins, v.id],
                          )
                        }
                      >
                        Pin
                      </button>
                      {["Compare", "Reuse look"].map((s, i) => (
                        <button
                          key={s}
                          onClick={() =>
                            run("Loading…", async () => {
                              const q = await api<Project>("restore", {
                                id: v.id,
                              });
                              if (i) {
                                let {
                                  hue,
                                  saturation,
                                  contrast,
                                  brightness,
                                  grain,
                                  outline,
                                  shadow,
                                  rim,
                                  ground,
                                  ink,
                                } = q;
                                change({
                                  hue,
                                  saturation,
                                  contrast,
                                  brightness,
                                  grain,
                                  outline,
                                  shadow,
                                  rim,
                                  ground,
                                  ink,
                                });
                              } else {
                                setCandidate(q);
                                setBefore(false);
                              }
                              close();
                            })
                          }
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  ))}
            </>
          )}
          {modal === "Export" && (
            <>
              <p>
                Pick one or more targets. Studio creates a project folder with a
                separate directory and setup guide for each target. Re-exporting
                updates generated files.
              </p>
              <div className="bar">
                <button onClick={() => choose(engines.map((e) => e[0]))}>
                  Select all
                </button>
                <button onClick={() => choose([])}>Clear</button>
                <button onClick={() => launch("Export inspector")}>
                  Inspect export
                </button>
              </div>
              <p>
                {p.frames} frames · {p.size * 8} × {p.size * 8 * p.frames} px
                compact atlas {p.studio.effects.hollow ? " + Hollow.png" : ""}
              </p>
              {p.frames > 1 && chosen.includes("Unreal") && (
                <p>
                  Unreal uses a static first frame. Import the atlas separately
                  for animation.
                </p>
              )}
              {p.studio.custom.length > 0 &&
                chosen.some((k) => k !== "Unity") && (
                  <p>
                    Custom rules are included in Terrain.json. Outside Unity,
                    automatic painting requires engine-specific setup.
                  </p>
                )}
              {p.studio.effects.collision !== undefined && (
                <p>
                  Physics values are included as metadata. Check colliders and
                  movement in each engine.
                </p>
              )}
              <div className="choices">
                {engines.map(([k, label, tip]) => (
                  <label key={k} className={chosen.includes(k) ? "picked" : ""}>
                    <input
                      type="checkbox"
                      checked={chosen.includes(k)}
                      onChange={(e) =>
                        choose(
                          e.target.checked
                            ? [...chosen, k]
                            : chosen.filter((x) => x !== k),
                        )
                      }
                    />
                    <span>
                      <b>{title(k)}</b>
                      {label}
                      <small>{tip}</small>
                    </span>
                  </label>
                ))}
              </div>
              {p.view === "iso" && (
                <p>
                  Isometric artwork exports as diamonds. Some engine helpers
                  assume rectangular grids.
                </p>
              )}
              <button
                className="primary full"
                disabled={!chosen.length}
                onClick={() =>
                  run("Generating " + chosen.length + " exports…", async () => {
                    const s = await api<string | null>("export", {
                      project: p,
                      targets: chosen,
                    });
                    if (s) {
                      live.reset();
                      setFolder(s);
                      report("Exported to " + s);
                      close();
                    }
                  })
                }
              >
                Choose folder · {chosen.length} selected
                <ArrowRight />
              </button>
            </>
          )}
          {problem && <p role="alert">{problem}</p>}
        </Dialog>
      )}
    </>
  );
}
async function start() {
  const root = createRoot(document.getElementById("root")!);
  try {
    const rows = await api<Version[]>("versions"),
      has = rows.some((v) => v.id === 0);
    const p = has
      ? await api<Project>("restore", { id: 0 })
      : (await api<{ project: Project }>("catalog")).project;
    root.render(<App initial={p} recover={has} />);
  } catch (e) {
    root.render(
      <p role="alert">Unable to open the local library. {String(e)}</p>,
    );
  }
}
start();
