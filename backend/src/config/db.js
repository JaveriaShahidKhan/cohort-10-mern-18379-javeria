// Sequelize connection. One place that owns the pool, the dialect options and the
// boot-time retry loop, so nothing else has to know how MySQL is reached.
const { Sequelize } = require("sequelize");
const env = require("./env");
const logger = require("./logger");

const sequelize = new Sequelize(env.db.name, env.db.user, env.db.password, {
  host: env.db.host,
  port: env.db.port,
  dialect: "mysql",
  logging: env.nodeEnv === "development" ? (sql) => logger.debug({ sql }, "sequelize") : false,
  dialectOptions: {
    // mysql2 refuses caching_sha2_password key exchange over a plain TCP link
    // unless this is set. The compose network is private, so it is allowed.
    allowPublicKeyRetrieval: env.db.allowPublicKeyRetrieval,
  },
  define: {
    underscored: true,
    timestamps: true,
  },
  pool: { max: 10, min: 0, acquire: 30000, idle: 10000 },
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// MySQL reports healthy before the app user can actually log in on a cold volume,
// so the API retries instead of crash-looping.
async function connectDatabase({ attempts = 30, delayMs = 2000 } = {}) {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      await sequelize.authenticate();
      logger.info(
        { host: env.db.host, port: env.db.port, database: env.db.name },
        "database connected",
      );
      return;
    } catch (error) {
      logger.warn(
        { attempt, attempts, code: error.code, message: error.message },
        "database connection failed",
      );
      if (attempt === attempts) throw error;
      await sleep(delayMs);
    }
  }
}

module.exports = { sequelize, connectDatabase };
