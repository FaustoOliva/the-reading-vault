/**
 * Reading Route Routes
 * Defines HTTP routes for yearly reading route operations.
 *
 * Responsibilities:
 * - Declare HTTP routes
 * - Bind routes to controller methods
 * - Apply route-level middlewares
 *
 * Rules:
 * - No business logic
 * - No validation
 * - No error handling
 */

import { Router } from "express";
import { ReadingRoutesController } from "../controllers/readingRoutesController.js";
import { loggerMiddleware } from "../middlewares/loggerMiddleware.js";

export default function readingRouteRoutes(getController) {
  const router = Router();
  router.use(loggerMiddleware);

  /**
   * GET /reading-routes/active
   * Returns the active route for a year, or the latest active route
   * Query params: year?
   */
  router.get("/reading-routes/active", (req, res, next) =>
    getController(ReadingRoutesController).getActiveRoute(req, res, next),
  );

  /**
   * PATCH /reading-routes/items/:itemId
   * Moves, reorders, annotates or skips a route item
   */
  router.patch("/reading-routes/items/:itemId", (req, res, next) =>
    getController(ReadingRoutesController).updateItem(req, res, next),
  );

  /**
   * DELETE /reading-routes/items/:itemId
   * Removes a book from its reading route
   */
  router.delete("/reading-routes/items/:itemId", (req, res, next) =>
    getController(ReadingRoutesController).removeItem(req, res, next),
  );

  /**
   * GET /reading-routes/:id
   * Returns a reading route with items and derived progress
   */
  router.get("/reading-routes/:id", (req, res, next) =>
    getController(ReadingRoutesController).getRouteById(req, res, next),
  );

  /**
   * POST /reading-routes
   * Creates a yearly reading route
   * Body: { name, year }
   */
  router.post("/reading-routes", (req, res, next) =>
    getController(ReadingRoutesController).createRoute(req, res, next),
  );

  /**
   * PATCH /reading-routes/:id
   * Renames or archives a reading route
   * Body: { name?, status? }
   */
  router.patch("/reading-routes/:id", (req, res, next) =>
    getController(ReadingRoutesController).updateRoute(req, res, next),
  );

  /**
   * POST /reading-routes/:id/items
   * Adds an existing book to the route
   * Body: { bookId, plannedMonth, position?, note?, skipped? }
   */
  router.post("/reading-routes/:id/items", (req, res, next) =>
    getController(ReadingRoutesController).addItem(req, res, next),
  );

  return router;
}
