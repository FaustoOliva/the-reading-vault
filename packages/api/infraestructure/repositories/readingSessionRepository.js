/**
 * ReadingSessionRepository
 * Handles data persistence operations for ReadingSession entity
 *
 * Responsibilities:
 * - Insert reading sessions into database
 * - Query reading sessions
 * - Translate DB records into ReadingSession domain entities
 *
 * Rules:
 * - No business logic
 * - No HTTP concerns
 * - Receives DB session/transaction explicitly when needed
 */

import { ReadingSession } from "../../models/ReadingSession.js";

export class ReadingSessionRepository {
  constructor(databaseClient) {
    this.databaseClient = databaseClient;
  }

  /**
   * Create a new reading session within a transaction
   * @param {Object} data - Session data
   * @param {Object} transaction - Active transaction
   * @returns {Promise<ReadingSession>}
   */
  async create(data, transaction) {
    const query = `
      INSERT INTO ReadingSessions (book_id, pages_read, reading_cycle, occurred_at, created_at)
      VALUES (@bookId, @pagesRead, @readingCycle, @occurredAt, now())
      RETURNING *
    `;

    const result = await transaction.query(query, {
      bookId: data.bookId,
      pagesRead: data.pagesRead,
      readingCycle: data.readingCycle,
      occurredAt: data.occurredAt || new Date(),
    });

    return ReadingSession.fromDatabase(result.rows[0]);
  }

  /**
   * Get a single reading session by ID
   * @param {number} sessionId - Session ID
   * @returns {Promise<ReadingSession|null>}
   */
  async getById(sessionId) {
    const query = `
      SELECT
        id,
        book_id,
        reading_cycle,
        pages_read,
        occurred_at,
        created_at
      FROM ReadingSessions
      WHERE id = @sessionId
    `;

    const result = await this.databaseClient.query(query, { sessionId });

    if (!result.rows[0]) {
      return null;
    }

    return ReadingSession.fromDatabase(result.rows[0]);
  }

  /**
   * Update an existing reading session within a transaction
   * @param {ReadingSession} session - Session entity with updated values
   * @param {Object} transaction - Active transaction
   * @returns {Promise<ReadingSession>}
   */
  async update(session, transaction) {
    const query = `
      UPDATE ReadingSessions
      SET pages_read = @pagesRead,
          occurred_at = @occurredAt
      WHERE id = @sessionId
      RETURNING *
    `;

    const result = await transaction.query(query, {
      sessionId: session.id,
      pagesRead: session.pagesRead,
      occurredAt: session.occurredAt,
    });

    return ReadingSession.fromDatabase(result.rows[0]);
  }

  /**
   * Get all sessions for a book
   * @param {number} bookId - Book ID
   * @returns {Promise<ReadingSession[]>}
   */
  async getByBookId(bookId) {
    const query = `
      SELECT 
        id,
        book_id,
        reading_cycle,
        pages_read,
        occurred_at,
        created_at
      FROM ReadingSessions
      WHERE book_id = @bookId
      ORDER BY occurred_at DESC
    `;

    const result = await this.databaseClient.query(query, { bookId });

    return result.rows.map((record) => ReadingSession.fromDatabase(record));
  }

  /**
   * Get total pages read in current cycle for a book
   * @param {number} bookId - Book ID
   * @param {number} currentCycle - Current reading cycle
   * @returns {Promise<number>}
   */
  async getTotalPagesInCycle(bookId, currentCycle) {
    const query = `
      SELECT COALESCE(SUM(pages_read), 0) as total
      FROM ReadingSessions
      WHERE book_id = @bookId AND reading_cycle = @cycle
    `;

    const result = await this.databaseClient.query(query, {
      bookId,
      cycle: currentCycle,
    });

    return result.rows[0].total;
  }

  /**
   * Get total pages read in a cycle excluding one session
   * @param {number} bookId - Book ID
   * @param {number} cycle - Reading cycle
   * @param {number} sessionId - Session ID to exclude
   * @returns {Promise<number>}
   */
  async getTotalPagesInCycleExcludingSession(bookId, cycle, sessionId) {
    const query = `
      SELECT COALESCE(SUM(pages_read), 0) as total
      FROM ReadingSessions
      WHERE book_id = @bookId AND reading_cycle = @cycle AND id <> @sessionId
    `;

    const result = await this.databaseClient.query(query, {
      bookId,
      cycle,
      sessionId,
    });

    return result.rows[0].total;
  }

  /**
   * Get current cycle statistics for a book
   * @param {number} bookId - Book ID
   * @param {number} currentCycle - Current reading cycle
   * @returns {Promise<Object>} Current cycle stats
   */
  async getCurrentCycleStats(bookId, currentCycle) {
    const query = `
      SELECT 
        COUNT(*) as sessions_count,
        MIN(occurred_at) as first_session_date,
        MAX(occurred_at) as last_session_date,
        COALESCE(SUM(pages_read), 0) as pages_read
      FROM ReadingSessions
      WHERE book_id = @bookId AND reading_cycle = @currentCycle
    `;

    const result = await this.databaseClient.query(query, {
      bookId,
      currentCycle,
    });

    const record = result.rows[0];

    return {
      sessions_count: record.sessions_count,
      first_session_date: record.first_session_date,
      last_session_date: record.last_session_date,
      pages_read: record.pages_read,
    };
  }

