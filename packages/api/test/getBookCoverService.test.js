/**
 * GetBookCoverService Test Suite
 * Covers resolving a book cover by the book's ISBN
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import { GetBookCoverService } from "../services/getBookCoverService.js";
import { NotFoundError } from "../errors/http/NotFoundError.js";
import { Book } from "../models/Book.js";
import { BookStatus } from "@reading-vault/common";

describe("GetBookCoverService", () => {
  let service;
  let mockBookRepository;
  let mockBookCoverStorage;

  beforeEach(() => {
    vi.clearAllMocks();

    mockBookRepository = {
      getById: vi.fn(),
    };

    mockBookCoverStorage = {
      findByIsbn: vi.fn(),
    };

    service = new GetBookCoverService(mockBookRepository, mockBookCoverStorage);
  });

  it("returns the stored cover resolved by the book ISBN", async () => {
    const book = new Book({
      id: 61,
      title: "El Perro de los Baskerville",
      isbn: "9788415171416",
      status: BookStatus.COMPLETED,
      currentReadingCycle: 1,
      totalPages: 182,
    });
    const cover = { buffer: Buffer.from("cover"), contentType: "image/jpeg" };

    mockBookRepository.getById.mockResolvedValue(book);
    mockBookCoverStorage.findByIsbn.mockResolvedValue(cover);

    const result = await service.execute(61);

    expect(mockBookRepository.getById).toHaveBeenCalledWith(61);
    expect(mockBookCoverStorage.findByIsbn).toHaveBeenCalledWith(
      "9788415171416",
    );
    expect(result).toEqual(cover);
  });

  it("throws NotFoundError when the book does not exist", async () => {
    mockBookRepository.getById.mockResolvedValue(null);

    await expect(service.execute(999)).rejects.toThrow(NotFoundError);
    expect(mockBookCoverStorage.findByIsbn).not.toHaveBeenCalled();
  });

  it("throws NotFoundError when no cover is stored for the ISBN", async () => {
    const book = new Book({
      id: 61,
      title: "El Perro de los Baskerville",
      isbn: "0000000000000",
      status: BookStatus.COMPLETED,
      currentReadingCycle: 1,
      totalPages: 182,
    });

    mockBookRepository.getById.mockResolvedValue(book);
    mockBookCoverStorage.findByIsbn.mockResolvedValue(null);

    await expect(service.execute(61)).rejects.toThrow(NotFoundError);
  });
});
