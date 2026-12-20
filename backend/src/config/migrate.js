// Versioned SQL migration runner. Files in backend/migrations are applied in
// filename order, and each applied filename is recorded in schema_migrations.
// A failed migration is not recorded, so the next boot can retry it; every
// migration is written to be idempotent (CREATE TABLE IF NOT EXISTS).
const fs = require("fs");
const path = require("path");
const { sequelize } = require("../models");

const MIGRATIONS_DIR = path.join(__dirname, "../../migrations");
const CREATE_MIGRATIONS_TABLE = `
  CREATE TABLE IF NOT EXISTS schema_migrations (
    name VARCHAR(255) NOT NULL,
    applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
`;

function splitSqlStatements(sql) {
  return String(sql)
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n")
    .split(";")
    .map((statement) => statement.trim())
    .filter(Boolean);
}

function loadMigrations(migrationsDir = MIGRATIONS_DIR) {
  return fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort()
    .map((file) => ({
      name: file,
      sql: fs.readFileSync(path.join(migrationsDir, file), "utf8"),
    }));
}

async function applyMigrations(db, migrations) {
  await db.query(CREATE_MIGRATIONS_TABLE);
  const [rows] = await db.query("SELECT name FROM schema_migrations");
  const applied = new Set(Array.isArray(rows) ? rows.map((row) => row.name) : []);
  const appliedNow = [];

  for (const migration of migrations) {
    if (applied.has(migration.name)) continue;

    for (const statement of splitSqlStatements(migration.sql)) {
      await db.query(statement);
    }
    await db.query("INSERT INTO schema_migrations (name) VALUES (?)", {
      replacements: [migration.name],
    });
    appliedNow.push(migration.name);
  }

  return appliedNow;
}

async function runMigrations({ db = sequelize, migrationsDir = MIGRATIONS_DIR } = {}) {
  return applyMigrations(db, loadMigrations(migrationsDir));
}

module.exports = { runMigrations, applyMigrations, loadMigrations, splitSqlStatements };
