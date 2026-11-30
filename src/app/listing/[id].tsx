import { ListingMap } from "@/components/ListingMap";
import { useFavorites } from "@/hooks/useFavorites";
import { EvilIcons, Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useColorScheme } from "nativewind";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  Linking,
  Pressable,
  Share,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

type Listing = {
  id: string;
  category: string;
  title: string;
  description: string;
  price: string;
  imageUrls: string[];
  address: string;
  city: string;
  latitude: string;
  longitude: string;
  contactPhone: string;
  contactWhatsapp: string;
  status: "active" | "sold";
  owner: { displayName: string | null };
};

const formatPrice = (price: string) => {
  const amount = Number(price);
  return Number.isFinite(amount)
    ? `₦${amount.toLocaleString("en-NG")}`
    : "Price on request";
};

export default function ListingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [navigationVisible, setNavigationVisible] = useState(true);
  const navigationOffset = useRef(new Animated.Value(0)).current;
  const previousScrollY = useRef(0);
  const accumulatedScrollDelta = useRef(0);
  const { favoriteIds, refreshFavorites, toggleFavorite } = useFavorites();
  const saved = favoriteIds.includes(id);

  useEffect(() => {
    Animated.timing(navigationOffset, {
      toValue: navigationVisible ? 0 : -(insets.top + 56),
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [insets.top, navigationOffset, navigationVisible]);

  const handleScroll = useCallback((offsetY: number) => {
    const delta = offsetY - previousScrollY.current;
    previousScrollY.current = offsetY;

    if (offsetY <= 4) {
      accumulatedScrollDelta.current = 0;
      setNavigationVisible(true);
      return;
    }

    accumulatedScrollDelta.current += delta;
    if (accumulatedScrollDelta.current > 8) {
      setNavigationVisible(false);
      accumulatedScrollDelta.current = 0;
    } else if (accumulatedScrollDelta.current < -8) {
      setNavigationVisible(true);
      accumulatedScrollDelta.current = 0;
    }
  }, []);

  const loadListing = useCallback(async () => {
    try {
      const response = await fetch("/api/listings");
      if (!response.ok) throw new Error();
      const { listings } = (await response.json()) as { listings: Listing[] };
      setListing(listings.find((item) => item.id === id) ?? null);
    } catch {
      setListing(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadListing();
  }, [loadListing]);

  useEffect(() => {
    void refreshFavorites().catch(() => undefined);
  }, [refreshFavorites]);

  const handleToggleFavorite = async () => {
    try {
      const nowSaved = await toggleFavorite(id);
      if (!nowSaved) {
        Alert.alert("Listing removed", "This listing was removed from Saved.");
      }
    } catch (error) {
      Alert.alert(
        "Unable to update saved listings",
        error instanceof Error ? error.message : "Please try again.",
      );
    }
  };

  const openUrl = async (url: string, message: string) => {
    try {
      if (!(await Linking.canOpenURL(url))) throw new Error();
      await Linking.openURL(url);
    } catch {
      Alert.alert("Unavailable", message);
    }
  };

  if (loading)
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-[#F5F6F7] dark:bg-[#121212]">
        <StatusBar style={isDark ? "light" : "dark"} />
        <ActivityIndicator color={isDark ? "#83B5A7" : "#1E584C"} />
        <Text className="mt-3 text-sm text-[#7E8985] dark:text-[#A7B0AC]">
          Loading listing…
        </Text>
      </SafeAreaView>
    );
  if (!listing)
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-[#F5F6F7] px-6 dark:bg-[#121212]">
        <StatusBar style={isDark ? "light" : "dark"} />
        <Ionicons
          name="alert-circle-outline"
          size={38}
          color={isDark ? "#A7B0AC" : "#84908B"}
        />
        <Text className="mt-4 text-center text-base font-bold text-[#263330] dark:text-[#F1F4F2]">
          This listing is no longer available.
        </Text>
        <Pressable
          className="mt-5 rounded-full bg-[#183C35] px-5 py-3"
          onPress={() => router.back()}
        >
          <Text className="font-semibold text-white">Go back</Text>
        </Pressable>
      </SafeAreaView>
    );

  const location = [listing.address, listing.city].filter(Boolean).join(", ");
  const longDescription = listing.description.length > 280;
  const description =
    longDescription && !expanded
      ? `${listing.description.slice(0, 280).trimEnd()}…`
      : listing.description;
  const disabled = listing.status === "sold";
  const phone = listing.contactPhone.replace(/[^+\d]/g, "");
  const whatsapp = listing.contactWhatsapp
    .replace(/\D/g, "")
    .replace(/^0/, "234");

  return (
    <View className="flex-1 bg-[#F5F6F7] dark:bg-[#121212]">
      <StatusBar style="light" />
      <FlatList
        data={[listing]}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        onScroll={(event) => handleScroll(event.nativeEvent.contentOffset.y)}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: 104 }}
        renderItem={() => (
          <>
            <View className="h-[300px] overflow-hidden bg-[#E7EAE8] dark:bg-[#272A29]">
              {listing.imageUrls.length ? (
                <FlatList
                  data={listing.imageUrls}
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  keyExtractor={(url, index) => `${url}-${index}`}
                  onMomentumScrollEnd={(event) =>
                    setActiveImage(
                      Math.round(event.nativeEvent.contentOffset.x / width),
                    )
                  }
                  renderItem={({ item }) => (
                    <Image
                      source={{ uri: item }}
                      contentFit="cover"
                      style={{ width, height: 300 }}
                    />
                  )}
                />
              ) : (
                <View className="flex-1 items-center justify-center">
                  <Ionicons
                    name="image-outline"
                    size={44}
                    color={isDark ? "#A7B0AC" : "#84908B"}
                  />
                  <Text className="mt-2 text-sm text-[#7E8985] dark:text-[#A7B0AC]">
                    No photos available
                  </Text>
                </View>
              )}
              {disabled && (
                <View className="absolute bottom-4 left-4 rounded-full bg-[#FFF3D5] px-3 py-1.5">
                  <Text className="text-xs font-bold text-[#916000]">Sold</Text>
                </View>
              )}
              {listing.imageUrls.length > 1 && (
                <View className="absolute bottom-4 right-4 rounded-full bg-black/55 px-2.5 py-1">
                  <Text className="text-xs font-semibold text-white">
                    {activeImage + 1}/{listing.imageUrls.length}
                  </Text>
                </View>
              )}
            </View>
            <View className="px-5 pb-6 pt-5">
              <View className="flex-row items-start">
                <Text
                  numberOfLines={2}
                  className="mt-1 min-w-0 flex-1 text-2xl font-bold leading-8 text-[#202A27] dark:text-[#F1F4F2]"
                >
                  {listing.title}
                </Text>
                <Text className="ml-3 mt-1 shrink-0 text-right text-2xl font-bold leading-8 text-[#202A27] dark:text-[#F1F4F2]">
                  {formatPrice(listing.price)}
                </Text>
              </View>
              <Text className="mb-2 mt-7 text-lg font-bold text-[#202A27] dark:text-[#F1F4F2]">
                Description
              </Text>
              <Text className="text-[15px] leading-6 text-[#52605B] dark:text-[#C1C9C5]">
                {description}
              </Text>
              {longDescription && (
                <Pressable
                  className="mt-2 self-start"
                  onPress={() => setExpanded(!expanded)}
                >
                  <Text className="text-sm font-bold text-[#1E584C] dark:text-[#83B5A7]">
                    {expanded ? "Show less" : "Read more"}
                  </Text>
                </Pressable>
              )}

              <View className="mt-8">
                <Text className="mb-2 text-lg font-bold text-[#202A27] dark:text-[#F1F4F2]">
                  Location
                </Text>
                <View className="flex-row">
                  <EvilIcons
                    name="location"
                    size={21}
                    color={isDark ? "#A7B0AC" : "#7E8985"}
                  />
                  <Text className="mb-5 text-base text-[#7E8985] dark:text-[#A7B0AC]">
                    {location || listing.city}
                  </Text>
                </View>
                <Pressable
                  className="overflow-hidden rounded-[28px]"
                  onPress={() =>
                    router.push({
                      pathname: "/listing/map",
                      params: {
                        latitude: listing.latitude,
                        longitude: listing.longitude,
                        title: listing.title,
                        address: location,
                      },
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel="Open listing location map"
                >
                  <ListingMap
                    latitude={listing.latitude}
                    longitude={listing.longitude}
                    height={280}
                  />
                  <View className="absolute left-3 right-3 top-3 flex-row items-center justify-between">
                    <View className="h-12 flex-1 flex-row items-center rounded-full bg-white px-4 shadow-sm dark:bg-[#272A29]">
                      <Ionicons
                        name="search"
                        size={18}
                        color={isDark ? "#F1F4F2" : "#202A27"}
                      />
                      <Text
                        numberOfLines={1}
                        className="ml-3 flex-1 text-sm font-semibold text-[#52605B] dark:text-[#C1C9C5]"
                      >
                        Explore this area
                      </Text>
                    </View>
                    <View className="ml-3 h-12 w-12 items-center justify-center rounded-full bg-white shadow-sm dark:bg-[#272A29]">
                      <Ionicons
                        name="expand-outline"
                        size={19}
                        color={isDark ? "#F1F4F2" : "#202A27"}
                      />
                    </View>
                  </View>
                </Pressable>
              </View>
            </View>

            <View className="flex-row items-center px-5 pb-6 pt-5">
              <Text className="text-lg font-bold text-[#202A27] dark:text-[#F1F4F2]">
                Contact
              </Text>
              <View className="ml-auto flex-row gap-3">
                <Pressable
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityLabel="Call seller"
                  className={`h-12 w-16 items-center justify-center rounded-full ${
                    disabled
                      ? "bg-[#F0F2F1]  dark:bg-[#272A29]"
                      : " bg-surface dark:bg-surface"
                  }`}
                  onPress={() =>
                    void openUrl(
                      `tel:${phone}`,
                      "Calling isn't available on this device.",
                    )
                  }
                >
                  <Ionicons
                    name="call-outline"
                    size={19}
                    color={
                      disabled
                        ? isDark
                          ? "#A7B0AC"
                          : "#84908B"
                        : isDark
                        ? "#FFFFFF"
                          : "#1A1A1A"
                    }
                  />
                </Pressable>
                <Pressable
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityLabel="Message seller on WhatsApp"
                  className={`h-12 w-16 items-center justify-center rounded-full ${
                    disabled ? "bg-[#D8DDDA] dark:bg-[#25D366]" : "bg-[#25D366]"
                  }`}
                  onPress={() =>
                    void openUrl(
                      `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hello, I'm interested in your listing: ${listing.title}`)}`,
                      "WhatsApp isn't available on this device.",
                    )
                  }
                >
                  <Ionicons
                    name="logo-whatsapp"
                    size={20}
                    color={
                      disabled ? (isDark ? "#818B86" : "#84908B") : "white"
                    }
                  />
                </Pressable>
              </View>
            </View>
          </>
        )}
      />
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: insets.top,
          backgroundColor: isDark
            ? "rgba(0, 0, 0, 0.24)"
            : "rgba(0, 0, 0, 0.32)",
        }}
      />
      <Animated.View
        pointerEvents={navigationVisible ? "auto" : "none"}
        className="absolute left-4 right-4 flex-row items-center justify-between"
        style={{
          top: insets.top + 8,
          opacity: navigationOffset.interpolate({
            inputRange: [-(insets.top + 56), 0],
            outputRange: [0, 1],
          }),
          transform: [{ translateY: navigationOffset }],
        }}
      >
        <Pressable
          className="h-10 w-10 items-center justify-center rounded-full bg-black/30"
          onPress={() => router.back()}
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={22} color="white" />
        </Pressable>
        <View className="flex-row gap-2">
          <Pressable
            className="h-10 w-10 items-center justify-center rounded-full bg-black/30"
            onPress={() => void handleToggleFavorite()}
            accessibilityRole="button"
            accessibilityState={{ selected: saved }}
            accessibilityLabel={
              saved ? "Remove from saved listings" : "Save listing"
            }
          >
            <Ionicons
              name={saved ? "heart" : "heart-outline"}
              size={20}
              color={saved ? "#F26B6B" : "white"}
            />
          </Pressable>
          <Pressable
            className="h-10 w-10 items-center justify-center rounded-full bg-black/30"
            onPress={() =>
              void Share.share({
                message: `${listing.title} \u2014 ${formatPrice(listing.price)} in ${location}`,
              })
            }
            accessibilityLabel="Share listing"
          >
            <Ionicons name="share-social-outline" size={20} color="white" />
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}
