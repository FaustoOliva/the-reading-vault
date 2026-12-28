/**
 * Reading Route Screen
 * Shows the active yearly reading plan as a month-by-month timeline with
 * derived progress from the linked books and reading sessions.
 *
 * Rules:
 * - The route is an overlay: this screen never stores or edits progress
 * - Progress and item states come from the API
 * - The current month is highlighted only when it belongs to the route year
 * - Month panels form a responsive grid on wide canvases and one column on compact
 */

import { useMemo } from "react";
import { RefreshControl, Text, View } from "react-native";
import {
  Background,
  Border,
  Feedback,
  Interactive,
  Text as TextColors,
} from "@/constants/colors";
import {
  PageHeader,
  PageScroll,
  SectionHeading,
} from "@/components/ui/pageLayout";
import { FadeInView } from "@/components/ui/animated";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { ReadingRouteHero } from "@/components/route/readingRouteHero";
import { ReadingRouteNextAction } from "@/components/route/readingRouteNextAction";
import { ReadingRouteMonthPanel } from "@/components/route/readingRouteMonthPanel";
import { ReadingRouteSkeleton } from "@/components/route/readingRouteSkeleton";
import { useActiveReadingRoute } from "@/hooks/useReadingRoute";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { BookStatus } from "@reading-vault/common";
import type { ReadingRouteItem } from "@/types/readingRoute";

const numberFormatter = new Intl.NumberFormat(undefined);

interface MonthGroup {
  month: number;
  items: ReadingRouteItem[];
}

function groupItemsByMonth(items: ReadingRouteItem[]): MonthGroup[] {
  const groups = new Map<number, ReadingRouteItem[]>();

  for (const item of items) {
    const current = groups.get(item.plannedMonth) ?? [];
    current.push(item);
    groups.set(item.plannedMonth, current);
  }

  return Array.from(groups.entries())
    .sort(([left], [right]) => left - right)
    .map(([month, monthItems]) => ({
      month,
      items: [...monthItems].sort(
        (left, right) => left.position - right.position || left.id - right.id,
      ),
    }));
}

function chunkIntoRows<T>(items: T[], columns: number): T[][] {
  const rows: T[][] = [];

  for (let index = 0; index < items.length; index += columns) {
    rows.push(items.slice(index, index + columns));
  }

  return rows;
}

function findUpNextItem(items: ReadingRouteItem[]): ReadingRouteItem | null {
  const ordered = [...items].sort(
    (left, right) =>
      left.plannedMonth - right.plannedMonth ||
      left.position - right.position ||
      left.id - right.id,
  );

  const reading = ordered.find(
    (item) =>
      item.state === "READING" && item.book.status === BookStatus.READING,
  );
  if (reading) {
    return reading;
  }

  const needsReview = ordered.find(
    (item) =>
      item.state === "READING" && item.book.status === BookStatus.PENDING_SCORE,
  );
  if (needsReview) {
    return needsReview;
  }

  return (
    ordered.find(
      (item) =>
        item.state === "PENDING" && item.book.status === BookStatus.WISH_LIST,
    ) ?? null
  );
}

