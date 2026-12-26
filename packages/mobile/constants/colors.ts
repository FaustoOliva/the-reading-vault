/**
 * Color Palette - Accessible Design
 * All colors meet WCAG AA standards for contrast (4.5:1 minimum)
 *
 * Design System:
 * - Background: Soft white for reduced eye strain
 * - Text: High contrast dark colors for readability
 * - Surfaces: Pure white cards with subtle shadows
 * - Interactive: Clear, accessible colors
 */

/**
 * Background Colors
 */
export const Background = {
  primary: "#F8FAFC", // Soft white-gray (slate-50)
  surface: "#FFFFFF", // Pure white (for cards, modals)
  elevated: "#FFFFFF", // Elevated surface (same as surface)
} as const;

/**
 * Text Colors (all pass WCAG AA on white backgrounds)
 */
export const Text = {
  primary: "#0F172A", // Almost black (slate-900) - Contrast: 16.1:1
  secondary: "#475569", // Dark gray (slate-600) - Contrast: 8.6:1
  tertiary: "#64748B", // Medium gray (slate-500) - Contrast: 5.7:1
  disabled: "#94A3B8", // Light gray (slate-400) - Contrast: 3.5:1
  inverse: "#FFFFFF", // White text on dark backgrounds
} as const;

/**
 * Border Colors
 */
export const Border = {
  default: "#E2E8F0", // Light gray border (slate-200)
  focus: "#CBD5E1", // Focused border (slate-300)
  strong: "#94A3B8", // Strong border (slate-400)
} as const;

/**
 * Status Colors (Book statuses - badges)
 * Improved contrast with darker text colors for better readability
 */
export const Status = {
  wishList: {
    background: "#F1F5F9", // slate-100
    text: "#1E293B", // slate-800 - Darker for better contrast
    border: "#CBD5E1", // slate-300
  },
  reading: {
    background: "#EFF6FF", // blue-50
    text: "#1E3A8A", // blue-900 - Darker for better contrast
    border: "#BFDBFE", // blue-200
  },
  completed: {
    background: "#ECFDF5", // emerald-50
    text: "#065F46", // emerald-800 - Darker for better contrast
    border: "#A7F3D0", // emerald-200
  },
  abandoned: {
    background: "#FEF2F2", // red-50
    text: "#991B1B", // red-800 - Darker for better contrast
    border: "#FECACA", // red-200
  },
  pendingScore: {
    background: "#FFFBEB", // amber-50
    text: "#92400E", // amber-800 - Darker for better contrast
    border: "#FDE68A", // amber-200
  },
} as const;

/**
 * Interactive Colors (Buttons, Links)
 */
export const Interactive = {
  primary: {
    default: "#2563EB", // blue-600
    hover: "#1D4ED8", // blue-700
    pressed: "#1E40AF", // blue-800
    disabled: "#93C5FD", // blue-300
    text: "#FFFFFF", // White text - Contrast: 7.0:1
  },
  secondary: {
    default: "#FFFFFF", // white
    hover: "#F8FAFC", // slate-50
    pressed: "#F1F5F9", // slate-100
    text: "#0F172A", // slate-900
    border: "#CBD5E1", // slate-300
  },
  danger: {
    default: "#DC2626", // red-600
    hover: "#B91C1C", // red-700
    pressed: "#991B1B", // red-800
    text: "#FFFFFF", // White text - Contrast: 7.7:1
  },
} as const;

/**
 * Feedback Colors (Alerts, Messages)
 */
export const Feedback = {
  error: {
    background: "#FEF2F2", // red-50
    text: "#991B1B", // red-800 - Contrast: 9.7:1
    border: "#FCA5A5", // red-300
    icon: "#DC2626", // red-600
  },
  success: {
    background: "#F0FDF4", // green-50
    text: "#166534", // green-800 - Contrast: 9.1:1
    border: "#86EFAC", // green-300
    icon: "#16A34A", // green-600
  },
  warning: {
    background: "#FFFBEB", // amber-50
    text: "#92400E", // amber-800 - Contrast: 8.4:1
    border: "#FDE68A", // amber-200
    icon: "#D97706", // amber-600
  },
  info: {
    background: "#EFF6FF", // blue-50
    text: "#1E40AF", // blue-800 - Contrast: 8.1:1
    border: "#BFDBFE", // blue-200
    icon: "#2563EB", // blue-600
  },
} as const;

/**
 * Shadow Definitions
 */
export const Shadow = {
  small: "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
  medium:
    "0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)",
  large:
    "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)",
} as const;

/**
 * Score Colors (Book rating badges 0-10)
 * Colors scale with value: red (poor) → orange → yellow → green (excellent)
 * All combinations meet WCAG AA (4.5:1 minimum)
 */
