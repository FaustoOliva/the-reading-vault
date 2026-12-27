/**
 * GetReadingRouteService (Query Use Case)
 * Retrieves a reading route by id, or the active route for a year (or the
 * latest active route when no year is provided).
 */

import { NotFoundError } from "../errors/index.js";

export class GetReadingRouteService {
  constructor(readingRouteRepository) {
    this.readingRouteRepository = readingRouteRepository;
  }

  /**
   * Execute GetReadingRoute use case
   * @param {Object} input - { routeId?, year? }
   * @returns {Promise<ReadingRoute|null>}
   */
  async execute({ routeId, year } = {}) {
    if (routeId !== undefined && routeId !== null) {
      const route = await this.readingRouteRepository.getById(routeId);

      if (!route) {
        throw new NotFoundError("ReadingRoute", routeId);
      }

      return route;
    }

    return this.readingRouteRepository.getActive(year ?? null);
  }
}
