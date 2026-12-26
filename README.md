# Realtime Seat Booking

Two people click the same cinema seat at the same moment. Exactly one of them gets it — never both, never a double booking.

**Proof:** 100 concurrent hold requests on the same seat finish in under a second with exactly **1 winner (200)** and **99 rejected (409)** — run it yourself with `npm run load-test`. 11 automated tests cover the race, hold expiry, confirm ownership, and live broadcasts.

## The core idea

Check-and-book is one atomic step, not two. The seat is held only if it is still available (or its previous hold expired), so the first request wins and the second is rejected immediately. A temporary hold with an expiry covers the payment window: abandon the page and the seat frees itself.

This mirrors the database update the server will run:

```sql
UPDATE seats
SET status = 'held', held_by = $user, hold_expires_at = $until
WHERE id = $id
  AND (status = 'available'
       OR (status = 'held' AND hold_expires_at < now()));
-- rowcount 1 = you won the seat, rowcount 0 = someone beat you
```

## Status

- [x] Core hold logic with race tests (`src/seats.ts`)
- [x] HTTP API (Node.js + Express + TypeScript)
- [x] PostgreSQL with atomic conditional updates
- [x] Realtime seat map over WebSockets (Socket.io)
- [x] React seat picker, two-window live demo
- [x] Load test: 100 concurrent holds on one seat, exactly one winner

## Run the tests

```bash
npm test
npm start   # API on http://localhost:3000
cd client && npm install && npm run dev   # seat map UI, open it in two windows
```
