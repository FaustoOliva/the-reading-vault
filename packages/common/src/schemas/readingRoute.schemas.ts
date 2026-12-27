/**
 * Base Zod schemas for Reading Route operations
 * Shared between API and Mobile packages
 */

import { z } from "zod";
import { READING_ROUTE_STATUS_VALUES } from "../enums/readingRouteStatus.js";

export const readingRouteStatusSchema = z.enum(READING_ROUTE_STATUS_VALUES);

export const readingRouteNameSchema = z.string().trim().min(1).max(150);

export const readingRouteYearSchema = z.number().int().min(1000).max(9999);

export const readingRouteMonthSchema = z.number().int().min(1).max(12);

export const readingRoutePositionSchema = z.number().int().min(0);

export const readingRouteNoteSchema = z.string().trim().max(1000);

export const createReadingRouteBaseSchema = z.object({
  name: readingRouteNameSchema,
  year: readingRouteYearSchema,
});

export const updateReadingRouteBaseSchema = z
  .object({
    name: readingRouteNameSchema.optional(),
    status: readingRouteStatusSchema.optional(),
  })
  .refine((data) => data.name !== undefined || data.status !== undefined, {
    message: "At least one of name or status must be provided",
  });

export const addReadingRouteItemBaseSchema = z.object({
  bookId: z.number().int().positive(),
  plannedMonth: readingRouteMonthSchema,
  position: readingRoutePositionSchema.optional(),
  note: readingRouteNoteSchema.optional(),
  skipped: z.boolean().optional(),
});

export const updateReadingRouteItemBaseSchema = z
  .object({
    plannedMonth: readingRouteMonthSchema.optional(),
    position: readingRoutePositionSchema.optional(),
    note: readingRouteNoteSchema.nullable().optional(),
    skipped: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.plannedMonth !== undefined ||
      data.position !== undefined ||
      data.note !== undefined ||
      data.skipped !== undefined,
    {
      message:
        "At least one of plannedMonth, position, note or skipped must be provided",
    },
  );

export type CreateReadingRouteBase = z.infer<
  typeof createReadingRouteBaseSchema
>;
export type UpdateReadingRouteBase = z.infer<
  typeof updateReadingRouteBaseSchema
>;
export type AddReadingRouteItemBase = z.infer<
  typeof addReadingRouteItemBaseSchema
>;
export type UpdateReadingRouteItemBase = z.infer<
  typeof updateReadingRouteItemBaseSchema
>;
