import express from "express";
import { makeSeat, tryHold, type Seat } from "./seats.ts";

const HOLD_MS = 2 * 60 * 1000; // 2 minutes to finish paying

export function createApp(seatIds: string[]) {
  const seats = new Map<string, Seat>(
    seatIds.map((id) => [id, makeSeat(id)]),
  );

  const app = express();
  app.use(express.json());

  app.get("/seats", (_req, res) => {
    res.json([...seats.values()]);
  });

  app.post("/seats/:id/hold", (req, res) => {
    const seat = seats.get(req.params.id);
    if (!seat) return res.status(404).json({ error: "seat not found" });

    const userId = req.body?.userId;
    if (typeof userId !== "string" || !userId) {
      return res.status(400).json({ error: "userId is required" });
    }

    const won = tryHold(seat, userId, Date.now(), HOLD_MS);
    if (!won) return res.status(409).json({ error: "seat already taken" });

    return res.json(seat);
  });

  return app;
}
