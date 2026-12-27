import { describe, it, expect } from "vitest";
import { BookStatus } from "@reading-vault/common";
import { ReadingRoute } from "../models/ReadingRoute.js";
import { ReadingRouteItem } from "../models/ReadingRouteItem.js";
import {
  DuplicateRouteBookError,
  ReadingRouteArchivedError,
} from "../errors/index.js";

function makeItem(overrides = {}) {
  return new ReadingRouteItem({
    id: 1,
    routeId: 1,
    bookId: 10,
    plannedMonth: 1,
    position: 0,
    note: null,
    skipped: false,
    bookTitle: "Book",
    authorName: "Author",
    totalPages: 200,
    bookStatus: BookStatus.WISH_LIST,
    currentReadingCycle: 1,
    pagesReadInCurrentCycle: 0,
    score: null,
    ...overrides,
  });
}

describe("ReadingRouteItem", () => {
  it("derives PENDING, READING, COMPLETED and ABANDONED from the book status", () => {
    expect(makeItem({ bookStatus: BookStatus.WISH_LIST }).getState()).toBe(
      "PENDING",
    );
    expect(makeItem({ bookStatus: BookStatus.READING }).getState()).toBe(
      "READING",
    );
    expect(makeItem({ bookStatus: BookStatus.PENDING_SCORE }).getState()).toBe(
      "READING",
    );
    expect(makeItem({ bookStatus: BookStatus.COMPLETED }).getState()).toBe(
      "COMPLETED",
    );
    expect(makeItem({ bookStatus: BookStatus.ABANDONED }).getState()).toBe(
      "ABANDONED",
    );
  });

  it("marks a skipped item as SKIPPED regardless of book status", () => {
    const item = makeItem({
      bookStatus: BookStatus.COMPLETED,
      skipped: true,
      pagesReadInCurrentCycle: 200,
    });

    expect(item.getState()).toBe("SKIPPED");
    expect(item.getPagesRead()).toBe(0);
  });

  it("counts the full book for legacy completed books without sessions", () => {
    const item = makeItem({
      bookStatus: BookStatus.COMPLETED,
      pagesReadInCurrentCycle: 0,
      totalPages: 180,
    });

    expect(item.getPagesRead()).toBe(180);
  });

  it("caps pages read at total pages and allows clearing the note", () => {
    const item = makeItem({ note: "Initial note" });

    item.applyChanges({ note: null, plannedMonth: 5, position: 2 });

    expect(item.note).toBeNull();
    expect(item.plannedMonth).toBe(5);
    expect(item.position).toBe(2);

    const reading = makeItem({
      bookStatus: BookStatus.READING,
      pagesReadInCurrentCycle: 250,
      totalPages: 200,
    });
    expect(reading.getPagesRead()).toBe(200);
  });
});

describe("ReadingRoute", () => {
  it("derives progress from item states and excludes skipped items", () => {
    const route = new ReadingRoute({
      id: 1,
      name: "Route 2027",
      year: 2027,
      status: "ACTIVE",
      items: [
        makeItem({
          id: 1,
          bookId: 1,
          totalPages: 100,
          bookStatus: BookStatus.COMPLETED,
          pagesReadInCurrentCycle: 100,
        }),
        makeItem({
          id: 2,
          bookId: 2,
          totalPages: 200,
          bookStatus: BookStatus.READING,
          pagesReadInCurrentCycle: 50,
        }),
        makeItem({
          id: 3,
          bookId: 3,
          totalPages: 300,
          bookStatus: BookStatus.WISH_LIST,
        }),
        makeItem({
          id: 4,
          bookId: 4,
          totalPages: 400,
          skipped: true,
        }),
      ],
    });

    expect(route.getProgress()).toEqual({
      totalItems: 4,
      skippedItems: 1,
      plannedItems: 3,
      completedItems: 1,
      readingItems: 1,
      pendingItems: 1,
      abandonedItems: 0,
      totalPages: 600,
      pagesRead: 150,
      percentComplete: 25,
    });
  });

  it("rejects duplicate books in the same route", () => {
    const route = new ReadingRoute({
      id: 1,
      name: "Route",
      year: 2027,
      items: [makeItem({ bookId: 10 })],
    });

    expect(() => route.ensureBookCanBeAdded(10)).toThrow(
      DuplicateRouteBookError,
    );
    expect(() => route.ensureBookCanBeAdded(11)).not.toThrow();
  });

  it("blocks item mutations when the route is archived", () => {
    const route = new ReadingRoute({
      id: 1,
      name: "Route",
      year: 2027,
      status: "ARCHIVED",
    });

    expect(() => route.ensureCanBeModified()).toThrow(
      ReadingRouteArchivedError,
    );
  });

  it("renames and archives the route and finds items by id", () => {
    const route = new ReadingRoute({
      id: 1,
      name: "Old",
      year: 2027,
      items: [makeItem({ id: 7 })],
    });

    route.applyChanges({ name: "New", status: "ARCHIVED" });

    expect(route.name).toBe("New");
    expect(route.status).toBe("ARCHIVED");
    expect(route.findItemById(7)?.id).toBe(7);
    expect(route.findItemById(999)).toBeNull();
  });
});
