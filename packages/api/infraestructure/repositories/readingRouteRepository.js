/**
 * ReadingRouteRepository
 * Handles data persistence operations for ReadingRoute and its items.
 *
 * Responsibilities:
 * - Query reading routes and their planned items
 * - Translate joined records into ReadingRoute and ReadingRouteItem entities
 * - Persist route and item changes inside explicit transactions
 *
 * Rules:
 * - No business logic
 * - No HTTP concerns
 * - Receives DB transaction explicitly when mutating
 */

import { ReadingRoute } from "../../models/ReadingRoute.js";
import { ReadingRouteItem } from "../../models/ReadingRouteItem.js";

const ROUTE_SELECT = `
  SELECT
    id,
    name,
    year,
    status,
    created_at
  FROM ReadingRoutes
`;

const ROUTE_ITEM_SELECT = `
  SELECT
    rri.id,
    rri.route_id,
    rri.book_id,
    rri.planned_month,
    rri.position,
    rri.note,
    rri.skipped,
    b.title AS book_title,
    a.name AS author_name,
    b.total_pages AS book_total_pages,
    bs.internal_code AS book_status,
    b.current_reading_cycle AS book_current_reading_cycle,
    COALESCE(cycle_pages.pages_read, 0) AS pages_read_in_current_cycle,
    b.score AS book_score
  FROM ReadingRouteItems rri
  INNER JOIN Books b ON b.id = rri.book_id
  INNER JOIN Authors a ON a.id = b.author_id
  INNER JOIN BookStatuses bs ON bs.id = b.status_id
  LEFT JOIN LATERAL (
    SELECT SUM(rs.pages_read) AS pages_read
    FROM ReadingSessions rs
    WHERE rs.book_id = b.id
      AND rs.reading_cycle = b.current_reading_cycle
  ) cycle_pages ON true
`;

export class ReadingRouteRepository {
  constructor(databaseClient) {
    this.databaseClient = databaseClient;
  }

  /**
   * Get a route with all its items by id
   * @param {number} routeId
   * @returns {Promise<ReadingRoute|null>}
   */
  async getById(routeId) {
    const result = await this.databaseClient.query(
      `${ROUTE_SELECT} WHERE id = @routeId`,
      { routeId },
    );

    if (!result.rows[0]) {
      return null;
    }

    const items = await this.getItemsByRouteId(routeId);
    return ReadingRoute.fromDatabase(result.rows[0], items);
  }

  /**
   * Get the active route for a specific year, or the latest active route.
   * @param {number|null} year
   * @returns {Promise<ReadingRoute|null>}
   */
  async getActive(year = null) {
    const result =
      year === null || year === undefined
        ? await this.databaseClient.query(
            `${ROUTE_SELECT} WHERE status = 'ACTIVE' ORDER BY year DESC, id DESC LIMIT 1`,
          )
        : await this.databaseClient.query(
            `${ROUTE_SELECT} WHERE status = 'ACTIVE' AND year = @year ORDER BY id DESC LIMIT 1`,
            { year },
          );

    if (!result.rows[0]) {
      return null;
    }

    return this.getById(result.rows[0].id);
  }

  /**
   * Get all items for a route ordered by planned month and position
   * @param {number} routeId
   * @returns {Promise<ReadingRouteItem[]>}
   */
  async getItemsByRouteId(routeId) {
    const result = await this.databaseClient.query(
      `${ROUTE_ITEM_SELECT}
       WHERE rri.route_id = @routeId
       ORDER BY rri.planned_month ASC, rri.position ASC, rri.id ASC`,
      { routeId },
    );

    return result.rows.map((record) => ReadingRouteItem.fromDatabase(record));
  }

  /**
   * Get one item with its joined book snapshot
   * @param {number} itemId
   * @returns {Promise<ReadingRouteItem|null>}
   */
  async getItemById(itemId) {
    const result = await this.databaseClient.query(
      `${ROUTE_ITEM_SELECT} WHERE rri.id = @itemId`,
      { itemId },
    );

    if (!result.rows[0]) {
      return null;
    }

    return ReadingRouteItem.fromDatabase(result.rows[0]);
  }

  /**
   * Create a route within a transaction
   * @param {Object} data - { name, year, status }
   * @param {Object} transaction
   * @returns {Promise<ReadingRoute>}
   */
  async create(data, transaction) {
    const result = await transaction.query(
      `INSERT INTO ReadingRoutes (name, year, status)
       VALUES (@name, @year, @status)
       RETURNING id, name, year, status, created_at`,
      {
        name: data.name,
        year: data.year,
        status: data.status ?? "ACTIVE",
      },
    );

    return ReadingRoute.fromDatabase(result.rows[0], []);
  }

  /**
   * Update route-level fields within a transaction
   * @param {ReadingRoute} route
   * @param {Object} transaction
   * @returns {Promise<ReadingRoute>}
   */
  async update(route, transaction) {
    const result = await transaction.query(
      `UPDATE ReadingRoutes
       SET name = @name, status = @status
       WHERE id = @routeId
       RETURNING id, name, year, status, created_at`,
      {
        routeId: route.id,
        name: route.name,
        status: route.status,
      },
    );

    return ReadingRoute.fromDatabase(result.rows[0], route.items);
  }

  /**
   * Get the next position for an item in a given month
   * @param {number} routeId
   * @param {number} plannedMonth
   * @returns {Promise<number>}
   */
  async getNextPosition(routeId, plannedMonth) {
    const result = await this.databaseClient.query(
      `SELECT COALESCE(MAX(position), -1) + 1 AS next_position
       FROM ReadingRouteItems
       WHERE route_id = @routeId AND planned_month = @plannedMonth`,
      { routeId, plannedMonth },
    );

    return result.rows[0].next_position;
  }

  /**
   * Insert a route item within a transaction
   * @param {Object} data - { routeId, bookId, plannedMonth, position, note, skipped }
   * @param {Object} transaction
   * @returns {Promise<number>} Inserted item id
   */
  async addItem(data, transaction) {
    const result = await transaction.query(
      `INSERT INTO ReadingRouteItems
         (route_id, book_id, planned_month, position, note, skipped)
       VALUES (@routeId, @bookId, @plannedMonth, @position, @note, @skipped)
       RETURNING id`,
      {
        routeId: data.routeId,
        bookId: data.bookId,
        plannedMonth: data.plannedMonth,
        position: data.position,
        note: data.note ?? null,
        skipped: Boolean(data.skipped),
      },
    );

    return result.rows[0].id;
  }

  /**
   * Update a route item within a transaction
   * @param {ReadingRouteItem} item
   * @param {Object} transaction
   * @returns {Promise<void>}
   */
  async updateItem(item, transaction) {
    await transaction.query(
      `UPDATE ReadingRouteItems
       SET planned_month = @plannedMonth,
           position = @position,
           note = @note,
           skipped = @skipped
       WHERE id = @itemId`,
      {
        itemId: item.id,
        plannedMonth: item.plannedMonth,
        position: item.position,
        note: item.note ?? null,
        skipped: Boolean(item.skipped),
      },
    );
  }

  /**
   * Delete a route item within a transaction
   * @param {number} itemId
   * @param {Object} transaction
   * @returns {Promise<void>}
   */
  async deleteItem(itemId, transaction) {
    await transaction.query(
      "DELETE FROM ReadingRouteItems WHERE id = @itemId",
      { itemId },
    );
  }
}
