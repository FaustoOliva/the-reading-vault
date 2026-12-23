/**
 * Reading Heatmap Helpers
 * Pure functions that turn the annual daily activity series into a
 * GitHub-style calendar grid for the selected year.
 *
 * Rules:
 * - One cell per calendar day of the year (365, or 366 in a leap year),
 *   zero-filled for days without sessions
 * - Weeks start on Monday: rows are Mon..Sun, columns are weeks
 * - Intensity uses fixed five-level bands so the same shade means the same
 *   daily effort in every year (colors stay comparable across years)
 * - Future days of the current year render as neutral empty cells
 */

import type { DailyReadingActivity } from "@/hooks/useAnnualReadingSummary";

export type HeatmapLevel = 0 | 1 | 2 | 3 | 4 | 5;

/**
 * Fixed intensity bands (pages read in a day):
 * - 0: no pages read
 * - 1: 1-24 pages
 * - 2: 25-49 pages
 * - 3: 50-99 pages
 * - 4: 100-199 pages
 * - 5: 200 or more pages
 */
export function getActivityLevel(pagesRead: number): HeatmapLevel {
  if (!Number.isFinite(pagesRead) || pagesRead <= 0) {
    return 0;
  }

  if (pagesRead < 25) {
    return 1;
  }

  if (pagesRead < 50) {
    return 2;
  }

  if (pagesRead < 100) {
    return 3;
  }

  if (pagesRead < 200) {
    return 4;
  }

  return 5;
}

export const HEATMAP_LEVELS: readonly HeatmapLevel[] = [0, 1, 2, 3, 4, 5];

export interface HeatmapDayCell {
  date: string | null;
  dayOfMonth: number | null;
  pagesRead: number;
  level: HeatmapLevel;
  isFuture: boolean;
  inYear: boolean;
}

export interface HeatmapWeek {
  weekIndex: number;
  days: HeatmapDayCell[];
}

export interface HeatmapMonthLabel {
  month: number;
  weekIndex: number;
}

export interface ReadingHeatmapGrid {
  year: number;
  weeks: HeatmapWeek[];
  months: HeatmapMonthLabel[];
  daysWithReading: number;
  totalPages: number;
}

function toUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function createPaddingCell(): HeatmapDayCell {
  return {
    date: null,
    dayOfMonth: null,
    pagesRead: 0,
    level: 0,
    isFuture: false,
    inYear: false,
  };
}

/**
 * Build the Monday-first calendar grid for a year.
 * @param year - Calendar year to render
 * @param activity - Daily activity rows from the annual summary
 * @param today - Reference date for marking future days (injectable for tests)
 * @returns Grid weeks, month label positions and year totals
 */
export function buildReadingHeatmap(
  year: number,
  activity: DailyReadingActivity[],
  today: Date = new Date(),
): ReadingHeatmapGrid {
  const pagesByDate = new Map<string, number>();

  for (const day of activity) {
    if (
      !day ||
      typeof day.date !== "string" ||
      !day.date.startsWith(`${year}-`)
    ) {
      continue;
    }

    const pages = Number(day.pages_read);
    const safePages = Number.isFinite(pages) ? Math.max(0, pages) : 0;

    pagesByDate.set(day.date, (pagesByDate.get(day.date) ?? 0) + safePages);
  }

  const todayKey = toLocalDateKey(today);
  const janFirst = new Date(Date.UTC(year, 0, 1));
  const cursor = new Date(janFirst);
  const days: HeatmapDayCell[] = [];
  let daysWithReading = 0;
  let totalPages = 0;

  while (cursor.getUTCFullYear() === year) {
    const date = toUtcDateKey(cursor);
    const isFuture = date > todayKey;
    const pagesRead = isFuture ? 0 : (pagesByDate.get(date) ?? 0);

    if (pagesRead > 0) {
      daysWithReading += 1;
      totalPages += pagesRead;
    }

    days.push({
      date,
      dayOfMonth: cursor.getUTCDate(),
      pagesRead,
      level: getActivityLevel(pagesRead),
      isFuture,
      inYear: true,
    });

    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  // Monday = 0, Sunday = 6
  const leadingPadding = (janFirst.getUTCDay() + 6) % 7;
  const cells: HeatmapDayCell[] = [
    ...Array.from({ length: leadingPadding }, createPaddingCell),
    ...days,
  ];

  while (cells.length % 7 !== 0) {
    cells.push(createPaddingCell());
  }

  const weeks: HeatmapWeek[] = [];

  for (let index = 0; index < cells.length; index += 7) {
    weeks.push({
      weekIndex: index / 7,
      days: cells.slice(index, index + 7),
    });
  }

  const weekIndexByDate = new Map<string, number>();

  for (const week of weeks) {
    for (const day of week.days) {
      if (day.inYear && day.date) {
        weekIndexByDate.set(day.date, week.weekIndex);
      }
    }
  }

  const months: HeatmapMonthLabel[] = [];

  for (let month = 1; month <= 12; month += 1) {
    const firstOfMonth = `${year}-${String(month).padStart(2, "0")}-01`;
    const weekIndex = weekIndexByDate.get(firstOfMonth);

    if (weekIndex !== undefined) {
      months.push({ month, weekIndex });
    }
  }

  return {
    year,
    weeks,
    months,
    daysWithReading,
    totalPages,
  };
}