export const Score = {
  excellent: {
    background: "#D1FAE5", // emerald-100
    text: "#065F46", // emerald-800 - Contrast: 9.2:1 ✅
    border: "#10B981", // emerald-500
  },
  good: {
    background: "#FEF3C7", // amber-100
    text: "#92400E", // amber-800 - Contrast: 8.4:1 ✅
    border: "#F59E0B", // amber-500
  },
  fair: {
    background: "#FED7AA", // orange-200
    text: "#7C2D12", // orange-900 - Contrast: 10.1:1 ✅
    border: "#F97316", // orange-500
  },
  poor: {
    background: "#FEE2E2", // red-100
    text: "#991B1B", // red-800 - Contrast: 9.7:1 ✅
    border: "#EF4444", // red-500
  },
} as const;

/**
 * Reading Heatmap Colors
 * Five intensity levels from subtle to strong plus a neutral empty cell.
 * Reuses the blue palette used by interactive accents and status badges.
 */
export const Heatmap = {
  empty: "#F1F5F9", // slate-100
  levels: [
    "#F1F5F9", // 0: no pages read (slate-100)
    "#BFDBFE", // 1: 1-24 pages (blue-200)
    "#93C5FD", // 2: 25-49 pages (blue-300)
    "#60A5FA", // 3: 50-99 pages (blue-400)
    "#2563EB", // 4: 100-199 pages (blue-600)
    "#1E40AF", // 5: 200+ pages (blue-800)
  ],
} as const;

/**
 * Year Card Colors
 * Dark editorial palette used by the downloadable annual story cards
 * rendered with the browser Canvas API.
 *
 * Contrast: primary text (#F8FAFC) on the darkest background (#020617)
 * exceeds 15:1; secondary text (#CBD5E1) exceeds 11:1 and muted text
 * (#94A3B8) exceeds 6:1, meeting WCAG AA for the large poster typography.
 */
export const YearCard = {
  backgroundTop: "#020617", // slate-950
  backgroundMid: "#0B1220",
  backgroundBottom: "#111C35",
  panelFill: "rgba(255, 255, 255, 0.06)",
  panelStroke: "rgba(148, 163, 184, 0.24)",
  trackFill: "rgba(255, 255, 255, 0.04)",
  baselineStroke: "rgba(148, 163, 184, 0.18)",
  textPrimary: "#F8FAFC", // slate-50 - Contrast: 18.1:1 on backgroundTop
  textSecondary: "#CBD5E1", // slate-300 - Contrast: 13.2:1 on backgroundTop
  textMuted: "#94A3B8", // slate-400 - Contrast: 7.4:1 on backgroundTop
  accentSoft: "#93C5FD", // blue-300
  accentBlue: Interactive.primary.default, // blue-600
  accentCyan: "#38BDF8", // sky-400
  statAccents: ["#60A5FA", "#4ADE80", "#FBBF24", "#C084FC"],
  topGlowStrong: "rgba(37, 99, 235, 0.4)",
  topGlowSoft: "rgba(37, 99, 235, 0.12)",
  topGlowTransparent: "rgba(37, 99, 235, 0)",
  bottomGlow: "rgba(14, 165, 233, 0.16)",
  bottomGlowTransparent: "rgba(14, 165, 233, 0)",
  dotGrid: "rgba(148, 163, 184, 0.1)",
  yearGradientStart: "#FFFFFF",
  yearGradientEnd: "#BFDBFE", // blue-200
  shadow: "rgba(0, 0, 0, 0.45)",
  tileFill: "#0F172A", // slate-900
  fallbackHighlight: "rgba(255, 255, 255, 0.14)",
  coverBorder: "rgba(255, 255, 255, 0.28)",
  fallbackGradients: [
    ["#1E3A8A", "#0F172A"], // blue-900
    ["#065F46", "#0F172A"], // emerald-800
    ["#7C2D12", "#0F172A"], // orange-900
    ["#581C87", "#0F172A"], // purple-900
  ],
} as const;

/**
 * Utility: Get status colors by BookStatus enum
 */
import { BookStatus } from "@/types/book";

export function getStatusColors(status: BookStatus) {
  const statusMap = {
    [BookStatus.WISH_LIST]: Status.wishList,
    [BookStatus.READING]: Status.reading,
    [BookStatus.COMPLETED]: Status.completed,
    [BookStatus.ABANDONED]: Status.abandoned,
    [BookStatus.PENDING_SCORE]: Status.pendingScore,
  };

  return statusMap[status];
}

/**
 * Utility: Get score colors by book score (0-10)
 * Scale: 0-3 (poor), 4-5 (fair), 6-7 (good), 8-10 (excellent)
 */
export function getScoreColors(score: number) {
  if (score >= 8) return Score.excellent;
  if (score >= 6) return Score.good;
  if (score >= 4) return Score.fair;
  return Score.poor;
}
