/**
 * BookStatusHistoryRepository
 * Handles data persistence operations for BookStatusHistory entity
 *
 * Responsibilities:
 * - Insert status change history records
 * - Query status history
 *
 * Rules:
 * - No business logic
 * - No HTTP concerns
 * - Receives DB session/transaction explicitly when needed
 */

export class BookStatusHistoryRepository {
  constructor(databaseClient) {
    this.databaseClient = databaseClient;
  }

  /**
   * Create a new status history record within a transaction
   * @param {Object} data - History data
   * @param {Object} transaction - Active transaction
   * @returns {Promise<void>}
   */
  async create(data, transaction) {
    const query = `
      INSERT INTO BookStatusHistory (book_id, old_status_id, new_status_id, reading_cycle, created_at)
      VALUES (
        @bookId,
        (SELECT id FROM BookStatuses WHERE internal_code = @oldStatus),
        (SELECT id FROM BookStatuses WHERE internal_code = @newStatus),
        @readingCycle,
        now()
      )
    `;

    await transaction.query(query, {
      bookId: data.bookId,
      oldStatus: data.oldStatus,
      newStatus: data.newStatus,
      readingCycle: data.readingCycle,
    });
  }

  /**
   * Get status history for a book
   * @param {number} bookId - Book ID
   * @returns {Promise<Object[]>}
   */
  async getByBookId(bookId) {
    const query = `
      SELECT 
        h.id,
        h.book_id,
        os.internal_code as old_status,
        ns.internal_code as new_status,
        h.reading_cycle,
        h.created_at
      FROM BookStatusHistory h
      LEFT JOIN BookStatuses os ON h.old_status_id = os.id
      INNER JOIN BookStatuses ns ON h.new_status_id = ns.id
      WHERE h.book_id = @bookId
      ORDER BY h.created_at DESC
    `;

    const result = await this.databaseClient.query(query, { bookId });
    return result.rows;
  }

  /**
   * Get status transitions for a book (for reading stats)
   * @param {number} bookId - Book ID
   * @returns {Promise<Object[]>} Status transitions with cycle info
   */
  async getTransitionsByBook(bookId) {
    const query = `
      SELECT 
        bsh.id,
        oldStatus.internal_code as "oldStatus",
        newStatus.internal_code as "newStatus",
        bsh.reading_cycle as "readingCycle",
        bsh.created_at as "createdAt"
      FROM BookStatusHistory bsh
      LEFT JOIN BookStatuses oldStatus ON bsh.old_status_id = oldStatus.id
      INNER JOIN BookStatuses newStatus ON bsh.new_status_id = newStatus.id
      WHERE bsh.book_id = @bookId
      ORDER BY bsh.created_at ASC
    `;

    const result = await this.databaseClient.query(query, { bookId });
    return result.rows;
  }
}
