/**
 * Year Covers Card Image Service
 * Renders the downloadable 1080x1920 annual cover mosaic card on the client.
 *
 * Rules:
 * - Web only: no image service, no share SDK, no new dependencies
 * - Second annual card: title-free chrome around the finished books' covers
 * - Covers load from the API cover endpoint; a designed fallback tile is used
 *   when a book has no stored cover
 * - Primary content stays inside the central safe area so Instagram Story
 *   chrome does not cover it
 */

import type { AnnualReadingSummary } from "@/hooks/useAnnualReadingSummary";
import { api } from "./api";
import {
  FONT_STACK,
  YEAR_CARD_COLORS,
  YEAR_CARD_HEIGHT,
  YEAR_CARD_WIDTH,
  drawLetterSpacedText,
  drawYearCardBackdrop,
  fillRoundedRect,
  roundedRectPath,
  strokeRoundedRect,
} from "./yearCardCanvas";

const MAX_CONCURRENT_COVER_REQUESTS = 4;

export interface YearCoverEntry {
  bookId: number;
  title: string;
  author: string;
}

export interface YearCoversCardData {
  year: number;
  bookCount: number;
  covers: YearCoverEntry[];
}

/**
 * Build the cover card payload from the annual summary cycles
 * @param summary - Annual reading summary
 * @returns Card data with the finished books of the year
 */
export function buildYearCoversCardData(
  summary: AnnualReadingSummary,
): YearCoversCardData {
  const covers = (summary.cycles ?? []).map((cycle) => ({
    bookId: cycle.book_id,
    title: cycle.title,
    author: cycle.author,
  }));

  return {
    year: summary.year,
    bookCount: summary.books_finished ?? covers.length,
    covers,
  };
}

