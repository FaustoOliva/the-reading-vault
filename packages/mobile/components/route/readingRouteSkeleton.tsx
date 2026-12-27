/**
 * ReadingRouteSkeleton Component
 * Static loading placeholder that mirrors the hero + month grid layout.
 */

import { Text, View } from "react-native";
import {
  Background,
  Border,
  Interactive,
  Text as TextColors,
} from "@/constants/colors";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";

function SkeletonBlock({
  height,
  width = "100%",
  borderRadius = 8,
}: {
  height: number;
  width?: `${number}%` | number;
  borderRadius?: number;
}) {
  return (
    <View
      style={{
        height,
        width,
        borderRadius,
        backgroundColor: Border.default,
      }}
    />
  );
}

function MonthSkeleton() {
  return (
    <View
      style={{
        flex: 1,
        minWidth: 0,
        backgroundColor: Background.surface,
        borderRadius: 18,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: Border.default,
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
            backgroundColor: Border.default,
          }}
        />
        <View style={{ flex: 1, gap: 6 }}>
          <SkeletonBlock height={14} width="55%" />
          <SkeletonBlock height={10} width="35%" />
        </View>
      </View>
      {[0, 1].map((row) => (
        <View
          key={row}
          style={{
            backgroundColor: Background.primary,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: Border.default,
            padding: 14,
            gap: 10,
          }}
        >
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View
              style={{
                width: 44,
                height: 62,
                borderRadius: 8,
                backgroundColor: Border.default,
              }}
            />
            <View style={{ flex: 1, gap: 8 }}>
              <SkeletonBlock height={14} width="80%" />
              <SkeletonBlock height={11} width="50%" />
              <SkeletonBlock height={6} borderRadius={999} />
            </View>
          </View>
          <SkeletonBlock height={34} borderRadius={10} />
        </View>
      ))}
    </View>
  );
}

export function ReadingRouteSkeleton() {
  const { isDenseLayout } = useResponsiveLayout();
  const columns = isDenseLayout ? 2 : 1;
  const rows = columns === 2 ? 2 : 3;

  return (
    <View style={{ gap: 24 }}>
      <View
        style={{
          backgroundColor: "#0F172A",
          borderRadius: 22,
          borderCurve: "continuous",
          padding: 24,
          gap: 18,
        }}
      >
        <View style={{ gap: 8 }}>
          <SkeletonBlock height={10} width="30%" />
          <SkeletonBlock height={30} width="55%" />
          <SkeletonBlock height={12} width="42%" />
        </View>
        <View
          style={{
            height: 10,
            borderRadius: 999,
            backgroundColor: "rgba(255, 255, 255, 0.14)",
          }}
        />
        <View style={{ flexDirection: "row", gap: 28 }}>
          {[0, 1, 2].map((stat) => (
            <View key={stat} style={{ gap: 6 }}>
              <SkeletonBlock height={16} width={64} />
              <SkeletonBlock height={9} width={82} />
            </View>
          ))}
        </View>
      </View>

      <View style={{ gap: 10 }}>
        <SkeletonBlock height={16} width="28%" />
        <SkeletonBlock height={11} width="55%" />
      </View>

      <View style={{ gap: 16 }}>
        {Array.from({ length: rows }).map((_, row) => (
          <View key={row} style={{ flexDirection: "row", gap: 16 }}>
            {Array.from({ length: columns }).map((_, column) => (
              <MonthSkeleton key={column} />
            ))}
          </View>
        ))}
      </View>

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          justifyContent: "center",
        }}
      >
        <View
          style={{
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: Interactive.primary.default,
          }}
        />
        <Text style={{ fontSize: 12, color: TextColors.tertiary }}>
          Loading your reading year…
        </Text>
      </View>
    </View>
  );
}
