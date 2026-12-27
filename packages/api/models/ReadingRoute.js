/**
 * ReadingRoute Domain Entity
 * Owns the invariants and derived progress of a yearly reading plan.
 *
 * Business rules:
 * - An archived route cannot be modified
 * - A book can appear only once inside the same route
 * - Route progress is derived from its items and their books; the route
 *   never stores reading progress itself
 */

import {
  ReadingRouteArchivedError,
  DuplicateRouteBookError,
} from "../errors/index.js";

export class ReadingRoute {
  constructor({
    id,
    name,
    year,
    status = "ACTIVE",
    createdAt = null,
    items = [],
  }) {
    this.id = id;
    this.name = name;
    this.year = year;
    this.status = status;
    this.createdAt = createdAt;
    this.items = items;
  }

  /**
   * Factory method to create a reading route from a database record
   */
  static fromDatabase(record, items = []) {
    return new ReadingRoute({
      id: record.id,
      name: record.name,
      year: record.year,
      status: record.status,
      createdAt: record.created_at,
      items,
    });
  }

  /**
   * Guard clause for item mutations on archived routes
   */
  ensureCanBeModified() {
    if (this.status === "ARCHIVED") {
      throw new ReadingRouteArchivedError(this.id);
    }
  }

  /**
   * Guard clause against adding the same book twice to the route
   */
  ensureBookCanBeAdded(bookId) {
    if (this.items.some((item) => item.bookId === bookId)) {
      throw new DuplicateRouteBookError(this.id, bookId);
    }
  }

  /**
   * Find an item by id within this route
   */
  findItemById(itemId) {
    return this.items.find((item) => item.id === itemId) ?? null;
  }

  /**
   * Apply route-level changes such as rename or archive
   */
  applyChanges({ name, status }) {
    if (name !== undefined) {
      this.name = name;
    }

    if (status !== undefined) {
      this.status = status;
    }
  }

  /**
   * Calculate overall route progress from its items.
   * Skipped items are excluded from the denominator.
   */
  getProgress() {
    const progress = {
      totalItems: this.items.length,
      skippedItems: 0,
      plannedItems: 0,
      completedItems: 0,
      readingItems: 0,
      pendingItems: 0,
      abandonedItems: 0,
      totalPages: 0,
      pagesRead: 0,
      percentComplete: 0,
    };

    for (const item of this.items) {
      const state = item.getState();

      if (state === "SKIPPED") {
        progress.skippedItems += 1;
        continue;
      }

      progress.plannedItems += 1;
      progress.totalPages += item.totalPages ?? 0;
      progress.pagesRead += item.getPagesRead();

      if (state === "COMPLETED") {
        progress.completedItems += 1;
      } else if (state === "READING") {
        progress.readingItems += 1;
      } else if (state === "ABANDONED") {
        progress.abandonedItems += 1;
      } else {
        progress.pendingItems += 1;
      }
    }

    if (progress.totalPages > 0) {
      progress.percentComplete = Math.min(
        100,
        Math.round((progress.pagesRead / progress.totalPages) * 100),
      );
    } else if (progress.plannedItems > 0) {
      progress.percentComplete = Math.round(
        (progress.completedItems / progress.plannedItems) * 100,
      );
    }

    return progress;
  }

  /**
   * Convert to JSON representation for API responses
   */
  toJSON() {
    return {
      id: this.id,
      name: this.name,
      year: this.year,
      status: this.status,
      createdAt: this.createdAt,
      items: this.items.map((item) => item.toJSON()),
      progress: this.getProgress(),
    };
  }
}
