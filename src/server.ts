import { Pool } from "pg";
import { PGlite } from "@electric-sql/pglite";
import { createRealtimeServer } from "./realtime.ts";
import { SCHEMA, seedSeats, type Queryable } from "./db.ts";

// Hall 3: rows A-E, 8 seats each.
const seatIds = ["A", "B", "C", "D", "E"].flatMap((row) =>
  Array.from({ length: 8 }, (_, i) => `${row}${i + 1}`),
);
const port = Number(process.env.PORT ?? 3000);

// Real Postgres when DATABASE_URL is set; embedded PGlite for local demos.
const db: Queryable = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL })
  : (new PGlite() as unknown as Queryable);

await db.query(SCHEMA);
await seedSeats(db, seatIds);

createRealtimeServer(db).server.listen(port, () => {
  console.log(`seat booking API on http://localhost:${port}`);
});
