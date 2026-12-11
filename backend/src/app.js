// Phase 1 bootstrap only: enough for `npm run dev` to start cleanly.
// Phase 2 replaces this with the layered app (logger, database, error handling).
const express = require("express");

const app = express();

app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ success: true, message: "OK" });
});

module.exports = app;
