/**
 * ReadingRouteMonthPanel Component
 * A month panel inside the reading route timeline.
 *
 * Rules:
 * - The current month is highlighted with the primary action color
 * - Month panel header summarizes how many books and pages it holds
 * - All item states come from the API; the panel only lays them out
 */

import { Text, View } from "react-native";
import {
  Background,
  Border,
  Interactive,
  Text as TextColors,
} from "@/constants/colors";
import { FadeInView } from "@/components/ui/animated";
import { ReadingRouteItemCard } from "@/components/route/readingRouteItemCard";
import type { ReadingRouteItem } from "@/types/readingRoute";

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

interface ReadingRouteMonthPanelProps {
  month: number;
  items: ReadingRouteItem[];
  isCurrentMonth: boolean;
  upNextItemId: number | null;
  animationIndex: number;
}

const numberFormatter = new Intl.NumberFormat(undefined);

export function ReadingRouteMonthPanel({
  month,
  items,
  isCurrentMonth,
  upNextItemId,
  animationIndex,
}: ReadingRouteMonthPanelProps) {
  const monthName = MONTH_NAMES[month - 1] ?? `Month ${month}`;
  const monthShort = monthName.slice(0, 3).toUpperCase();
  const plannedPages = items
    .filter((item) => item.state !== "SKIPPED")
    .reduce((total, item) => total + (item.book.totalPages ?? 0), 0);

  return (
    <FadeInView
      duration={220}
      delay={Math.min(animationIndex * 45, 270)}
      style={{ flex: 1, minWidth: 0 }}
    >
      <View
        style={{
          backgroundColor: Background.surface,
          borderRadius: 18,
          borderCurve: "continuous",
          borderWidth: isCurrentMonth ? 2 : 1,
          borderColor: isCurrentMonth
            ? Interactive.primary.default
            : Border.default,
          padding: 16,
          gap: 14,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              borderCurve: "continuous",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: isCurrentMonth
                ? Interactive.primary.default
                : "#EFF6FF",
              borderWidth: 1,
              borderColor: isCurrentMonth
                ? Interactive.primary.default
                : "#BFDBFE",
            }}
          >
            <Text
              style={{
                fontSize: 11,
                fontWeight: "800",
                letterSpacing: 0.8,
                color: isCurrentMonth ? "#FFFFFF" : Interactive.primary.default,
              }}
            >
              {monthShort}
            </Text>
          </View>

          <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
            <Text
              accessibilityRole="header"
              style={{
                fontSize: 18,
                fontWeight: "800",
                letterSpacing: -0.2,
                color: TextColors.primary,
              }}
            >
              {monthName}
            </Text>
            <Text
              style={{
                fontSize: 12,
                color: TextColors.tertiary,
                fontVariant: ["tabular-nums"],
              }}
            >
              {items.length} {items.length === 1 ? "book" : "books"}
              {plannedPages > 0
                ? ` · ${numberFormatter.format(plannedPages)} pages`
                : ""}
            </Text>
          </View>

          {isCurrentMonth ? (
            <View
              style={{
                paddingHorizontal: 9,
                paddingVertical: 4,
                borderRadius: 999,
                backgroundColor: "#EFF6FF",
                borderWidth: 1,
                borderColor: "#BFDBFE",
              }}
            >
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: "800",
                  letterSpacing: 0.7,
                  color: Interactive.primary.default,
                }}
              >
                THIS MONTH
              </Text>
            </View>
          ) : null}
        </View>

        <View style={{ gap: 10 }}>
          {items.map((item) => (
            <ReadingRouteItemCard
              key={item.id}
              item={item}
              isUpNext={item.id === upNextItemId}
            />
          ))}
        </View>
      </View>
    </FadeInView>
  );
}
