/**
 * AI Workspace Screen
 * Recommendations and synergy analysis against the reader profile.
 *
 * Rules:
 * - Business behavior is unchanged: same modes, hooks, payloads and errors
 * - Wide screens split controls (left) from output (right)
 * - Recommendation cards form a two-column grid once the canvas allows it
 * - Compact screens keep the original single-column flow
 */

import {
  View,
  Text,
  ActivityIndicator,
  Pressable,
  TextInput,
} from "react-native";
import { useMemo, useState } from "react";
import { useRouter } from "expo-router";
import {
  useGenerateRecommendations,
  useGenerateFavoriteAuthorRecommendations,
} from "@/hooks/useAIRecommendations";
import { useAuthorSynergy, useBookSynergy } from "@/hooks/useAISynergy";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { RecommendationCard } from "@/components/cards/recommendationCard";
import { AISynergyCard } from "@/components/cards/aiSynergyCard";
import {
  PageHeader,
  PageScroll,
  SectionHeading,
} from "@/components/ui/pageLayout";
import {
  Background,
  Text as TextColors,
  Interactive,
  Feedback,
  Border,
} from "@/constants/colors";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { ApiError, api } from "@/services/api";
import type { BookRecommendation } from "@/types/ai";

const AI_MODE = {
  GENERAL: "general",
  FAVORITE_AUTHORS: "favoriteAuthors",
  SYNERGY: "synergy",
} as const;

const SYNERGY_TARGET = {
  BOOK: "book",
  AUTHOR: "author",
} as const;

const MODE_CONFIG = {
  [AI_MODE.GENERAL]: {
    label: "General",
    icon: "sparkles",
    description: "Balanced picks based on your overall profile.",
  },
  [AI_MODE.FAVORITE_AUTHORS]: {
    label: "Favorite Authors",
    icon: "person.3.fill",
    description: "Recommendations restricted to your top authors.",
  },
  [AI_MODE.SYNERGY]: {
    label: "Synergy",
    icon: "chart.xyaxis.line",
    description: "Analyze fit for one book or author.",
  },
} as const;

const CONTROL_COLUMN_WIDTH = 340;

