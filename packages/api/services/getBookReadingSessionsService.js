/**
 * GetBookReadingSessionsService (Query Use Case)
 * Lists all reading sessions for a book, newest first
 *
 * Responsibilities:
 * - Verify the book exists
 * - Fetch its reading sessions
 *
 * Rules:
 * - Framework-agnostic
 * - No validation (handled by controller / MCP boundary)
 * - No business logic
 * - Throws NotFoundError if book doesn't exist
 */

import { NotFoundError } from "../errors/index.js";

export class GetBookReadingSessionsService {
  constructor(bookRepository, readingSessionRepository) {
    this.bookRepository = bookRepository;
    this.readingSessionRepository = readingSessionRepository;
  }

  /**
   * Execute GetBookReadingSessions use case
   * @param {number} bookId - Book ID
   * @returns {Promise<Object[]>} Session JSON representations, newest first
   */
  async execute(bookId) {
    const book = await this.bookRepository.getById(bookId);

    if (!book) {
      throw new NotFoundError("Book", bookId);
    }

    const sessions = await this.readingSessionRepository.getByBookId(bookId);

    return sessions.map((session) => session.toJSON());
  }
}
