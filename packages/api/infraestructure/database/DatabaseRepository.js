/**
 * Database Repository
 *
 * Adapter layer providing a raw query interface to business logic.
 * Isolates infrastructure details (SQL syntax) from use cases.
 */

export class DatabaseRepository {
  constructor(databaseClient) {
    this.databaseClient = databaseClient;
  }

  /**
   * Execute raw query with named parameters
   * @param {string} query - SQL query string with @named placeholders
   * @param {Object} params - Named parameter values
   * @returns {Promise<{rows: Object[], rowCount: number}>} Query result
   */
  async executeQuery(query, params = {}) {
    try {
      return await this.databaseClient.query(query, params);
    } catch (error) {
      console.error("Query execution failed:", error.message);
      throw error;
    }
  }
}
