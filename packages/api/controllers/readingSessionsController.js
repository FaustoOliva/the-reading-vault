/**
 * ReadingSessionsController
 * Handles HTTP requests for reading session operations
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
import { logSessionBaseSchema, pagesSchema } from "@reading-vault/common";
import { forBodyParams } from "../adapters/zodAdapters.js";

/**
 * Session timestamp rules from DOMAIN.md: valid ISO instant, never in the future
 */
const occurredAtSchema = z
  .string()
  .datetime()
  .refine((value) => new Date(value).getTime() <= Date.now(), {
    message: "Cannot log future sessions",
  });

/**
 * Validation schema for LogReadingSession request body
 */
const logSessionBodySchema = forBodyParams(
  logSessionBaseSchema.extend({
    occurredAt: occurredAtSchema.optional(),
  }),
);

/**
 * Validation schema for UpdateReadingSession request body
 */
const updateSessionBodySchema = forBodyParams(
  z
    .object({
      pagesRead: pagesSchema.optional(),
      occurredAt: occurredAtSchema.optional(),
    })
    .refine(
      (data) => data.pagesRead !== undefined || data.occurredAt !== undefined,
      {
        message: "At least one of pagesRead or occurredAt must be provided",
      },
    ),
);

export class ReadingSessionsController {
  constructor(
    logReadingSessionService,
    getRecentReadingSessionService,
    updateReadingSessionService,
  ) {
    this.logReadingSessionService = logReadingSessionService;
    this.getRecentReadingSessionService = getRecentReadingSessionService;
    this.updateReadingSessionService = updateReadingSessionService;
  }

  /**
   * POST /reading-sessions
   * Logs a new reading session for a book
   */
  async logSession(req, res, next) {
    try {
      // Validate request body
      const validated = logSessionBodySchema.parse(req.body);

      // Convert occurredAt string to Date if provided
      const input = {
        ...validated,
        occurredAt: validated.occurredAt
          ? new Date(validated.occurredAt)
          : undefined,
      };

      // Execute use case
      const session = await this.logReadingSessionService.execute(input);

      // Return created resource
      res.status(201).json({
        success: true,
        data: session.toJSON(),
      });
    } catch (error) {
      // Forward to global error middleware
      next(error);
    }
  }

  /**
   * PATCH /reading-sessions/:id
   * Edits the pagesRead and/or occurredAt of an existing reading session
   */
  async updateSession(req, res, next) {
    try {
      // Validate session ID
      const sessionId = z.coerce.number().int().positive().parse(req.params.id);

      // Validate request body
      const validated = updateSessionBodySchema.parse(req.body);

      // Convert occurredAt string to Date if provided
      const input = {
        pagesRead: validated.pagesRead,
        occurredAt: validated.occurredAt
          ? new Date(validated.occurredAt)
          : undefined,
      };

      // Execute use case
      const session = await this.updateReadingSessionService.execute(
        sessionId,
        input,
      );

      // Return updated resource
      res.status(200).json({
        success: true,
        data: session.toJSON(),
      });
    } catch (error) {
      // Forward to global error middleware
      next(error);
    }
  }

  /**
   * GET /reading-sessions/recent
   * Gets the most recent reading session with book information
   */
  async getRecent(req, res, next) {
    try {
      const recent = await this.getRecentReadingSessionService.execute();

      res.status(200).json({
        success: true,
        data: recent,
      });
    } catch (error) {
      // Forward to global error middleware
      next(error);
    }
  }
}
