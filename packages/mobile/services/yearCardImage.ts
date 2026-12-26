/**
 * Year Card Image Service
 * Renders the downloadable 1080x1920 annual story card on the client.
 *
 * Rules:
 * - Web only: no image service, no share SDK, no new dependencies
 * - Aggregate content only (year, four figures, insights, monthly activity,
 *   wordmark). No titles, authors or scores
 * - Primary content stays inside the central safe area so Instagram Story
 *   chrome does not cover it
 * - Every number is drawn with its text label
 */

import type { AnnualReadingSummary } from "@/hooks/useAnnualReadingSummary";
import {
  FONT_STACK,
  YEAR_CARD_COLORS,
  YEAR_CARD_HEIGHT,
  YEAR_CARD_WIDTH,
  drawLetterSpacedText,
  drawYearCardBackdrop,
  fillRoundedRect,
  strokeRoundedRect,
} from "./yearCardCanvas";

export { YEAR_CARD_WIDTH, YEAR_CARD_HEIGHT };

const MONTH_LABELS = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
] as const;

export interface YearCardData {
  year: number;
  booksFinished: number;
  pagesRead: number;
  readingDays: number;
  averagePagesPerDay: number | null;
  /** Pages read for each month, January first (12 entries). */
  monthlyPages: number[];
  bestMonth: { label: string; pages: number } | null;
  bestDay: { label: string; pages: number } | null;
  longestStreak: number;
}

function parseDateParts(date: string): { month: number; day: number } | null {
  const match = /^\d{4}-(\d{2})-(\d{2})$/.exec(date);

  if (!match) {
    return null;
  }

  const month = Number(match[1]);
  const day = Number(match[2]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  return { month, day };
}

function formatDayLabel(date: string): string | null {
  const parts = parseDateParts(date);

  if (!parts) {
    return null;
  }

  return `${MONTH_LABELS[parts.month - 1]} ${parts.day}`;
}

function findBestDay(
  summary: AnnualReadingSummary,
): { label: string; pages: number } | null {
  const yearPrefix = `${summary.year}-`;
  const days = (summary.daily_activity ?? [])
    .map((entry) => ({
      date: typeof entry.date === "string" ? entry.date : "",
      pages: Number.isFinite(Number(entry.pages_read))
        ? Math.max(0, Number(entry.pages_read))
        : 0,
    }))
    .filter((entry) => entry.date.startsWith(yearPrefix));

  const best = days.reduce(
    (current, day) => (day.pages > current.pages ? day : current),
    { date: "", pages: 0 },
  );

  if (best.pages <= 0) {
    return null;
  }

  const label = formatDayLabel(best.date);
  return label ? { label, pages: best.pages } : null;
}

function calculateLongestStreak(summary: AnnualReadingSummary): number {
  const yearPrefix = `${summary.year}-`;
  const activeTimes = (summary.daily_activity ?? [])
    .filter(
      (entry) =>
        typeof entry.date === "string" &&
        entry.date.startsWith(yearPrefix) &&
        Number(entry.pages_read) > 0,
    )
    .map((entry) => Date.parse(`${entry.date}T00:00:00Z`))
    .filter((time) => Number.isFinite(time))
    .sort((left, right) => left - right);

  let longest = 0;
  let run = 0;
  let previousTime: number | null = null;

  for (const time of activeTimes) {
    if (
      previousTime !== null &&
      Math.round((time - previousTime) / (1000 * 60 * 60 * 24)) === 1
    ) {
      run += 1;
    } else {
      run = 1;
    }

    longest = Math.max(longest, run);
    previousTime = time;
  }

  return longest;
}

/**
 * Build the aggregate-only card payload from the annual summary
 * @param summary - Annual reading summary
 * @returns Card data with no book-level detail
 */
export function buildYearCardData(summary: AnnualReadingSummary): YearCardData {
  const monthlyPages = Array.from({ length: 12 }, (_, index) => {
    const month = (summary.monthly_activity ?? []).find(
      (entry) => entry.month === index + 1,
    );
    const pages = Number(month?.pages_read ?? 0);

    return Number.isFinite(pages) ? Math.max(0, pages) : 0;
  });

  const bestMonthIndex = monthlyPages.reduce(
    (best, pages, index) => (pages > monthlyPages[best] ? index : best),
    0,
  );
  const bestMonth =
    monthlyPages[bestMonthIndex] > 0
      ? {
          label: MONTH_LABELS[bestMonthIndex],
          pages: monthlyPages[bestMonthIndex],
        }
      : null;

  return {
    year: summary.year,
    booksFinished: summary.books_finished,
    pagesRead: summary.pages_read,
    readingDays: summary.reading_days,
    averagePagesPerDay: summary.average_pages_per_day,
    monthlyPages,
    bestMonth,
    bestDay: findBestDay(summary),
    longestStreak: calculateLongestStreak(summary),
  };
}

const numberFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
});

