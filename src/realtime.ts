import { createServer } from "node:http";
import { Server } from "socket.io";
import { createApp } from "./app.ts";
import type { Queryable } from "./db.ts";

// One HTTP server carrying both: Express routes and the Socket.io channel.
// When a hold succeeds, the API calls back here and we broadcast
// "seat:updated" to EVERY connected seat map, not just the winner.
export function createRealtimeServer(db: Queryable) {
  let io: Server;
  const app = createApp(db, (seat) => io.emit("seat:updated", seat));
  const server = createServer(app);
  io = new Server(server, { cors: { origin: "*" } });
  return { server, io };
}
