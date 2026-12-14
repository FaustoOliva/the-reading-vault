/**
 * ReadingHeatmap Component
 * GitHub-style calendar heatmap of pages read per day for the selected year.
 *
 * Data scope matches the monthly activity chart: every reading session dated
 * in the year, including books still in progress or later abandoned.
 *
 * Rules:
 * - Columns are weeks, rows are weekdays; weeks start on Monday so labels sit
 *   cleanly on Mon/Wed/Fri rows
 * - Every day of the year gets a cell (365 or 366); future days of the current
 *   year render as neutral empty cells
 * - Cell shade follows five fixed intensity levels from the daily pages read
 * - Month labels sit above the week containing the first day of each month
 * - Narrow screens scroll the grid horizontally; no new dependencies
 * - The legend shows the full scale from less to more pages read
 */

import { useMemo } from "react";
import { ScrollView, Text, View } from "react-native";
import {
  Background,
  Border,
  Heatmap,
  Text as TextColors,
} from "@/constants/colors";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import type { DailyReadingActivity } from "@/hooks/useAnnualReadingSummary";
import { buildReadingHeatmap, HEATMAP_LEVELS } from "@/services/readingHeatmap";

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

// Rows follow Monday-first weeks; only alternate weekdays are labeled.
const WEEKDAY_LABELS = ["Mon", "", "Wed", "", "Fri", "", ""];

const CELL_GAP = 2;
const MONTH_ROW_HEIGHT = 18;
const WEEKDAY_COLUMN_WIDTH = 28;
const LEGEND_CELL_SIZE = 10;

const integerFormatter = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 0,
});

interface ReadingHeatmapProps {
  year: number;
  days: DailyReadingActivity[];
}

export function ReadingHeatmap({ year, days }: ReadingHeatmapProps) {
  const { isCompact } = useResponsiveLayout();
  const grid = useMemo(() => buildReadingHeatmap(year, days), [year, days]);

  const cellSize = isCompact ? 10 : 12;
  const gridWidth =
    grid.weeks.length > 0
      ? grid.weeks.length * (cellSize + CELL_GAP) - CELL_GAP
      : 0;

  const summaryLabel = `Reading heatmap for ${year}: ${integerFormatter.format(
    grid.totalPages,
  )} pages read across ${grid.daysWithReading} ${
    grid.daysWithReading === 1 ? "day" : "days"
  } with sessions.`;

  return (
    <View
      style={{
        backgroundColor: Background.surface,
        borderWidth: 1,
        borderColor: Border.default,
        borderRadius: 14,
        borderCurve: "continuous",
        padding: 20,
        gap: 16,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <Text
          selectable
          style={{
            fontSize: 16,
            fontWeight: "700",
            color: TextColors.primary,
          }}
        >
          Daily pages read
        </Text>
        <Text
          selectable
          style={{
            fontSize: 13,
            color: TextColors.secondary,
            fontVariant: ["tabular-nums"],
          }}
        >
          {grid.daysWithReading} {grid.daysWithReading === 1 ? "day" : "days"}{" "}
          with reading
        </Text>
      </View>

      <View style={{ flexDirection: "row" }}>
        {/* Weekday labels */}
        <View style={{ width: WEEKDAY_COLUMN_WIDTH }}>
          <View style={{ height: MONTH_ROW_HEIGHT }} />
          {WEEKDAY_LABELS.map((label, rowIndex) => (
            <View
              key={rowIndex}
              style={{
                height: cellSize,
                marginBottom:
                  rowIndex === WEEKDAY_LABELS.length - 1 ? 0 : CELL_GAP,
                justifyContent: "center",
              }}
            >
              {label ? (
                <Text
                  style={{
                    fontSize: 10,
                    color: TextColors.tertiary,
                  }}
                >
                  {label}
                </Text>
              ) : null}
            </View>
          ))}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          accessibilityRole="image"
          accessibilityLabel={summaryLabel}
          contentContainerStyle={{ paddingRight: 24 }}
        >
          <View>
            {/* Month labels */}
            <View
              style={{
                height: MONTH_ROW_HEIGHT,
                width: gridWidth,
                position: "relative",
              }}
            >
              {grid.months.map((month) => (
                <Text
                  key={month.month}
                  style={{
                    position: "absolute",
                    left: month.weekIndex * (cellSize + CELL_GAP),
                    fontSize: 10,
                    color: TextColors.tertiary,
                  }}
                >
                  {MONTH_LABELS[month.month - 1]}
                </Text>
              ))}
            </View>

            {/* Week columns */}
            <View style={{ flexDirection: "row", gap: CELL_GAP }}>
              {grid.weeks.map((week) => (
                <View key={week.weekIndex} style={{ gap: CELL_GAP }}>
                  {week.days.map((cell, rowIndex) => (
                    <View
                      key={cell.date ?? `padding-${week.weekIndex}-${rowIndex}`}
                      style={{
                        width: cellSize,
                        height: cellSize,
                        borderRadius: 2,
                        backgroundColor: cell.inYear
                          ? Heatmap.levels[cell.level]
                          : "transparent",
                      }}
                    />
                  ))}
                </View>
              ))}
            </View>
          </View>
        </ScrollView>
      </View>

      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <Text style={{ fontSize: 12, color: TextColors.tertiary }}>
          Pages read per day
        </Text>

        <View
          accessibilityLabel="Legend: less to more pages read per day"
          style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
        >
          <Text style={{ fontSize: 11, color: TextColors.tertiary }}>Less</Text>
          {HEATMAP_LEVELS.map((level) => (
            <View
              key={level}
              style={{
                width: LEGEND_CELL_SIZE,
                height: LEGEND_CELL_SIZE,
                borderRadius: 2,
                backgroundColor: Heatmap.levels[level],
              }}
            />
          ))}
          <Text style={{ fontSize: 11, color: TextColors.tertiary }}>More</Text>
        </View>
      </View>
    </View>
  );
}
