import { FavoriteListing, useFavorites } from "@/hooks/useFavorites";
import { useTabBarScroll } from "@/hooks/useTabBarScroll";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";
import { useColorScheme } from "nativewind";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Animated, FlatList, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

function formatPrice(price: string) {
  const amount = Number(price);
  return Number.isFinite(amount)
    ? `₦${amount.toLocaleString("en-NG")}`
    : "Price on request";
}

function SavedListingCardSkeleton() {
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
      className="mx-5 mb-5 overflow-hidden"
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

function SavedListingCard({
  listing,
  onRemove,
  onOpen,
}: {
  listing: FavoriteListing;
  onRemove: (listingId: string) => void;
  onOpen: (listingId: string) => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const coverImage = listing.imageUrls[0];

  return (
    <View className="mx-5 mb-5 overflow-hidden">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${listing.title}`}
        onPress={() => onOpen(listing.id)}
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
              <Ionicons name="image-outline" size={32} color="#808084" />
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
            accessibilityLabel={`Remove ${listing.title} from saved listings`}
            accessibilityState={{ selected: true }}
            className="absolute right-3 top-3 h-10 w-10 items-center justify-center rounded-full bg-black/20"
            onPress={(event) => {
              event.stopPropagation();
              onRemove(listing.id);
            }}
          >
            <Ionicons name="heart" size={24} color="#F26B6B" />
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
            <Ionicons name="location-outline" size={15} color="#808084" />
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

export default function SavedScreen() {
  const { onScroll } = useTabBarScroll();
  const router = useRouter();
  const { refreshFavorites, toggleFavorite } = useFavorites();
  const [listings, setListings] = useState<FavoriteListing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";

  const loadFavorites = useCallback(async () => {
    setIsLoading(true);
    try {
      setListings(await refreshFavorites());
    } catch {
      Alert.alert(
        "Unable to load saved listings",
        "Check your connection and try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [refreshFavorites]);

  useFocusEffect(
    useCallback(() => {
      void loadFavorites();
    }, [loadFavorites]),
  );

  const removeFavorite = useCallback(
    async (listingId: string) => {
      try {
        await toggleFavorite(listingId);
        setListings((current) =>
          current.filter((listing) => listing.id !== listingId),
        );
      } catch {
        Alert.alert("Unable to remove listing", "Please try again.");
      }
    },
    [toggleFavorite],
  );

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <View className="px-5 pb-4 pt-3">
        <Text className="text-2xl font-bold text-foreground">Saved</Text>
      </View>
      {isLoading ? (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Loading saved listings"
        >
          {[0, 1, 2].map((index) => (
            <SavedListingCardSkeleton key={index} />
          ))}
        </View>
      ) : (
        <FlatList
          data={listings}
          onScroll={onScroll}
          scrollEventThrottle={16}
          keyExtractor={(listing) => listing.id}
          contentContainerStyle={{ paddingBottom: 120, flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
          onRefresh={() => void loadFavorites()}
          refreshing={isLoading}
          renderItem={({ item }) => (
            <SavedListingCard
              listing={item}
              onOpen={(id) =>
                router.push({ pathname: "/listing/[id]", params: { id } })
              }
              onRemove={(id) => void removeFavorite(id)}
            />
          )}
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center px-8 py-16">
              <View className="h-16 w-16 items-center justify-center rounded-full bg-primary-soft">
                <Ionicons
                  name="heart-outline"
                  size={30}
                  color={isDark ? "#E8EAEB" : "#1A1A1A"}
                />
              </View>
              <Text className="mt-4 text-lg font-bold text-foreground">
                Nothing saved yet
              </Text>
              <Text className="mt-1 text-center text-sm leading-5 text-muted">
                Tap the heart on a listing to keep it here.
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}
