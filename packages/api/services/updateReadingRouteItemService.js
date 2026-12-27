/**
 * UpdateReadingRouteItemService (Command Use Case)
 * Reschedules, reorders, annotates or skips an item inside a route.
 *
 * Rules:
 * - Framework-agnostic
 * - No validation (handled by controller)
 * - Domain rules delegated to ReadingRoute and ReadingRouteItem entities
 * - Transactional (mutates: ReadingRouteItems)
 */

import { NotFoundError } from "../errors/index.js";

export class UpdateReadingRouteItemService {
  constructor(databaseClient, readingRouteRepository) {
    this.databaseClient = databaseClient;
    this.readingRouteRepository = readingRouteRepository;
  }

  /**
   * Execute UpdateReadingRouteItem use case
   * @param {number} itemId
   * @param {Object} changes - { plannedMonth?, position?, note?, skipped? }
   * @returns {Promise<ReadingRouteItem>}
   */
  async execute(itemId, changes) {
    const item = await this.readingRouteRepository.getItemById(itemId);

    if (!item) {
      throw new NotFoundError("ReadingRouteItem", itemId);
    }

    const route = await this.readingRouteRepository.getById(item.routeId);

    if (!route) {
      throw new NotFoundError("ReadingRoute", item.routeId);
    }

    route.ensureCanBeModified();
    item.applyChanges(changes);

    await this.databaseClient.withTransaction((transaction) =>
      this.readingRouteRepository.updateItem(item, transaction),
    );

    return this.readingRouteRepository.getItemById(itemId);
  }
}
