const env = require("./config/env");
const logger = require("./config/logger");
const { connectDatabase } = require("./config/db");
const { runMigrations } = require("./config/migrate");
const { ensureSchema } = require("./config/schema");
// Requiring the model registry gives the migration runner and repositories the
// shared model definitions.
const { sequelize } = require("./models");
const app = require("./app");
const { startReminderScheduler, stopReminderScheduler } = require("./services/reminderScheduler.service");

async function start() {
  await connectDatabase();

  if (env.dbSync) {
    // Versioned SQL migrations own all schema changes; ensureSchema remains a
    // legacy guard for databases created before the notes.pinned/category
    // columns existed.
    const applied = await runMigrations();
    await ensureSchema();
    logger.info({ applied }, "database migrations complete");
  }

  const server = app.listen(env.port, () => {
    logger.info({ port: env.port, nodeEnv: env.nodeEnv }, "api listening");
  });

  // In-app reminder delivery runs in-process on a timer; it is separate from
  // HTTP requests and safe to start after migrations have completed.
  startReminderScheduler();

  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "shutting down");
    stopReminderScheduler();
    server.close(async () => {
      await sequelize.close().catch(() => {});
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

process.on("unhandledRejection", (reason) => {
  logger.fatal({ err: reason }, "unhandled rejection - exiting");
  process.exit(1);
});

process.on("uncaughtException", (error) => {
  logger.fatal({ err: error }, "uncaught exception - exiting");
  process.exit(1);
});

start().catch((error) => {
  logger.fatal({ err: error }, "failed to start the api");
  process.exit(1);
});
