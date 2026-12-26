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

const PRICE = 120; // EGP per ticket

export default function App() {
  const [seats, setSeats] = useState<Seat[]>([]);
  const [message, setMessage] = useState("");
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const socket = io();
    // Snapshot first, then live events. Refetching on every (re)connect
    // guarantees the map is never stale after a disconnect.
    const refresh = () =>
      fetch("/seats")
        .then((r) => r.json())
        .then(setSeats);
    socket.on("connect", () => {
      setConnected(true);
      refresh();
    });
    socket.on("disconnect", () => setConnected(false));
    refresh();
    socket.on("seat:updated", (updated: Seat) =>
      setSeats((prev) => prev.map((s) => (s.id === updated.id ? updated : s))),
    );
    return () => {
      socket.close();
    };
  }, []);

  async function hold(seat: Seat) {
    const res = await fetch(`/seats/${seat.id}/hold`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    setMessage(
      res.ok
        ? `Seat ${seat.id} is held for you — confirm within 2 minutes.`
        : `Too late — ${seat.id} was just taken.`,
    );
  }

  async function confirm(seat: Seat) {
    const res = await fetch(`/seats/${seat.id}/confirm`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    setMessage(
      res.ok ? `Booked! Enjoy the film from ${seat.id}.` : "Hold expired — pick again.",
    );
  }

  const mine = seats.filter((s) => s.heldBy === userId);
  const held = mine.filter((s) => s.status === "held");
  const rows = [...new Set(seats.map((s) => s.id[0]))];

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <div style={styles.logo}>🎬 Nile Cinema</div>
        <div style={styles.live}>
          <span
            style={{
              ...styles.dot,
              background: connected ? "#22c55e" : "#ef4444",
            }}
          />
          {connected ? "Live seat map" : "Reconnecting…"}
        </div>
      </header>

      <section style={styles.movie}>
        <div style={styles.poster}>🌙</div>
        <div>
          <h1 style={styles.title}>A Night in Cairo</h1>
          <p style={styles.meta}>Drama · 2h 05m · Arabic subtitles</p>
          <p style={styles.meta}>Today 9:00 PM · Hall 3 · {PRICE} EGP / ticket</p>
        </div>
      </section>

      <div style={styles.screen}>SCREEN</div>

      <section style={styles.hall}>
        {rows.map((row) => (
          <div key={row} style={styles.row}>
            <span style={styles.rowLabel}>{row}</span>
            {seats
              .filter((s) => s.id[0] === row)
              .map((seat) => {
                const isMine = seat.heldBy === userId;
                const taken = seat.status !== "available" && !isMine;
                return (
                  <button
                    key={seat.id}
                    disabled={taken}
                    onClick={() => hold(seat)}
                    title={seat.id}
                    style={{
                      ...styles.seat,
                      background:
                        seat.status === "booked" && isMine
                          ? "#15803d"
                          : isMine
                            ? "#22c55e"
                            : taken
                              ? "#374151"
                              : "#1f2937",
                      color: taken ? "#6b7280" : "#f9fafb",
                      borderColor: isMine ? "#22c55e" : "#4b5563",
                      cursor: taken ? "not-allowed" : "pointer",
                    }}
                  >
                    {seat.id.slice(1)}
                  </button>
                );
              })}
            <span style={styles.rowLabel}>{row}</span>
          </div>
        ))}
      </section>

      <div style={styles.legend}>
        <span>⬜ Available</span>
        <span>🟩 Your hold</span>
        <span>⬛ Taken</span>
      </div>

      {held.length > 0 && (
        <section style={styles.summary}>
          <div>
            {held.map((s) => s.id).join(", ")} · {held.length} × {PRICE} ={" "}
            <strong>{held.length * PRICE} EGP</strong>
          </div>
          {held.map((s) => (
            <button key={s.id} style={styles.confirm} onClick={() => confirm(s)}>
              Confirm {s.id}
            </button>
          ))}
        </section>
      )}

      <p style={styles.message}>{message}</p>
      <p style={styles.foot}>
        You are {userId}. Open this page in a second window — seats change
        live in both.
      </p>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    fontFamily: "system-ui, sans-serif",
    background: "#0b0f19",
    color: "#f9fafb",
    minHeight: "100vh",
    margin: 0,
    padding: "20px 16px 40px",
    boxSizing: "border-box",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    maxWidth: 720,
    margin: "0 auto 20px",
  },
  logo: { fontSize: 22, fontWeight: 800 },
  live: { display: "flex", gap: 8, alignItems: "center", color: "#9ca3af", fontSize: 14 },
  dot: { width: 10, height: 10, borderRadius: "50%", display: "inline-block" },
  movie: {
    display: "flex",
    gap: 16,
    alignItems: "center",
    maxWidth: 720,
    margin: "0 auto 24px",
    background: "#111827",
    borderRadius: 16,
    padding: 16,
  },
  poster: {
    fontSize: 44,
    background: "linear-gradient(160deg,#1e3a8a,#7c3aed)",
    borderRadius: 12,
    width: 76,
    height: 100,
    display: "grid",
    placeItems: "center",
  },
  title: { margin: "0 0 6px", fontSize: 26 },
  meta: { margin: "2px 0", color: "#9ca3af" },
  screen: {
    maxWidth: 560,
    margin: "0 auto 26px",
    textAlign: "center",
    letterSpacing: 6,
    fontSize: 12,
    color: "#93c5fd",
    padding: "10px 0 14px",
    borderTop: "4px solid #3b82f6",
    borderRadius: "50% 50% 0 0 / 100% 100% 0 0",
    background: "linear-gradient(180deg, rgba(59,130,246,.25), transparent)",
  },
  hall: { display: "grid", gap: 10, justifyContent: "center" },
  row: { display: "flex", gap: 8, alignItems: "center" },
  rowLabel: { width: 18, textAlign: "center", color: "#6b7280", fontWeight: 700 },
  seat: {
    width: 44,
    height: 40,
    borderRadius: "10px 10px 4px 4px",
    border: "2px solid",
    fontWeight: 700,
    fontSize: 14,
  },
  legend: {
    display: "flex",
    gap: 20,
    justifyContent: "center",
    margin: "22px 0",
    color: "#9ca3af",
    fontSize: 14,
  },
  summary: {
    maxWidth: 720,
    margin: "0 auto",
    background: "#111827",
    borderRadius: 14,
    padding: 16,
    display: "flex",
    gap: 12,
    alignItems: "center",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  confirm: {
    background: "#22c55e",
    color: "white",
    border: "none",
    borderRadius: 10,
    padding: "10px 16px",
    fontWeight: 800,
    cursor: "pointer",
  },
  message: { textAlign: "center", minHeight: 24, color: "#fbbf24" },
  foot: { textAlign: "center", color: "#6b7280", fontSize: 13 },
};
