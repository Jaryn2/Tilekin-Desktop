import React, { useState, useEffect, useRef } from "react";
import { Search, ArrowRight } from "lucide-react";
import { sections, usePref } from "../studio";
export const groups = [
  ["Create", "Terrain solver", "Connected worlds", "Material graph", "Plugins"],
  ["Review", "Project health", "Seam repair", "Export inspector", "Simulator"],
  ["Project", "Visual history", "Branches", "Shared map"],
  ["Editor", "Performance", "Workspace"],
];
export const tools = groups.flatMap((a) => a.slice(1));
const labels = [
  ...tools,
  ...[
    "Classic",
    "Advanced",
    "Draw",
    "Workshop",
    "AI",
    "Save project",
    "Save as",
    "Open project",
    "Export",
    "Tutorials",
    "Versions",
    "Undo",
    "Redo",
  ],
  ...["Layers", "Color", "Style", "Motion", "Pixels", "Build", "Setup"].map(
    (t) => "Advanced · " + t,
  ),
  ...sections.map((t) => "Workshop · " + t),
];
const aliases: Record<string, string> = {
  "Terrain solver": "wfc wave function collapse map generator",
  "Connected worlds": "dungeon rooms pathfinding a star rivers",
  "Material graph": "nodes noise",
  Workspace: "accessibility contrast colorblind scale layout",
  "Seam repair": "edges tiles",
  Performance: "render gpu cache benchmark speed",
  Branches: "version control merge",
  "Shared map": "team collaboration multiplayer",
  Plugins: "webassembly wasm generators",
  "Visual history": "undo compare diff slider",
  Simulator: "export preview",
  "Project health": "diagnostics errors rules",
};
export function Palette({ run }: { run: (v: string) => void }) {
  const [text, search] = useState(""),
    [idx, pick] = useState(0),
    [last, remember] = usePref<string[]>("commands", []);
  const filter = text.trim().toLowerCase().split(/\s+/);
  const results = Array.from(
    new Set([...last.filter((k) => labels.includes(k)), ...labels]),
  ).filter((v) =>
    filter.every((t) =>
      (v + " " + (aliases[v] || "")).toLowerCase().includes(t),
    ),
  );
  const list = useRef<HTMLDivElement>(null),
    field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    field.current?.focus();
  }, []);
  useEffect(() => {
    list.current?.children[idx]?.scrollIntoView({ block: "nearest" });
  }, [text, idx]);
  function act(v: string) {
    remember([v, ...last.filter((k) => k !== v)].slice(0, 5));
    run(v);
  }
  return (
    <div className="commandBox">
      <label>
        <Search />
        <input
          ref={field}
          aria-label="Search commands"
          placeholder="Find a tool, setting or action…"
          value={text}
          role="combobox"
          aria-controls="commands"
          aria-expanded="true"
          aria-activedescendant={results.length ? "cmd-" + idx : undefined}
          onChange={(e) => {
            search(e.target.value);
            pick(0);
          }}
          onKeyDown={(e) => {
            if (!results.length) return;
            if (e.key === "Enter") {
              e.preventDefault();
              act(results[idx]);
            }
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              pick(
                (idx + results.length + (e.key === "ArrowDown" ? 1 : -1)) %
                  results.length,
              );
            }
          }}
        />
      </label>
      <p role="status">
        {results.length
          ? results.length + " actions · ↑ ↓ to browse · Enter to open"
          : "No matches. Try “map”, “color” or “export”."}
      </p>
      <div
        className="scrollList"
        ref={list}
        id="commands"
        role="listbox"
        aria-label="Actions"
      >
        {results.map((v, i) => (
          <button
            role="option"
            id={"cmd-" + i}
            key={v}
            aria-selected={idx === i}
            onClick={() => act(v)}
          >
            <span>{v}</span>
            {last.includes(v) && <small>Recent</small>}
            <ArrowRight />
          </button>
        ))}
      </div>
    </div>
  );
}
