/**
 * BookCoverStorage
 * Resolves curated book cover images stored as local assets.
 *
 * Responsibilities:
 * - Find a stored cover by normalized ISBN
 * - Return the image buffer and MIME type
 *
 * Rules:
 * - Covers are keyed by ISBN, not by book id, so re-reads and cycles reuse them
 * - Missing covers return null; callers decide how to fall back
 */

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const COVERS_DIRECTORY = fileURLToPath(
  new URL("../assets/covers/", import.meta.url),
);

const MIME_TYPES_BY_EXTENSION = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

function normalizeIsbn(isbn) {
  if (!isbn) {
    return null;
  }

  const normalized = String(isbn)
    .replace(/[^0-9Xx]/g, "")
    .toUpperCase();

  return normalized || null;
}

export class BookCoverStorage {
  constructor(directory = COVERS_DIRECTORY) {
    this.directory = directory;
  }

  /**
   * Find a stored cover for an ISBN
   * @param {string|null} isbn
   * @returns {Promise<{buffer: Buffer, contentType: string}|null>}
   */
  async findByIsbn(isbn) {
    const normalizedIsbn = normalizeIsbn(isbn);

    if (!normalizedIsbn) {
      return null;
    }

    for (const [extension, contentType] of Object.entries(
      MIME_TYPES_BY_EXTENSION,
    )) {
      const filePath = path.join(
        this.directory,
        `${normalizedIsbn}${extension}`,
      );

      try {
        const buffer = await readFile(filePath);
        return { buffer, contentType };
      } catch (error) {
        if (error.code !== "ENOENT") {
          throw error;
        }
      }
    }

    return null;
  }
}
