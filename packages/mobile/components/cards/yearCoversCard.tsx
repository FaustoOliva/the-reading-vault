/**
 * YearCoversCard Component
 * In-place preview and PNG download of the annual cover mosaic card.
 *
 * Rules:
 * - Web only (the card is rendered with the browser Canvas API)
 * - Loads the finished books' covers from the API before drawing
 * - Missing covers fall back to a designed typographic tile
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
import type { AnnualReadingSummary } from "@/hooks/useAnnualReadingSummary";
import {
  buildYearCoversCardData,
  createYearCoversCardDataUrl,
  downloadYearCoversCardPng,
  loadYearCoverImages,
} from "@/services/yearCoversCardImage";

const isWeb = process.env.EXPO_OS === "web";

interface YearCoversCardProps {
  summary: AnnualReadingSummary;
}

export function YearCoversCard({ summary }: YearCoversCardProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [hasError, setHasError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  if (!isWeb) {
    return null;
  }

  const handleCreate = async () => {
    setIsLoading(true);

    try {
      const data = buildYearCoversCardData(summary);
      const images = await loadYearCoverImages(data.covers);
      setDataUrl(createYearCoversCardDataUrl(data, images));
      setHasError(false);
    } catch {
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = () => {
    if (dataUrl) {
      downloadYearCoversCardPng(dataUrl, summary.year);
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
          Year in covers
        </Text>
        <Text style={{ fontSize: 13, color: TextColors.secondary }}>
          A 1080 × 1920 PNG mosaic with the covers of the books you finished
          this year. Download it and upload it to your Instagram Story yourself.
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
              accessibilityLabel={`Year covers card preview for ${summary.year}`}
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
              accessibilityHint="Downloads the year covers card image"
            />
            <ActionButton
              label="Hide preview"
              variant="secondary"
              onPress={() => setDataUrl(null)}
              accessibilityHint="Hides the year covers card preview"
            />
          </View>
        </View>
      ) : (
        <View style={{ alignItems: "flex-start", gap: 8 }}>
          <ActionButton
            label={isLoading ? "Loading covers..." : "Create covers card"}
            onPress={handleCreate}
            disabled={isLoading}
            accessibilityHint="Renders a preview of the year covers card"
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
