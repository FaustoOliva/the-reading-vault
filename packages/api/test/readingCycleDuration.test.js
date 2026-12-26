/**
 * ReadingCycleDuration Test Suite
 * Covers inclusive UTC calendar day counting for reading cycles (DOMAIN.md §5.1)
 */

import { describe, it, expect } from "vitest";
import { ReadingCycleDuration } from "../models/ReadingCycleDuration.js";

describe("ReadingCycleDuration", () => {
  it("counts inclusive UTC calendar days", () => {
    const first = new Date("2026-01-01T10:00:00.000Z");
    const last = new Date("2026-01-03T20:00:00.000Z");

    expect(ReadingCycleDuration.countInclusiveDays(first, last)).toBe(3);
  });

  it("counts a same-day cycle as one day", () => {
    const first = new Date("2026-01-01T08:00:00.000Z");
    const last = new Date("2026-01-01T23:30:00.000Z");

    expect(ReadingCycleDuration.countInclusiveDays(first, last)).toBe(1);
  });

  it("returns 0 when either boundary is missing", () => {
    expect(ReadingCycleDuration.countInclusiveDays(null, null)).toBe(0);
    expect(
      ReadingCycleDuration.countInclusiveDays(
        new Date("2026-01-01T00:00:00.000Z"),
        null,
      ),
    ).toBe(0);
  });
});
