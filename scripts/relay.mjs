// Opt-in, in-memory room service. Bind only to loopback. The room key is a
// bearer secret. No project files, paths or arbitrary RPC are accepted.
import { WebSocketServer } from "ws";
import * as Y from "yjs";
const rooms = new Map();
const wss = new WebSocketServer({
  host: "127.0.0.1",
  port: 43721,
  maxPayload: 256 * 1024,
  perMessageDeflate: false,
});
const send = (socket, msg) => {
  if (socket.readyState === 1) socket.send(JSON.stringify(msg));
};
const validOrigin =
  /^(?:tauri:\/\/localhost|https?:\/\/(?:tauri\.localhost|127\.0\.0\.1|localhost)(?::\d+)?)$/;
wss.on("listening", () =>
  console.log("Tilekin relay ready on 127.0.0.1:43721"),
);
wss.on("connection", (ws, req) => {
  if (!validOrigin.test(req.headers.origin || ""))
    return ws.close(1008, "Use a local editor");
  let room,
    key,
    seen = 0;
  const timer = setInterval(() => {
    seen = 0;
    if (!room) ws.close(1008, "Join timeout");
  }, 10000);
  const presence = () => {
    for (const s of room.peers) send(s, { count: room.peers.size });
  };
  ws.on("message", (raw) => {
    try {
      if (++seen > 500) throw Error("Too many edits");
      const m = JSON.parse(raw.toString());
      if (!room) {
        if (
          !/^[a-f0-9]{32}$/.test(m.key) ||
          !Number.isInteger(m.w) ||
          !Number.isInteger(m.h) ||
          m.w < 1 ||
          m.h < 1 ||
          m.w > 128 ||
          m.h > 128
        )
          throw Error("Invalid room or dimensions");
        key = m.key;
        if (!rooms.has(key)) {
          if (
            !Array.isArray(m.initial) ||
            m.initial.length !== m.w * m.h ||
            !m.initial.every((x) => typeof x === "boolean")
          )
            throw Error(
              "Room is unavailable. Verify the key or start a new room.",
            );
          if (rooms.size >= 32) throw Error("Relay is full");
          const doc = new Y.Doc(),
            grid = doc.getMap("cells");
          doc.transact(() =>
            m.initial.forEach((v, i) => {
              if (v) grid.set(String(i), true);
            }),
          );
          rooms.set(key, { doc, w: m.w, h: m.h, peers: new Set(), edits: 0 });
        }
        const r = rooms.get(key);
        if (r.w !== m.w || r.h !== m.h)
          throw Error(
            "Resize your test map to " + r.w + " × " + r.h + " before joining.",
          );
        if (r.peers.size >= 8)
          throw Error("This room already has eight editors.");
        room = r;
        room.peers.add(ws);
        send(ws, {
          vector: Buffer.from(Y.encodeStateVector(room.doc)).toString("base64"),
          sync: Buffer.from(Y.encodeStateAsUpdate(room.doc)).toString("base64"),
        });
        presence();
        return;
      }
      if (typeof m.update !== "string" || m.update.length > 180000)
        throw Error("Invalid update");
      if (room.edits >= 50000)
        throw Error("Apply the map and start a fresh room.");
      const data = Buffer.from(m.update, "base64");
      Y.applyUpdate(room.doc, data);
      room.edits++;
      for (const s of room.peers) if (s !== ws) send(s, { update: m.update });
    } catch (e) {
      ws.close(1008, e.message.slice(0, 90));
    }
  });
  ws.on("close", () => {
    clearInterval(timer);
    if (!room) return;
    room.peers.delete(ws);
    presence();
    if (!room.peers.size)
      setTimeout(() => {
        if (!room.peers.size && rooms.get(key) === room) {
          room.doc.destroy();
          rooms.delete(key);
        }
      }, 60000).unref();
  });
  ws.on("error", () => ws.terminate());
});
