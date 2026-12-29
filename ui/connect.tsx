import React, { useState, useEffect } from "react";
import { api, type Project } from "./model";
import { useSheet, type Tools } from "./studio";
type Session = {
  active: boolean;
  suggest: boolean;
  request: boolean;
  copies: { id: number; name: string; frames: number; size: number }[];
  tickets: { id: number; target: string; status: string; ticket: number }[];
};
type Config = {
  mcpServers: {
    tilekin: {
      command: string;
      env: { TILEKIN_PORT: string; TILEKIN_TOKEN: string };
    };
  };
};
type Props = {
  p: Project;
  preview: (p: Project) => void;
  report: Tools["report"];
};
export function Connect({ p, preview, report }: Props) {
  const [session, set] = useState<Session>(),
    [config, view] = useState(""),
    [err, error] = useState(""),
    [revealed, reveal] = useState(false);
  async function action(op: string, args: object = {}) {
    error("");
    try {
      const result = await api<any>(op, args);
      if (op === "review") {
        preview({
          ...result,
          legacy: p.legacy,
          studio: { ...result.studio, notes: p.studio.notes },
        });
        return;
      }
      if (op === "approve" && result) report("Exported to " + result);
      if (op === "disconnect" || op === "connect") {
        view("");
        reveal(false);
      }
      if (op === "config") {
        const c = result as Config,
          s = c.mcpServers.tilekin;
        view(
          JSON.stringify(c, null, 2) +
            "\n\n[mcp_servers.tilekin]\ncommand = " +
            JSON.stringify(s.command) +
            '\nargs = ["mcp"]\n[mcp_servers.tilekin.env]\nTILEKIN_PORT = "' +
            s.env.TILEKIN_PORT +
            '"\nTILEKIN_TOKEN = "' +
            s.env.TILEKIN_TOKEN +
            '"',
        );
        reveal(true);
      }
      set(await api<Session>("connection"));
    } catch (e) {
      error(String(e));
    }
  }
  useEffect(() => {
    let live = true;
    const update = () =>
      api<Session>("connection")
        .then((s) => {
          if (live) set(s);
        })
        .catch((e) => live && error(String(e)));
    update();
    const t = setInterval(update, 2500);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, []);
  return (
    <>
      <p>
        Share only the copies you select. Projects, prompts or artwork shared
        with a client may reach its provider. Private notes and original Unity
        JSON are stripped from copies.
      </p>
      {!session?.active ? (
        <button className="primary full" onClick={() => action("connect")}>
          Start local session
        </button>
      ) : (
        <>
          <div className="bar">
            <b>Connected · localhost</b>
            <button onClick={() => action("disconnect")}>Stop and clear</button>
          </div>
          {(["suggest", "request"] as const).map((k) => (
            <label key={k} className="toggle">
              <input
                type="checkbox"
                checked={session[k]}
                onChange={(ev) =>
                  action("permissions", {
                    request: session.request,
                    suggest: session.suggest,
                    [k]: ev.target.checked,
                  })
                }
              />
              {k === "suggest" ? "Allow suggestions" : "Allow export requests"}
            </label>
          ))}
          <button
            className="full"
            onClick={() => (revealed ? reveal(false) : action("config"))}
          >
            {revealed
              ? "Hide private configuration"
              : "Show private configuration"}
          </button>
          {revealed && (
            <>
              <p>
                Use the JSON or TOML block in your local MCP client. Keep the
                temporary key private. Stop the session to revoke access.
              </p>
              <textarea
                aria-label="Private connection settings"
                rows={9}
                readOnly
                value={config}
              />
            </>
          )}
          <button
            className="full"
            disabled={session.copies.length >= 16}
            onClick={() => action("share", { project: p })}
          >
            Share a copy · {session.copies.length}/16
          </button>
          {session.copies.map((c) => (
            <div className="version" key={c.id}>
              <span>
                #{c.id} · {c.name} · {c.size}px · {c.frames} frames
              </span>
              <button onClick={() => action("review", { id: c.id })}>
                Review
              </button>
            </div>
          ))}
          <div className="group">
            <h2>Export requests</h2>
            {session.tickets.length === 0 && (
              <p>No requests. Clients cannot choose file paths.</p>
            )}
            {session.tickets.map((t) => (
              <div key={t.ticket} className="chips">
                <b>
                  Copy #{t.id} → {t.target}
                </b>
                {t.status === "Pending" ? (
                  <>
                    <button
                      disabled={!session.request}
                      onClick={() => action("approve", t)}
                    >
                      Approve and choose folder
                    </button>
                    <button onClick={() => action("decline", t)}>
                      Decline
                    </button>
                  </>
                ) : (
                  t.status
                )}
              </div>
            ))}
          </div>
        </>
      )}
      {err && <p role="alert">{err}</p>}
    </>
  );
}
export function Comparison({
  p,
  other,
  report,
}: {
  p: Project;
  other: Project;
  report: Tools["report"];
}) {
  const a = useSheet(p, report),
    b = useSheet(other, report),
    [pos, move] = useState(50),
    [f, frame] = useState(0);
  return (
    <section className="desk">
      <div className="bar">
        <h2>Current</h2>
        <h2>Proposed</h2>
      </div>
      <div className="wipe">
        {[a, b].map(
          (q, j) =>
            q && (
              <div
                key={j}
                style={{
                  backgroundImage: "url(" + q.img.src + ")",
                  backgroundSize: "100% auto",
                  backgroundPosition:
                    "0 " +
                    (Math.min(f, q.p.frames - 1) * 100) /
                      Math.max(1, q.p.frames - 1) +
                    "%",
                  clipPath: j ? "inset(0 0 0 " + pos + "%)" : undefined,
                }}
              />
            ),
        )}
        <i style={{ left: pos + "%" }} />
      </div>
      <label>
        Comparison split
        <input
          type="range"
          value={pos}
          min={0}
          max={100}
          onChange={(ev) => move(+ev.target.value)}
        />
      </label>
      <label>
        Frame {f + 1}
        <input
          type="range"
          value={f}
          min={0}
          max={Math.max(p.frames, other.frames) - 1}
          onChange={(ev) => frame(+ev.target.value)}
        />
      </label>
    </section>
  );
}
export function VariantList({ p, preview, report }: Props) {
  const [choices, set] = useState<Project[]>([]);
  return (
    <>
      <button
        className="full"
        onClick={() =>
          api<Project[]>("variants", { project: p })
            .then(set)
            .catch((e) => report(String(e)))
        }
      >
        Compare variants
      </button>
      {choices.map((q) => (
        <Sample key={q.seed} p={q} preview={preview} report={report} />
      ))}
    </>
  );
}
function Sample({ p, preview, report }: Props) {
  const v = useSheet(p, report);
  return (
    <button className="example" onClick={() => preview(p)}>
      {v && (
        <span
          className="thumb"
          style={{
            width: 62,
            height: 45,
            backgroundImage: "url(" + v.img.src + ")",
            backgroundSize: "124px auto",
          }}
        />
      )}
      Seed {p.seed}
    </button>
  );
}