function formatValue(value: number | null): string {
  if (value === null) {
    return "—";
  }

  return numberFormatter.format(value);
}

function drawStatCard(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  label: string,
  value: string,
  accent: string,
): void {
  fillRoundedRect(context, x, y, width, height, 24, YEAR_CARD_COLORS.panelFill);
  strokeRoundedRect(
    context,
    x,
    y,
    width,
    height,
    24,
    YEAR_CARD_COLORS.panelStroke,
    2,
  );

  fillRoundedRect(context, x + 26, y + 26, 40, 5, 2.5, accent);

  context.textAlign = "left";
  context.fillStyle = YEAR_CARD_COLORS.textMuted;
  context.font = `700 18px ${FONT_STACK}`;
  context.fillText(label, x + 26, y + 64);

  context.fillStyle = YEAR_CARD_COLORS.textPrimary;
  context.font = `800 78px ${FONT_STACK}`;
  context.fillText(value, x + 26, y + 144);
}

function drawInsightCards(
  context: CanvasRenderingContext2D,
  data: YearCardData,
): void {
  const y = 1048;
  const height = 132;
  const gap = 16;
  const width = (888 - gap * 2) / 3;
  const cards = [
    {
      label: "BEST MONTH",
      value: data.bestMonth?.label ?? "—",
      detail: data.bestMonth
        ? `${formatValue(data.bestMonth.pages)} pages`
        : "No activity",
      accent: YEAR_CARD_COLORS.statAccents[0],
    },
    {
      label: "BEST DAY",
      value: data.bestDay?.label ?? "—",
      detail: data.bestDay
        ? `${formatValue(data.bestDay.pages)} pages`
        : "No activity",
      accent: YEAR_CARD_COLORS.statAccents[2],
    },
    {
      label: "LONGEST STREAK",
      value: `${data.longestStreak} ${data.longestStreak === 1 ? "day" : "days"}`,
      detail: data.longestStreak > 0 ? "in a row" : "No activity",
      accent: YEAR_CARD_COLORS.statAccents[3],
    },
  ];

  cards.forEach((card, index) => {
    const x = 96 + index * (width + gap);

    fillRoundedRect(
      context,
      x,
      y,
      width,
      height,
      20,
      YEAR_CARD_COLORS.panelFill,
    );
    strokeRoundedRect(
      context,
      x,
      y,
      width,
      height,
      20,
      YEAR_CARD_COLORS.panelStroke,
      2,
    );

    fillRoundedRect(context, x + 22, y + 22, 30, 5, 2.5, card.accent);

    context.textAlign = "left";
    context.fillStyle = YEAR_CARD_COLORS.textMuted;
    context.font = `700 15px ${FONT_STACK}`;
    context.fillText(card.label, x + 22, y + 56);

    context.fillStyle = YEAR_CARD_COLORS.textPrimary;
    context.font = `800 36px ${FONT_STACK}`;
    context.fillText(card.value, x + 22, y + 94);

    context.fillStyle = YEAR_CARD_COLORS.textSecondary;
    context.font = `600 18px ${FONT_STACK}`;
    context.fillText(card.detail, x + 22, y + 120);
  });
}

/**
 * Round the chart's top value up to a readable 1 / 2 / 5 step so axis labels
 * stay clean and never depend on an arbitrary monthly total
 */
function getAxisMax(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return 10;
  }

  if (value <= 10) {
    return 10;
  }

  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude;
  const step =
    normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;

  return step * magnitude;
}

function drawMonthlyChart(
  context: CanvasRenderingContext2D,
  monthlyPages: number[],
): void {
  const panelX = 96;
  const panelY = 1208;
  const panelWidth = 888;
  const panelHeight = 290;

  fillRoundedRect(
    context,
    panelX,
    panelY,
    panelWidth,
    panelHeight,
    24,
    YEAR_CARD_COLORS.panelFill,
  );
  strokeRoundedRect(
    context,
    panelX,
    panelY,
    panelWidth,
    panelHeight,
    24,
    YEAR_CARD_COLORS.panelStroke,
    2,
  );

  context.textAlign = "left";
  context.fillStyle = YEAR_CARD_COLORS.accentSoft;
  context.font = `700 20px ${FONT_STACK}`;
  context.fillText("PAGES BY MONTH", panelX + 32, panelY + 50);

  const chartLeft = panelX + 84;
  const chartRight = panelX + panelWidth - 36;
  const chartBottom = panelY + 210;
  const chartHeight = 126;
  const gap = 14;
  const barWidth = (chartRight - chartLeft - gap * 11) / 12;
  const axisMax = getAxisMax(Math.max(0, ...monthlyPages));
  const axisTicks = [0, axisMax / 2, axisMax];

  axisTicks.forEach((tick) => {
    const tickY = chartBottom - (tick / axisMax) * chartHeight;

    context.strokeStyle = YEAR_CARD_COLORS.baselineStroke;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(chartLeft - 6, tickY);
    context.lineTo(chartRight, tickY);
    context.stroke();

    context.textAlign = "right";
    context.fillStyle = YEAR_CARD_COLORS.textMuted;
    context.font = `600 15px ${FONT_STACK}`;
    context.fillText(formatValue(tick), chartLeft - 12, tickY + 5);
  });

  for (let index = 0; index < 12; index += 1) {
    const value = monthlyPages[index] ?? 0;
    const barX = chartLeft + index * (barWidth + gap);

    fillRoundedRect(
      context,
      barX,
      chartBottom - chartHeight,
      barWidth,
      chartHeight,
      12,
      YEAR_CARD_COLORS.trackFill,
    );

    if (value > 0) {
      const barHeight = Math.max(8, (value / axisMax) * chartHeight);
      const barGradient = context.createLinearGradient(
        0,
        chartBottom - barHeight,
        0,
        chartBottom,
      );
      barGradient.addColorStop(0, YEAR_CARD_COLORS.accentSoft);
      barGradient.addColorStop(1, YEAR_CARD_COLORS.accentBlue);

      fillRoundedRect(
        context,
        barX,
        chartBottom - barHeight,
        barWidth,
        barHeight,
        12,
        barGradient,
      );
    }

    context.textAlign = "center";
    context.fillStyle = YEAR_CARD_COLORS.textMuted;
    context.font = `600 17px ${FONT_STACK}`;
    context.fillText(MONTH_LABELS[index], barX + barWidth / 2, panelY + 258);
  }
}

