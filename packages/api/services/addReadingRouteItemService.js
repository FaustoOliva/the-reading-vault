/**
 * AddReadingRouteItemService (Command Use Case)
 * Adds an existing book to a reading route for a planned month.
 *
 * Rules:
 * - Framework-agnostic
 * - No validation (handled by controller)
 * - Domain rules delegated to ReadingRoute entity
 * - Transactional (mutates: ReadingRouteItems)
 */

import { NotFoundError } from "../errors/index.js";

export class AddReadingRouteItemService {
  constructor(databaseClient, readingRouteRepository, bookRepository) {
    this.databaseClient = databaseClient;
    this.readingRouteRepository = readingRouteRepository;
    this.bookRepository = bookRepository;
  }

  /**
   * Execute AddReadingRouteItem use case
   * @param {number} routeId
   * @param {Object} input - { bookId, plannedMonth, position?, note?, skipped? }
   * @returns {Promise<ReadingRouteItem>}
   */
  async execute(routeId, input) {
    const route = await this.readingRouteRepository.getById(routeId);

    if (!route) {
      throw new NotFoundError("ReadingRoute", routeId);
    }

    route.ensureCanBeModified();

    const book = await this.bookRepository.getById(input.bookId);

    if (!book) {
      throw new NotFoundError("Book", input.bookId);
    }

    route.ensureBookCanBeAdded(input.bookId);

    const position =
      input.position ??
      (await this.readingRouteRepository.getNextPosition(
        routeId,
        input.plannedMonth,
      ));

    const itemId = await this.databaseClient.withTransaction((transaction) =>
      this.readingRouteRepository.addItem(
        {
          routeId,
          bookId: input.bookId,
          plannedMonth: input.plannedMonth,
          position,
          note: input.note ?? null,
          skipped: input.skipped ?? false,
        },
        transaction,
      ),
    );

    return this.readingRouteRepository.getItemById(itemId);
  }
}
