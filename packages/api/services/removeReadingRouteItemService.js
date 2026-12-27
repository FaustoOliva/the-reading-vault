/**
 * RemoveReadingRouteItemService (Command Use Case)
 * Removes a book from a reading route.
 *
 * Rules:
 * - Framework-agnostic
 * - No validation (handled by controller)
 * - Domain rules delegated to ReadingRoute entity
 * - Transactional (mutates: ReadingRouteItems)
 */

import { NotFoundError } from "../errors/index.js";

export class RemoveReadingRouteItemService {
  constructor(databaseClient, readingRouteRepository) {
    this.databaseClient = databaseClient;
    this.readingRouteRepository = readingRouteRepository;
  }

  /**
   * Execute RemoveReadingRouteItem use case
   * @param {number} itemId
   * @returns {Promise<{id: number}>}
   */
  async execute(itemId) {
    const item = await this.readingRouteRepository.getItemById(itemId);

    if (!item) {
      throw new NotFoundError("ReadingRouteItem", itemId);
    }

    const route = await this.readingRouteRepository.getById(item.routeId);

    if (!route) {
      throw new NotFoundError("ReadingRoute", item.routeId);
    }

    route.ensureCanBeModified();

    await this.databaseClient.withTransaction((transaction) =>
      this.readingRouteRepository.deleteItem(itemId, transaction),
    );

    return { id: itemId };
  }
}
