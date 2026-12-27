/**
 * ReadingRoutesController
 * Handles HTTP requests for yearly reading routes.
 *
 * Responsibilities:
 * - Validate input using Zod
 * - Call services
 * - Format HTTP responses
 * - Forward errors to global middleware
 *
 * Rules:
 * - No business logic
 * - Validation only happens here
 * - No domain error creation
 */

import { z } from "zod";
import {
  addReadingRouteItemBaseSchema,
  createReadingRouteBaseSchema,
  updateReadingRouteBaseSchema,
  updateReadingRouteItemBaseSchema,
} from "@reading-vault/common";
import { forBodyParams } from "../adapters/zodAdapters.js";

const idParamSchema = z.coerce.number().int().positive();

const activeRouteQuerySchema = z
  .object({
    year: z.coerce.number().int().min(1000).max(9999).optional(),
  })
  .strict();

const createRouteBodySchema = forBodyParams(createReadingRouteBaseSchema);
const updateRouteBodySchema = forBodyParams(updateReadingRouteBaseSchema);
const addItemBodySchema = forBodyParams(addReadingRouteItemBaseSchema);
const updateItemBodySchema = forBodyParams(updateReadingRouteItemBaseSchema);

export class ReadingRoutesController {
  constructor(
    getReadingRouteService,
    createReadingRouteService,
    updateReadingRouteService,
    addReadingRouteItemService,
    updateReadingRouteItemService,
    removeReadingRouteItemService,
  ) {
    this.getReadingRouteService = getReadingRouteService;
    this.createReadingRouteService = createReadingRouteService;
    this.updateReadingRouteService = updateReadingRouteService;
    this.addReadingRouteItemService = addReadingRouteItemService;
    this.updateReadingRouteItemService = updateReadingRouteItemService;
    this.removeReadingRouteItemService = removeReadingRouteItemService;
  }

  /**
   * GET /reading-routes/active
   * Query params: year?
   */
  async getActiveRoute(req, res, next) {
    try {
      const { year } = activeRouteQuerySchema.parse(req.query);
      const route = await this.getReadingRouteService.execute({ year });

      res.status(200).json({
        success: true,
        data: route ? route.toJSON() : null,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /reading-routes/:id
   */
  async getRouteById(req, res, next) {
    try {
      const routeId = idParamSchema.parse(req.params.id);
      const route = await this.getReadingRouteService.execute({ routeId });

      res.status(200).json({
        success: true,
        data: route.toJSON(),
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /reading-routes
   * Body: { name, year }
   */
  async createRoute(req, res, next) {
    try {
      const validated = createRouteBodySchema.parse(req.body);
      const route = await this.createReadingRouteService.execute(validated);

      res.status(201).json({
        success: true,
        data: route.toJSON(),
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /reading-routes/:id
   * Body: { name?, status? }
   */
  async updateRoute(req, res, next) {
    try {
      const routeId = idParamSchema.parse(req.params.id);
      const validated = updateRouteBodySchema.parse(req.body);
      const route = await this.updateReadingRouteService.execute(
        routeId,
        validated,
      );

      res.status(200).json({
        success: true,
        data: route.toJSON(),
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /reading-routes/:id/items
   * Body: { bookId, plannedMonth, position?, note?, skipped? }
   */
  async addItem(req, res, next) {
    try {
      const routeId = idParamSchema.parse(req.params.id);
      const validated = addItemBodySchema.parse(req.body);
      const item = await this.addReadingRouteItemService.execute(
        routeId,
        validated,
      );

      res.status(201).json({
        success: true,
        data: item.toJSON(),
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /reading-routes/items/:itemId
   * Body: { plannedMonth?, position?, note?, skipped? }
   */
  async updateItem(req, res, next) {
    try {
      const itemId = idParamSchema.parse(req.params.itemId);
      const validated = updateItemBodySchema.parse(req.body);
      const item = await this.updateReadingRouteItemService.execute(
        itemId,
        validated,
      );

      res.status(200).json({
        success: true,
        data: item.toJSON(),
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /reading-routes/items/:itemId
   */
  async removeItem(req, res, next) {
    try {
      const itemId = idParamSchema.parse(req.params.itemId);
      await this.removeReadingRouteItemService.execute(itemId);

      res.status(200).json({
        success: true,
        data: { id: itemId, removed: true },
      });
    } catch (error) {
      next(error);
    }
  }
}
