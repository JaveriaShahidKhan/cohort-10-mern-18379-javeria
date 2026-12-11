// Phase 1 bootstrap only. Phase 2 adds the database connection, Pino logging
// and graceful shutdown.
require("dotenv").config();

const app = require("./app");

const port = Number(process.env.PORT) || 5000;

app.listen(port, () => {
  console.log(`[api] listening on :${port}`);
});
