import { test } from "node:test";
import assert from "node:assert/strict";
import { makeSeat, tryHold } from "./seats.ts";

test("two people, one seat: exactly one wins", () => {
  const seat = makeSeat("A12");
  const now = 1_000;

  const ibrahimWon = tryHold(seat, "ibrahim", now, 120_000);
  const omarWon = tryHold(seat, "omar", now, 120_000);

  assert.equal(ibrahimWon, true);
  assert.equal(omarWon, false);
  assert.equal(seat.heldBy, "ibrahim");
});

test("an expired hold frees the seat for someone else", () => {
  const seat = makeSeat("A12");
  tryHold(seat, "ibrahim", 1_000, 120_000);

  const later = 1_000 + 120_001;
  assert.equal(tryHold(seat, "omar", later, 120_000), true);
  assert.equal(seat.heldBy, "omar");
});
