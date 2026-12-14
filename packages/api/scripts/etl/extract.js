/**
 * SQL Server extract.
 *
 * Reads every table listed in tables.js and writes one JSON Lines file per
 * table under scripts/etl/out/<Table>.jsonl.
 *
 * Timestamps are serialized as ISO-8601 instants interpreted with the same
 * UTC semantics the SQL Server driver applies (`useUTC: true`), which is the
 * exact instants the API returned before the migration.
 *
 * Usage: node scripts/etl/extract.js
 */
import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sql from "mssql";
import { tables } from "./tables.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(HERE, "out");

async function main() {
  const pool = await sql.connect({
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    options: {
      encrypt: String(process.env.DB_ENCRYPT).toLowerCase() === "true",
      trustServerCertificate:
        String(process.env.DB_TRUST_CERT).toLowerCase() === "true",
    },
  });

  await fs.mkdir(OUT_DIR, { recursive: true });

  try {
    for (const table of tables) {
      const columnList = table.columns.join(", ");
      const result = await pool
        .request()
        .query(`SELECT ${columnList} FROM ${table.name}`);
      const rows = result.recordset;

      const file = path.join(OUT_DIR, `${table.name}.jsonl`);
      const body = rows.map((row) => JSON.stringify(row)).join("\n");
      await fs.writeFile(file, body.length > 0 ? `${body}\n` : "", "utf8");
      console.log(`${table.name}: ${rows.length} rows`);
    }
  } finally {
    await pool.close();
  }
}

main().catch((error) => {
  console.error("Extract failed:", error.message);
  process.exitCode = 1;
});
