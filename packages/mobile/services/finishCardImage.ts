/**
 * Finish Card Image Service
 * Renders the downloadable 1080x1920 story card for a finished book.
 *
 * Rules:
 * - Web only: no image service, no share SDK, no new dependencies
 * - The cover window is fully transparent (alpha 0) so the reader's own cover
 *   photo shows through when this PNG is used as an Instagram Story sticker
 * - Only the reading arc is drawn (cycle dates, title, author, score, days,
 *   sessions and pace): a story card must not silently publish library contents
 *   beyond what the reader chose to show
 * - Every number is drawn with its text label
 */

import {
  Background,
  Border,
  Interactive,
  Text as TextColors,
} from "@/constants/colors";
import type { BookDetails, ReadingCycle } from "@/types/book";

export const FINISH_CARD_WIDTH = 1080;
export const FINISH_CARD_HEIGHT = 1920;

const FONT_STACK =
  "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

// Cover window: 640x960 keeps the exact 2:3 book cover ratio and leaves room
// for the cycle date strip above the title
const COVER_WINDOW = {
  x: 220,
  y: 240,
  width: 640,
  height: 960,
  radius: 28,
} as const;

const MONTHS = [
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

export interface FinishCardData {
  title: string;
  author: string;
  score: number | null;
  readingDays: number | null;
  sessions: number | null;
  pagesPerDay: number | null;
  startedOn: string | null;
  finishedOn: string | null;
}

/**
 * Build the card payload from the finished book and its reading cycles
 * @param book - Book detail as returned by the API
 * @param cycles - Reading cycles of the book
 * @returns Card data covering only the finished cycle's reading arc
 */
export function buildFinishCardData(
  book: BookDetails["book"],
  cycles: ReadingCycle[],
): FinishCardData {
  const finishedCycle =
    cycles.find((cycle) => cycle.cycle_number === book.current_reading_cycle) ??
    cycles[cycles.length - 1] ??
    null;

  const readingDays =
    finishedCycle && finishedCycle.duration_days > 0
      ? finishedCycle.duration_days
      : null;

  const sessions =
    finishedCycle && finishedCycle.sessions_count > 0
      ? finishedCycle.sessions_count
      : null;

  // Same shape as the API velocity: pages over the cycle's calendar days
  const pagesPerDay =
    finishedCycle && readingDays && finishedCycle.total_pages_read > 0
      ? Math.round((finishedCycle.total_pages_read / readingDays) * 10) / 10
      : null;

  const author = book.author?.name?.trim() || "Unknown author";

  return {
    title: book.title,
    author,
    score: book.score,
    readingDays,
    sessions,
    pagesPerDay,
    startedOn: toIsoDateString(finishedCycle?.first_session ?? null),
    finishedOn: toIsoDateString(finishedCycle?.last_session ?? null),
  };
}

/**
 * Normalize the cycle dates, which arrive as dates from the types but as ISO
 * strings over JSON
 * @param value - Cycle date
 * @returns ISO string or null
 */
function toIsoDateString(value: Date | string | null): string | null {
  if (!value) {
    return null;
  }

  return typeof value === "string" ? value : value.toISOString();
}

/**
 * Format an ISO date as an uppercase day and month without going through the
 * local timezone, which would shift date-only values by a day
 * @param iso - ISO date string
 * @returns Label such as "12 MAR", or null when the value is not a date
 */
function formatDayMonth(iso: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);

  if (!match) {
    return null;
  }

  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  return `${day} ${MONTHS[month - 1]}`;
}

/**
 * Build the cycle date strip drawn above the title
 * @param data - Card data
 * @returns Label such as "START 12 MAR · END 4 APR", empty when no date exists
 */
function buildTimelineLabel(data: FinishCardData): string {
  const start = data.startedOn ? formatDayMonth(data.startedOn) : null;
  const end = data.finishedOn ? formatDayMonth(data.finishedOn) : null;

  if (start && end) {
    return `START ${start} · END ${end}`;
  }

  if (end) {
    return `FINISHED ${end}`;
  }

  if (start) {
    return `STARTED ${start}`;
  }

  return "";
}

const numberFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
});

function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

