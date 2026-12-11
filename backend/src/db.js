import mysql from "mysql2/promise";
import { config } from "./config.js";

export const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  database: config.db.database,
  user: config.db.user,
  password: config.db.password,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  allowPublicKeyRetrieval: config.db.allowPublicKeyRetrieval,
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// MySQL reports healthy before it accepts app-user logins on a cold volume,
// so the API retries instead of crash-looping.
export async function waitForDatabase({ attempts = 30, delayMs = 2000 } = {}) {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const connection = await pool.getConnection();
      await connection.ping();
      connection.release();
      console.log(
        `[db] connected to ${config.db.host}:${config.db.port}/${config.db.database}`,
      );
      return;
    } catch (error) {
      console.warn(
        `[db] attempt ${attempt}/${attempts} failed: ${error.code ?? error.message}`,
      );
      if (attempt === attempts) throw error;
      await sleep(delayMs);
    }
  }
}

export async function pingDatabase() {
  try {
    const connection = await pool.getConnection();
    await connection.ping();
    connection.release();
    return true;
  } catch {
    return false;
  }
}
