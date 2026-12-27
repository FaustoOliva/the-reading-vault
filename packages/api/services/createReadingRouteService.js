/**
 * CreateReadingRouteService (Command Use Case)
 * Creates a yearly reading route in ACTIVE status.
 *
 * Rules:
 * - Framework-agnostic
 * - No validation (handled by controller)
 * - Transactional (mutates: ReadingRoutes)
 * - Only one ACTIVE route is allowed per year
 */

import { ConflictError } from "../errors/index.js";

export class CreateReadingRouteService {
  constructor(databaseClient, readingRouteRepository) {
    this.databaseClient = databaseClient;
    this.readingRouteRepository = readingRouteRepository;
  }

  /**
   * Execute CreateReadingRoute use case
   * @param {Object} input - { name, year }
   * @returns {Promise<ReadingRoute>}
   */
  async execute({ name, year }) {
    const existingRoute = await this.readingRouteRepository.getActive(year);

    if (existingRoute) {
      throw new ConflictError(
        `An active reading route already exists for year ${year}`,
        "ReadingRoute",
      );
    }

    const createdRoute = await this.databaseClient.withTransaction(
      (transaction) =>
        this.readingRouteRepository.create(
          { name, year, status: "ACTIVE" },
          transaction,
        ),
    );

    return this.readingRouteRepository.getById(createdRoute.id);
  }
}
