const env = require("./config/env");
const logger = require("./config/logger");
const { connectDatabase } = require("./config/db");
const { ensureSchema } = require("./config/schema");
// Requiring the model registry is what gives sequelize.sync() tables to create.
const { sequelize } = require("./models");
const app = require("./app");

async function start() {
  await connectDatabase();

  if (env.dbSync) {
    await sequelize.sync();
    await ensureSchema();
    logger.info("database schema synced");
  }

  const server = app.listen(env.port, () => {
    logger.info({ port: env.port, nodeEnv: env.nodeEnv }, "api listening");
  });

  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "shutting down");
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
