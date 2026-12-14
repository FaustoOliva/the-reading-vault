/**
 * ETL verification.
 *
 * Compares SQL Server (source) and PostgreSQL (target):
 * - row count per table
 * - SUM of every numeric column
 * - MIN/MAX of every timestamp column (no timezone shift)
 * - orphan checks across foreign keys
 * - business invariants
 *
 * Exits non-zero on the first mismatch block.
 *
 * Usage: node scripts/etl/verify.js
 */
import "dotenv/config";
import mssql from "mssql";
import pg from "pg";
import { tables, numericColumns, timestampColumns } from "./tables.js";

function eq(a, b) {
  if (a === null || a === undefined) return b === null || b === undefined;
  if (b === null || b === undefined) return false;
  if (typeof a === "number" || typeof b === "number") {
    return Math.abs(Number(a) - Number(b)) < 1e-6;
  }
  if (a instanceof Date || b instanceof Date) {
    return new Date(a).getTime() === new Date(b).getTime();
  }
  return String(a) === String(b);
}

async function main() {
  const pool = await mssql.connect({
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

  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  const failures = [];
  const check = (label, source, target) => {
    if (!eq(source, target)) {
      failures.push(`${label}: source=${source} target=${target}`);
    }
  };

  try {
    // Row counts
    for (const table of tables) {
      const sourceCount = (
        await pool.request().query(`SELECT COUNT(*) AS c FROM ${table.name}`)
      ).recordset[0].c;
      const targetCount = Number(
        (await client.query(`SELECT COUNT(*) AS c FROM ${table.name}`)).rows[0]
          .c,
      );
      check(`count ${table.name}`, sourceCount, targetCount);
    }

    // Numeric sums
    for (const [table, columns] of Object.entries(numericColumns)) {
      for (const column of columns) {
        const source = (
          await pool
            .request()
            .query(`SELECT SUM(CAST(${column} AS FLOAT)) AS s FROM ${table}`)
        ).recordset[0].s;
        const target = (
          await client.query(
            `SELECT SUM(CAST(${column} AS DOUBLE PRECISION)) AS s FROM ${table}`,
          )
        ).rows[0].s;
        check(
          `sum ${table}.${column}`,
          source ?? null,
          target === null ? null : Number(target),
        );
      }
    }

    // Timestamp min/max
    for (const [table, columns] of Object.entries(timestampColumns)) {
      for (const column of columns) {
        const source = (
          await pool
            .request()
            .query(
              `SELECT MIN(${column}) AS mn, MAX(${column}) AS mx FROM ${table}`,
            )
        ).recordset[0];
        const target = (
          await client.query(
            `SELECT MIN(${column}) AS mn, MAX(${column}) AS mx FROM ${table}`,
          )
        ).rows[0];
        check(`min ${table}.${column}`, source.mn, target.mn);
        check(`max ${table}.${column}`, source.mx, target.mx);
      }
    }

    // Orphans (target must have zero)
    const orphanChecks = [
      [
        "BookGenres -> Books",
        "SELECT COUNT(*) AS c FROM BookGenres bg LEFT JOIN Books b ON b.id = bg.book_id WHERE b.id IS NULL",
      ],
      [
        "BookGenres -> Genres",
        "SELECT COUNT(*) AS c FROM BookGenres bg LEFT JOIN Genres g ON g.id = bg.genre_id WHERE g.id IS NULL",
      ],
      [
        "ReadingSessions -> Books",
        "SELECT COUNT(*) AS c FROM ReadingSessions rs LEFT JOIN Books b ON b.id = rs.book_id WHERE b.id IS NULL",
      ],
      [
        "BookStatusHistory -> Books",
        "SELECT COUNT(*) AS c FROM BookStatusHistory h LEFT JOIN Books b ON b.id = h.book_id WHERE b.id IS NULL",
      ],
      [
        "BookStatusHistory -> BookStatuses(old)",
        "SELECT COUNT(*) AS c FROM BookStatusHistory h LEFT JOIN BookStatuses bs ON bs.id = h.old_status_id WHERE h.old_status_id IS NOT NULL AND bs.id IS NULL",
      ],
      [
        "BookStatusHistory -> BookStatuses(new)",
        "SELECT COUNT(*) AS c FROM BookStatusHistory h LEFT JOIN BookStatuses bs ON bs.id = h.new_status_id WHERE bs.id IS NULL",
      ],
      [
        "Books -> Authors",
        "SELECT COUNT(*) AS c FROM Books b LEFT JOIN Authors a ON a.id = b.author_id WHERE a.id IS NULL",
      ],
      [
        "Books -> BookStatuses",
        "SELECT COUNT(*) AS c FROM Books b LEFT JOIN BookStatuses bs ON bs.id = b.status_id WHERE bs.id IS NULL",
      ],
      [
        "Books -> BookTypes",
        "SELECT COUNT(*) AS c FROM Books b LEFT JOIN BookTypes bt ON bt.id = b.book_type_id WHERE b.book_type_id IS NOT NULL AND bt.id IS NULL",
      ],
      [
        "Authors -> Countries",
        "SELECT COUNT(*) AS c FROM Authors a LEFT JOIN Countries c ON c.id = a.nationality_id WHERE a.nationality_id IS NOT NULL AND c.id IS NULL",
      ],
    ];
    for (const [label, query] of orphanChecks) {
      const count = Number((await client.query(query)).rows[0].c);
      check(`orphans ${label}`, 0, count);
    }

    // Business invariants
    const invariants = [
      [
        "Books.current_reading_cycle >= 1",
        "SELECT COUNT(*) AS c FROM Books WHERE current_reading_cycle < 1",
        0,
      ],
      [
        "ReadingSessions.reading_cycle within book cycle",
        "SELECT COUNT(*) AS c FROM ReadingSessions rs JOIN Books b ON b.id = rs.book_id WHERE rs.reading_cycle > b.current_reading_cycle",
        0,
      ],
      [
        "ReaderProfiles singleton",
        "SELECT COUNT(*) AS c FROM ReaderProfiles",
        1,
      ],
      [
        "Books.score in [0,10]",
        "SELECT COUNT(*) AS c FROM Books WHERE score IS NOT NULL AND (score < 0 OR score > 10)",
        0,
      ],
    ];
    for (const [label, query, expected] of invariants) {
      const count = Number((await client.query(query)).rows[0].c);
      check(label, expected, count);
    }
  } finally {
    await pool.close();
    await client.end();
  }

  if (failures.length === 0) {
    console.log(
      `ETL VERIFY OK — ${tables.length} tables, counts/sums/timestamps/orphans/invariants match`,
    );
  } else {
    console.log(`ETL VERIFY FAILED — ${failures.length} checks differ`);
    for (const failure of failures) console.log(`  ✗ ${failure}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("Verify failed:", error.message);
  process.exitCode = 1;
});
