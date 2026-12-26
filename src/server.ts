import { Pool } from "pg";
import { PGlite } from "@electric-sql/pglite";
import { createRealtimeServer } from "./realtime.ts";
import { SCHEMA, seedSeats, type Queryable } from "./db.ts";

const seatIds = ["A1", "A2", "A3", "A4", "A5", "B1", "B2", "B3", "B4", "B5"];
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
