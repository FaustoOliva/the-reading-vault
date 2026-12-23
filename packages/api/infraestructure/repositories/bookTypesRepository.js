/**
 * BookTypesRepository
 * Handles data persistence operations for BookTypes
 *
 * Responsibilities:
 * - Query book types from database
 * - Return predefined book types
 *
 * Rules:
 * - No business logic
 * - No HTTP concerns
 * - Read-only operations
 */

export class BookTypesRepository {
  constructor(databaseClient) {
    this.databaseClient = databaseClient;
  }

  /**
   * Get all book types sorted by name
   * @returns {Promise<Array<{id: number, name: string}>>}
   */
  async getAll() {
    const result = await this.databaseClient.query(
      "SELECT id, name FROM BookTypes ORDER BY name ASC",
    );

    return result.rows.map((record) => ({
      id: record.id,
      name: record.name,
    }));
  }
}
