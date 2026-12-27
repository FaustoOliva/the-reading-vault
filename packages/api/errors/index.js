/**
 * Exportación centralizada de todos los errores
 * Usar: import { NotFoundError, BadRequestError } from '../errors/index.js';
 */

// Base
export { AppError } from "./base/AppError.js";

// HTTP Errors
export { BadRequestError } from "./http/BadRequestError.js";
export { NotFoundError } from "./http/NotFoundError.js";
export { ConflictError } from "./http/ConflictError.js";
export { ForbiddenError } from "./http/ForbiddenError.js";

// Domain Errors
export { BookClosedError } from "./domain/BookClosedError.js";
export { BookPendingReviewError } from "./domain/BookPendingReviewError.js";
export { InvalidStateTransitionError } from "./domain/InvalidStateTransitionError.js";
export { MissingScoreError } from "./domain/MissingScoreError.js";
export { ImmutableSessionError } from "./domain/ImmutableSessionError.js";
export { InsufficientPagesError } from "./domain/InsufficientPagesError.js";
export { ReadingRouteArchivedError } from "./domain/ReadingRouteArchivedError.js";
export { DuplicateRouteBookError } from "./domain/DuplicateRouteBookError.js";
export {
  OpenAIUnavailableError,
  OpenAITimeoutError,
  OpenAIRateLimitError,
  OpenAIInvalidAPIKeyError,
} from "./domain/openAIErrors.js";
export {
  EmptyVaultError,
  InsufficientDataError,
  ReaderProfileMinimumBooksError,
} from "./domain/aiRecommendationErrors.js";
