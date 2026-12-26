export type SeatStatus = "available" | "held" | "booked";

export interface Seat {
  id: string;
  status: SeatStatus;
  heldBy: string | null;
  holdExpiresAt: number | null;
}

export function makeSeat(id: string): Seat {
  return { id, status: "available", heldBy: null, holdExpiresAt: null };
}

// The atomic step: check + write in ONE indivisible operation.
// This mirrors the SQL we will use later:
//   UPDATE seats SET status='held', held_by=$user, hold_expires_at=$until
//   WHERE id=$id AND (status='available'
//                      OR (status='held' AND hold_expires_at < now()))
// rowcount = 1 -> you won the seat. rowcount = 0 -> someone beat you.
export function tryHold(
  seat: Seat,
  userId: string,
  now: number,
  holdMs: number,
): boolean {
  const free =
    seat.status === "available" ||
    (seat.status === "held" &&
      seat.holdExpiresAt !== null &&
      seat.holdExpiresAt < now);

  if (!free) return false;

  seat.status = "held";
  seat.heldBy = userId;
  seat.holdExpiresAt = now + holdMs;
  return true;
}
