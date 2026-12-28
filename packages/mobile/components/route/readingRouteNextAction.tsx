import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { BookStatus } from "@reading-vault/common";
import {
  Background,
  Border,
  Interactive,
  Text as TextColors,
} from "@/constants/colors";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { MONTH_NAMES } from "@/components/route/readingRouteMonthPanel";
import type { ReadingRouteItem } from "@/types/readingRoute";

interface ReadingRouteNextActionProps {
  item: ReadingRouteItem;
}

export function ReadingRouteNextAction({ item }: ReadingRouteNextActionProps) {
  const router = useRouter();
  const needsReview = item.book.status === BookStatus.PENDING_SCORE;
  const actionLabel = needsReview ? "Review book" : "Log session";

  const handlePress = () => {
    if (needsReview) {
      router.push(`/book/${item.bookId}`);
      return;
    }

    router.push({
      pathname: "/log-session",
      params: { bookId: String(item.bookId) },
    });
  };

  return (
    <View style={{ gap: 10 }}>
      <Text
        accessibilityRole="header"
        style={{ fontSize: 18, fontWeight: "700", color: TextColors.primary }}
      >
        Next action
      </Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 16,
          padding: 18,
          borderRadius: 16,
          borderCurve: "continuous",
          borderWidth: 1,
          borderColor: needsReview ? "#FDE68A" : "#BFDBFE",
          backgroundColor: needsReview ? "#FFFBEB" : "#EFF6FF",
        }}
      >
        <View style={{ flex: 1, minWidth: 180, gap: 4 }}>
          <Text
            style={{
              fontSize: 16,
              fontWeight: "700",
              color: TextColors.primary,
            }}
          >
            {item.book.title}
          </Text>
          <Text style={{ fontSize: 13, color: TextColors.secondary }}>
            {needsReview ? "Ready for review" : item.book.authorName}
          </Text>
          <Text style={{ fontSize: 12, color: TextColors.tertiary }}>
            Planned for {MONTH_NAMES[item.plannedMonth - 1] ?? "the route"}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${actionLabel}: ${item.book.title}`}
          onPress={handlePress}
          style={({ pressed }) => ({
            minHeight: 44,
            paddingHorizontal: 16,
            borderRadius: 10,
            borderCurve: "continuous",
            borderWidth: needsReview ? 1 : 0,
            borderColor: Border.default,
            backgroundColor: needsReview
              ? pressed
                ? Background.primary
                : Background.surface
              : pressed
                ? Interactive.primary.pressed
                : Interactive.primary.default,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
          })}
        >
          <IconSymbol
            name={needsReview ? "book.fill" : "book.pages"}
            size={16}
            color={needsReview ? TextColors.primary : Interactive.primary.text}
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
            {actionLabel}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
