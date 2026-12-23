/**
 * AuthorRepository
 * Handles data persistence operations for Author entity
 *
 * Responsibilities:
 * - Query authors from database
 * - Create new authors
 *
 * Rules:
 * - No business logic
 * - No HTTP concerns
 * - Receives DB session/transaction explicitly when needed
 */

export class AuthorRepository {
  constructor(databaseClient) {
    this.databaseClient = databaseClient;
  }

  /**
   * Get a single author by ID
   * @param {number} authorId - Author ID
   * @returns {Promise<{id: number, name: string, nationality: string | null} | null>}
   */
  async getById(authorId) {
    const result = await this.databaseClient.query(
      `
        SELECT
          A.id,
          A.name,
          C.name AS nationality
        FROM Authors A
        LEFT JOIN Countries C ON A.nationality_id = C.id
        WHERE A.id = @authorId
      `,
      { authorId },
    );

    if (result.rows.length === 0) {
      return null;
    }

    return result.rows[0];
  }

  /**
   * Get all authors with optional name filtering, sorted alphabetically
   * @param {Object} filters - Optional filters { nameLike }
   * @returns {Promise<Array<{id: number, name: string, nationality: string | null}>>}
   */
  async getAll(filters = {}) {
    let whereClause = "";
    const params = {};

    if (filters.nameLike) {
      whereClause = "WHERE A.name ILIKE @nameLike";
      params.nameLike = `%${filters.nameLike}%`;
    }

    const result = await this.databaseClient.query(
      `
      SELECT 
        A.id,
        A.name,
        C.name AS nationality
      FROM Authors A
      LEFT JOIN Countries C ON A.nationality_id = C.id
      ${whereClause}
      ORDER BY A.name COLLATE "es-x-icu" ASC
    `,
      params,
    );

    return result.rows;
  }

  /**
   * Find author by name (case-insensitive)
   * @param {string} name - Author name
   * @returns {Promise<{id: number, name: string, nationalityId: number | null} | null>}
   */
  async findByName(name) {
    const result = await this.databaseClient.query(
      `
        SELECT id, name, nationality_id AS "nationalityId"
        FROM Authors
        WHERE LOWER(name) = LOWER(@name)
      `,
      { name },
    );

    return result.rows.length > 0 ? result.rows[0] : null;
  }

  /**
   * Create a new author
   * @param {Object} data - { name, nationalityId }
   * @param {Object} transaction - Required transaction
   * @returns {Promise<{id: number, name: string, nationalityId: number | null}>}
   */
  async create(data, transaction) {
    const { name, nationalityId } = data;

    const result = await transaction.query(
      `
        INSERT INTO Authors (name, nationality_id)
        VALUES (@name, @nationalityId)
        RETURNING id, name, nationality_id AS "nationalityId"
      `,
      { name, nationalityId: nationalityId || null },
    );

    return result.rows[0];
  }
}