export default function ReadingRouteScreen() {
  const {
    data: route,
    isLoading,
    error,
    refetch,
    isRefetching,
  } = useActiveReadingRoute();
  const { isDenseLayout } = useResponsiveLayout();

  const monthGroups = useMemo(
    () => groupItemsByMonth(route?.items ?? []),
    [route?.items],
  );
  const upNextItem = useMemo(
    () => findUpNextItem(route?.items ?? []),
    [route?.items],
  );
  const columns = isDenseLayout ? 2 : 1;
  const monthRows = useMemo(
    () => chunkIntoRows(monthGroups, columns),
    [monthGroups, columns],
  );

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const subtitle = route
    ? "Your yearly reading plan at a glance."
    : "Plan books month by month and watch your progress grow.";

  return (
    <PageScroll
      gap={isDenseLayout ? 28 : 24}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={refetch}
          tintColor={Interactive.primary.default}
        />
      }
    >
      <PageHeader
        eyebrow="Reading plan"
        title="Reading route"
        subtitle={subtitle}
      />

      {isLoading ? <ReadingRouteSkeleton /> : null}

      {!isLoading && error ? (
        <View
          style={{
            padding: 18,
            borderRadius: 16,
            borderCurve: "continuous",
            borderWidth: 1,
            borderColor: Feedback.error.border,
            backgroundColor: Feedback.error.background,
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 12,
          }}
        >
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "#FEE2E2",
            }}
          >
            <IconSymbol
              name="exclamationmark.triangle.fill"
              size={20}
              color={Feedback.error.icon}
            />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text
              style={{
                fontSize: 15,
                fontWeight: "700",
                color: Feedback.error.text,
              }}
            >
              Could not load the reading route
            </Text>
            <Text style={{ fontSize: 14, color: Feedback.error.text }}>
              {error instanceof Error ? error.message : "Unknown error"}
            </Text>
          </View>
        </View>
      ) : null}

      {!isLoading && !error && !route ? (
        <FadeInView duration={220}>
          <View
            style={{
              padding: 28,
              borderRadius: 20,
              borderCurve: "continuous",
              borderWidth: 1,
              borderColor: Border.default,
              backgroundColor: Background.surface,
              alignItems: "center",
              gap: 12,
            }}
          >
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "#EFF6FF",
                borderWidth: 1,
                borderColor: "#BFDBFE",
              }}
            >
              <IconSymbol
                name="map.fill"
                size={30}
                color={Interactive.primary.default}
              />
            </View>
            <Text
              accessibilityRole="header"
              style={{
                fontSize: 20,
                fontWeight: "800",
                letterSpacing: -0.3,
                color: TextColors.primary,
                textAlign: "center",
              }}
            >
              No active reading route yet
            </Text>
            <Text
              style={{
                fontSize: 14,
                lineHeight: 21,
                color: TextColors.secondary,
                textAlign: "center",
                maxWidth: 460,
              }}
            >
              Create a yearly route and add books from your library. The plan is
              an overlay: progress updates automatically as you log reading
              sessions.
            </Text>
          </View>
        </FadeInView>
      ) : null}

      {route ? (
        <>
          <FadeInView duration={240}>
            <ReadingRouteHero route={route} />
          </FadeInView>

          {upNextItem ? <ReadingRouteNextAction item={upNextItem} /> : null}

          <SectionHeading
            title="The plan, month by month"
            caption={`${monthGroups.length} ${
              monthGroups.length === 1 ? "month" : "months"
            } · ${numberFormatter.format(route.progress.totalPages)} pages planned · progress follows your real reading sessions.`}
          />

          {monthGroups.length === 0 ? (
            <View
              style={{
                padding: 20,
                borderRadius: 16,
                borderCurve: "continuous",
                borderWidth: 1,
                borderColor: Border.default,
                backgroundColor: Background.surface,
                gap: 6,
              }}
            >
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: "700",
                  color: TextColors.primary,
                }}
              >
                This route has no books yet
              </Text>
              <Text style={{ fontSize: 14, color: TextColors.secondary }}>
                Add the first book to start building the monthly plan.
              </Text>
            </View>
          ) : null}

          <View style={{ gap: 16 }}>
            {monthRows.map((row, rowIndex) => (
              <View
                key={`month-row-${rowIndex}`}
                style={{
                  flexDirection: "row",
                  alignItems: "stretch",
                  gap: 16,
                }}
              >
                {row.map((group, columnIndex) => (
                  <ReadingRouteMonthPanel
                    key={group.month}
                    month={group.month}
                    items={group.items}
                    isCurrentMonth={
                      route.year === currentYear && group.month === currentMonth
                    }
                    upNextItemId={upNextItem?.id ?? null}
                    animationIndex={rowIndex * columns + columnIndex}
                  />
                ))}
                {Array.from({ length: columns - row.length }).map(
                  (_, fillerIndex) => (
                    <View
                      key={`month-filler-${rowIndex}-${fillerIndex}`}
                      style={{ flex: 1, minWidth: 0 }}
                    />
                  ),
                )}
              </View>
            ))}
          </View>
        </>
      ) : null}
    </PageScroll>
  );
}
