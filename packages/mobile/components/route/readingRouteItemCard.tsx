/**
 * ReadingRouteItemCard Component
 * Displays one planned book inside a reading route month.
 *
 * Rules:
 * - State is derived by the API (never computed from raw book fields here)
 * - Use accessible colors from constants
 * - Use borderCurve: 'continuous' for rounded corners
 * - The book "spine" uses the title initials so no cover asset is required
 */

import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import {
  Background,
  Border,
  Interactive,
  Status,
  Text as TextColors,
} from "@/constants/colors";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { BookStatus } from "@reading-vault/common";
import type {
  ReadingRouteItem,
  ReadingRouteItemState,
} from "@/types/readingRoute";

interface ReadingRouteItemCardProps {
  item: ReadingRouteItem;
  isUpNext?: boolean;
}

const STATE_LABELS: Record<ReadingRouteItemState, string> = {
  PENDING: "Pending",
  READING: "Reading",
  COMPLETED: "Completed",
  ABANDONED: "Abandoned",
  SKIPPED: "Skipped",
};

const STATE_COLORS: Record<
  ReadingRouteItemState,
  { background: string; text: string; border: string }
> = {
  PENDING: Status.wishList,
  READING: Status.reading,
  COMPLETED: Status.completed,
  ABANDONED: Status.abandoned,
  SKIPPED: Status.wishList,
};

const UP_NEXT_BACKGROUND = "#EFF6FF";
const UP_NEXT_BORDER = "#BFDBFE";

function getTitleInitials(title: string): string {
  const words = title.trim().split(/\s+/).filter(Boolean);

  if (words.length === 0) {
    return "BK";
  }

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }

  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function formatProgressPercent(percent: number): `${number}%` {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  return `${clamped}%`;
}