export default function AIScreen() {
  const router = useRouter();
  const { isSplitLayout } = useResponsiveLayout();

  const [mode, setMode] = useState<(typeof AI_MODE)[keyof typeof AI_MODE]>(
    AI_MODE.GENERAL,
  );

  const [synergyTarget, setSynergyTarget] = useState<
    (typeof SYNERGY_TARGET)[keyof typeof SYNERGY_TARGET]
  >(SYNERGY_TARGET.BOOK);
  const [synergyInput, setSynergyInput] = useState("");
  const [synergySelectedBookId, setSynergySelectedBookId] = useState<
    number | null
  >(null);
  const [synergySelectedAuthorId, setSynergySelectedAuthorId] = useState<
    number | null
  >(null);
  const [synergySelectionLabel, setSynergySelectionLabel] = useState("");
  const [synergyBookMatches, setSynergyBookMatches] = useState<
    { id: number; title: string; authorName: string }[]
  >([]);
  const [synergyAuthorMatches, setSynergyAuthorMatches] = useState<
    { id: number; name: string }[]
  >([]);
  const [synergyResolveError, setSynergyResolveError] = useState("");
  const [isResolvingSynergy, setIsResolvingSynergy] = useState(false);

  const generateRecommendations = useGenerateRecommendations();
  const generateFavoriteAuthorRecommendations =
    useGenerateFavoriteAuthorRecommendations();

  const activeRecommendationMutation = useMemo(
    () =>
      mode === AI_MODE.FAVORITE_AUTHORS
        ? generateFavoriteAuthorRecommendations
        : generateRecommendations,
    [mode, generateRecommendations, generateFavoriteAuthorRecommendations],
  );

  const bookSynergyQuery = useBookSynergy(
    synergySelectedBookId || 0,
    mode === AI_MODE.SYNERGY &&
      synergyTarget === SYNERGY_TARGET.BOOK &&
      !!synergySelectedBookId,
  );

  const authorSynergyQuery = useAuthorSynergy(
    synergySelectedAuthorId || 0,
    mode === AI_MODE.SYNERGY &&
      synergyTarget === SYNERGY_TARGET.AUTHOR &&
      !!synergySelectedAuthorId,
  );

  const activeSynergyQuery =
    synergyTarget === SYNERGY_TARGET.BOOK
      ? bookSynergyQuery
      : authorSynergyQuery;

  const recommendations =
    activeRecommendationMutation.data?.data?.recommendations;

  const resetSynergySelection = () => {
    setSynergySelectedBookId(null);
    setSynergySelectedAuthorId(null);
    setSynergySelectionLabel("");
  };

  const selectSynergyBook = (book: {
    id: number;
    title: string;
    authorName: string;
  }) => {
    setSynergySelectedBookId(book.id);
    setSynergySelectedAuthorId(null);
    setSynergySelectionLabel(
      book.authorName ? `${book.title} — ${book.authorName}` : book.title,
    );
    setSynergyBookMatches([]);
    setSynergyResolveError("");
  };

  const selectSynergyAuthor = (author: { id: number; name: string }) => {
    setSynergySelectedAuthorId(author.id);
    setSynergySelectedBookId(null);
    setSynergySelectionLabel(author.name);
    setSynergyAuthorMatches([]);
    setSynergyResolveError("");
  };

  const handleGenerateRecommendations = () => {
    if (mode === AI_MODE.FAVORITE_AUTHORS) {
      generateFavoriteAuthorRecommendations.mutate(3);
      return;
    }

    generateRecommendations.mutate();
  };

  const handleAddToVault = (recommendation: BookRecommendation) => {
    try {
      router.push({
        pathname: "/(tabs)/create-book",
        params: {
          prefillTitle: encodeURIComponent(recommendation.title || ""),
          prefillAuthor: encodeURIComponent(recommendation.author || ""),
          prefillSynopsis: encodeURIComponent(recommendation.synopsis || ""),
        },
      });
    } catch {
      router.push("/(tabs)/create-book");
    }
  };

  const getApiErrorMessage = (error: unknown): string => {
    if (error instanceof ApiError) {
      switch (error.code) {
        case "EMPTY_VAULT":
          return "You need to add some books to your vault first.";
        case "INSUFFICIENT_DATA":
          return "Your reader profile is not ready yet.";
        case "READER_PROFILE_MINIMUM_NOT_MET":
          return "At least 5 completed or abandoned books are required.";
        case "OPENAI_RATE_LIMIT":
          return "Too many requests. Please wait and try again.";
        case "OPENAI_TIMEOUT":
          return "The request timed out. Please try again.";
        case "OPENAI_UNAVAILABLE":
          return "AI service is temporarily unavailable.";
        default:
          return error.message || "Request failed.";
      }
    }

    return "An unexpected error occurred.";
  };

  const handleAnalyzeSynergy = async () => {
    const input = synergyInput.trim();

    if (!input) {
      setSynergyResolveError("Enter a book title or author name first.");
      return;
    }

    setSynergyResolveError("");
    setIsResolvingSynergy(true);

    try {
      if (synergyTarget === SYNERGY_TARGET.BOOK) {
        const response = await api.get<{
          success: boolean;
          data: {
            id: number;
            title: string;
            author?: { name?: string } | null;
          }[];
        }>(
          `/api/books?titleSearch=${encodeURIComponent(input)}&page=1&limit=50`,
        );

        const matches = response.data.map((book) => ({
          id: book.id,
          title: book.title,
          authorName: book.author?.name ?? "",
        }));

        if (matches.length === 0) {
          resetSynergySelection();
          setSynergyBookMatches([]);
          setSynergyResolveError(
            "No matching books found. Try another part of the title.",
          );
          return;
        }
        setSynergyBookMatches(matches);
        setSynergyAuthorMatches([]);
        resetSynergySelection();
      } else {
        const response = await api.get<{
          success: boolean;
          data: { id: number; name: string }[];
        }>(`/api/authors?nameLike=${encodeURIComponent(input)}`);

        if (response.data.length === 0) {
          resetSynergySelection();
          setSynergyAuthorMatches([]);
          setSynergyResolveError(
            "No matching authors found. Try another part of the name.",
          );
          return;
        }
        setSynergyAuthorMatches(response.data);
        setSynergyBookMatches([]);
        resetSynergySelection();
      }
    } catch (error) {
      resetSynergySelection();
      setSynergyResolveError(getApiErrorMessage(error));
    } finally {
      setIsResolvingSynergy(false);
    }
  };

  const renderModeButton = (
    value: (typeof AI_MODE)[keyof typeof AI_MODE],
    stacked: boolean,
  ) => {
    const config = MODE_CONFIG[value];

    return (
      <Pressable
        key={value}
        onPress={() => setMode(value)}
        accessibilityRole="button"
        accessibilityState={{ selected: mode === value }}
        accessibilityLabel={`${config.label} mode`}
        style={({ pressed }) => ({
          minWidth: stacked ? undefined : 160,
          flex: stacked ? undefined : 1,
          paddingVertical: 12,
          paddingHorizontal: 12,
          borderRadius: 12,
          borderWidth: 1,
          borderColor:
            mode === value ? Interactive.primary.default : Border.default,
          backgroundColor:
            mode === value
              ? Feedback.info.background
              : pressed
                ? Background.elevated
                : Background.surface,
          gap: 8,
          borderCurve: "continuous",
        })}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <IconSymbol
            name={config.icon}
            size={16}
            color={
              mode === value
                ? Interactive.primary.default
                : TextColors.secondary
            }
          />
          <Text
            style={{
              color:
                mode === value
                  ? Interactive.primary.default
                  : TextColors.primary,
              fontWeight: "700",
              fontSize: 13,
            }}
          >
            {config.label}
          </Text>
        </View>

        <Text
          style={{
            color: TextColors.secondary,
            fontSize: 12,
            lineHeight: 18,
          }}
        >
          {config.description}
        </Text>
      </Pressable>
    );
  };

  const showRecommendationEmptyState =
    !activeRecommendationMutation.isPending &&
    !activeRecommendationMutation.error &&
    (!recommendations || recommendations.length === 0);

  const modeSelector = (
    <View
      style={{
        backgroundColor: Background.surface,
        borderWidth: 1,
        borderColor: Border.default,
        borderRadius: 16,
        borderCurve: "continuous",
        padding: 16,
        gap: 12,
      }}
    >
      <Text
        style={{
          fontSize: 12,
          fontWeight: "700",
          color: TextColors.tertiary,
          letterSpacing: 0.6,
          textTransform: "uppercase",
        }}
      >
        Select mode
      </Text>

      <View
        style={{
          flexDirection: isSplitLayout ? "column" : "row",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        {renderModeButton(AI_MODE.GENERAL, isSplitLayout)}
        {renderModeButton(AI_MODE.FAVORITE_AUTHORS, isSplitLayout)}
        {renderModeButton(AI_MODE.SYNERGY, isSplitLayout)}
      </View>
    </View>
  );

  const recommendationControls = (
    <>
      <View
        style={{
          backgroundColor: Feedback.info.background,
          borderWidth: 1,
          borderColor: Feedback.info.border,
          borderRadius: 12,
          borderCurve: "continuous",
          padding: 14,
          gap: 6,
        }}
      >
        <Text
          style={{
            color: Feedback.info.text,
            fontSize: 13,
            fontWeight: "700",
          }}
        >
          {mode === AI_MODE.FAVORITE_AUTHORS
            ? "Favorite Authors mode"
            : "General mode"}
        </Text>
        <Text style={{ color: TextColors.secondary, fontSize: 13 }}>
          {mode === AI_MODE.FAVORITE_AUTHORS
            ? "Results are filtered to books written by authors already strong in your profile."
            : "Results combine your reading pace, genres, and historical ratings."}
        </Text>
      </View>

      <Pressable
        onPress={handleGenerateRecommendations}
        disabled={activeRecommendationMutation.isPending}
        accessibilityRole="button"
        accessibilityLabel={
          mode === AI_MODE.FAVORITE_AUTHORS
            ? "Generate favorite author picks"
            : "Generate recommendations"
        }
        accessibilityState={{ busy: activeRecommendationMutation.isPending }}
        style={({ pressed }) => ({
          backgroundColor: pressed
            ? Interactive.primary.hover
            : Interactive.primary.default,
          paddingVertical: 14,
          paddingHorizontal: 16,
          borderRadius: 12,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          minHeight: 52,
          opacity: activeRecommendationMutation.isPending ? 0.6 : 1,
          borderCurve: "continuous",
        })}
      >
        {activeRecommendationMutation.isPending ? (
          <ActivityIndicator size="small" color={TextColors.inverse} />
        ) : (
          <IconSymbol name="sparkles" size={20} color={TextColors.inverse} />
        )}
        <Text
          style={{
            color: TextColors.inverse,
            fontWeight: "600",
            fontSize: 15,
          }}
        >
          {mode === AI_MODE.FAVORITE_AUTHORS
            ? "Generate Favorite Author Picks"
            : "Generate Recommendations"}
        </Text>
      </Pressable>
    </>
  );

  const synergyControls = (
    <>
      <View
        style={{
          backgroundColor: Feedback.info.background,
          borderWidth: 1,
          borderColor: Feedback.info.border,
          borderRadius: 12,
          borderCurve: "continuous",
          padding: 14,
          gap: 6,
        }}
      >
        <Text
          style={{
            color: Feedback.info.text,
            fontSize: 13,
            fontWeight: "700",
          }}
        >
          Synergy analysis mode
        </Text>
        <Text style={{ color: TextColors.secondary, fontSize: 13 }}>
          Choose a target, type an exact name from your vault, then run
          analysis.
        </Text>
      </View>

      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable
          onPress={() => {
            setSynergyTarget(SYNERGY_TARGET.BOOK);
            setSynergyInput("");
            setSynergyResolveError("");
            setSynergyBookMatches([]);
            setSynergyAuthorMatches([]);
            resetSynergySelection();
          }}
          accessibilityRole="button"
          accessibilityState={{
            selected: synergyTarget === SYNERGY_TARGET.BOOK,
          }}
          style={({ pressed }) => ({
            flex: 1,
            minHeight: 44,
            paddingVertical: 10,
            borderRadius: 10,
            borderWidth: 1,
            borderColor:
              synergyTarget === SYNERGY_TARGET.BOOK
                ? Interactive.primary.default
                : Border.default,
            backgroundColor:
              synergyTarget === SYNERGY_TARGET.BOOK
                ? Feedback.info.background
                : pressed
                  ? Background.elevated
                  : Background.surface,
            alignItems: "center",
            justifyContent: "center",
            borderCurve: "continuous",
          })}
        >
          <Text
            style={{
              color:
                synergyTarget === SYNERGY_TARGET.BOOK
                  ? Interactive.primary.default
                  : TextColors.primary,
              fontWeight: "600",
            }}
          >
            Book
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            setSynergyTarget(SYNERGY_TARGET.AUTHOR);
            setSynergyInput("");
            setSynergyResolveError("");
            setSynergyBookMatches([]);
            setSynergyAuthorMatches([]);
            resetSynergySelection();
          }}
          accessibilityRole="button"
          accessibilityState={{
            selected: synergyTarget === SYNERGY_TARGET.AUTHOR,
          }}
          style={({ pressed }) => ({
            flex: 1,
            minHeight: 44,
            paddingVertical: 10,
            borderRadius: 10,
            borderWidth: 1,
            borderColor:
              synergyTarget === SYNERGY_TARGET.AUTHOR
                ? Interactive.primary.default
                : Border.default,
            backgroundColor:
              synergyTarget === SYNERGY_TARGET.AUTHOR
                ? Feedback.info.background
                : pressed
                  ? Background.elevated
                  : Background.surface,
            alignItems: "center",
            justifyContent: "center",
            borderCurve: "continuous",
          })}
        >
          <Text
            style={{
              color:
                synergyTarget === SYNERGY_TARGET.AUTHOR
                  ? Interactive.primary.default
                  : TextColors.primary,
              fontWeight: "600",
            }}
          >
            Author
          </Text>
        </Pressable>
      </View>

      <View
        style={{
          backgroundColor: Background.surface,
          borderWidth: 1,
          borderColor: Border.default,
          borderRadius: 12,
          borderCurve: "continuous",
          padding: 14,
          gap: 8,
        }}
      >
        <Text style={{ fontSize: 13, color: TextColors.secondary }}>
          {synergyTarget === SYNERGY_TARGET.BOOK
            ? "Search by all or part of a book title"
            : "Search by all or part of an author name"}
        </Text>
        <TextInput
          value={synergyInput}
          onChangeText={(value) => {
            setSynergyInput(value);
            setSynergyResolveError("");
            setSynergyBookMatches([]);
            setSynergyAuthorMatches([]);
            resetSynergySelection();
          }}
          placeholder={
            synergyTarget === SYNERGY_TARGET.BOOK
              ? "e.g., Don Quijote de la Mancha"
              : "e.g., Gabriel Garcia Marquez"
          }
          placeholderTextColor={TextColors.tertiary}
          autoCapitalize="words"
          accessibilityLabel="Synergy search input"
          style={{
            height: 50,
            borderWidth: 1.5,
            borderColor: synergyResolveError
              ? Feedback.error.border
              : Border.default,
            borderRadius: 12,
            borderCurve: "continuous",
            paddingHorizontal: 14,
            backgroundColor: Background.surface,
            color: TextColors.primary,
          }}
        />

        <Text style={{ color: TextColors.tertiary, fontSize: 12 }}>
          Choose a match to run the analysis and generate profile fit signals.
        </Text>
      </View>

      <Pressable
        onPress={handleAnalyzeSynergy}
        disabled={isResolvingSynergy}
        accessibilityRole="button"
        accessibilityLabel="Find matching books or authors"
        accessibilityState={{ busy: isResolvingSynergy }}
        style={({ pressed }) => ({
          backgroundColor: pressed
            ? Interactive.primary.hover
            : Interactive.primary.default,
          paddingVertical: 14,
          paddingHorizontal: 16,
          borderRadius: 12,
          alignItems: "center",
          justifyContent: "center",
          minHeight: 52,
          opacity: isResolvingSynergy ? 0.6 : 1,
          borderCurve: "continuous",
        })}
      >
        {isResolvingSynergy ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <ActivityIndicator size="small" color={TextColors.inverse} />
            <Text
              style={{
                color: TextColors.inverse,
                fontWeight: "600",
                fontSize: 15,
              }}
            >
              Analyzing...
            </Text>
          </View>
        ) : (
          <Text
            style={{
              color: TextColors.inverse,
              fontWeight: "600",
              fontSize: 15,
            }}
          >
            Find Matches
          </Text>
        )}
      </Pressable>

      {synergyBookMatches.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Text style={{ color: TextColors.primary, fontWeight: "700" }}>
            Choose a book
          </Text>
          {synergyBookMatches.map((book) => (
            <Pressable
              key={book.id}
              accessibilityRole="button"
              accessibilityLabel={`Analyze ${book.title}${book.authorName ? ` by ${book.authorName}` : ""}`}
              onPress={() => selectSynergyBook(book)}
              style={({ pressed }) => ({
                minHeight: 48,
                justifyContent: "center",
                paddingHorizontal: 14,
                borderWidth: 1,
                borderColor: Border.default,
                borderRadius: 10,
                backgroundColor: pressed
                  ? Interactive.secondary.pressed
                  : Background.surface,
              })}
            >
              <Text style={{ color: TextColors.primary, fontWeight: "600" }}>
                {book.title}
              </Text>
              {book.authorName ? (
                <Text style={{ color: TextColors.secondary, fontSize: 13 }}>
                  {book.authorName}
                </Text>
              ) : null}
            </Pressable>
          ))}
        </View>
      ) : null}

      {synergyAuthorMatches.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Text style={{ color: TextColors.primary, fontWeight: "700" }}>
            Choose an author
          </Text>
          {synergyAuthorMatches.map((author) => (
            <Pressable
              key={author.id}
              accessibilityRole="button"
              accessibilityLabel={`Analyze ${author.name}`}
              onPress={() => selectSynergyAuthor(author)}
              style={({ pressed }) => ({
                minHeight: 48,
                justifyContent: "center",
                paddingHorizontal: 14,
                borderWidth: 1,
                borderColor: Border.default,
                borderRadius: 10,
                backgroundColor: pressed
                  ? Interactive.secondary.pressed
                  : Background.surface,
              })}
            >
              <Text style={{ color: TextColors.primary, fontWeight: "600" }}>
                {author.name}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {synergyResolveError ? (
        <View
          style={{
            borderRadius: 10,
            borderCurve: "continuous",
            borderWidth: 1,
            borderColor: Feedback.error.border,
            backgroundColor: Feedback.error.background,
            padding: 12,
            gap: 4,
          }}
        >
          <Text
            style={{
              color: Feedback.error.text,
              fontWeight: "700",
              fontSize: 13,
            }}
          >
            Could not resolve input
          </Text>
          <Text selectable style={{ color: Feedback.error.text, fontSize: 13 }}>
            {synergyResolveError}
          </Text>
        </View>
      ) : null}

      {synergySelectionLabel ? (
        <View
          style={{
            borderRadius: 999,
            borderWidth: 1,
            borderColor: Feedback.info.border,
            backgroundColor: Feedback.info.background,
            alignSelf: "flex-start",
            paddingVertical: 6,
            paddingHorizontal: 12,
          }}
        >
          <Text
            style={{
              color: Feedback.info.text,
              fontWeight: "600",
              fontSize: 12,
            }}
          >
            Selected: {synergySelectionLabel}
          </Text>
        </View>
      ) : null}
    </>
  );

  const recommendationResults = (
    <View style={{ gap: 16 }}>
      {activeRecommendationMutation.error ? (
        <View
          style={{
            padding: 14,
            borderRadius: 12,
            borderCurve: "continuous",
            backgroundColor: Feedback.error.background,
            borderWidth: 1,
            borderColor: Feedback.error.border,
            gap: 6,
          }}
        >
          <Text
            style={{
              color: Feedback.error.text,
              fontWeight: "700",
              fontSize: 13,
            }}
          >
            Recommendation request failed
          </Text>
          <Text selectable style={{ color: Feedback.error.text }}>
            {getApiErrorMessage(activeRecommendationMutation.error)}
          </Text>
        </View>
      ) : null}

      {showRecommendationEmptyState ? (
        <View
          style={{
            padding: 18,
            borderWidth: 1,
            borderColor: Border.default,
            backgroundColor: Background.surface,
            borderRadius: 12,
            borderCurve: "continuous",
            gap: 6,
          }}
        >
          <Text style={{ color: TextColors.primary, fontWeight: "700" }}>
            Ready when you are
          </Text>
          <Text style={{ color: TextColors.secondary, fontSize: 13 }}>
            Pick a mode and generate AI picks, then add the best ones to your
            vault.
          </Text>
        </View>
      ) : null}

      {recommendations && recommendations.length > 0 ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>
          {recommendations.map((recommendation, index) => (
            <View
              key={`${recommendation.title}-${index}`}
              style={{ flexGrow: 1, flexBasis: 400, minWidth: 0 }}
            >
              <RecommendationCard
                recommendation={recommendation}
                onAddToVault={() => handleAddToVault(recommendation)}
                isLoading={false}
              />
            </View>
          ))}
        </View>
      ) : null}

      {activeRecommendationMutation.data?.data ? (
        <View
          style={{
            padding: 12,
            backgroundColor: Background.surface,
            borderRadius: 10,
            borderCurve: "continuous",
            borderWidth: 1,
            borderColor: Border.default,
            gap: 4,
          }}
        >
          <Text style={{ fontSize: 12, color: TextColors.tertiary }}>
            Generated:{" "}
            {new Date(
              activeRecommendationMutation.data.data.generatedAt,
            ).toLocaleString()}
          </Text>
          <Text style={{ fontSize: 12, color: TextColors.tertiary }}>
            Mode: {activeRecommendationMutation.data.data.inputMode} • Tokens
            used: {activeRecommendationMutation.data.data.tokensUsed}
          </Text>
        </View>
      ) : null}
    </View>
  );

  const synergyResults = (
    <View style={{ gap: 16 }}>
      {activeSynergyQuery.isLoading ? (
        <View
          style={{
            padding: 14,
            borderRadius: 12,
            borderCurve: "continuous",
            backgroundColor: Background.surface,
            borderWidth: 1,
            borderColor: Border.default,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
          }}
        >
          <ActivityIndicator size="small" color={TextColors.secondary} />
          <Text style={{ color: TextColors.secondary }}>
            Generating synergy analysis...
          </Text>
        </View>
      ) : null}

      {activeSynergyQuery.error ? (
        <View
          style={{
            padding: 14,
            borderRadius: 12,
            borderCurve: "continuous",
            backgroundColor: Feedback.error.background,
            borderWidth: 1,
            borderColor: Feedback.error.border,
            gap: 6,
          }}
        >
          <Text
            style={{
              color: Feedback.error.text,
              fontWeight: "700",
              fontSize: 13,
            }}
          >
            Synergy request failed
          </Text>
          <Text selectable style={{ color: Feedback.error.text }}>
            {getApiErrorMessage(activeSynergyQuery.error)}
          </Text>
        </View>
      ) : null}

      {!activeSynergyQuery.isLoading &&
      !activeSynergyQuery.error &&
      !synergySelectionLabel ? (
        <View
          style={{
            padding: 18,
            borderWidth: 1,
            borderColor: Border.default,
            backgroundColor: Background.surface,
            borderRadius: 12,
            borderCurve: "continuous",
            gap: 6,
          }}
        >
          <Text style={{ color: TextColors.primary, fontWeight: "700" }}>
            No analysis yet
          </Text>
          <Text style={{ color: TextColors.secondary, fontSize: 13 }}>
            Type an exact title or author name on the left to see how it fits
            your reading profile.
          </Text>
        </View>
      ) : null}

      {synergyTarget === SYNERGY_TARGET.BOOK &&
      bookSynergyQuery.data?.data?.compatibility ? (
        <AISynergyCard
          title="Book-to-Profile Fit"
          subtitle={synergySelectionLabel}
          compatibility={bookSynergyQuery.data.data.compatibility}
        />
      ) : null}

      {synergyTarget === SYNERGY_TARGET.AUTHOR &&
      authorSynergyQuery.data?.data?.compatibility ? (
        <AISynergyCard
          title="Author-to-Profile Fit"
          subtitle={synergySelectionLabel}
          compatibility={authorSynergyQuery.data.data.compatibility}
        />
      ) : null}
    </View>
  );

  const isSynergy = mode === AI_MODE.SYNERGY;

  return (
    <PageScroll
      gap={isSplitLayout ? 28 : 20}
      keyboardShouldPersistTaps="handled"
    >
      <PageHeader
        eyebrow="Discover"
        title="AI workspace"
        subtitle="Use recommendation modes for discovery, or run a synergy check to understand how a specific book or author matches your profile."
      />

      <View
        style={{
          flexDirection: isSplitLayout ? "row" : "column",
          alignItems: "flex-start",
          gap: 28,
        }}
      >
        <View
          style={{
            width: isSplitLayout ? CONTROL_COLUMN_WIDTH : "100%",
            flexShrink: 0,
            gap: 16,
          }}
        >
          {modeSelector}
          {isSynergy ? synergyControls : recommendationControls}
        </View>

        <View
          style={{
            flex: 1,
            width: isSplitLayout ? undefined : "100%",
            gap: 16,
          }}
        >
          <SectionHeading
            title={isSynergy ? "Synergy analysis" : "Recommendations"}
            caption={
              isSynergy
                ? "Profile fit signals for the selected book or author."
                : "Fresh picks generated from your reading history."
            }
          />
          {isSynergy ? synergyResults : recommendationResults}
        </View>
      </View>
    </PageScroll>
  );
}
