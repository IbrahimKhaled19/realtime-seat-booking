import { test, before } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { SCHEMA, seedSeats, listSeats, tryHoldInDb } from "./db.ts";

let db: PGlite;

before(async () => {
  db = new PGlite();
  await db.exec(SCHEMA);
  await seedSeats(db as any, ["A1", "A2"]);
});

test("seats are seeded as available, seeding twice is harmless", async () => {
  await seedSeats(db as any, ["A1", "A2"]);
  const seats = await listSeats(db as any);
  assert.equal(seats.length, 2);
  assert.ok(seats.every((s) => s.status === "available"));
});

test("atomic hold in Postgres: first wins, second gets null", async () => {
  const won = await tryHoldInDb(db as any, "A1", "ibrahim", 120_000);
  const lost = await tryHoldInDb(db as any, "A1", "omar", 120_000);
  assert.equal(won?.heldBy, "ibrahim");
  assert.equal(lost, null);
});

test("expired hold in Postgres frees the seat", async () => {
  await tryHoldInDb(db as any, "A2", "ibrahim", -1_000); // already expired
  const taken = await tryHoldInDb(db as any, "A2", "omar", 120_000);
  assert.equal(taken?.heldBy, "omar");
});

test("only the holder can confirm, and only before expiry", async () => {
  const { confirmInDb } = await import("./db.ts");
  assert.equal(await confirmInDb(db as any, "A1", "omar"), null);
  const booked = await confirmInDb(db as any, "A1", "ibrahim");
  assert.equal(booked?.status, "booked");
});

test("releaseExpired frees holds that ran out", async () => {
  const { releaseExpired } = await import("./db.ts");
  await db.query(
    "UPDATE seats SET status='held', held_by='x', hold_expires_at=now()-interval '1 second' WHERE id='A2'",
  );
  const freed = await releaseExpired(db as any);
  assert.equal(freed.length, 1);
  assert.equal(freed[0].status, "available");
});
