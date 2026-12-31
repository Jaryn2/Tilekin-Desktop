import React, { useEffect, useRef, useState } from "react";
import * as Y from "yjs";
import { type Context, Grid } from "./shared";
export function Room({ p, change, report }: Context) {
  const [key, edit] = useState(""),
    [state, status] = useState("Offline"),
    [count, peers] = useState(0),
    [grid, paint] = useState(p.cells),
    [active, set] = useState(false);
  const stop = useRef(() => {}),
    doc = useRef<Y.Doc | undefined>(undefined);
  useEffect(() => () => stop.current(), []);
  function join(host: boolean) {
    const id = host ? crypto.randomUUID().replaceAll("-", "") : key.trim();
    if (!/^[0-9a-f]{32}$/.test(id)) {
      report("Enter the 32 characters of the room key.");
      return;
    }
    edit(id);
    set(true);
    peers(0);
    const y = new Y.Doc();
    doc.current = y;
    const cells = y.getMap<boolean>("cells");
    let socket: WebSocket,
      closed = false,
      ready = false,
      attempts = 0,
      timer = 0;
    const refresh = () =>
      paint(
        Array.from(
          { length: p.cells.length },
          (_, i) => cells.get(String(i)) === true,
        ),
      );
    cells.observe(refresh);
    function sendDelta(data: Uint8Array) {
      let binary = "";
      for (let i = 0; i < data.length; i += 16384)
        binary += String.fromCharCode(...data.subarray(i, i + 16384));
      socket.send(JSON.stringify({ update: btoa(binary) }));
    }
    y.on("update", (update: Uint8Array, origin) => {
      if (origin !== "remote" && ready && socket.readyState === 1)
        sendDelta(update);
    });
    function connect() {
      status(attempts ? "Reconnecting…" : "Connecting…");
      socket = new WebSocket("ws://127.0.0.1:43721");
      socket.onopen = () =>
        socket.send(
          JSON.stringify({
            key: id,
            w: p.w,
            h: p.h,
            initial: host ? p.cells : undefined,
          }),
        );
      socket.onmessage = (e) => {
        if (closed) return;
        const m = JSON.parse(e.data);
        if (m.count !== undefined) peers(m.count);
        if (m.sync || m.update)
          Y.applyUpdate(
            y,
            Uint8Array.from(atob(m.sync || m.update), (v) => v.charCodeAt(0)),
            "remote",
          );
        if (m.sync) {
          // Recover edits that were in flight when the connection dropped.
          if (attempts && m.vector)
            sendDelta(
              Y.encodeStateAsUpdate(
                y,
                Uint8Array.from(atob(m.vector), (v) => v.charCodeAt(0)),
              ),
            );
          ready = true;
          host = false;
          attempts = 0;
          refresh();
          status("Connected");
        }
      };
      socket.onclose = (e) => {
        if (closed) return;
        ready = false;
        peers(0);
        if (e.code !== 1008 && attempts++ < 3) {
          status("Reconnecting…");
          timer = window.setTimeout(connect, 1200 * attempts);
        } else {
          status(e.reason || "Start the local relay, then reconnect.");
          set(false);
          y.destroy();
        }
      };
    }
    stop.current = () => {
      closed = true;
      clearTimeout(timer);
      socket.close();
      y.destroy();
    };
    connect();
  }
  return (
    <div className="duo">
      <section>
        <h2>Shared test map</h2>
        <p>
          Paint a cell to toggle land and water. Each participant chooses
          whether to keep a local copy. Only the shared grid travels to the
          relay.
        </p>
        <Grid
          label="Shared terrain"
          w={p.w}
          colors={grid.map((on) => (on ? 0x70c49c : 0x28476b))}
          select={
            state === "Connected"
              ? (i) => {
                  const m = doc.current!.getMap("cells");
                  m.set(String(i), !m.get(String(i)));
                }
              : undefined
          }
        />
        <p role="status">
          {state} · {count} connected · {p.w} × {p.h}
        </p>
        <button
          className="primary"
          onClick={() => {
            change({ cells: grid.slice() });
            report("Copied the shared map into this project.");
          }}
        >
          Apply local copy
        </button>
      </section>
      <section>
        <h2>Local session</h2>
        <p>
          Run <code>npm run relay</code> from the Desktop repository. To work
          across machines, forward port 43721 through a trusted tunnel.
        </p>
        <label>
          Private room key
          <input
            readOnly={active}
            value={key}
            placeholder="Paste a key to join"
            onChange={(e) => edit(e.target.value.trim())}
          />
        </label>
        {active ? (
          <div className="actions">
            <button
              onClick={() =>
                !navigator.clipboard
                  ? report("Select the key to copy it.")
                  : navigator.clipboard
                      .writeText(key)
                      .then(() => report("Room key copied."))
                      .catch(() => report("Select the key to copy it."))
              }
            >
              Copy room key
            </button>
            <button
              onClick={() => {
                stop.current();
                set(false);
                status("Offline");
                peers(0);
              }}
            >
              Leave room
            </button>
          </div>
        ) : (
          <div className="actions">
            <button onClick={() => join(true)}>Create room</button>
            <button onClick={() => join(false)}>Join room</button>
          </div>
        )}
        <p>
          Anyone with the key and relay access can edit. Leaving this tool
          disconnects you. Rooms expire one minute after everyone leaves.
        </p>
      </section>
    </div>
  );
}
