/**
 * PostgreSQL load.
 *
 * Truncates every target table and replays the JSONL extract in foreign-key
 * order, inside a single transaction. A constraint violation aborts the whole
 * load — no partial state survives.
 *
 * Identity columns are resequenced after loading explicit ids.
 *
 * Usage: node scripts/etl/load.js
 */
import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { tables, identityTables } from "./tables.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(HERE, "out");
const CHUNK_SIZE = 500;

const JSONB_COLUMNS = new Set(["ReaderProfiles.profile_data"]);

async function readTable(tableName) {
  const file = path.join(OUT_DIR, `${tableName}.jsonl`);
  let content;
  try {
    content = await fs.readFile(file, "utf8");
  } catch {
    return [];
  }
  return content
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line));
}

async function insertChunk(client, tableName, columns, rows) {
  const values = [];
  const tuples = [];

  for (const row of rows) {
    const placeholders = columns.map((column) => {
      values.push(row[column] === undefined ? null : row[column]);
      const position = values.length;
      return JSONB_COLUMNS.has(`${tableName}.${column}`)
        ? `$${position}::jsonb`
        : `$${position}`;
    });
    tuples.push(`(${placeholders.join(", ")})`);
  }

  const query = `INSERT INTO ${tableName} (${columns.join(", ")}) VALUES ${tuples.join(", ")}`;
  await client.query(query, values);
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required to load data");
  }

  const client = new pg.Client({ connectionString });
  await client.connect();

  try {
    await client.query("BEGIN");

    const truncateList = tables.map((table) => table.name).join(", ");
    await client.query(`TRUNCATE ${truncateList} RESTART IDENTITY CASCADE`);

    for (const table of tables) {
      const rows = await readTable(table.name);
      for (let start = 0; start < rows.length; start += CHUNK_SIZE) {
        const chunk = rows.slice(start, start + CHUNK_SIZE);
        await insertChunk(client, table.name, table.columns, chunk);
      }
      console.log(`${table.name}: loaded ${rows.length} rows`);
    }

    for (const table of identityTables) {
      await client.query(
        `SELECT setval(pg_get_serial_sequence('${table.toLowerCase()}', 'id'), COALESCE((SELECT MAX(id) FROM ${table}), 1))`,
      );
    }

    await client.query("COMMIT");
    console.log("Load committed");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error("Load failed:", error.message);
  process.exitCode = 1;
});
