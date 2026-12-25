/**
 * UpdateReadingSessionService Tests
 * Tests for the UpdateReadingSession use case
 *
 * Coverage:
 * - Not found (session / book)
 * - Immutability of finalized cycles
 * - Pages constraint revalidation
 * - Status transitions on edit (READING <-> PENDING_SCORE)
 * - occurredAt-only updates
 * - Transaction integrity
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import { BookStatus } from "@reading-vault/common";
import { Book } from "../models/Book.js";
import { ReadingSession } from "../models/ReadingSession.js";
import {
  NotFoundError,
  BadRequestError,
  ImmutableSessionError,
} from "../errors/index.js";
import { UpdateReadingSessionService } from "../services/updateReadingSessionService.js";

const mockTransaction = {
  query: vi.fn(),
};

const mockDatabaseClient = {
  query: vi.fn(),
  withTransaction: vi.fn(async (callback) => callback(mockTransaction)),
};

function createBook(overrides = {}) {
  return new Book({
    id: 1,
    title: "Test Book",
    status: BookStatus.READING,
    totalPages: 300,
    currentReadingCycle: 1,
    ...overrides,
  });
}

function createSession(overrides = {}) {
  return new ReadingSession({
    id: 7,
    bookId: 1,
    readingCycle: 1,
    pagesRead: 80,
    occurredAt: new Date("2026-01-10T10:00:00Z"),
    createdAt: new Date("2026-01-10T10:00:00Z"),
    ...overrides,
  });
}

describe("UpdateReadingSessionService", () => {
  let service;
  let mockBookRepository;
  let mockReadingSessionRepository;
  let mockBookStatusHistoryRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    mockTransaction.query.mockResolvedValue({ rows: [], rowCount: 0 });
    mockDatabaseClient.query.mockResolvedValue({ rows: [], rowCount: 0 });
    mockDatabaseClient.withTransaction.mockImplementation(async (callback) =>
      callback(mockTransaction),
    );

    mockBookRepository = {
      getById: vi.fn(),
      updateStatus: vi.fn(),
    };

    mockReadingSessionRepository = {
      getById: vi.fn(),
      getTotalPagesInCycleExcludingSession: vi.fn(),
      update: vi.fn(),
    };

    mockBookStatusHistoryRepository = {
      create: vi.fn(),
    };

    service = new UpdateReadingSessionService(
      mockDatabaseClient,
      mockBookRepository,
      mockReadingSessionRepository,
      mockBookStatusHistoryRepository,
    );
  });

  describe("Not found", () => {
    it("should throw NotFoundError when session does not exist", async () => {
      mockReadingSessionRepository.getById.mockResolvedValue(null);

      await expect(service.execute(999, { pagesRead: 10 })).rejects.toThrow(
        NotFoundError,
      );
      expect(mockBookRepository.getById).not.toHaveBeenCalled();
      expect(mockDatabaseClient.withTransaction).not.toHaveBeenCalled();
    });

    it("should throw NotFoundError when book does not exist", async () => {
      mockReadingSessionRepository.getById.mockResolvedValue(createSession());
      mockBookRepository.getById.mockResolvedValue(null);

      await expect(service.execute(7, { pagesRead: 10 })).rejects.toThrow(
        NotFoundError,
      );
      expect(mockDatabaseClient.withTransaction).not.toHaveBeenCalled();
    });
  });

  describe("Immutability of finalized cycles", () => {
    it("should throw ImmutableSessionError when session belongs to a previous cycle", async () => {
      mockReadingSessionRepository.getById.mockResolvedValue(
        createSession({ readingCycle: 1 }),
      );
      mockBookRepository.getById.mockResolvedValue(
        createBook({ currentReadingCycle: 2 }),
      );

      await expect(service.execute(7, { pagesRead: 10 })).rejects.toThrow(
        ImmutableSessionError,
      );
      expect(mockDatabaseClient.withTransaction).not.toHaveBeenCalled();
    });
  });

  describe("Editing pagesRead", () => {
    it("should update pagesRead and occurredAt when within total pages", async () => {
      const session = createSession();
      const updatedSession = createSession({
        pagesRead: 40,
        occurredAt: new Date("2026-01-12T08:00:00Z"),
      });

      mockReadingSessionRepository.getById.mockResolvedValue(session);
      mockBookRepository.getById.mockResolvedValue(createBook());
      mockReadingSessionRepository.getTotalPagesInCycleExcludingSession.mockResolvedValue(
        100,
      );
      mockReadingSessionRepository.update.mockResolvedValue(updatedSession);

      const result = await service.execute(7, {
        pagesRead: 40,
        occurredAt: new Date("2026-01-12T08:00:00Z"),
      });

      expect(
        mockReadingSessionRepository.getTotalPagesInCycleExcludingSession,
      ).toHaveBeenCalledWith(1, 1, 7);
      expect(mockReadingSessionRepository.update).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 7,
          pagesRead: 40,
          occurredAt: new Date("2026-01-12T08:00:00Z"),
        }),
        mockTransaction,
      );
      expect(mockBookRepository.updateStatus).not.toHaveBeenCalled();
      expect(mockBookStatusHistoryRepository.create).not.toHaveBeenCalled();
      expect(result).toBe(updatedSession);
    });

    it("should reject pagesRead that would exceed total pages", async () => {
      mockReadingSessionRepository.getById.mockResolvedValue(createSession());
      mockBookRepository.getById.mockResolvedValue(
        createBook({ totalPages: 200 }),
      );
      mockReadingSessionRepository.getTotalPagesInCycleExcludingSession.mockResolvedValue(
        150,
      );

      await expect(service.execute(7, { pagesRead: 100 })).rejects.toThrow(
        BadRequestError,
      );
      expect(mockReadingSessionRepository.update).not.toHaveBeenCalled();
      expect(mockDatabaseClient.withTransaction).not.toHaveBeenCalled();
    });

    it("should allow edits when the book has no totalPages", async () => {
      const updatedSession = createSession({ pagesRead: 50 });

      mockReadingSessionRepository.getById.mockResolvedValue(createSession());
      mockBookRepository.getById.mockResolvedValue(
        createBook({ totalPages: null }),
      );
      mockReadingSessionRepository.getTotalPagesInCycleExcludingSession.mockResolvedValue(
        200,
      );
      mockReadingSessionRepository.update.mockResolvedValue(updatedSession);

      const result = await service.execute(7, { pagesRead: 50 });

      expect(result).toBe(updatedSession);
      expect(mockBookRepository.updateStatus).not.toHaveBeenCalled();
    });

    it("should transition READING to PENDING_SCORE when edit reaches total pages", async () => {
      const updatedSession = createSession({ pagesRead: 50 });

      mockReadingSessionRepository.getById.mockResolvedValue(createSession());
      mockBookRepository.getById.mockResolvedValue(
        createBook({ status: BookStatus.READING, totalPages: 300 }),
      );
      mockReadingSessionRepository.getTotalPagesInCycleExcludingSession.mockResolvedValue(
        250,
      );
      mockReadingSessionRepository.update.mockResolvedValue(updatedSession);

      await service.execute(7, { pagesRead: 50 });

      expect(mockBookRepository.updateStatus).toHaveBeenCalledWith(
        1,
        BookStatus.PENDING_SCORE,
        1,
        mockTransaction,
      );
      expect(mockBookStatusHistoryRepository.create).toHaveBeenCalledWith(
        {
          bookId: 1,
          oldStatus: BookStatus.READING,
          newStatus: BookStatus.PENDING_SCORE,
          readingCycle: 1,
        },
        mockTransaction,
      );
    });

    it("should revert PENDING_SCORE to READING when edit drops below total pages", async () => {
      const updatedSession = createSession({ pagesRead: 50 });

      mockReadingSessionRepository.getById.mockResolvedValue(
        createSession({ pagesRead: 300 }),
      );
      mockBookRepository.getById.mockResolvedValue(
        createBook({ status: BookStatus.PENDING_SCORE, totalPages: 300 }),
      );
      mockReadingSessionRepository.getTotalPagesInCycleExcludingSession.mockResolvedValue(
        200,
      );
      mockReadingSessionRepository.update.mockResolvedValue(updatedSession);

      await service.execute(7, { pagesRead: 50 });

      expect(mockBookRepository.updateStatus).toHaveBeenCalledWith(
        1,
        BookStatus.READING,
        1,
        mockTransaction,
      );
      expect(mockBookStatusHistoryRepository.create).toHaveBeenCalledWith(
        {
          bookId: 1,
          oldStatus: BookStatus.PENDING_SCORE,
          newStatus: BookStatus.READING,
          readingCycle: 1,
        },
        mockTransaction,
      );
    });

    it("should keep PENDING_SCORE when editing a manually requested review without writing history", async () => {
      const updatedSession = createSession({ pagesRead: 50 });

      mockReadingSessionRepository.getById.mockResolvedValue(
        createSession({ pagesRead: 80 }),
      );
      mockBookRepository.getById.mockResolvedValue(
        createBook({ status: BookStatus.PENDING_SCORE, totalPages: 300 }),
      );
      mockReadingSessionRepository.getTotalPagesInCycleExcludingSession.mockResolvedValue(
        100,
      );
      mockReadingSessionRepository.update.mockResolvedValue(updatedSession);

      const result = await service.execute(7, { pagesRead: 50 });

      expect(result).toBe(updatedSession);
      expect(mockBookRepository.updateStatus).not.toHaveBeenCalled();
      expect(mockBookStatusHistoryRepository.create).not.toHaveBeenCalled();
    });

    it("should keep COMPLETED status when editing a session of the current cycle", async () => {
      const updatedSession = createSession({ pagesRead: 50 });

      mockReadingSessionRepository.getById.mockResolvedValue(createSession());
      mockBookRepository.getById.mockResolvedValue(
        createBook({ status: BookStatus.COMPLETED, totalPages: 300 }),
      );
      mockReadingSessionRepository.getTotalPagesInCycleExcludingSession.mockResolvedValue(
        100,
      );
      mockReadingSessionRepository.update.mockResolvedValue(updatedSession);

      const result = await service.execute(7, { pagesRead: 50 });

      expect(result).toBe(updatedSession);
      expect(mockBookRepository.updateStatus).not.toHaveBeenCalled();
      expect(mockBookStatusHistoryRepository.create).not.toHaveBeenCalled();
    });
  });

  describe("Editing only occurredAt", () => {
    it("should skip pages validation and book transitions", async () => {
      const newDate = new Date("2026-01-15T09:00:00Z");
      const updatedSession = createSession({
        pagesRead: 300,
        occurredAt: newDate,
      });

      mockReadingSessionRepository.getById.mockResolvedValue(
        createSession({ pagesRead: 300 }),
      );
      mockBookRepository.getById.mockResolvedValue(
        createBook({ status: BookStatus.PENDING_SCORE, totalPages: 300 }),
      );
      mockReadingSessionRepository.update.mockResolvedValue(updatedSession);

      const result = await service.execute(7, { occurredAt: newDate });

      expect(
        mockReadingSessionRepository.getTotalPagesInCycleExcludingSession,
      ).not.toHaveBeenCalled();
      expect(mockBookRepository.updateStatus).not.toHaveBeenCalled();
      expect(mockReadingSessionRepository.update).toHaveBeenCalledWith(
        expect.objectContaining({
          pagesRead: 300,
          occurredAt: newDate,
        }),
        mockTransaction,
      );
      expect(result).toBe(updatedSession);
    });
  });

  describe("Transaction integrity", () => {
    it("should propagate errors from the transaction", async () => {
      mockReadingSessionRepository.getById.mockResolvedValue(createSession());
      mockBookRepository.getById.mockResolvedValue(createBook());
      mockReadingSessionRepository.getTotalPagesInCycleExcludingSession.mockResolvedValue(
        100,
      );
      mockReadingSessionRepository.update.mockRejectedValue(
        new Error("DB Error"),
      );

      await expect(service.execute(7, { pagesRead: 40 })).rejects.toThrow(
        "DB Error",
      );
      expect(mockDatabaseClient.withTransaction).toHaveBeenCalledTimes(1);
    });
  });
});