/**
 * Draw the vertical year card and return it as a PNG data URL
 * @param data - Aggregate card data
 * @returns PNG data URL
 */
export function createYearCardDataUrl(data: YearCardData): string {
  if (typeof document === "undefined") {
    throw new Error("Year card rendering is only available on web.");
  }

  const canvas = document.createElement("canvas");
  canvas.width = YEAR_CARD_WIDTH;
  canvas.height = YEAR_CARD_HEIGHT;

  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas 2D context is not available.");
  }

  drawYearCardBackdrop(context, YEAR_CARD_WIDTH, YEAR_CARD_HEIGHT);

  context.textAlign = "center";
  context.textBaseline = "alphabetic";

  // Eyebrow
  context.fillStyle = YEAR_CARD_COLORS.accentSoft;
  context.font = `700 26px ${FONT_STACK}`;
  drawLetterSpacedText(context, "READING YEAR", YEAR_CARD_WIDTH / 2, 338, 8);

  // Giant gradient year
  const yearFill = context.createLinearGradient(0, 390, 0, 590);
  yearFill.addColorStop(0, YEAR_CARD_COLORS.yearGradientStart);
  yearFill.addColorStop(1, YEAR_CARD_COLORS.yearGradientEnd);
  context.fillStyle = yearFill;
  context.font = `800 210px ${FONT_STACK}`;
  context.fillText(String(data.year), YEAR_CARD_WIDTH / 2, 558);

  // Short accent pill under the year
  const pillGradient = context.createLinearGradient(470, 0, 610, 0);
  pillGradient.addColorStop(0, YEAR_CARD_COLORS.accentBlue);
  pillGradient.addColorStop(1, YEAR_CARD_COLORS.accentCyan);
  fillRoundedRect(context, 470, 580, 140, 8, 4, pillGradient);

  const stats = [
    {
      label: "PAGES READ",
      value: formatValue(data.pagesRead),
    },
    {
      label: "BOOKS FINISHED",
      value: formatValue(data.booksFinished),
    },
    {
      label: "READING DAYS",
      value: formatValue(data.readingDays),
    },
    {
      label: "AVG PAGES PER DAY",
      value: formatValue(data.averagePagesPerDay),
    },
  ];

  const cardWidth = 432;
  const cardHeight = 174;
  const columnXs = [96, 552];
  const rowYs = [660, 852];

  stats.forEach((stat, index) => {
    drawStatCard(
      context,
      columnXs[index % 2],
      rowYs[Math.floor(index / 2)],
      cardWidth,
      cardHeight,
      stat.label,
      stat.value,
      YEAR_CARD_COLORS.statAccents[index],
    );
  });

  drawInsightCards(context, data);
  drawMonthlyChart(context, data.monthlyPages);

  // Wordmark inside the Story bottom safe area
  context.textAlign = "center";
  context.fillStyle = YEAR_CARD_COLORS.textSecondary;
  context.font = `700 26px ${FONT_STACK}`;
  drawLetterSpacedText(
    context,
    "THE READING VAULT",
    YEAR_CARD_WIDTH / 2,
    1584,
    6,
  );

  return canvas.toDataURL("image/png");
}

/**
 * Trigger a browser download for the rendered card
 * @param dataUrl - PNG data URL
 * @param year - Selected year, used in the file name
 */
export function downloadYearCardPng(dataUrl: string, year: number): void {
  if (typeof document === "undefined") {
    return;
  }

  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `reading-vault-${year}-year-card.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
