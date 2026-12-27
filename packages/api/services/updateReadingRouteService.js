/**
 * UpdateReadingRouteService (Command Use Case)
 * Renames or archives a reading route.
 *
 * Rules:
 * - Framework-agnostic
 * - No validation (handled by controller)
 * - Transactional (mutates: ReadingRoutes)
 * - Only one ACTIVE route is allowed per year
 */

import { ConflictError, NotFoundError } from "../errors/index.js";

export class UpdateReadingRouteService {
  constructor(databaseClient, readingRouteRepository) {
    this.databaseClient = databaseClient;
    this.readingRouteRepository = readingRouteRepository;
  }

  /**
   * Execute UpdateReadingRoute use case
   * @param {number} routeId
   * @param {Object} changes - { name?, status? }
   * @returns {Promise<ReadingRoute>}
   */
  async execute(routeId, changes) {
    const route = await this.readingRouteRepository.getById(routeId);

    if (!route) {
      throw new NotFoundError("ReadingRoute", routeId);
    }

    if (changes.status === "ACTIVE") {
      const activeRoute = await this.readingRouteRepository.getActive(
        route.year,
      );

      if (activeRoute && activeRoute.id !== route.id) {
        throw new ConflictError(
          `An active reading route already exists for year ${route.year}`,
          "ReadingRoute",
        );
      }
    }

    route.applyChanges(changes);

    await this.databaseClient.withTransaction((transaction) =>
      this.readingRouteRepository.update(route, transaction),
    );

    return this.readingRouteRepository.getById(routeId);
  }
}
