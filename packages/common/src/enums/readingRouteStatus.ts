/**
 * ReadingRouteStatus Enum
 * Defines the lifecycle states of a reading route
 */

export enum ReadingRouteStatus {
  ACTIVE = "ACTIVE",
  ARCHIVED = "ARCHIVED",
}

export const READING_ROUTE_STATUS_VALUES = [
  ReadingRouteStatus.ACTIVE,
  ReadingRouteStatus.ARCHIVED,
] as const;

export type ReadingRouteStatusValue =
  (typeof READING_ROUTE_STATUS_VALUES)[number];
