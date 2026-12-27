/**
 * Reading Route Type Definitions
 * Shared TypeScript interfaces for yearly reading plans
 */
import { BookStatus } from "../enums/bookStatus.js";
import { ReadingRouteStatus } from "../enums/readingRouteStatus.js";
export type ReadingRouteItemState =
  | "PENDING"
  | "READING"
  | "COMPLETED"
  | "ABANDONED"
  | "SKIPPED";
export interface ReadingRouteBookSnapshot {
  id: number;
  title: string;
  authorName: string;
  totalPages: number | null;
  status: BookStatus;
  currentReadingCycle: number;
  pagesReadInCurrentCycle: number;
  score: number | null;
}
export interface ReadingRouteItem {
  id: number;
  routeId: number;
  bookId: number;
  plannedMonth: number;
  position: number;
  note: string | null;
  skipped: boolean;
  state: ReadingRouteItemState;
  pagesRead: number;
  book: ReadingRouteBookSnapshot;
}
export interface ReadingRouteProgress {
  totalItems: number;
  skippedItems: number;
  plannedItems: number;
  completedItems: number;
  readingItems: number;
  pendingItems: number;
  abandonedItems: number;
  totalPages: number;
  pagesRead: number;
  percentComplete: number;
}
export interface ReadingRoute {
  id: number;
  name: string;
  year: number;
  status: ReadingRouteStatus;
  createdAt: string;
  items: ReadingRouteItem[];
  progress: ReadingRouteProgress;
}
export interface CreateReadingRouteInput {
  name: string;
  year: number;
}
export interface UpdateReadingRouteInput {
  name?: string;
  status?: ReadingRouteStatus;
}
export interface AddReadingRouteItemInput {
  bookId: number;
  plannedMonth: number;
  position?: number;
  note?: string;
  skipped?: boolean;
}
export interface UpdateReadingRouteItemInput {
  plannedMonth?: number;
  position?: number;
  note?: string | null;
  skipped?: boolean;
}
//# sourceMappingURL=readingRoute.d.ts.map
