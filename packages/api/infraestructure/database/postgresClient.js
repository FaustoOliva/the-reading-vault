/**
 * PostgresClient
 *
 * Adapter layer for PostgreSQL connections. Implements the DatabaseClient
 * port contract and decouples repositories, services and controllers from the
 * `pg` driver.
 *
 * Contract:
 * - connect() / disconnect() / isConnected() — pool lifecycle
 * - query(text, params) — run a named-parameter statement on the pool
 * - withTransaction(fn) — run fn(tx) inside BEGIN/COMMIT with rollback on throw
 */

import pg from "pg";
import { compileNamedParams } from "./namedParams.js";

const { Pool, types } = pg;

/*
 * node-postgres returns numeric and int8 as strings to avoid precision loss.
 * The domain expects JS numbers (KPI arithmetic, score comparisons, counts).
 */
types.setTypeParser(1700, (value) => (value === null ? null : Number(value)));
types.setTypeParser(20, (value) => (value === null ? null : Number(value)));

/*
 * `date` columns return a UTC-midnight Date, matching the historical
 * SQL Server driver behavior the streak logic was built on.
 */
types.setTypeParser(1082, (value) => {
  if (value === null) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
});

async function runQuery(client, text, params = {}) {
  const compiled = compileNamedParams(text, params);
  const result = await client.query(compiled.text, compiled.values);
  return { rows: result.rows, rowCount: result.rowCount };
}

/**
 * Transaction-scoped queryable handed to callbacks of withTransaction.
 * Exposes the same `query(text, params)` surface as the client.
 */
class PostgresTransaction {
  constructor(client) {
    this.client = client;
  }

  async query(text, params = {}) {
    return runQuery(this.client, text, params);
  }
}

export class PostgresClient {
  /**
   * @param {{ connectionString: string, max?: number }} config
   */
  constructor(config) {
    this.config = config;
    this.pool = null;
  }

  async connect() {
    try {
      this.pool = new Pool({
        connectionString: this.config.connectionString,
        max: this.config.max ?? 10,
      });
      await this.pool.query("SELECT 1");
      console.log("PostgreSQL connected");
    } catch (error) {
      console.error("PostgreSQL connection failed:", error.message);
      throw error;
    }
  }

  async disconnect() {
    try {
      if (this.pool) {
        await this.pool.end();
        this.pool = null;
        console.log("PostgreSQL disconnected");
      }
    } catch (error) {
      console.error("PostgreSQL disconnection failed:", error.message);
      throw error;
    }
  }

  isConnected() {
    return this.pool !== null;
  }

  /**
   * Run a statement on the pool.
   * @param {string} text - SQL with @named placeholders
   * @param {Object} [params] - Named parameter values
   * @returns {Promise<{rows: Object[], rowCount: number}>}
   */
  async query(text, params = {}) {
    if (!this.pool) {
      throw new Error(
        "Database connection not established. Call connect() first.",
      );
    }
    return runQuery(this.pool, text, params);
  }

  /**
   * Run a unit of work inside a single transaction.
   * Commits on resolve, rolls back on throw, always releases the client.
   * @template T
   * @param {(tx: PostgresTransaction) => Promise<T>} fn
   * @returns {Promise<T>}
   */
  async withTransaction(fn) {
    if (!this.pool) {
      throw new Error(
        "Database connection not established. Call connect() first.",
      );
    }

    const client = await this.pool.connect();
    const transaction = new PostgresTransaction(client);

    try {
      await client.query("BEGIN");
      const result = await fn(transaction);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("PostgreSQL rollback failed:", rollbackError.message);
      }
      throw error;
    } finally {
      client.release();
    }
  }
}