/**
 * Trace a rounded rectangle path without filling or stroking it
 * @param context - Canvas 2D context
 * @param x - Left edge
 * @param y - Top edge
 * @param width - Rectangle width
 * @param height - Rectangle height
 * @param radius - Corner radius, clamped to half of the shortest side
 */
function roundRectPath(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const safeRadius = Math.max(0, Math.min(radius, width / 2, height / 2));

  context.beginPath();
  context.moveTo(x + safeRadius, y);
  context.lineTo(x + width - safeRadius, y);
  context.arcTo(x + width, y, x + width, y + safeRadius, safeRadius);
  context.lineTo(x + width, y + height - safeRadius);
  context.arcTo(
    x + width,
    y + height,
    x + width - safeRadius,
    y + height,
    safeRadius,
  );
  context.lineTo(x + safeRadius, y + height);
  context.arcTo(x, y + height, x, y + height - safeRadius, safeRadius);
  context.lineTo(x, y + safeRadius);
  context.arcTo(x, y, x + safeRadius, y, safeRadius);
  context.closePath();
}

/**
 * Cut a single line down to the widest prefix that still fits with an ellipsis
 * @param context - Canvas 2D context with the target font already set
 * @param line - Line to shorten
 * @param maxWidth - Available width in pixels
 * @returns Ellipsized line
 */
function ellipsizeLine(
  context: CanvasRenderingContext2D,
  line: string,
  maxWidth: number,
): string {
  const ellipsis = "…";

  if (context.measureText(`${line}${ellipsis}`).width <= maxWidth) {
    return `${line}${ellipsis}`;
  }

  let candidate = line;

  while (candidate.length > 0) {
    candidate = candidate.slice(0, -1).trimEnd();

    if (context.measureText(`${candidate}${ellipsis}`).width <= maxWidth) {
      return `${candidate}${ellipsis}`;
    }
  }

  return ellipsis;
}

/**
 * Greedy word wrap measured with the context's current font
 * @param context - Canvas 2D context with the target font already set
 * @param text - Text to wrap
 * @param maxWidth - Available width in pixels
 * @param maxLines - Maximum number of lines to return
 * @returns Lines fitting the width, the last one ellipsized on overflow
 */
function wrapText(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);

  if (words.length === 0 || maxLines < 1) {
    return [];
  }

  const lines: string[] = [];
  let currentLine = "";

  for (const word of words) {
    const candidate = currentLine ? `${currentLine} ${word}` : word;

    if (context.measureText(candidate).width <= maxWidth) {
      currentLine = candidate;
      continue;
    }

    if (currentLine) {
      lines.push(currentLine);
      currentLine = "";
    }

    // A single word wider than the line: hard-truncate it
    if (context.measureText(word).width > maxWidth) {
      let truncated = word;

      while (
        truncated.length > 0 &&
        context.measureText(truncated).width > maxWidth
      ) {
        truncated = truncated.slice(0, -1);
      }

      currentLine = truncated;
      continue;
    }

    currentLine = word;
  }

  if (currentLine) {
    lines.push(currentLine);
  }

  if (lines.length <= maxLines) {
    return lines;
  }

  const visibleLines = lines.slice(0, maxLines);
  const lastIndex = visibleLines.length - 1;

  visibleLines[lastIndex] = ellipsizeLine(
    context,
    visibleLines[lastIndex],
    maxWidth,
  );

  return visibleLines;
}

/**
 * Build the single stats line shown under the cover window
 * @param data - Card data
 * @returns Readable stats separated by a middle dot, empty when no stat exists
 */
function buildStatsLine(data: FinishCardData): string {
  const parts: string[] = [];

  if (data.score !== null) {
    parts.push(`${formatNumber(data.score)}/10`);
  }

  if (data.readingDays !== null) {
    parts.push(
      `${formatNumber(data.readingDays)} ${data.readingDays === 1 ? "day" : "days"}`,
    );
  }

  if (data.sessions !== null) {
    parts.push(
      `${formatNumber(data.sessions)} ${data.sessions === 1 ? "session" : "sessions"}`,
    );
  }

  if (data.pagesPerDay !== null) {
    parts.push(`${formatNumber(data.pagesPerDay)} pages/day`);
  }

  return parts.join(" · ");
}

