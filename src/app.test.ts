import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { PGlite } from "@electric-sql/pglite";
import { createApp } from "./app.ts";
import { SCHEMA, seedSeats, type Queryable } from "./db.ts";

async function withServer(fn: (base: string) => Promise<void>) {
  const db = new PGlite() as unknown as Queryable;
  await db.query(SCHEMA);
  await seedSeats(db, ["A1", "A2"]);
  const server = createApp(db).listen(0);
  const { port } = server.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    server.close();
  }
}

function hold(base: string, seat: string, userId: string) {
  return fetch(`${base}/seats/${seat}/hold`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ userId }),
  });
}

test("GET /seats lists every seat as available", () =>
  withServer(async (base) => {
    const seats = await (await fetch(`${base}/seats`)).json();
    assert.equal(seats.length, 2);
    assert.equal(seats[0].status, "available");
  }));

test("two simultaneous holds on one seat: one 200, one 409", () =>
  withServer(async (base) => {
    const [a, b] = await Promise.all([
      hold(base, "A1", "ibrahim"),
      hold(base, "A1", "omar"),
    ]);
    assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  }));

test("unknown seat is 404, missing userId is 400", () =>
  withServer(async (base) => {
    assert.equal((await hold(base, "Z9", "ibrahim")).status, 404);
    const bad = await fetch(`${base}/seats/A1/hold`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    assert.equal(bad.status, 400);
  }));
