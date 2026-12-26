import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { io as connect } from "socket.io-client";
import { PGlite } from "@electric-sql/pglite";
import { createRealtimeServer } from "./realtime.ts";
import { SCHEMA, seedSeats, type Queryable } from "./db.ts";
import type { Seat } from "./seats.ts";

test("a hold broadcasts seat:updated to every connected viewer", async () => {
  const db = new PGlite() as unknown as Queryable;
  await db.query(SCHEMA);
  await seedSeats(db, ["A1"]);
  const { server, io } = createRealtimeServer(db);
  await new Promise<void>((r) => server.listen(0, r));
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;

  // Two bystanders who never click anything.
  const viewers = [connect(base), connect(base)];
  try {
    await Promise.all(
      viewers.map((v) => new Promise<void>((r) => v.on("connect", () => r()))),
    );
    const heard = viewers.map(
      (v) => new Promise<Seat>((r) => v.once("seat:updated", r)),
    );

    await fetch(`${base}/seats/A1/hold`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userId: "ibrahim" }),
    });

    for (const seat of await Promise.all(heard)) {
      assert.equal(seat.id, "A1");
      assert.equal(seat.status, "held");
      assert.equal(seat.heldBy, "ibrahim");
    }
  } finally {
    viewers.forEach((v) => v.close());
    io.close();
    server.close();
  }
});
