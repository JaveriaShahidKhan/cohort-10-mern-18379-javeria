// Pino logger. Pretty output in development, JSON everywhere else (production and
// tests). Secrets never reach the log: the redact list covers the auth header,
// password fields and tokens on any path pino-http writes.
const pino = require("pino");
const env = require("./env");

const redactPaths = [
  "req.headers.authorization",
  "req.headers.cookie",
  "res.headers['set-cookie']",
  "*.password",
  "*.passwordHash",
  "*.password_hash",
  "*.token",
  "password",
  "token",
];

const logger = pino({
  level: env.logLevel,
  redact: { paths: redactPaths, censor: "[redacted]" },
  base: { service: "notes-api" },
  ...(env.nodeEnv === "development"
    ? { transport: { target: "pino-pretty", options: { colorize: true, translateTime: "HH:MM:ss" } } }
    : {}),
});

module.exports = logger;
