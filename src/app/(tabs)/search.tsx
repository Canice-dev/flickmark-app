import FilterModal, {
  defaultSearchFilters,
  SearchFilters,
} from "@/components/FilterModal";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useColorScheme, useUnstableNativeVariable } from "nativewind";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Alert,
  FlatList,
  ListRenderItem,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFavorites } from "@/hooks/useFavorites";
import { useTabBarScroll } from "@/hooks/useTabBarScroll";

type Listing = {
  id: string;
  category: string;
  title: string;
  price: string;
  imageUrls: string[];
  address: string;
  city: string;
  status: "active" | "sold";
};

const categories = [
  { label: "All", category: "All" },
  { label: "Homes", category: "Housing" },
  { label: "Electronics", category: "Electronics" },
  { label: "Fashion", category: "Fashion" },
  { label: "Others", category: "Other" },
];

function toHexColor(channels: unknown, fallback: string) {
  if (typeof channels !== "string") return fallback;
  const values = channels.trim().split(/\s+/).map(Number);
  if (values.length !== 3 || values.some((value) => !Number.isFinite(value))) {
    return fallback;
  }
  return `#${values.map((value) => Math.max(0, Math.min(255, value)).toString(16).padStart(2, "0")).join("")}`;
}

function useThemeColor(
  variable: string,
  lightFallback: string,
  darkFallback: string,
) {
  const { colorScheme } = useColorScheme();
  return toHexColor(
    useUnstableNativeVariable(variable),
    colorScheme === "dark" ? darkFallback : lightFallback,
  );
}

function formatPrice(price: string) {
  const amount = Number(price);
  return Number.isFinite(amount)
    ? `₦${amount.toLocaleString("en-NG")}`
    : "Price on request";
}

