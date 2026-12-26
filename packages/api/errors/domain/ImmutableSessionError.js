import { ForbiddenError } from "../http/ForbiddenError.js";

/**
 * ImmutableSessionError
 * Thrown when trying to modify a reading session that belongs to a finalized cycle
 * HTTP Status: 403 Forbidden
 */
export class ImmutableSessionError extends ForbiddenError {
  constructor(sessionId, sessionCycle, currentReadingCycle) {
    super(
      "Cannot modify sessions in completed reading cycles.",
      "ReadingSession",
    );
    this.sessionId = sessionId;
    this.sessionCycle = sessionCycle;
    this.currentReadingCycle = currentReadingCycle;
  }
}
