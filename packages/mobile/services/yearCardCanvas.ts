/**
 * Year Card Canvas Helpers
 * Shared visual language for the downloadable annual story cards.
 *
 * Rules:
 * - Renderer-agnostic helpers only: no business data or API access
 * - Dark editorial palette with blue/cyan accents matching the app colors
 * - Story cards keep primary content inside the central safe area
 */

import { YearCard } from "@/constants/colors";

export const YEAR_CARD_WIDTH = 1080;
export const YEAR_CARD_HEIGHT = 1920;

export const FONT_STACK =
  "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export const YEAR_CARD_COLORS = YearCard;

/**
 * Trace a rounded rectangle path without filling or stroking it
 */
export function roundedRectPath(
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

export function fillRoundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  fillStyle: string | CanvasGradient,
): void {
  roundedRectPath(context, x, y, width, height, radius);
  context.fillStyle = fillStyle;
  context.fill();
}

export function strokeRoundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  strokeStyle: string,
  lineWidth: number,
): void {
  roundedRectPath(context, x, y, width, height, radius);
  context.strokeStyle = strokeStyle;
  context.lineWidth = lineWidth;
  context.stroke();
}

/**
 * Draw uppercase text centered with manual letter spacing for a poster look
 */
export function drawLetterSpacedText(
  context: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  baseline: number,
  spacing: number,
): void {
  const characters = Array.from(text);
  const widths = characters.map(
    (character) => context.measureText(character).width,
  );
  const totalWidth =
    widths.reduce((total, width) => total + width, 0) +
    spacing * Math.max(0, characters.length - 1);

  let cursor = centerX - totalWidth / 2;
  context.textAlign = "left";

  characters.forEach((character, index) => {
    context.fillText(character, cursor, baseline);
    cursor += widths[index] + spacing;
  });

  context.textAlign = "center";
}

export function drawYearCardBackdrop(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
): void {
  const background = context.createLinearGradient(0, 0, 0, height);
  background.addColorStop(0, YEAR_CARD_COLORS.backgroundTop);
  background.addColorStop(0.55, YEAR_CARD_COLORS.backgroundMid);
  background.addColorStop(1, YEAR_CARD_COLORS.backgroundBottom);
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  // Soft blue glow behind the year
  const topGlow = context.createRadialGradient(900, 260, 0, 900, 260, 720);
  topGlow.addColorStop(0, YEAR_CARD_COLORS.topGlowStrong);
  topGlow.addColorStop(0.5, YEAR_CARD_COLORS.topGlowSoft);
  topGlow.addColorStop(1, YEAR_CARD_COLORS.topGlowTransparent);
  context.fillStyle = topGlow;
  context.fillRect(0, 0, width, height);

  // Cyan glow low on the left for depth
  const bottomGlow = context.createRadialGradient(120, 1740, 0, 120, 1740, 640);
  bottomGlow.addColorStop(0, YEAR_CARD_COLORS.bottomGlow);
  bottomGlow.addColorStop(1, YEAR_CARD_COLORS.bottomGlowTransparent);
  context.fillStyle = bottomGlow;
  context.fillRect(0, 0, width, height);

  // Subtle dot grid texture
  context.fillStyle = YEAR_CARD_COLORS.dotGrid;
  for (let y = 280; y <= 1640; y += 64) {
    for (let x = 64; x <= 1016; x += 64) {
      context.beginPath();
      context.arc(x, y, 1.5, 0, Math.PI * 2);
      context.fill();
    }
  }
}
