/**
 * Transaction Integration Tests
 * Tests for transaction timeout and deadlock handling
 *
 * Coverage:
 * - Transaction timeout behavior
 * - Deadlock detection and rollback
 * - Concurrent transaction conflicts
 * - Proper error propagation
 * - Rollback guarantees
 *
 * Note: These are integration tests that simulate real transaction scenarios.
 * They test the interaction between services, the database client port, and error handling.
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import { LogReadingSessionService } from "../services/logReadingSessionService.js";
import { UpdateReadingSessionService } from "../services/updateReadingSessionService.js";
import { Book } from "../models/Book.js";
import { BookStatus } from "@reading-vault/common";
import { ReadingSession } from "../models/ReadingSession.js";

const createTransactionalClient = ({ rollbackError = null } = {}) => {
  const state = {
    commits: 0,
    rollbacks: 0,
    transactionCount: 0,
  };

  const transaction = {
    query: vi.fn().mockResolvedValue({ rows: [], rowCount: 0 }),
  };

  const client = {
    query: vi.fn().mockResolvedValue({ rows: [], rowCount: 0 }),
    withTransaction: vi.fn(async (callback) => {
      state.transactionCount += 1;

      try {
        const result = await callback(transaction);
        state.commits += 1;
        return result;
      } catch (error) {
        state.rollbacks += 1;
        if (rollbackError) {
          throw rollbackError;
        }
        throw error;
      }
    }),
  };

  return { client, transaction, state };
};

describe("Transaction Integration Tests", () => {
  let databaseHarness;
  let mockDatabaseClient;
  let mockBookRepository;
  let mockReadingSessionRepository;
  let mockBookStatusHistoryRepository;
  let service;

  const createService = (client) =>
    new LogReadingSessionService(
      client,
      mockBookRepository,
      mockReadingSessionRepository,
      mockBookStatusHistoryRepository,
    );

  beforeEach(() => {
    vi.clearAllMocks();

    databaseHarness = createTransactionalClient();
    mockDatabaseClient = databaseHarness.client;

    mockBookRepository = {
      getById: vi.fn(),
      updateStatus: vi.fn(),
    };

    mockReadingSessionRepository = {
      getTotalPagesInCycle: vi.fn(),
      create: vi.fn(),
    };

    mockBookStatusHistoryRepository = {
      create: vi.fn(),
    };

    service = createService(mockDatabaseClient);
  });

  describe("Transaction Timeout Handling", () => {
    it("should rollback transaction when operation times out", async () => {
      // Arrange
      const book = new Book({
        id: 1,
        title: "Test Book",
        totalPages: 300,
        status: BookStatus.READING,
        currentReadingCycle: 1,
        abandonedAt: null,
        startedAt: new Date(),
        finishedAt: null,
        readingScore: null,
      });

      mockBookRepository.getById.mockResolvedValue(book);
      mockReadingSessionRepository.getTotalPagesInCycle.mockResolvedValue(50);

      // Simulate timeout error from the database driver
      const timeoutError = new Error(
        "Timeout: Request failed to complete in 30000ms",
      );
      timeoutError.code = "ETIMEOUT";
      mockReadingSessionRepository.create.mockRejectedValue(timeoutError);

      const input = {
        bookId: 1,
        pagesRead: 50,
        occurredAt: new Date(),
      };

      // Act & Assert
      await expect(service.execute(input)).rejects.toThrow(timeoutError);

      // Verify transaction lifecycle through the adapter
      expect(mockDatabaseClient.withTransaction).toHaveBeenCalledTimes(1);
      expect(databaseHarness.state.transactionCount).toBe(1);
      expect(databaseHarness.state.rollbacks).toBe(1);
      expect(databaseHarness.state.commits).toBe(0);
    });

    it("should handle multiple concurrent timeout scenarios correctly", async () => {
      // Arrange
      const book = new Book({
        id: 1,
        title: "Test Book",
        totalPages: 300,
        status: BookStatus.READING,
        currentReadingCycle: 1,
        abandonedAt: null,
        startedAt: new Date(),
        finishedAt: null,
        readingScore: null,
      });

      mockBookRepository.getById.mockResolvedValue(book);
      mockReadingSessionRepository.getTotalPagesInCycle.mockResolvedValue(50);

      // Both calls time out
      const timeoutError = new Error("Timeout");
      timeoutError.code = "ETIMEOUT";
      mockReadingSessionRepository.create
        .mockRejectedValueOnce(timeoutError)
        .mockRejectedValueOnce(timeoutError);

      const input = {
        bookId: 1,
        pagesRead: 50,
        occurredAt: new Date(),
      };

      // Act - Execute two concurrent operations
      const results = await Promise.allSettled([
        service.execute(input),
        service.execute(input),
      ]);

      // Assert
      expect(results[0].status).toBe("rejected");
      expect(results[1].status).toBe("rejected");

      // Both transactions should rollback
      expect(databaseHarness.state.transactionCount).toBe(2);
      expect(databaseHarness.state.rollbacks).toBe(2);
      expect(databaseHarness.state.commits).toBe(0);
    });
  });

  describe("Deadlock Detection and Handling", () => {
    it("should rollback transaction when deadlock is detected", async () => {
      // Arrange
      const book = new Book({
        id: 1,
        title: "Test Book",
        totalPages: 300,
        status: BookStatus.READING,
        currentReadingCycle: 1,
        abandonedAt: null,
        startedAt: new Date(),
        finishedAt: null,
        readingScore: null,
      });

      mockBookRepository.getById.mockResolvedValue(book);
      mockReadingSessionRepository.getTotalPagesInCycle.mockResolvedValue(50);

      // Simulate database deadlock error
      const deadlockError = new Error("Transaction was deadlocked");
      deadlockError.code = "40P01";
      mockReadingSessionRepository.create.mockRejectedValue(deadlockError);

      const input = {
        bookId: 1,
        pagesRead: 50,
        occurredAt: new Date(),
      };

      // Act & Assert
      await expect(service.execute(input)).rejects.toThrow(deadlockError);

      // Verify transaction was rolled back
      expect(mockDatabaseClient.withTransaction).toHaveBeenCalledTimes(1);
      expect(databaseHarness.state.transactionCount).toBe(1);
      expect(databaseHarness.state.rollbacks).toBe(1);
      expect(databaseHarness.state.commits).toBe(0);
    });

    it("should handle deadlock in status update operation", async () => {
      // Arrange
      const book = new Book({
        id: 1,
        title: "Test Book",
        totalPages: 300,
        status: BookStatus.READING,
        currentReadingCycle: 1,
        abandonedAt: null,
        startedAt: new Date(),
        finishedAt: null,
        readingScore: null,
      });

      mockBookRepository.getById.mockResolvedValue(book);
      mockReadingSessionRepository.getTotalPagesInCycle.mockResolvedValue(250);

      // Session creation succeeds
      const mockSession = new ReadingSession({
        id: 1,
        bookId: 1,
        pagesRead: 50,
        readingCycle: 1,
        occurredAt: new Date(),
      });
      mockReadingSessionRepository.create.mockResolvedValue(mockSession);

      // Deadlock happens during status update (transition scenario)
      const deadlockError = new Error("Transaction deadlock");
      deadlockError.code = "40P01";
      mockBookRepository.updateStatus.mockRejectedValue(deadlockError);

      const input = {
        bookId: 1,
        pagesRead: 50,
        occurredAt: new Date(),
      };

      // Act & Assert
      await expect(service.execute(input)).rejects.toThrow(deadlockError);

      // Verify rollback occurred even though first operation succeeded
      expect(databaseHarness.state.transactionCount).toBe(1);
      expect(mockReadingSessionRepository.create).toHaveBeenCalled();
      expect(databaseHarness.state.rollbacks).toBe(1);
      expect(databaseHarness.state.commits).toBe(0);
    });
  });

  describe("Transaction Lock Timeout", () => {
    it("should handle lock timeout when waiting for resource", async () => {
      // Arrange
      const book = new Book({
        id: 1,
        title: "Test Book",
        totalPages: 300,
        status: BookStatus.READING,
        currentReadingCycle: 1,
        abandonedAt: null,
        startedAt: new Date(),
        finishedAt: null,
        readingScore: null,
      });

      mockBookRepository.getById.mockResolvedValue(book);
      mockReadingSessionRepository.getTotalPagesInCycle.mockResolvedValue(50);

      // Simulate lock timeout error from the database driver
      const lockTimeoutError = new Error(
        "Lock request timeout period exceeded",
      );
      lockTimeoutError.code = "55P03";
      mockReadingSessionRepository.create.mockRejectedValue(lockTimeoutError);

      const input = {
        bookId: 1,
        pagesRead: 50,
        occurredAt: new Date(),
      };

      // Act & Assert
      await expect(service.execute(input)).rejects.toThrow(lockTimeoutError);

      // Verify proper rollback
      expect(databaseHarness.state.transactionCount).toBe(1);
      expect(databaseHarness.state.rollbacks).toBe(1);
      expect(databaseHarness.state.commits).toBe(0);
    });
  });

  describe("Transaction Rollback Guarantees", () => {
    it("should rollback on any error during transaction", async () => {
      // Arrange
      const book = new Book({
        id: 1,
        title: "Test Book",
        totalPages: 300,
        status: BookStatus.READING,
        currentReadingCycle: 1,
        abandonedAt: null,
        startedAt: new Date(),
        finishedAt: null,
        readingScore: null,
      });

      mockBookRepository.getById.mockResolvedValue(book);
      mockReadingSessionRepository.getTotalPagesInCycle.mockResolvedValue(50);

      // Generic database error
      const databaseError = new Error("Constraint violation");
      mockReadingSessionRepository.create.mockRejectedValue(databaseError);

      const input = {
        bookId: 1,
        pagesRead: 50,
        occurredAt: new Date(),
      };

      // Act & Assert
      await expect(service.execute(input)).rejects.toThrow(databaseError);

      // Verify rollback guarantees
      expect(databaseHarness.state.transactionCount).toBe(1);
      expect(databaseHarness.state.rollbacks).toBe(1);
      expect(databaseHarness.state.commits).toBe(0);
    });

    it("should not commit if rollback fails", async () => {
      // Arrange
      const failingHarness = createTransactionalClient({
        rollbackError: new Error("Rollback failed"),
      });
      const failingService = createService(failingHarness.client);

      const book = new Book({
        id: 1,
        title: "Test Book",
        totalPages: 300,
        status: BookStatus.READING,
        currentReadingCycle: 1,
        abandonedAt: null,
        startedAt: new Date(),
        finishedAt: null,
        readingScore: null,
      });

      mockBookRepository.getById.mockResolvedValue(book);
      mockReadingSessionRepository.getTotalPagesInCycle.mockResolvedValue(50);

      const originalError = new Error("Operation failed");
      mockReadingSessionRepository.create.mockRejectedValue(originalError);

      const input = {
        bookId: 1,
        pagesRead: 50,
        occurredAt: new Date(),
      };

      // Act & Assert
      await expect(failingService.execute(input)).rejects.toThrow(
        "Rollback failed",
      );

      // Verify commit was never reached
      expect(failingHarness.state.commits).toBe(0);
      expect(failingHarness.state.rollbacks).toBe(1);
      expect(failingHarness.client.withTransaction).toHaveBeenCalledTimes(1);
    });
  });

  describe("Concurrent Transaction Conflicts", () => {
    it("should handle concurrent modifications to same resource", async () => {
      // Arrange
      const book = new Book({
        id: 1,
        title: "Test Book",
        totalPages: 300,
        status: BookStatus.READING,
        currentReadingCycle: 1,
        abandonedAt: null,
        startedAt: new Date(),
        finishedAt: null,
        readingScore: null,
      });

      mockBookRepository.getById.mockResolvedValue(book);
      mockReadingSessionRepository.getTotalPagesInCycle.mockResolvedValue(50);

      // First transaction succeeds
      const mockSession1 = new ReadingSession({
        id: 1,
        bookId: 1,
        pagesRead: 50,
        readingCycle: 1,
        occurredAt: new Date(),
      });

      // Second transaction conflicts (simulating concurrent modification)
      const conflictError = new Error("Resource locked by another transaction");
      conflictError.code = "55P03";

      mockReadingSessionRepository.create
        .mockResolvedValueOnce(mockSession1)
        .mockRejectedValueOnce(conflictError);

      const input = {
        bookId: 1,
        pagesRead: 50,
        occurredAt: new Date(),
      };

      // Act
      const results = await Promise.allSettled([
        service.execute(input),
        service.execute(input),
      ]);

      // Assert
      // One should succeed, one should fail
      expect(results[0].status).toBe("fulfilled");
      expect(results[1].status).toBe("rejected");

      // First transaction commits, second transaction rolls back
      expect(databaseHarness.state.transactionCount).toBe(2);
      expect(databaseHarness.state.commits).toBe(1);
      expect(databaseHarness.state.rollbacks).toBe(1);
    });
  });
});

describe("UpdateReadingSessionService Transaction Integration", () => {
  let harness;
  let bookRepository;
  let readingSessionRepository;
  let bookStatusHistoryRepository;
  let service;

  const buildBook = (overrides = {}) =>
    new Book({
      id: 1,
      title: "Test Book",
      totalPages: 300,
      status: BookStatus.READING,
      currentReadingCycle: 1,
      ...overrides,
    });

  const buildSession = (overrides = {}) =>
    new ReadingSession({
      id: 7,
      bookId: 1,
      readingCycle: 1,
      pagesRead: 80,
      occurredAt: new Date("2026-01-10T10:00:00Z"),
      createdAt: new Date("2026-01-10T10:00:00Z"),
      ...overrides,
    });

  beforeEach(() => {
    vi.clearAllMocks();
    harness = createTransactionalClient();

    bookRepository = {
      getById: vi.fn(async () => buildBook()),
      updateStatus: vi.fn(async () => {}),
    };
    readingSessionRepository = {
      getById: vi.fn(async () => buildSession()),
      getTotalPagesInCycleExcludingSession: vi.fn(async () => 100),
      update: vi.fn(async (session) => session),
    };
    bookStatusHistoryRepository = {
      create: vi.fn(async () => {}),
    };

    service = new UpdateReadingSessionService(
      harness.client,
      bookRepository,
      readingSessionRepository,
      bookStatusHistoryRepository,
    );
  });

  it("rolls back when the session update times out", async () => {
    const timeoutError = new Error("Timeout");
    timeoutError.code = "ETIMEOUT";
    readingSessionRepository.update.mockRejectedValueOnce(timeoutError);

    await expect(service.execute(7, { pagesRead: 40 })).rejects.toThrow(
      timeoutError,
    );

    expect(harness.state.transactionCount).toBe(1);
    expect(harness.state.rollbacks).toBe(1);
    expect(harness.state.commits).toBe(0);
  });

  it("rolls back the session update when the book status update deadlocks", async () => {
    readingSessionRepository.getTotalPagesInCycleExcludingSession.mockResolvedValueOnce(
      290,
    );
    const deadlockError = new Error("Transaction deadlock");
    deadlockError.code = "40P01";
    bookRepository.updateStatus.mockRejectedValueOnce(deadlockError);

    await expect(service.execute(7, { pagesRead: 10 })).rejects.toThrow(
      deadlockError,
    );

    expect(readingSessionRepository.update).toHaveBeenCalledTimes(1);
    expect(bookStatusHistoryRepository.create).not.toHaveBeenCalled();
    expect(harness.state.transactionCount).toBe(1);
    expect(harness.state.rollbacks).toBe(1);
    expect(harness.state.commits).toBe(0);
  });

  it("rolls back all writes when the status history insert hits a lock timeout", async () => {
    readingSessionRepository.getTotalPagesInCycleExcludingSession.mockResolvedValueOnce(
      290,
    );
    const lockTimeoutError = new Error("Lock timeout");
    lockTimeoutError.code = "55P03";
    bookStatusHistoryRepository.create.mockRejectedValueOnce(lockTimeoutError);

    await expect(service.execute(7, { pagesRead: 10 })).rejects.toThrow(
      lockTimeoutError,
    );

    expect(readingSessionRepository.update).toHaveBeenCalledTimes(1);
    expect(bookRepository.updateStatus).toHaveBeenCalledTimes(1);
    expect(harness.state.transactionCount).toBe(1);
    expect(harness.state.rollbacks).toBe(1);
    expect(harness.state.commits).toBe(0);
  });

  it("never commits when rollback fails after a write error", async () => {
    const failingHarness = createTransactionalClient({
      rollbackError: new Error("Rollback failed"),
    });
    const failingService = new UpdateReadingSessionService(
      failingHarness.client,
      bookRepository,
      readingSessionRepository,
      bookStatusHistoryRepository,
    );
    readingSessionRepository.update.mockRejectedValueOnce(
      new Error("Operation failed"),
    );

    await expect(failingService.execute(7, { pagesRead: 40 })).rejects.toThrow(
      "Rollback failed",
    );

    expect(failingHarness.state.transactionCount).toBe(1);
    expect(failingHarness.state.rollbacks).toBe(1);
    expect(failingHarness.state.commits).toBe(0);
  });

  it("handles concurrent edits where one conflicts with a lock timeout", async () => {
    const conflictError = new Error("Resource locked by another transaction");
    conflictError.code = "55P03";
    readingSessionRepository.update
      .mockImplementationOnce(async (session) => session)
      .mockRejectedValueOnce(conflictError);

    const results = await Promise.allSettled([
      service.execute(7, { pagesRead: 40 }),
      service.execute(7, { pagesRead: 50 }),
    ]);

    expect(results[0].status).toBe("fulfilled");
    expect(results[1].status).toBe("rejected");
    expect(harness.state.transactionCount).toBe(2);
    expect(harness.state.commits).toBe(1);
    expect(harness.state.rollbacks).toBe(1);
  });
});
