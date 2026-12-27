/**
 * ReadingRouteItem Domain Entity
 * Represents a book planned inside a reading route.
 *
 * The item is an overlay over an existing Book: reading progress and state
 * are derived from the book and its current cycle sessions, never stored
 * twice. The only item-owned state is its plan (month, position, note) and
 * whether the reader explicitly skipped it.
 */

import { BookStatus } from "@reading-vault/common";

export class ReadingRouteItem {
  constructor({
    id,
    routeId,
    bookId,
    plannedMonth,
    position = 0,
    note = null,
    skipped = false,
    bookTitle = null,
    authorName = null,
    totalPages = null,
    bookStatus = BookStatus.WISH_LIST,
    currentReadingCycle = 1,
    pagesReadInCurrentCycle = 0,
    score = null,
  }) {
    this.id = id;
    this.routeId = routeId;
    this.bookId = bookId;
    this.plannedMonth = plannedMonth;
    this.position = position;
    this.note = note;
    this.skipped = Boolean(skipped);

    this.bookTitle = bookTitle;
    this.authorName = authorName;
    this.totalPages = totalPages;
    this.bookStatus = bookStatus;
    this.currentReadingCycle = currentReadingCycle;
    this.pagesReadInCurrentCycle = pagesReadInCurrentCycle;
    this.score = score;
  }

  /**
   * Factory method to create a ReadingRouteItem from a joined database record
   */
  static fromDatabase(record) {
    return new ReadingRouteItem({
      id: record.id,
      routeId: record.route_id,
      bookId: record.book_id,
      plannedMonth: record.planned_month,
      position: record.position,
      note: record.note,
      skipped: record.skipped,
      bookTitle: record.book_title,
      authorName: record.author_name,
      totalPages: record.book_total_pages,
      bookStatus: record.book_status,
      currentReadingCycle: record.book_current_reading_cycle,
      pagesReadInCurrentCycle: record.pages_read_in_current_cycle ?? 0,
      score: record.book_score,
    });
  }

  /**
   * Derive the item state from the book lifecycle and the explicit skip flag.
   */
  getState() {
    if (this.skipped) {
      return "SKIPPED";
    }

    switch (this.bookStatus) {
      case BookStatus.COMPLETED:
        return "COMPLETED";
      case BookStatus.READING:
      case BookStatus.PENDING_SCORE:
        return "READING";
      case BookStatus.ABANDONED:
        return "ABANDONED";
      case BookStatus.WISH_LIST:
      default:
        return "PENDING";
    }
  }

  /**
   * Pages read for this item in the book's current cycle.
   *
   * Legacy completed books may have no session rows; for those the whole
   * book counts as read. Skipped items never contribute pages.
   */
  getPagesRead() {
    if (this.skipped) {
      return 0;
    }

    const pages = this.pagesReadInCurrentCycle ?? 0;

    if (
      this.bookStatus === BookStatus.COMPLETED &&
      pages === 0 &&
      this.totalPages
    ) {
      return this.totalPages;
    }

    return this.totalPages ? Math.min(pages, this.totalPages) : pages;
  }

  /**
   * Apply plan changes owned by the item.
   * @param {Object} changes - { plannedMonth?, position?, note?, skipped? }
   */
  applyChanges({ plannedMonth, position, note, skipped }) {
    if (plannedMonth !== undefined) {
      this.plannedMonth = plannedMonth;
    }

    if (position !== undefined) {
      this.position = position;
    }

    if (note !== undefined) {
      this.note = note;
    }

    if (skipped !== undefined) {
      this.skipped = Boolean(skipped);
    }
  }

  /**
   * Convert to JSON representation for API responses
   */
  toJSON() {
    return {
      id: this.id,
      routeId: this.routeId,
      bookId: this.bookId,
      plannedMonth: this.plannedMonth,
      position: this.position,
      note: this.note,
      skipped: this.skipped,
      state: this.getState(),
      pagesRead: this.getPagesRead(),
      book: {
        id: this.bookId,
        title: this.bookTitle,
        authorName: this.authorName,
        totalPages: this.totalPages,
        status: this.bookStatus,
        currentReadingCycle: this.currentReadingCycle,
        pagesReadInCurrentCycle: this.pagesReadInCurrentCycle,
        score: this.score,
      },
    };
  }
}
