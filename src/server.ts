import { createApp } from "./app.ts";

const seatIds = ["A1", "A2", "A3", "A4", "A5", "B1", "B2", "B3", "B4", "B5"];
const port = Number(process.env.PORT ?? 3000);

createApp(seatIds).listen(port, () => {
  console.log(`seat booking API on http://localhost:${port}`);
});
