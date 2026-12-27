/**
 * Base Zod schemas for Reading Route operations
 * Shared between API and Mobile packages
 */
import { z } from "zod";
export declare const readingRouteStatusSchema: z.ZodEnum<{
  ACTIVE: import("../enums/readingRouteStatus.js").ReadingRouteStatus.ACTIVE;
  ARCHIVED: import("../enums/readingRouteStatus.js").ReadingRouteStatus.ARCHIVED;
}>;
export declare const readingRouteNameSchema: z.ZodString;
export declare const readingRouteYearSchema: z.ZodNumber;
export declare const readingRouteMonthSchema: z.ZodNumber;
export declare const readingRoutePositionSchema: z.ZodNumber;
export declare const readingRouteNoteSchema: z.ZodString;
export declare const createReadingRouteBaseSchema: z.ZodObject<
  {
    name: z.ZodString;
    year: z.ZodNumber;
  },
  z.core.$strip
>;
export declare const updateReadingRouteBaseSchema: z.ZodObject<
  {
    name: z.ZodOptional<z.ZodString>;
    status: z.ZodOptional<
      z.ZodEnum<{
        ACTIVE: import("../enums/readingRouteStatus.js").ReadingRouteStatus.ACTIVE;
        ARCHIVED: import("../enums/readingRouteStatus.js").ReadingRouteStatus.ARCHIVED;
      }>
    >;
  },
  z.core.$strip
>;
export declare const addReadingRouteItemBaseSchema: z.ZodObject<
  {
    bookId: z.ZodNumber;
    plannedMonth: z.ZodNumber;
    position: z.ZodOptional<z.ZodNumber>;
    note: z.ZodOptional<z.ZodString>;
    skipped: z.ZodOptional<z.ZodBoolean>;
  },
  z.core.$strip
>;
export declare const updateReadingRouteItemBaseSchema: z.ZodObject<
  {
    plannedMonth: z.ZodOptional<z.ZodNumber>;
    position: z.ZodOptional<z.ZodNumber>;
    note: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    skipped: z.ZodOptional<z.ZodBoolean>;
  },
  z.core.$strip
>;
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
//# sourceMappingURL=readingRoute.schemas.d.ts.map
