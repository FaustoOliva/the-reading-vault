/**
 * GenresRepository
 * Handles data persistence operations for Genres
 *
 * Responsibilities:
 * - Query genres from database
 * - Return existing genres sorted alphabetically
 *
 * Rules:
 * - No business logic
 * - No HTTP concerns
 * - Read-only operations
 */

export class GenresRepository {
  constructor(databaseClient) {
    this.databaseClient = databaseClient;
  }

  /**
   * Get all genres sorted by name
   * @returns {Promise<Array<{id: number, name: string}>>}
   */
  async getAll() {
    const result = await this.databaseClient.query(
      "SELECT id, name FROM Genres ORDER BY name ASC",
    );

    return result.rows.map((record) => ({
      id: record.id,
      name: record.name,
    }));
  }
}
