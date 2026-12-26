import { useEffect, useState } from "react";
import { io } from "socket.io-client";

interface Seat {
  id: string;
  status: "available" | "held" | "booked";
  heldBy: string | null;
  holdExpiresAt: number | null;
}

// Each tab is a different "person" so the two-window demo works.
const userId =
  sessionStorage.getItem("userId") ??
  `user-${Math.random().toString(36).slice(2, 7)}`;
sessionStorage.setItem("userId", userId);

export default function App() {
  const [seats, setSeats] = useState<Seat[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const socket = io();

    // Snapshot first, then live events. Refetching on every (re)connect
    // is what guarantees the map is never stale after a disconnect:
    // events missed while offline are covered by the fresh snapshot.
    const refresh = () =>
      fetch("/seats")
        .then((r) => r.json())
        .then(setSeats);
    socket.on("connect", refresh);
    refresh();

    socket.on("seat:updated", (updated: Seat) =>
      setSeats((prev) =>
        prev.map((s) => (s.id === updated.id ? updated : s)),
      ),
    );
    return () => {
      socket.close();
    };
  }, []);

  async function confirm(seat: Seat) {
    const res = await fetch(`/seats/${seat.id}/confirm`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    setMessage(
      res.ok ? `Booked! Seat ${seat.id} is yours.` : "Hold expired — pick again.",
    );
  }

  async function hold(seat: Seat) {
    const res = await fetch(`/seats/${seat.id}/hold`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    setMessage(
      res.ok
        ? `Seat ${seat.id} is yours for 2 minutes.`
        : `Too late — ${seat.id} was just taken.`,
    );
  }

  return (
    <main style={{ fontFamily: "system-ui", textAlign: "center", padding: 24 }}>
      <h1>Pick your seat</h1>
      <p>You are {userId}. Open this page in a second window and watch.</p>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(5, 64px)",
          gap: 10,
          justifyContent: "center",
        }}
      >
        {seats.map((seat) => {
          const mine = seat.heldBy === userId;
          const taken = seat.status !== "available" && !mine;
          return (
            <button
              key={seat.id}
              disabled={taken}
              onClick={() => hold(seat)}
              style={{
                height: 56,
                borderRadius: 10,
                border: "none",
                fontWeight: 700,
                cursor: taken ? "not-allowed" : "pointer",
                background:
                  seat.status === "booked" && mine
                    ? "#15803d"
                    : mine
                      ? "#22c55e"
                      : taken
                        ? "#d1d5db"
                        : "#3b82f6",
                color: taken ? "#6b7280" : "white",
              }}
            >
              {seat.id}
            </button>
          );
        })}
      </div>
      <p>{message}</p>
      {seats
        .filter((s) => s.status === "held" && s.heldBy === userId)
        .map((s) => (
          <button key={s.id} onClick={() => confirm(s)}>
            Confirm booking for {s.id}
          </button>
        ))}
    </main>
  );
}
