/**
 * ReadingSession Domain Entity
 * Represents a single reading session logged by the user
 *
 * This entity enforces domain invariants for reading session data
 */

import { ImmutableSessionError } from "../errors/index.js";

export class ReadingSession {
  constructor({ id, bookId, readingCycle, pagesRead, occurredAt, createdAt }) {
    this.id = id;
    this.bookId = bookId;
    this.readingCycle = readingCycle;
    this.pagesRead = pagesRead;
    this.occurredAt = occurredAt;
    this.createdAt = createdAt;
  }

  /**
   * Factory method to create ReadingSession from database record
   */
  static fromDatabase(record) {
    return new ReadingSession({
      id: record.id,
      bookId: record.book_id,
      readingCycle: record.reading_cycle,
      pagesRead: record.pages_read,
      occurredAt: record.occurred_at,
      createdAt: record.created_at,
    });
  }

  /**
   * Ensure the session belongs to a cycle that can still be edited.
   * Sessions from finalized cycles (readingCycle < book.currentReadingCycle)
   * are immutable.
   * @param {Book} book - Book that owns this session
   * @throws {ImmutableSessionError} when the session belongs to a finalized cycle
   */
  ensureEditable(book) {
    if (this.readingCycle < book.currentReadingCycle) {
      throw new ImmutableSessionError(
        this.id,
        this.readingCycle,
        book.currentReadingCycle,
      );
    }
  }

  /**
   * Apply user-correctable field changes to the session.
   * bookId and readingCycle are not editable.
   * @param {Object} changes - { pagesRead?, occurredAt? }
   */
  applyChanges({ pagesRead, occurredAt }) {
    if (pagesRead !== undefined) {
      this.pagesRead = pagesRead;
    }

    if (occurredAt !== undefined) {
      this.occurredAt = occurredAt;
    }
  }

  /**
   * Convert to JSON representation for API responses
   */
  toJSON() {
    return {
      id: this.id,
      bookId: this.bookId,
      readingCycle: this.readingCycle,
      pagesRead: this.pagesRead,
      occurredAt: this.occurredAt,
      createdAt: this.createdAt,
    };
  }
}
