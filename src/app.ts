import express from "express";
import {
  confirmInDb,
  listSeats,
  tryHoldInDb,
  type Queryable,
} from "./db.ts";
import type { Seat } from "./seats.ts";

const HOLD_MS = 2 * 60 * 1000; // 2 minutes to finish paying

export function createApp(db: Queryable, onSeatUpdated?: (seat: Seat) => void) {
  const app = express();
  app.use(express.json());

  app.get("/seats", async (_req, res) => {
    res.json(await listSeats(db));
  });

  app.post("/seats/:id/hold", async (req, res) => {
    const userId = req.body?.userId;
    if (typeof userId !== "string" || !userId) {
      return res.status(400).json({ error: "userId is required" });
    }

    // await is safe HERE: the check-and-write gap no longer exists,
    // because both happen inside one atomic UPDATE in Postgres.
    const seat = await tryHoldInDb(db, req.params.id, userId, HOLD_MS);
    if (seat) {
      onSeatUpdated?.(seat); // tell every open seat map, live
      return res.json(seat);
    }

    // Zero rows back: either the seat does not exist (404)
    // or someone else already holds it (409).
    const { rows } = await db.query("SELECT id FROM seats WHERE id = $1", [
      req.params.id,
    ]);
    return rows.length
      ? res.status(409).json({ error: "seat already taken" })
      : res.status(404).json({ error: "seat not found" });
  });

  app.post("/seats/:id/confirm", async (req, res) => {
    const userId = req.body?.userId;
    if (typeof userId !== "string" || !userId) {
      return res.status(400).json({ error: "userId is required" });
    }
    const seat = await confirmInDb(db, req.params.id, userId);
    if (!seat) {
      return res
        .status(409)
        .json({ error: "hold expired or not yours" });
    }
    onSeatUpdated?.(seat);
    return res.json(seat);
  });

  return app;
}
