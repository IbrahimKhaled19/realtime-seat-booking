import type { Seat } from "./seats.ts";

// Anything that can run a parameterized query: a pg Pool in production,
// PGlite (real Postgres compiled to WASM) in tests.
export interface Queryable {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>;
}

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS seats (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'available'
    CHECK (status IN ('available', 'held', 'booked')),
  held_by TEXT,
  hold_expires_at TIMESTAMPTZ
);`;

export async function seedSeats(db: Queryable, seatIds: string[]) {
  for (const id of seatIds) {
    await db.query(
      "INSERT INTO seats (id) VALUES ($1) ON CONFLICT (id) DO NOTHING",
      [id],
    );
  }
}

export async function listSeats(db: Queryable): Promise<Seat[]> {
  const { rows } = await db.query(
    "SELECT id, status, held_by, hold_expires_at FROM seats ORDER BY id",
  );
  return rows.map(toSeat);
}

// THE atomic step, now in the database where the data lives.
// Check and write are one UPDATE: the WHERE clause is the check.
// Two servers can run this at the same instant; Postgres serializes
// the row update, so exactly one of them gets a row back.
export async function tryHoldInDb(
  db: Queryable,
  seatId: string,
  userId: string,
  holdMs: number,
): Promise<Seat | null> {
  const { rows } = await db.query(
    `UPDATE seats
     SET status = 'held',
         held_by = $2,
         hold_expires_at = now() + ($3 || ' milliseconds')::interval
     WHERE id = $1
       AND (status = 'available'
            OR (status = 'held' AND hold_expires_at < now()))
     RETURNING id, status, held_by, hold_expires_at`,
    [seatId, userId, String(holdMs)],
  );
  return rows.length ? toSeat(rows[0]) : null;
}

function toSeat(row: any): Seat {
  return {
    id: row.id,
    status: row.status,
    heldBy: row.held_by,
    holdExpiresAt: row.hold_expires_at
      ? new Date(row.hold_expires_at).getTime()
      : null,
  };
}

// Confirm = payment done. Only the holder, only before the hold expires,
// in one atomic UPDATE again: no gap between checking and booking.
export async function confirmInDb(
  db: Queryable,
  seatId: string,
  userId: string,
): Promise<Seat | null> {
  const { rows } = await db.query(
    `UPDATE seats
     SET status = 'booked', hold_expires_at = NULL
     WHERE id = $1 AND status = 'held' AND held_by = $2
       AND hold_expires_at > now()
     RETURNING id, status, held_by, hold_expires_at`,
    [seatId, userId],
  );
  return rows.length ? toSeat(rows[0]) : null;
}

// Holds that ran out go back to available; returns them so the server
// can broadcast the change to every open seat map.
export async function releaseExpired(db: Queryable): Promise<Seat[]> {
  const { rows } = await db.query(
    `UPDATE seats
     SET status = 'available', held_by = NULL, hold_expires_at = NULL
     WHERE status = 'held' AND hold_expires_at < now()
     RETURNING id, status, held_by, hold_expires_at`,
  );
  return rows.map(toSeat);
}
