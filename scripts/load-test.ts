// 100 people click the same seat at the same moment.
// Exactly one must win. Run: npm run load-test
import type { AddressInfo } from "node:net";
import { PGlite } from "@electric-sql/pglite";
import { createRealtimeServer } from "../src/realtime.ts";
import { SCHEMA, seedSeats, type Queryable } from "../src/db.ts";

const N = 100;
const db = new PGlite() as unknown as Queryable;
await db.query(SCHEMA);
await seedSeats(db, ["A1"]);

const { server, io } = createRealtimeServer(db);
await new Promise<void>((r) => server.listen(0, r));
const { port } = server.address() as AddressInfo;
const base = `http://127.0.0.1:${port}`;

const start = performance.now();
const results = await Promise.all(
  Array.from({ length: N }, (_, i) =>
    fetch(`${base}/seats/A1/hold`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userId: `user-${i}` }),
    }).then((r) => r.status),
  ),
);
const ms = Math.round(performance.now() - start);

const won = results.filter((s) => s === 200).length;
const lost = results.filter((s) => s === 409).length;
console.log(`${N} concurrent holds on seat A1 in ${ms}ms`);
console.log(`winners (200): ${won}   rejected (409): ${lost}`);
console.log(won === 1 ? "PASS: exactly one winner, no double booking" : "FAIL");

io.close();
server.close();
process.exit(won === 1 ? 0 : 1);
