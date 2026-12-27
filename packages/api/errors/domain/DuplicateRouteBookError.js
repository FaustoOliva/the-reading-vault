import { AppError } from "../base/AppError.js";

/**
 * Domain error raised when a book is added twice to the same reading route
 */
export class DuplicateRouteBookError extends AppError {
  constructor(routeId, bookId) {
    super(`Book ${bookId} is already part of reading route ${routeId}`, 409);
    this.routeId = routeId;
    this.bookId = bookId;
  }
}
