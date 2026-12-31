import React, { useState, useEffect, useRef } from "react";
import {
  Blocks,
  Route,
  Network,
  Plug,
  HeartPulse,
  ScanLine,
  FileCheck,
  Play,
  History,
  GitBranch,
  Users,
  Gauge,
  PanelsTopLeft,
  PanelLeft,
} from "lucide-react";
import { groups, tools } from "./palette";
import { type Context } from "./shared";
import { Health, Inspector } from "./inspect";
import { Generator, Seams, Graph, Plugins } from "./create";
import { Timeline, Versions } from "./versions";
import { Render } from "./render";
import { Workspace } from "./workspace";
import { Room } from "./room";
import { useSheet } from "../studio";
const symbols = [
  Blocks,
  Route,
  Network,
  Plug,
  HeartPulse,
  ScanLine,
  FileCheck,
  Play,
  History,
  GitBranch,
  Users,
  Gauge,
  PanelsTopLeft,
];
export default function Toolbox({
  tool,
  ...props
}: Context & { tool: string }) {
  const [msg, status] = useState(""),
    [error, fail] = useState("");
  const body = useRef<HTMLDivElement>(null);
  const sheet = useSheet(props.p, fail);
  useEffect(() => {
    if (sheet?.p === props.p) fail("");
  }, [sheet, props.p]);
  useEffect(() => {
    body.current?.scrollTo(0, 0);
    status("");
  }, [tool]);
  const [compact, collapse] = useState(
    document.documentElement.dataset.rail === "true",
  );
  useEffect(() => {
    const update = () =>
      collapse(document.documentElement.dataset.rail === "true");
    window.addEventListener("tilekin:layout", update);
    return () => window.removeEventListener("tilekin:layout", update);
  }, []);
  const ctx = {
    ...props,
    sheet: sheet?.p === props.p ? sheet : undefined,
    report: status,
  };
  function render() {
    switch (tool) {
      case "Terrain solver":
      case "Connected worlds":
        return <Generator {...ctx} solver={tool === "Terrain solver"} />;
      case "Material graph":
        return <Graph {...ctx} />;
      case "Plugins":
        return <Plugins {...ctx} />;
      case "Project health":
        return <Health {...ctx} />;
      case "Seam repair":
        return <Seams {...ctx} />;
      case "Export inspector":
      case "Simulator":
        return <Inspector {...ctx} simulate={tool === "Simulator"} />;
      case "Visual history":
        return <Timeline {...ctx} />;
      case "Branches":
        return <Versions {...ctx} />;
      case "Shared map":
        return <Room {...ctx} />;
      case "Performance":
        return <Render {...ctx} />;
      case "Workspace":
        return <Workspace {...ctx} />;
    }
  }
  return (
    <div className={"toolShell" + (compact ? " compactNav" : "")}>
      <div className="railWrap">
        <div className="rail" role="navigation" aria-label="Editor tools">
          <button
            aria-label="Tools · toggle names"
            title="Toggle tool names"
            onClick={() => collapse(!compact)}
          >
            <PanelLeft />
            <span>Tools</span>
          </button>
          {groups.map(([category, ...names]) => (
            <div key={category}>
              <h3>{category}</h3>
              {names.map((name) => {
                const Icon = symbols[tools.indexOf(name)];
                return (
                  <button
                    key={name}
                    aria-label={name}
                    title={name}
                    aria-pressed={name === tool}
                    onClick={() => props.open(name)}
                  >
                    <Icon />
                    <span>{name}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <select
          aria-label="Editor tool"
          value={tool}
          onChange={(e) => props.open(e.target.value)}
        >
          {tools.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </div>
      <div
        className="toolBody"
        ref={body}
        tabIndex={0}
        role="region"
        aria-label={tool + " controls"}
      >
        <div className="toolTitle">
          <strong>{tool}</strong>
          <small>
            {props.p.name} · {props.p.size} px
          </small>
        </div>
        {error && <p role="alert">{error}</p>}
        <React.Fragment key={tool}>{render()}</React.Fragment>
        <div role="status" className="toolStatus">
          {msg}
        </div>
      </div>
    </div>
  );
}