  /**
   * Get reading cycle history for a book
   * @param {number} bookId - Book ID
   * @returns {Promise<Array>} Reading cycle summaries
   */
  async getCycleHistory(bookId) {
    const query = `
      SELECT 
        reading_cycle as cycle_number,
        COUNT(*) as sessions_count,
        SUM(pages_read) as total_pages_read,
        MIN(occurred_at) as first_session,
        MAX(occurred_at) as last_session,
        ((MAX(occurred_at) AT TIME ZONE 'UTC')::date - (MIN(occurred_at) AT TIME ZONE 'UTC')::date) as duration_days
      FROM ReadingSessions
      WHERE book_id = @bookId
      GROUP BY reading_cycle
      ORDER BY reading_cycle ASC
    `;

    const result = await this.databaseClient.query(query, { bookId });
    return result.rows;
  }

  /**
   * Calculate global reading session metrics
   * No transaction needed (read-only)
   * @returns {Promise<Object>} Global session statistics
   */
  async calculateGlobalMetrics() {
    const query = `
      SELECT 
        COUNT(*) as "totalSessions",
        COALESCE(SUM(pages_read), 0) as "totalPages",
        COUNT(DISTINCT book_id) as "booksWithSessions",
        MIN(occurred_at) as "firstSessionDate",
        MAX(occurred_at) as "lastSessionDate",
        COUNT(DISTINCT (occurred_at AT TIME ZONE 'UTC')::date) as "readingDays"
      FROM ReadingSessions
    `;

    const result = await this.databaseClient.query(query);
    return result.rows[0];
  }

  /**
   * Calculate global reading session metrics for COMPLETED books only
   * @returns {Promise<Object>} Global completed-book session statistics
   */
  async calculateCompletedBooksMetrics() {
    const query = `
      SELECT 
        COUNT(*) as "totalSessions",
        COALESCE(SUM(rs.pages_read), 0) as "totalPages",
        COUNT(DISTINCT rs.book_id) as "booksWithSessions",
        MIN(rs.occurred_at) as "firstSessionDate",
        MAX(rs.occurred_at) as "lastSessionDate",
        COUNT(DISTINCT (rs.occurred_at AT TIME ZONE 'UTC')::date) as "readingDays"
      FROM ReadingSessions rs
      INNER JOIN Books b ON b.id = rs.book_id
      INNER JOIN BookStatuses bs ON b.status_id = bs.id
      WHERE bs.internal_code = 'COMPLETED'
    `;

    const result = await this.databaseClient.query(query);
    return result.rows[0];
  }

  /**
   * Get all sessions ordered by date (for streak calculation)
   * @returns {Promise<Array>} Sessions with dates
   */
  async getAllSessionDates() {
    const query = `
      SELECT DISTINCT (occurred_at AT TIME ZONE 'UTC')::date as session_date
      FROM ReadingSessions
      ORDER BY session_date DESC
    `;

    const result = await this.databaseClient.query(query);
    return result.rows.map((r) => r.session_date);
  }

  /**
   * Get all session dates for COMPLETED books only (for streak calculation)
   * @returns {Promise<Array<Date>>} Session dates sorted desc
   */
  async getCompletedSessionDates() {
    const query = `
      SELECT DISTINCT (rs.occurred_at AT TIME ZONE 'UTC')::date as session_date
      FROM ReadingSessions rs
      INNER JOIN Books b ON b.id = rs.book_id
      INNER JOIN BookStatuses bs ON b.status_id = bs.id
      WHERE bs.internal_code = 'COMPLETED'
      ORDER BY session_date DESC
    `;

    const result = await this.databaseClient.query(query);
    return result.rows.map((r) => r.session_date);
  }

  /**
   * Get reading statistics by book (cycle breakdown)
   * @param {number} bookId - Book ID
   * @returns {Promise<Array>} Cycle statistics
   */
  async getStatsByBook(bookId) {
    const query = `
      SELECT 
        reading_cycle as "cycleNumber",
        MIN(occurred_at) as "firstSession",
        MAX(occurred_at) as "lastSession",
        SUM(pages_read) as "totalPages",
        COUNT(*) as sessions,
        ((MAX(occurred_at) AT TIME ZONE 'UTC')::date - (MIN(occurred_at) AT TIME ZONE 'UTC')::date) + 1 as "durationDays"
      FROM ReadingSessions
      WHERE book_id = @bookId
      GROUP BY reading_cycle
      ORDER BY reading_cycle ASC
    `;

    const result = await this.databaseClient.query(query, { bookId });
    return result.rows;
  }

  /**
   * Get overall stats for a specific book (all cycles aggregated)
   * @param {number} bookId - Book ID
   * @returns {Promise<Object>} Overall statistics
   */
  async getOverallStatsByBook(bookId) {
    const query = `
      SELECT 
        COALESCE(SUM(pages_read), 0) as "totalPagesRead",
        COUNT(*) as "totalSessions",
        COUNT(DISTINCT reading_cycle) as "totalCycles",
        MIN(occurred_at) as "firstSession",
        MAX(occurred_at) as "lastSession"
      FROM ReadingSessions
      WHERE book_id = @bookId
    `;

    const result = await this.databaseClient.query(query, { bookId });
    return result.rows[0];
  }

  /**
   * Get the most recent reading session with book information
   * @returns {Promise<Object|null>} Latest session with book data or null
   */
  async getRecentWithBookInfo() {
    const query = `
      SELECT 
        rs.id,
        rs.book_id,
        rs.reading_cycle,
        rs.pages_read,
        rs.occurred_at,
        rs.created_at,
        b.title as book_title,
        a.name as author_name
      FROM ReadingSessions rs
      INNER JOIN Books b ON b.id = rs.book_id
      INNER JOIN Authors a ON b.author_id = a.id
      ORDER BY rs.occurred_at DESC
      LIMIT 1
    `;

    const result = await this.databaseClient.query(query);

    if (!result.rows[0]) {
      return null;
    }

    const record = result.rows[0];

    return {
      session: ReadingSession.fromDatabase(record),
      book: {
        id: record.book_id,
        title: record.book_title,
        authorName: record.author_name,
      },
    };
  }
}
