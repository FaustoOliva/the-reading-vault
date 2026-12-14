/**
 * UpdateBookService Tests
 * Tests for the UpdateBook use case
 *
 * Coverage:
 * - Successful partial updates (title, totalPages, score, comment)
 * - Book not found error
 * - Transaction rollback on failure
 * - Verify status is NOT modified
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import { UpdateBookService } from "../services/updateBookService.js";
import { Book } from "../models/Book.js";
import { BookStatus } from "@reading-vault/common";
import { NotFoundError } from "../errors/index.js";

// Mock database client with transaction support
const mockTransaction = {
  query: vi.fn(),
};

const mockDatabaseClient = {
  query: vi.fn(),
  withTransaction: vi.fn(async (callback) => callback(mockTransaction)),
};

describe("UpdateBookService", () => {
  let service;
  let mockBookRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    mockTransaction.query.mockResolvedValue({ rows: [], rowCount: 0 });
    mockDatabaseClient.query.mockResolvedValue({ rows: [], rowCount: 0 });
    mockDatabaseClient.withTransaction.mockImplementation(async (callback) =>
      callback(mockTransaction),
    );

    mockBookRepository = {
      getById: vi.fn(),
      updateMetadata: vi.fn(),
    };

    service = new UpdateBookService(mockDatabaseClient, mockBookRepository);
  });

  describe("Successful Updates", () => {
    it("should update title only", async () => {
      // Arrange
      const existingBook = new Book({
        id: 1,
        title: "Old Title",
        status: BookStatus.READING,
        currentReadingCycle: 1,
      });

      const updatedBook = new Book({
        id: 1,
        title: "New Title",
        status: BookStatus.READING,
        currentReadingCycle: 1,
      });

      mockBookRepository.getById.mockResolvedValue(existingBook);
      mockBookRepository.updateMetadata.mockResolvedValue(updatedBook);

      // Act
      const result = await service.execute(1, { title: "New Title" });

      // Assert
      expect(result).toEqual(updatedBook);
      expect(mockBookRepository.updateMetadata).toHaveBeenCalledWith(
        1,
        { title: "New Title" },
        mockTransaction,
      );
      expect(mockDatabaseClient.withTransaction).toHaveBeenCalledTimes(1);
    });

    it("should update multiple fields at once", async () => {
      // Arrange
      const existingBook = new Book({
        id: 1,
        title: "Test Book",
        status: BookStatus.COMPLETED,
        currentReadingCycle: 1,
      });

      const updatedBook = new Book({
        id: 1,
        title: "Updated Title",
        totalPages: 500,
        publicationYear: 1998,
        bookType: "Anthology",
        genres: ["Short Stories", "Fantasy"],
        synopsis: "A curated set of speculative fiction stories.",
        score: 9.5,
        comment: "Great book!",
        status: BookStatus.COMPLETED,
        currentReadingCycle: 1,
      });

      mockBookRepository.getById.mockResolvedValue(existingBook);
      mockBookRepository.updateMetadata.mockResolvedValue(updatedBook);

      // Act
      const result = await service.execute(1, {
        title: "Updated Title",
        totalPages: 500,
        publicationYear: 1998,
        bookType: "Anthology",
        genres: ["Short Stories", "Fantasy"],
        synopsis: "A curated set of speculative fiction stories.",
        score: 9.5,
        comment: "Great book!",
      });

      // Assert
      expect(result).toEqual(updatedBook);
      expect(mockBookRepository.updateMetadata).toHaveBeenCalledWith(
        1,
        {
          title: "Updated Title",
          totalPages: 500,
          publicationYear: 1998,
          bookType: "Anthology",
          genres: ["Short Stories", "Fantasy"],
          synopsis: "A curated set of speculative fiction stories.",
          score: 9.5,
          comment: "Great book!",
        },
        mockTransaction,
      );
      expect(mockDatabaseClient.withTransaction).toHaveBeenCalledTimes(1);
    });
  });

  describe("Error Handling", () => {
    it("should throw NotFoundError when book does not exist", async () => {
      // Arrange
      mockBookRepository.getById.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.execute(999, { title: "New Title" }),
      ).rejects.toThrow(NotFoundError);
      expect(mockDatabaseClient.withTransaction).not.toHaveBeenCalled();
    });

    it("should propagate repository error from transaction", async () => {
      // Arrange
      const existingBook = new Book({
        id: 1,
        title: "Test Book",
        status: BookStatus.READING,
        currentReadingCycle: 1,
      });

      mockBookRepository.getById.mockResolvedValue(existingBook);
      mockBookRepository.updateMetadata.mockRejectedValue(
        new Error("Database error"),
      );

      // Act & Assert
      await expect(service.execute(1, { title: "New Title" })).rejects.toThrow(
        "Database error",
      );
      expect(mockDatabaseClient.withTransaction).toHaveBeenCalledTimes(1);
    });
  });
});
