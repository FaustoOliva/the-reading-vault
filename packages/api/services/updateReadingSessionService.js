/**
 * UpdateReadingSessionService (Command Use Case)
 * Edits a reading session's pagesRead and/or occurredAt
 *
 * Responsibilities:
 * - Load the session and its book
 * - Enforce session immutability for finalized cycles (via ReadingSession entity)
 * - Revalidate the total pages constraint and book transition
 *   (via Book entity)
 * - Orchestrate repositories within a transaction
 *
 * Rules:
 * - Framework-agnostic
 * - No validation (handled by controller / MCP boundary)
 * - No domain logic (delegated to ReadingSession and Book entities)
 * - Transactional (mutates: ReadingSessions, Books, BookStatusHistory)
 * - Returns updated ReadingSession entity
 */

import { NotFoundError, BadRequestError } from "../errors/index.js";

export class UpdateReadingSessionService {
  constructor(
    databaseClient,
    bookRepository,
    readingSessionRepository,
    bookStatusHistoryRepository,
  ) {
    this.databaseClient = databaseClient;
    this.bookRepository = bookRepository;
    this.readingSessionRepository = readingSessionRepository;
    this.bookStatusHistoryRepository = bookStatusHistoryRepository;
  }

  /**
   * Execute UpdateReadingSession use case
   * @param {number} sessionId - Session ID to edit
   * @param {Object} input - { pagesRead?, occurredAt? }
   * @returns {Promise<ReadingSession>}
   */
  async execute(sessionId, input) {
    const { pagesRead, occurredAt } = input;

    // Step 1: Load session
    const session = await this.readingSessionRepository.getById(sessionId);

    if (!session) {
      throw new NotFoundError("ReadingSession", sessionId);
    }

    // Step 2: Load book
    const book = await this.bookRepository.getById(session.bookId);

    if (!book) {
      throw new NotFoundError("Book", session.bookId);
    }

    // Step 3: Guard Clause - Immutable finalized cycles
    session.ensureEditable(book);

    const isPagesUpdate = pagesRead !== undefined;
    let transition = null;

    if (isPagesUpdate) {
      // Step 4: Get cycle total excluding this session
      const totalExcludingSession =
        await this.readingSessionRepository.getTotalPagesInCycleExcludingSession(
          session.bookId,
          session.readingCycle,
          session.id,
        );

      // Step 5: Validate pages constraint - Delegate to Book entity
      if (!book.canAcceptPages(totalExcludingSession, pagesRead)) {
        throw new BadRequestError(
          `Pages read (${pagesRead}) would exceed total pages. Current cycle total without this session: ${totalExcludingSession}, Total: ${book.totalPages}`,
          "PagesValidation",
        );
      }

      // Step 6: Calculate transition - Delegate to Book entity
      const totalPagesBeforeEdit = totalExcludingSession + session.pagesRead;
      transition = book.calculateSessionEditTransition(
        totalPagesBeforeEdit,
        totalExcludingSession + pagesRead,
      );
    }

    // Step 7: Apply validated changes to entity
    session.applyChanges({ pagesRead, occurredAt });

    // Step 8: Run writes inside a single transaction
    return await this.databaseClient.withTransaction(async (transaction) => {
      // 8.1 Update ReadingSession
      const updatedSession = await this.readingSessionRepository.update(
        session,
        transaction,
      );

      // 8.2 Update Book if status changed
      if (transition && transition.shouldTransition) {
        await this.bookRepository.updateStatus(
          book.id,
          transition.newStatus,
          transition.newCycle,
          transaction,
        );

        // 8.3 Insert BookStatusHistory
        await this.bookStatusHistoryRepository.create(
          {
            bookId: book.id,
            oldStatus: transition.oldStatus,
            newStatus: transition.newStatus,
            readingCycle: transition.newCycle,
          },
          transaction,
        );
      }

      return updatedSession;
    });
  }
}