/**
 * Draw the finish card with a transparent cover window and return a PNG
 * @param data - Card data
 * @returns PNG data URL
 */
export function createFinishCardDataUrl(data: FinishCardData): string {
  if (typeof document === "undefined") {
    throw new Error("Finish card rendering is only available on web.");
  }

  const canvas = document.createElement("canvas");
  canvas.width = FINISH_CARD_WIDTH;
  canvas.height = FINISH_CARD_HEIGHT;

  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas 2D context is not available.");
  }

  // Background frame
  context.fillStyle = Background.primary;
  context.fillRect(0, 0, FINISH_CARD_WIDTH, FINISH_CARD_HEIGHT);

  // Accent line
  context.fillStyle = Interactive.primary.default;
  context.fillRect(0, 0, FINISH_CARD_WIDTH, 14);

  // Cover window: punch a transparent hole so the reader's cover shows through
  // (destination-out only uses the alpha channel, so the fill color is moot)
  context.globalCompositeOperation = "destination-out";
  roundRectPath(
    context,
    COVER_WINDOW.x,
    COVER_WINDOW.y,
    COVER_WINDOW.width,
    COVER_WINDOW.height,
    COVER_WINDOW.radius,
  );
  context.fill();
  context.globalCompositeOperation = "source-over";

  // Cover frame edge
  context.strokeStyle = Border.strong;
  context.lineWidth = 4;
  roundRectPath(
    context,
    COVER_WINDOW.x,
    COVER_WINDOW.y,
    COVER_WINDOW.width,
    COVER_WINDOW.height,
    COVER_WINDOW.radius,
  );
  context.stroke();

  context.textAlign = "center";
  context.textBaseline = "alphabetic";

  const centerX = FINISH_CARD_WIDTH / 2;
  const titleLastBaseline = 1420;
  const titleLineStep = 72;

  // Cycle date strip, above the title
  const timelineLabel = buildTimelineLabel(data);

  if (timelineLabel) {
    context.fillStyle = TextColors.tertiary;
    context.font = `700 30px ${FONT_STACK}`;
    const timelineLines = wrapText(context, timelineLabel, 900, 1);

    if (timelineLines.length > 0) {
      context.fillText(timelineLines[0], centerX, 1256);
    }
  }

  // Title: up to two lines, last line baseline fixed
  context.fillStyle = TextColors.primary;
  context.font = `800 64px ${FONT_STACK}`;
  const titleLines = wrapText(context, data.title, 880, 2);
  const titleStartBaseline =
    titleLastBaseline - (titleLines.length - 1) * titleLineStep;

  titleLines.forEach((line, index) => {
    context.fillText(line, centerX, titleStartBaseline + index * titleLineStep);
  });

  // Author
  context.fillStyle = TextColors.secondary;
  context.font = `500 38px ${FONT_STACK}`;
  const authorLines = wrapText(context, data.author, 880, 1);

  if (authorLines.length > 0) {
    context.fillText(authorLines[0], centerX, 1484);
  }

  // Stats: divider only when at least one stat exists
  const statsLine = buildStatsLine(data);

  if (statsLine) {
    context.fillStyle = Border.default;
    context.fillRect(centerX - 120, 1524, 240, 3);

    context.fillStyle = TextColors.tertiary;
    context.font = `600 32px ${FONT_STACK}`;
    const statsLines = wrapText(context, statsLine, 940, 1);

    if (statsLines.length > 0) {
      context.fillText(statsLines[0], centerX, 1586);
    }
  }

  // Wordmark
  context.fillStyle = TextColors.tertiary;
  context.font = `700 26px ${FONT_STACK}`;
  context.fillText("THE READING VAULT", centerX, 1648);

  return canvas.toDataURL("image/png");
}

/**
 * Turn a book title into a file-name safe slug
 * @param title - Book title
 * @returns Lowercase slug, never empty
 */
function slugify(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

  return slug || "book";
}

/**
 * Trigger a browser download for the rendered card
 * @param dataUrl - PNG data URL
 * @param title - Book title, used in the file name
 */
export function downloadFinishCardPng(dataUrl: string, title: string): void {
  if (typeof document === "undefined") {
    return;
  }

  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `reading-vault-${slugify(title)}-finish-card.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
