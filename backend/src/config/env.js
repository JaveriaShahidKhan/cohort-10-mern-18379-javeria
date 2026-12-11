// The single module that reads and validates every environment variable the API
// uses. Anything missing or malformed stops the process before it listens.
require("dotenv").config({ quiet: true });

const REQUIRED = ["DB_HOST", "DB_PORT", "DB_NAME", "DB_USER", "DB_PASSWORD"];

function fail(message) {
  console.error(`[config] ${message}`);
  process.exit(1);
}

function readInt(name, fallback, { min = 1, max = 65535 } = {}) {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;

  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    fail(`${name} must be an integer between ${min} and ${max} (got: ${raw})`);
  }
  return value;
}

function readBool(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  return !["false", "0", "no"].includes(String(raw).toLowerCase());
}

function loadEnv() {
  const missing = REQUIRED.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    fail(`missing required environment variables: ${missing.join(", ")}`);
  }

  const nodeEnv = process.env.NODE_ENV || "development";
  const clientUrl = process.env.CLIENT_URL || "http://169.58.108.61:9200";

  // The UI is opened from another machine, so "localhost" would resolve on the
  // visitor's computer and CORS would reject the real origin.
  if (/localhost|127\.0\.0\.1/.test(clientUrl)) {
    const message =
      `CLIENT_URL "${clientUrl}" points at localhost. The browser loads the app ` +
      "from another machine, so this must be the host address (169.58.108.61).";
    if (nodeEnv === "production") fail(message);
    console.warn(`[config] ${message}`);
  }

  return {
    nodeEnv,
    isProduction: nodeEnv === "production",
    isTest: nodeEnv === "test",
    port: readInt("PORT", 5000),
    clientUrl,
    logLevel: process.env.LOG_LEVEL || (nodeEnv === "test" ? "silent" : "info"),
    dbSync: readBool("DB_SYNC", true),
    db: {
      host: process.env.DB_HOST,
      port: readInt("DB_PORT", 3306),
      name: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      allowPublicKeyRetrieval: readBool("DB_PUBLIC_KEY_RETRIEVAL", true),
    },
  };
}

module.exports = loadEnv();
