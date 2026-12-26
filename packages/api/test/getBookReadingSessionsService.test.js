/**
 * GetBookReadingSessionsService Test Suite
 * Covers listing and serialization of a book's reading sessions
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import { GetBookReadingSessionsService } from "../services/getBookReadingSessionsService.js";
import { NotFoundError } from "../errors/index.js";
import { Book } from "../models/Book.js";
import { ReadingSession } from "../models/ReadingSession.js";
import { BookStatus } from "@reading-vault/common";

describe("GetBookReadingSessionsService", () => {
  let service;
  let mockBookRepository;
  let mockReadingSessionRepository;

  beforeEach(() => {
    vi.clearAllMocks();

    mockBookRepository = {
      getById: vi.fn(),
    };
    mockReadingSessionRepository = {
      getByBookId: vi.fn(),
    };

    service = new GetBookReadingSessionsService(
      mockBookRepository,
      mockReadingSessionRepository,
    );
  });

  it("returns the book's sessions serialized as JSON", async () => {
    const book = new Book({
      id: 4,
      title: "El túnel",
      isbn: "9789500410731",
      status: BookStatus.READING,
      currentReadingCycle: 1,
      totalPages: 160,
    });
    const sessions = [
      new ReadingSession({
        id: 31,
        bookId: 4,
        readingCycle: 1,
        pagesRead: 30,
        occurredAt: new Date("2026-01-12T10:00:00Z"),
        createdAt: new Date("2026-01-12T10:05:00Z"),
      }),
      new ReadingSession({
        id: 30,
        bookId: 4,
        readingCycle: 1,
        pagesRead: 20,
        occurredAt: new Date("2026-01-10T09:00:00Z"),
        createdAt: new Date("2026-01-10T09:05:00Z"),
      }),
    ];

    mockBookRepository.getById.mockResolvedValue(book);
    mockReadingSessionRepository.getByBookId.mockResolvedValue(sessions);

    const result = await service.execute(4);

    expect(mockBookRepository.getById).toHaveBeenCalledWith(4);
    expect(mockReadingSessionRepository.getByBookId).toHaveBeenCalledWith(4);
    expect(result).toEqual([
      {
        id: 31,
        bookId: 4,
        readingCycle: 1,
        pagesRead: 30,
        occurredAt: new Date("2026-01-12T10:00:00Z"),
        createdAt: new Date("2026-01-12T10:05:00Z"),
      },
      {
        id: 30,
        bookId: 4,
        readingCycle: 1,
        pagesRead: 20,
        occurredAt: new Date("2026-01-10T09:00:00Z"),
        createdAt: new Date("2026-01-10T09:05:00Z"),
      },
    ]);
  });

  it("returns an empty array when the book has no sessions", async () => {
    mockBookRepository.getById.mockResolvedValue(
      new Book({
        id: 4,
        title: "El túnel",
        status: BookStatus.WISH_LIST,
        currentReadingCycle: 1,
      }),
    );
    mockReadingSessionRepository.getByBookId.mockResolvedValue([]);

    await expect(service.execute(4)).resolves.toEqual([]);
  });

  it("throws NotFoundError when the book does not exist", async () => {
    mockBookRepository.getById.mockResolvedValue(null);

    await expect(service.execute(999)).rejects.toThrow(NotFoundError);
    expect(mockReadingSessionRepository.getByBookId).not.toHaveBeenCalled();
  });
});
