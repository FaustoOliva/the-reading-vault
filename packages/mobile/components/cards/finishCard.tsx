/**
 * FinishCard Component
 * In-place preview and PNG download of the finished book story card.
 *
 * Rules:
 * - Web only (the card is rendered with the browser Canvas API)
 * - The card has a transparent cover window; the reader supplies the photo
 * - Download triggers a browser download; Instagram upload stays manual
 */

import { Image } from "expo-image";
import { useState } from "react";
import { Text, View } from "react-native";
import {
  Background,
  Border,
  Feedback,
  Text as TextColors,
} from "@/constants/colors";
import { ActionButton } from "@/components/ui/actionButton";
import type { BookDetails, ReadingCycle } from "@/types/book";
import {
  buildFinishCardData,
  createFinishCardDataUrl,
  downloadFinishCardPng,
} from "@/services/finishCardImage";

const isWeb = process.env.EXPO_OS === "web";

interface FinishCardProps {
  book: BookDetails["book"];
  cycles: ReadingCycle[];
}

export function FinishCard({ book, cycles }: FinishCardProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [hasError, setHasError] = useState(false);

  if (!isWeb) {
    return null;
  }

  const handleCreate = () => {
    try {
      setDataUrl(createFinishCardDataUrl(buildFinishCardData(book, cycles)));
      setHasError(false);
    } catch {
      setHasError(true);
    }
  };

  const handleDownload = () => {
    if (dataUrl) {
      downloadFinishCardPng(dataUrl, book.title);
    }
  };

  return (
    <View
      style={{
        backgroundColor: Background.surface,
        borderWidth: 1,
        borderColor: Border.default,
        borderRadius: 14,
        borderCurve: "continuous",
        padding: 16,
        gap: 12,
      }}
    >
      <View style={{ gap: 4 }}>
        <Text
          accessibilityRole="header"
          style={{ fontSize: 17, fontWeight: "700", color: TextColors.primary }}
        >
          Finish card
        </Text>
        <Text style={{ fontSize: 13, color: TextColors.secondary }}>
          A 1080 × 1920 PNG with a transparent window for your cover. Download
          it, post your cover photo as a Story, then add this PNG as a sticker
          on top and align it with the frame.
        </Text>
      </View>

      {dataUrl ? (
        <View style={{ alignItems: "center", gap: 12 }}>
          <View
            style={{
              borderRadius: 12,
              borderCurve: "continuous",
              borderWidth: 1,
              borderColor: Border.default,
              backgroundColor: TextColors.primary,
              overflow: "hidden",
            }}
          >
            <Image
              source={{ uri: dataUrl }}
              contentFit="contain"
              accessibilityLabel={`Finish card preview for ${book.title}`}
              style={{ width: 240, height: 426 }}
            />
          </View>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: 12,
              justifyContent: "center",
            }}
          >
            <ActionButton
              label="Download PNG"
              onPress={handleDownload}
              accessibilityHint="Downloads the finish card image"
            />
            <ActionButton
              label="Hide preview"
              variant="secondary"
              onPress={() => setDataUrl(null)}
              accessibilityHint="Hides the finish card preview"
            />
          </View>
        </View>
      ) : (
        <View style={{ alignItems: "flex-start", gap: 8 }}>
          <ActionButton
            label="Create finish card"
            onPress={handleCreate}
            accessibilityHint="Renders a preview of the finish card"
          />
          {hasError ? (
            <Text
              accessibilityRole="alert"
              selectable
              style={{ fontSize: 13, color: Feedback.error.text }}
            >
              Could not create the card. Try again.
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}