export function ReadingRouteItemCard({
  item,
  isUpNext = false,
}: ReadingRouteItemCardProps) {
  const router = useRouter();
  const colors = STATE_COLORS[item.state];
  const canLogSession =
    item.book.status === BookStatus.WISH_LIST ||
    item.book.status === BookStatus.READING;
  const needsReview = item.book.status === BookStatus.PENDING_SCORE;
  const upNextBackground = needsReview ? "#FFFBEB" : UP_NEXT_BACKGROUND;
  const upNextBorder = needsReview ? "#FDE68A" : UP_NEXT_BORDER;
  const upNextTextColor = needsReview ? "#92400E" : Interactive.primary.default;

  const totalPages = item.book.totalPages;
  const hasTotalPages = typeof totalPages === "number" && totalPages > 0;
  const progressPercent = hasTotalPages
    ? Math.max(0, Math.min(100, (item.pagesRead / totalPages) * 100))
    : 0;
  const pagesLabel = hasTotalPages
    ? `${item.pagesRead} / ${totalPages} pages`
    : `${item.pagesRead} pages read`;

  return (
    <View
      style={{
        backgroundColor: Background.surface,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: Border.default,
        borderCurve: "continuous",
        padding: 14,
        gap: 12,
      }}
    >
      <View style={{ flexDirection: "row", gap: 12 }}>
        {/* Editorial book spine with title initials */}
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            width: 44,
            height: 62,
            borderRadius: 8,
            borderCurve: "continuous",
            backgroundColor: colors.background,
            borderWidth: 1,
            borderColor: colors.border,
            overflow: "hidden",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              width: 5,
              backgroundColor: colors.text,
            }}
          />
          <Text
            style={{
              marginLeft: 4,
              fontSize: 13,
              fontWeight: "800",
              letterSpacing: 0.3,
              color: colors.text,
            }}
          >
            {getTitleInitials(item.book.title)}
          </Text>
        </View>

        <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: 10,
            }}
          >
            <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
              <Text
                selectable
                style={{
                  fontSize: 17,
                  lineHeight: 22,
                  fontWeight: "700",
                  letterSpacing: -0.2,
                  color: TextColors.primary,
                }}
              >
                {item.book.title}
              </Text>
              <Text
                numberOfLines={1}
                selectable
                style={{ fontSize: 14, color: TextColors.secondary }}
              >
                {item.book.authorName}
              </Text>
            </View>

            <View
              style={{
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 999,
                backgroundColor: colors.background,
                borderWidth: 1,
                borderColor: colors.border,
                borderCurve: "continuous",
              }}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: "700",
                  letterSpacing: 0.2,
                  color: colors.text,
                }}
              >
                {STATE_LABELS[item.state]}
              </Text>
            </View>
          </View>

          <View style={{ gap: 6 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <Text
                selectable
                style={{
                  fontSize: 12,
                  fontWeight: "600",
                  color: TextColors.secondary,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {pagesLabel}
              </Text>
              {isUpNext ? (
                <View
                  style={{
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                    borderRadius: 999,
                    backgroundColor: upNextBackground,
                    borderWidth: 1,
                    borderColor: upNextBorder,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: "800",
                      letterSpacing: 0.6,
                      color: upNextTextColor,
                    }}
                  >
                    {needsReview ? "REVIEW NEXT" : "UP NEXT"}
                  </Text>
                </View>
              ) : null}
            </View>

            {hasTotalPages ? (
              <View
                style={{
                  height: 6,
                  borderRadius: 999,
                  backgroundColor: Border.default,
                  overflow: "hidden",
                }}
              >
                <View
                  style={{
                    height: "100%",
                    width: formatProgressPercent(progressPercent),
                    borderRadius: 999,
                    backgroundColor:
                      item.state === "COMPLETED"
                        ? "#10B981"
                        : Interactive.primary.default,
                  }}
                />
              </View>
            ) : null}
          </View>
        </View>
      </View>

      {item.note ? (
        <View
          style={{
            backgroundColor: Background.primary,
            borderLeftWidth: 3,
            borderLeftColor: Interactive.primary.default,
            borderRadius: 10,
            borderCurve: "continuous",
            paddingHorizontal: 12,
            paddingVertical: 10,
            gap: 4,
          }}
        >
          <Text
            style={{
              fontSize: 10,
              fontWeight: "700",
              letterSpacing: 0.8,
              textTransform: "uppercase",
              color: TextColors.tertiary,
            }}
          >
            Why this book
          </Text>
          <Text
            selectable
            style={{
              fontSize: 13,
              lineHeight: 19,
              color: TextColors.secondary,
            }}
          >
            {item.note}
          </Text>
        </View>
      ) : null}

      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 8,
          paddingLeft: 56,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${item.book.title}`}
          onPress={() => router.push(`/book/${item.bookId}`)}
          style={({ pressed }) => ({
            minHeight: 44,
            paddingHorizontal: 14,
            borderRadius: 10,
            borderCurve: "continuous",
            borderWidth: 1,
            borderColor: Border.default,
            backgroundColor: pressed
              ? Interactive.secondary.pressed
              : Background.surface,
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
          })}
        >
          <Text
            style={{
              fontSize: 14,
              fontWeight: "600",
              color: TextColors.primary,
            }}
          >
            View book
          </Text>
          <IconSymbol
            name="chevron.right"
            size={16}
            color={TextColors.secondary}
          />
        </Pressable>

        {canLogSession || needsReview ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${needsReview ? "Review" : "Log session for"} ${item.book.title}`}
            onPress={() => {
              if (needsReview) {
                router.push(`/book/${item.bookId}`);
                return;
              }

              router.push({
                pathname: "/log-session",
                params: { bookId: String(item.bookId) },
              });
            }}
            style={({ pressed }) => ({
              minHeight: 44,
              paddingHorizontal: 14,
              borderRadius: 10,
              borderCurve: "continuous",
              backgroundColor: needsReview
                ? pressed
                  ? Interactive.secondary.pressed
                  : Background.surface
                : pressed
                  ? Interactive.primary.pressed
                  : Interactive.primary.default,
              borderWidth: needsReview ? 1 : 0,
              borderColor: Border.default,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
            })}
          >
            <IconSymbol
              name="book.pages"
              size={16}
              color={
                needsReview ? TextColors.primary : Interactive.primary.text
              }
            />
            <Text
              style={{
                fontSize: 14,
                fontWeight: "700",
                color: needsReview
                  ? TextColors.primary
                  : Interactive.primary.text,
              }}
            >
              {needsReview ? "Review book" : "Log session"}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