async function loadSingleCover(
  bookId: number,
): Promise<HTMLImageElement | null> {
  try {
    const blob = await api.getBlob(`/api/books/${bookId}/cover`);
    const objectUrl = URL.createObjectURL(blob);

    try {
      return await new Promise<HTMLImageElement | null>((resolve) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = objectUrl;
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return null;
  }
}

/**
 * Load every cover of the year as decoded images.
 * Repeated book ids are requested once and fetches run with bounded
 * concurrency so a large year does not burst the API.
 * @param covers - Finished books to load
 * @returns Map of book id to image, with null when no cover is available
 */
export async function loadYearCoverImages(
  covers: YearCoverEntry[],
): Promise<Map<number, HTMLImageElement | null>> {
  const uniqueBookIds = Array.from(
    new Set(covers.map((cover) => cover.bookId)),
  );
  const loadedByBookId = new Map<number, HTMLImageElement | null>();
  let nextIndex = 0;

  const worker = async () => {
    while (nextIndex < uniqueBookIds.length) {
      const bookId = uniqueBookIds[nextIndex];
      nextIndex += 1;
      loadedByBookId.set(bookId, await loadSingleCover(bookId));
    }
  };

  const workerCount = Math.min(
    MAX_CONCURRENT_COVER_REQUESTS,
    uniqueBookIds.length,
  );
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  const result = new Map<number, HTMLImageElement | null>();
  covers.forEach((cover) => {
    result.set(cover.bookId, loadedByBookId.get(cover.bookId) ?? null);
  });

  return result;
}

function getGridColumns(count: number): number {
  if (count <= 1) {
    return 1;
  }

  if (count <= 4) {
    return 2;
  }

  if (count <= 6) {
    return 3;
  }

  if (count <= 12) {
    return 4;
  }

  if (count <= 20) {
    return 5;
  }

  return 6;
}

function wrapWords(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;

    if (context.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
      continue;
    }

    lines.push(current);
    current = word;

    if (lines.length === maxLines - 1) {
      break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  return lines;
}

function drawFallbackCover(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  cover: YearCoverEntry,
): void {
  const gradients = YEAR_CARD_COLORS.fallbackGradients;
  const palette = gradients[cover.bookId % gradients.length];
  const fill = context.createLinearGradient(x, y, x + width, y + height);
  fill.addColorStop(0, palette[0]);
  fill.addColorStop(1, palette[1]);

  context.save();
  roundedRectPath(context, x, y, width, height, 12);
  context.clip();
  context.fillStyle = fill;
  context.fillRect(x, y, width, height);

  context.fillStyle = YEAR_CARD_COLORS.fallbackHighlight;
  context.fillRect(x + width * 0.16, y + height * 0.14, 36, 5);

  context.fillStyle = YEAR_CARD_COLORS.textPrimary;
  context.textAlign = "left";
  context.textBaseline = "alphabetic";
  const titleSize = Math.max(12, Math.round(width * 0.11));
  context.font = `700 ${titleSize}px ${FONT_STACK}`;
  const lines = wrapWords(context, cover.title, width - 28, 4);

  lines.forEach((line, index) => {
    context.fillText(line, x + 14, y + height * 0.28 + index * (titleSize + 5));
  });

  context.fillStyle = YEAR_CARD_COLORS.textSecondary;
  context.font = `500 ${Math.max(10, Math.round(width * 0.075))}px ${FONT_STACK}`;
  context.fillText(cover.author, x + 14, y + height - 18);
  context.restore();
}

function drawCoverTile(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  cover: YearCoverEntry,
  image: HTMLImageElement | null | undefined,
): void {
  context.save();
  context.shadowColor = YEAR_CARD_COLORS.shadow;
  context.shadowBlur = 18;
  context.shadowOffsetY = 8;
  fillRoundedRect(context, x, y, width, height, 12, YEAR_CARD_COLORS.tileFill);
  context.restore();

  if (image && image.naturalWidth > 0 && image.naturalHeight > 0) {
    context.save();
    roundedRectPath(context, x, y, width, height, 12);
    context.clip();

    const scale = Math.max(
      width / image.naturalWidth,
      height / image.naturalHeight,
    );
    const sourceWidth = width / scale;
    const sourceHeight = height / scale;
    const sourceX = (image.naturalWidth - sourceWidth) / 2;
    const sourceY = (image.naturalHeight - sourceHeight) / 2;

    context.drawImage(
      image,
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
      x,
      y,
      width,
      height,
    );
    context.restore();
  } else {
    drawFallbackCover(context, x, y, width, height, cover);
  }

  strokeRoundedRect(
    context,
    x,
    y,
    width,
    height,
    12,
    YEAR_CARD_COLORS.coverBorder,
    2,
  );
}

function drawCoverGrid(
  context: CanvasRenderingContext2D,
  covers: YearCoverEntry[],
  images: Map<number, HTMLImageElement | null>,
): void {
  if (covers.length === 0) {
    return;
  }

  const areaX = 96;
  const areaY = 690;
  const areaWidth = YEAR_CARD_WIDTH - areaX * 2;
  const areaHeight = 800;
  const gap = 16;
  const columns = getGridColumns(covers.length);
  const rows = Math.ceil(covers.length / columns);
  const maxCellWidth = (areaWidth - gap * (columns - 1)) / columns;
  const maxCellHeight = (areaHeight - gap * (rows - 1)) / rows;
  const cellWidth = Math.min(maxCellWidth, maxCellHeight / 1.5);
  const cellHeight = cellWidth * 1.5;
  const gridHeight = rows * cellHeight + (rows - 1) * gap;
  const startY = areaY + (areaHeight - gridHeight) / 2;

  covers.forEach((cover, index) => {
    const row = Math.floor(index / columns);
    const column = index % columns;
    const countInRow = Math.min(columns, covers.length - row * columns);
    const rowWidth = countInRow * cellWidth + (countInRow - 1) * gap;
    const startX = (YEAR_CARD_WIDTH - rowWidth) / 2;
    const x = startX + column * (cellWidth + gap);
    const y = startY + row * (cellHeight + gap);

    drawCoverTile(
      context,
      x,
      y,
      cellWidth,
      cellHeight,
      cover,
      images.get(cover.bookId),
    );
  });
}

/**
 * Draw the annual covers card and return it as a PNG data URL
 * @param data - Cover card payload
 * @param images - Loaded cover images keyed by book id
 * @returns PNG data URL
 */
export function createYearCoversCardDataUrl(
  data: YearCoversCardData,
  images: Map<number, HTMLImageElement | null>,
): string {
  if (typeof document === "undefined") {
    throw new Error("Year covers card rendering is only available on web.");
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

  context.fillStyle = YEAR_CARD_COLORS.accentSoft;
  context.font = `700 28px ${FONT_STACK}`;
  drawLetterSpacedText(context, "READING YEAR", YEAR_CARD_WIDTH / 2, 368, 8);

  const yearFill = context.createLinearGradient(0, 390, 0, 590);
  yearFill.addColorStop(0, YEAR_CARD_COLORS.yearGradientStart);
  yearFill.addColorStop(1, YEAR_CARD_COLORS.yearGradientEnd);
  context.fillStyle = yearFill;
  context.font = `800 208px ${FONT_STACK}`;
  context.fillText(String(data.year), YEAR_CARD_WIDTH / 2, 562);

  const pillGradient = context.createLinearGradient(470, 0, 610, 0);
  pillGradient.addColorStop(0, YEAR_CARD_COLORS.accentBlue);
  pillGradient.addColorStop(1, YEAR_CARD_COLORS.accentCyan);
  fillRoundedRect(context, 470, 584, 140, 8, 4, pillGradient);

  context.fillStyle = YEAR_CARD_COLORS.textSecondary;
  context.font = `700 24px ${FONT_STACK}`;
  context.fillText(
    `${data.bookCount} ${data.bookCount === 1 ? "BOOK" : "BOOKS"} FINISHED`,
    YEAR_CARD_WIDTH / 2,
    644,
  );

  drawCoverGrid(context, data.covers, images);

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
 * Trigger a browser download for the rendered covers card
 * @param dataUrl - PNG data URL
 * @param year - Selected year, used in the file name
 */
export function downloadYearCoversCardPng(dataUrl: string, year: number): void {
  if (typeof document === "undefined") {
    return;
  }

  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `reading-vault-${year}-covers-card.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
