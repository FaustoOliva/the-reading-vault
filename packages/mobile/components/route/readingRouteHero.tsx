/**
 * ReadingRouteHero Component
 * Dark editorial summary card for the active reading route.
 *
 * Rules:
 * - All figures come from route.progress (derived by the API)
 * - White / soft-blue text stays above WCAG AA on the slate-900 panel
 * - Decorative circles are clipped and ignored by assistive tech
 */

import { Text, View } from "react-native";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import type { ReadingRoute } from "@/types/readingRoute";

interface ReadingRouteHeroProps {
  route: ReadingRoute;
}

const HERO_BACKGROUND = "#0F172A";
const HERO_LABEL = "#94A3B8";
const HERO_BODY = "#CBD5E1";
const HERO_ACCENT = "#93C5FD";
const HERO_TRACK = "rgba(255, 255, 255, 0.14)";
const HERO_FILL = "#60A5FA";

const numberFormatter = new Intl.NumberFormat(undefined);

function formatPercent(percent: number): `${number}%` {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  return `${clamped}%`;
}

export function ReadingRouteHero({ route }: ReadingRouteHeroProps) {
  const { isSplitLayout } = useResponsiveLayout();
  const { progress } = route;
  const pagesLeft = Math.max(progress.totalPages - progress.pagesRead, 0);

  const stats = [
    {
      label: "Books completed",
      value: `${progress.completedItems} / ${progress.plannedItems}`,
    },
    {
      label: "Pages read",
      value: `${numberFormatter.format(progress.pagesRead)} / ${numberFormatter.format(progress.totalPages)}`,
    },
    {
      label: "Pages left",
      value: numberFormatter.format(pagesLeft),
    },
    ...(progress.skippedItems > 0
      ? [{ label: "Skipped", value: String(progress.skippedItems) }]
      : []),
  ];

  return (
    <View
      style={{
        backgroundColor: HERO_BACKGROUND,
        borderRadius: 22,
        borderCurve: "continuous",
        overflow: "hidden",
        padding: isSplitLayout ? 28 : 22,
        gap: 22,
      }}
    >
      {/* Decorative depth: clipped circles behind content */}
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          position: "absolute",
          top: -90,
          right: -70,
          width: 260,
          height: 260,
          borderRadius: 130,
          backgroundColor: "rgba(37, 99, 235, 0.36)",
        }}
      />
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          position: "absolute",
          bottom: -130,
          right: 80,
          width: 240,
          height: 240,
          borderRadius: 120,
          backgroundColor: "rgba(96, 165, 250, 0.14)",
        }}
      />

      <View
        style={{
          flexDirection: isSplitLayout ? "row" : "column",
          alignItems: isSplitLayout ? "flex-end" : "flex-start",
          justifyContent: "space-between",
          gap: 18,
        }}
      >
        <View style={{ flex: 1, gap: 8, minWidth: 0 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text
              style={{
                fontSize: 11,
                fontWeight: "800",
                letterSpacing: 1.2,
                textTransform: "uppercase",
                color: HERO_ACCENT,
              }}
            >
              Reading route · {route.year}
            </Text>
            {route.status === "ARCHIVED" ? (
              <View
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderRadius: 999,
                  backgroundColor: "rgba(255, 255, 255, 0.12)",
                }}
              >
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: "700",
                    letterSpacing: 0.6,
                    color: HERO_BODY,
                  }}
                >
                  ARCHIVED
                </Text>
              </View>
            ) : null}
          </View>

          <Text
            accessibilityRole="header"
            selectable
            style={{
              fontSize: isSplitLayout ? 36 : 28,
              lineHeight: isSplitLayout ? 42 : 34,
              fontWeight: "800",
              letterSpacing: -0.6,
              color: "#FFFFFF",
            }}
          >
            {route.name}
          </Text>

          <Text
            selectable
            style={{
              fontSize: 14,
              lineHeight: 20,
              color: HERO_BODY,
            }}
          >
            {progress.plannedItems}{" "}
            {progress.plannedItems === 1 ? "book" : "books"} ·{" "}
            {numberFormatter.format(progress.totalPages)} pages planned
          </Text>
        </View>

        <View
          style={{
            alignItems: isSplitLayout ? "flex-end" : "flex-start",
            gap: 2,
          }}
        >
          <Text
            selectable
            style={{
              fontSize: isSplitLayout ? 48 : 40,
              lineHeight: isSplitLayout ? 54 : 46,
              fontWeight: "800",
              letterSpacing: -1.2,
              color: "#FFFFFF",
              fontVariant: ["tabular-nums"],
            }}
          >
            {Math.round(progress.percentComplete)}%
          </Text>
          <Text
            style={{
              fontSize: 12,
              fontWeight: "600",
              letterSpacing: 0.4,
              color: HERO_LABEL,
            }}
          >
            OF ROUTE COMPLETE
          </Text>
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <View
          accessibilityRole="progressbar"
          accessibilityValue={{
            min: 0,
            max: 100,
            now: Math.max(0, Math.min(100, progress.percentComplete)),
          }}
          style={{
            height: 10,
            borderRadius: 999,
            backgroundColor: HERO_TRACK,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              height: "100%",
              width: formatPercent(progress.percentComplete),
              borderRadius: 999,
              backgroundColor: HERO_FILL,
            }}
          />
        </View>
        <Text style={{ fontSize: 12, color: HERO_LABEL }}>
          {progress.completedItems} of {progress.plannedItems} planned books
          finished
        </Text>
      </View>

      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: isSplitLayout ? 32 : 20,
          paddingTop: 6,
          borderTopWidth: 1,
          borderTopColor: "rgba(255, 255, 255, 0.12)",
        }}
      >
        {stats.map((stat) => (
          <View key={stat.label} style={{ gap: 4 }}>
            <Text
              style={{
                fontSize: 17,
                fontWeight: "700",
                color: "#FFFFFF",
                fontVariant: ["tabular-nums"],
              }}
            >
              {stat.value}
            </Text>
            <Text
              style={{
                fontSize: 10,
                fontWeight: "700",
                letterSpacing: 0.9,
                textTransform: "uppercase",
                color: HERO_LABEL,
              }}
            >
              {stat.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