function ListingResult({
  listing,
  saved,
  onToggleFavorite,
}: {
  listing: Listing;
  saved: boolean;
  onToggleFavorite: (listingId: string) => void;
}) {
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";
  const [imageFailed, setImageFailed] = useState(false);
  const coverImage = listing.imageUrls[0];

  return (
    <View className="mb-5 overflow-hidden">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${listing.title}`}
        onPress={() =>
          router.push({ pathname: "/listing/[id]", params: { id: listing.id } })
        }
      >
        <View className="h-[230px] w-full overflow-hidden rounded-3xl bg-primary-soft">
          {coverImage && !imageFailed ? (
            <Image
              source={{ uri: coverImage }}
              contentFit="cover"
              style={{ width: "100%", height: "100%" }}
              onError={() => setImageFailed(true)}
            />
          ) : (
            <View className="flex-1 items-center justify-center">
              <Ionicons
                name="image-outline"
                size={32}
                color={isDark ? "#9AA49F" : "#84908B"}
              />
              <Text className="mt-2 text-xs text-muted">
                {coverImage ? "Image unavailable" : "No photos available"}
              </Text>
            </View>
          )}
          {listing.status === "sold" && (
            <View className="absolute left-3 top-3 rounded-full bg-warning px-3 py-1.5">
              <Text className="text-[11px] font-bold text-on-warning">
                Sold
              </Text>
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={saved ? "Remove from saved listings" : "Save listing"}
            accessibilityState={{ selected: saved }}
            className="absolute right-3 top-3 h-10 w-10 items-center justify-center rounded-full bg-black/45"
            onPress={(event) => {
              event.stopPropagation();
              onToggleFavorite(listing.id);
            }}
          >
            <Ionicons
              name={saved ? "heart" : "heart-outline"}
              size={21}
              color={saved ? "#F26B6B" : "white"}
            />
          </Pressable>
        </View>

        <View className="pb-4 pt-3">
          <View className="flex-row items-center justify-between gap-3">
            <Text
              className="flex-1 text-[16px] font-semibold leading-5 text-foreground"
              numberOfLines={1}
            >
              {listing.title}
            </Text>
            <Text className="text-[16px] font-bold text-primary">
              {formatPrice(listing.price)}
            </Text>
          </View>
          <View className="mt-2 flex-row items-center">
            <Ionicons
              name="location-outline"
              size={15}
              color={isDark ? "#9AA49F" : "#84908B"}
            />
            <Text className="ml-1 flex-1 text-xs text-muted" numberOfLines={1}>
              {[listing.address, listing.city].filter(Boolean).join(", ")}
            </Text>
            <Text className="ml-2 mr-1 text-xs font-medium text-muted">
              {listing.category}
            </Text>
          </View>
        </View>
      </Pressable>
    </View>
  );
}

function ListingCardSkeleton() {
  const opacity = useRef(new Animated.Value(0.55)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.9,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.55,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );

    pulse.start();
    return () => pulse.stop();
  }, [opacity]);

  return (
    <Animated.View
      accessible={false}
      className="mb-5 overflow-hidden"
      style={{ opacity }}
    >
      <View className="h-[230px] w-full rounded-3xl bg-border" />
      <View className="pb-4 pt-3">
        <View className="flex-row items-center justify-between gap-3">
          <View className="h-4 flex-1 rounded-full bg-border" />
          <View className="h-4 w-20 rounded-full bg-border" />
        </View>
        <View className="mt-2 flex-row items-center">
          <View className="h-3 w-2/3 rounded-full bg-border" />
          <View className="ml-2 h-3 w-16 rounded-full bg-border" />
        </View>
      </View>
    </Animated.View>
  );
}

export default function SearchScreen() {
  const { onScroll } = useTabBarScroll();
  const { colorScheme } = useColorScheme();
  const mutedColor = useThemeColor("--color-muted", "#808084", "#99999E");
  const foregroundColor = useThemeColor(
    "--color-foreground",
    "#161616",
    "#EEEEF0",
  );
  const [listings, setListings] = useState<Listing[]>([]);
  const [query, setQuery] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<SearchFilters>(defaultSearchFilters);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { favoriteIds, refreshFavorites, toggleFavorite } = useFavorites();

  useEffect(() => {
    void refreshFavorites().catch(() => undefined);
  }, [refreshFavorites]);

  const handleToggleFavorite = useCallback(async (listingId: string) => {
    try {
      await toggleFavorite(listingId);
    } catch (toggleError) {
      Alert.alert("Unable to save listing", toggleError instanceof Error ? toggleError.message : "Please try again.");
    }
  }, [toggleFavorite]);

  const loadListings = useCallback(async (refreshing = false) => {
    if (refreshing) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const response = await fetch("/api/listings");
      if (!response.ok) throw new Error("Unable to load listings");
      const data = (await response.json()) as { listings: Listing[] };
      setListings(data.listings);
      setError(null);
    } catch {
      setError("We couldn't load listings right now. Pull down to try again.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadListings();
  }, [loadListings]);

  const results = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const minPrice = Number(filters.minPrice);
    const maxPrice = Number(filters.maxPrice);

    return listings.filter((listing) => {
      const matchesCategory =
        filters.category === "All" || listing.category === filters.category;
      const listingPrice = Number(listing.price);
      const matchesMinPrice = !filters.minPrice || listingPrice >= minPrice;
      const matchesMaxPrice = !filters.maxPrice || listingPrice <= maxPrice;
      const searchableText = [
        listing.title,
        listing.category,
        listing.address,
        listing.city,
      ]
        .join(" ")
        .toLowerCase();

      return (
        matchesCategory &&
        matchesMinPrice &&
        matchesMaxPrice &&
        (!normalizedQuery || searchableText.includes(normalizedQuery))
      );
    });
  }, [filters, listings, query]);

  const getResultCount = useCallback(
    (candidateFilters: SearchFilters) => {
      const normalizedQuery = query.trim().toLowerCase();
      const minPrice = Number(candidateFilters.minPrice);
      const maxPrice = Number(candidateFilters.maxPrice);

      return listings.filter((listing) => {
        const listingPrice = Number(listing.price);
        const searchableText = [
          listing.title,
          listing.category,
          listing.address,
          listing.city,
        ]
          .join(" ")
          .toLowerCase();

        return (
          (candidateFilters.category === "All" ||
            listing.category === candidateFilters.category) &&
          (!candidateFilters.minPrice || listingPrice >= minPrice) &&
          (!candidateFilters.maxPrice || listingPrice <= maxPrice) &&
          (!normalizedQuery || searchableText.includes(normalizedQuery))
        );
      }).length;
    },
    [listings, query],
  );

  const activeSearchCount = [
    filters.minPrice,
    filters.maxPrice,
    filters.category !== "All",
  ].filter(Boolean).length;

  const renderResult: ListRenderItem<Listing> = useCallback(
    ({ item }) => (
      <ListingResult
        listing={item}
        saved={favoriteIds.includes(item.id)}
        onToggleFavorite={(id) => void handleToggleFavorite(id)}
      />
    ),
    [favoriteIds, handleToggleFavorite],
  );

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
      <FlatList
        data={results}
        onScroll={onScroll}
        scrollEventThrottle={16}
        renderItem={renderResult}
        keyExtractor={(listing) => listing.id}
        showsVerticalScrollIndicator={false}
        contentContainerClassName="px-5 pb-32 pt-3"
        refreshing={isRefreshing}
        onRefresh={() => void loadListings(true)}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <>
            <View className="min-h-14 flex-row items-center rounded-full bg-surface px-4">
              <Ionicons
                name="search-outline"
                size={21}
                color={mutedColor}
              />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search homes, phones, fashion..."
                placeholderTextColor={mutedColor}
                returnKeyType="search"
                className="ml-3 h-14 flex-1 text-[14px] text-foreground"
                accessibilityLabel="Search listings"
              />
              {query.length > 0 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  className="h-8 w-8 items-center justify-center rounded-full bg-primary-soft"
                  onPress={() => setQuery("")}
                >
                  <Ionicons
                    name="close"
                    size={17}
                    color={mutedColor}
                  />
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open filters"
                className="relative ml-1 h-9 w-9 items-center justify-center rounded-full bg-primary-soft"
                onPress={() => setShowFilters(true)}
              >
                <Ionicons
                  name="options-outline"
                  size={18}
                  color={foregroundColor}
                />
                {activeSearchCount > 0 && (
                  <View className="absolute right-0 top-0 h-4 w-4 items-center justify-center rounded-full bg-[#D95757]">
                    <Text className="text-[9px] font-bold text-white">
                      {activeSearchCount}
                    </Text>
                  </View>
                )}
              </Pressable>
            </View>

            <FlatList
              data={categories}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item) => item.category}
              className="mt-6"
              contentContainerStyle={{ gap: 10, paddingRight: 20 }}
              renderItem={({ item: categoryItem }) => {
                const selected = categoryItem.category === filters.category;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`Browse ${categoryItem.label}`}
                    className={`min-h-10 items-center justify-center rounded-full px-5 ${
                      selected
                        ? "bg-[#1ED760]"
                        : "bg-surface"
                    }`}
                    onPress={() =>
                      setFilters((value) => ({
                        ...value,
                        category: categoryItem.category,
                      }))
                    }
                  >
                    <Text
                      className={`text-base ${
                        selected ? "text-[#111111]" : "text-foreground"
                      }`}
                    >
                      {categoryItem.label}
                    </Text>
                  </Pressable>
                );
              }}
            />

            {!isLoading && !error && (
              <View className="mb-3 mt-7 flex-row items-center justify-between">
                <Text className="text-lg font-bold text-foreground">
                  {query.trim() ? "Search results" : "Browse listings"}
                </Text>
                <Text className="text-sm font-medium text-muted">
                  {results.length} {results.length === 1 ? "item" : "items"}
                </Text>
              </View>
            )}
          </>
        }
        ListEmptyComponent={
          isLoading ? (
            <View
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel="Loading listings"
            >
              {[0, 1, 2].map((index) => (
                <ListingCardSkeleton key={index} />
              ))}
            </View>
          ) : error ? (
            <View className="items-center rounded-2xl border border-border bg-surface px-6 py-12">
              <Ionicons
                name="cloud-offline-outline"
                size={30}
                color={mutedColor}
              />
              <Text className="mt-3 text-center text-sm leading-5 text-muted">
                {error}
              </Text>
            </View>
          ) : (
            <View className="items-center rounded-2xl border border-border bg-surface px-6 py-12">
              <View className="h-12 w-12 items-center justify-center rounded-full bg-primary-soft">
                <Ionicons
                  name="search-outline"
                  size={23}
                  color={foregroundColor}
                />
              </View>
              <Text className="mt-4 text-base font-bold text-foreground">
                No listings found
              </Text>
              <Text className="mt-1 text-center text-sm leading-5 text-muted">
                Try a different keyword or browse another category.
              </Text>
            </View>
          )
        }
      />
      <FilterModal
        visible={showFilters}
        filters={filters}
        prices={listings.map((listing) => Number(listing.price))}
        getResultCount={getResultCount}
        onClose={() => setShowFilters(false)}
        onApply={setFilters}
      />
    </SafeAreaView>
  );
}
