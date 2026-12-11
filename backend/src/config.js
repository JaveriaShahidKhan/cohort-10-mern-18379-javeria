// Single place that reads and validates every environment variable the API needs.
// Anything missing or malformed stops the process before it starts listening.

const REQUIRED = ["DB_HOST", "DB_PORT", "DB_NAME", "DB_USER", "DB_PASSWORD"];

function parsePort(value, fallback, name) {
  const port = Number(value ?? fallback);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error(`[config] ${name} must be an integer between 1 and 65535 (got: ${value})`);
    process.exit(1);
  }
  return port;
}

function loadConfig() {
  const missing = REQUIRED.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    console.error(`[config] missing required environment variables: ${missing.join(", ")}`);
    process.exit(1);
  }

  return {
    nodeEnv: process.env.NODE_ENV ?? "development",
    port: parsePort(process.env.PORT, 5000, "PORT"),
    corsOrigin: process.env.CORS_ORIGIN ?? "*",
    db: {
      host: process.env.DB_HOST,
      port: parsePort(process.env.DB_PORT, 3306, "DB_PORT"),
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      // mysql2 3.26+ refuses caching_sha2_password key exchange over plain TCP
      // unless this is set. The compose network is private, so allow it by default.
      allowPublicKeyRetrieval: process.env.DB_PUBLIC_KEY_RETRIEVAL !== "false",
    },
  };
}

export const config = loadConfig();
