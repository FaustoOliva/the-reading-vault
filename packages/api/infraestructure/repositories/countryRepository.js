/**
 * CountryRepository
 * Handles data persistence operations for Country entity
 *
 * Responsibilities:
 * - Query countries from database
 * - Create new countries
 *
 * Rules:
 * - No business logic
 * - No HTTP concerns
 * - Receives DB session/transaction explicitly when needed
 */

export class CountryRepository {
  constructor(databaseClient) {
    this.databaseClient = databaseClient;
  }

  /**
   * Get all countries with optional name filtering, sorted alphabetically
   * @param {Object} filters - Optional filters { nameLike }
   * @returns {Promise<Array<{id: number, name: string, isoCode: string}>>}
   */
  async getAll(filters = {}) {
    let whereClause = "";
    const params = {};

    if (filters.nameLike) {
      whereClause = "WHERE name ILIKE @nameLike";
      params.nameLike = `%${filters.nameLike}%`;
    }

    const result = await this.databaseClient.query(
      `
      SELECT 
        id,
        name,
        iso_code as "isoCode"
      FROM Countries
      ${whereClause}
      ORDER BY name COLLATE "es-x-icu" ASC
    `,
      params,
    );

    return result.rows;
  }

  /**
   * Find country by name (case-insensitive)
   * @param {string} name - Country name
   * @returns {Promise<{id: number, name: string, isoCode: string} | null>}
   */
  async findByName(name) {
    const result = await this.databaseClient.query(
      `
        SELECT id, name, iso_code as "isoCode"
        FROM Countries
        WHERE LOWER(name) = LOWER(@name)
      `,
      { name },
    );

    return result.rows.length > 0 ? result.rows[0] : null;
  }

  /**
   * Create a new country
   * @param {Object} data - { name, isoCode }
   * @param {Object} transaction - Required transaction
   * @returns {Promise<{id: number, name: string, isoCode: string}>}
   */
  async create(data, transaction) {
    const { name, isoCode } = data;

    const result = await transaction.query(
      `
        INSERT INTO Countries (name, iso_code)
        VALUES (@name, @isoCode)
        RETURNING id, name, iso_code as "isoCode"
      `,
      { name, isoCode },
    );

    return result.rows[0];
  }
}
