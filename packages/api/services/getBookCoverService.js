/**
 * GetBookCoverService (Query Use Case)
 * Returns the stored cover image of a single book.
 *
 * Responsibilities:
 * - Load the book to obtain its ISBN
 * - Ask the cover storage for the matching image
 *
 * Rules:
 * - Framework-agnostic
 * - No validation (handled by controller)
 * - Throws NotFoundError if the book or its cover does not exist
 */

import { NotFoundError } from "../errors/index.js";

export class GetBookCoverService {
  constructor(bookRepository, bookCoverStorage) {
    this.bookRepository = bookRepository;
    this.bookCoverStorage = bookCoverStorage;
  }

  /**
   * Execute GetBookCover use case
   * @param {number} bookId - Book ID
   * @returns {Promise<{buffer: Buffer, contentType: string}>}
   */
  async execute(bookId) {
    const book = await this.bookRepository.getById(bookId);

    if (!book) {
      throw new NotFoundError("Book", bookId);
    }

    const cover = await this.bookCoverStorage.findByIsbn(book.isbn);

    if (!cover) {
      throw new NotFoundError("BookCover", bookId);
    }

    return cover;
  }
}
