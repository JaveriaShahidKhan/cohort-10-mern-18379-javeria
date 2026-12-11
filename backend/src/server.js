import { config } from "./config.js";
import { pool, waitForDatabase } from "./db.js";
import { createApp } from "./app.js";
import { createTasksRepository } from "./repositories/tasks.js";

const app = createApp({
  repo: createTasksRepository(pool),
  checkDatabase: async () => {
    try {
      const connection = await pool.getConnection();
      await connection.ping();
      connection.release();
      return true;
    } catch {
      return false;
    }
  },
  corsOrigin: config.corsOrigin,
});

await waitForDatabase();

const server = app.listen(config.port, () => {
  console.log(`[api] listening on :${config.port} (${config.nodeEnv})`);
});

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[api] ${signal} received, closing server`);
  server.close(async () => {
    await pool.end().catch(() => {});
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
