/**
 * ReadingCycleDuration Domain Value
 * Counts the elapsed calendar days of a reading cycle.
 *
 * Business rules (DOMAIN.md §5.1):
 * - Days elapsed count inclusive calendar days from the first session to the
 *   latest session in the cycle.
 * - A same-day cycle counts as one day to avoid division by zero.
 *
 * Calendar days are extracted in UTC, matching the persistence convention used
 * for every date boundary in the database (DATABASE_DESIGN.md).
 */

const MILLISECONDS_PER_DAY = 1000 * 60 * 60 * 24;

/**
 * Normalize an instant to the start of its UTC calendar day.
 * @param {Date|string} value
 * @returns {number}
 */
function toUtcCalendarDayTime(value) {
  const date = value instanceof Date ? value : new Date(value);

  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

export class ReadingCycleDuration {
  /**
   * Count inclusive calendar days between the first and last session.
   * Returns 0 when either boundary is missing.
   * @param {Date|string|null} firstSession
   * @param {Date|string|null} lastSession
   * @returns {number}
   */
  static countInclusiveDays(firstSession, lastSession) {
    if (!firstSession || !lastSession) {
      return 0;
    }

    const elapsed =
      toUtcCalendarDayTime(lastSession) - toUtcCalendarDayTime(firstSession);

    return Math.max(1, Math.round(elapsed / MILLISECONDS_PER_DAY) + 1);
  }
}
