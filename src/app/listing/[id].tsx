import { ListingMap } from "@/components/ListingMap";
import { useFavorites } from "@/hooks/useFavorites";
import { useAuth } from "@clerk/expo";
import { EvilIcons, Ionicons } from "@expo/vector-icons";
import IconCircleCheck from "@tabler/icons-react-native/IconCircleCheck";
import IconFlagFilled from "@tabler/icons-react-native/IconFlagFilled";
import IconLink from "@tabler/icons-react-native/IconLink";
import IconShare from "@tabler/icons-react-native/IconShare";
import IconTrash from "@tabler/icons-react-native/IconTrash";
import * as Clipboard from "expo-clipboard";
import { Image } from "expo-image";
import * as ExpoLinking from "expo-linking";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useColorScheme, useUnstableNativeVariable } from "nativewind";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  Linking,
  Modal,
  Pressable,
  ScrollView,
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

export default function ListingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { getToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";
  const foregroundColor = useThemeColor(
    "--color-foreground",
    "#161616",
    "#EEEEF0",
  );
  const mutedColor = useThemeColor("--color-muted", "#808084", "#99999E");
  const dangerColor = useThemeColor("--color-danger", "#DC4848", "#FF7070");
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasReportedListing, setHasReportedListing] = useState(false);
  const [reportStatusLoading, setReportStatusLoading] = useState(false);
  const [isListingOwner, setIsListingOwner] = useState(false);
  const [actionMenuVisible, setActionMenuVisible] = useState(false);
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
      const foundListing = listings.find((item) => item.id === id) ?? null;
      setListing(foundListing);

      if (!foundListing) {
        setIsListingOwner(false);
        return;
      }

      try {
        const token = await getToken();
        if (!token) {
          setIsListingOwner(false);
          return;
        }

        const ownershipResponse = await fetch(
          `/api/listings/${encodeURIComponent(id)}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        if (!ownershipResponse.ok) throw new Error();
        const ownership = (await ownershipResponse.json()) as {
          isOwner: boolean;
        };
        setIsListingOwner(ownership.isOwner);
      } catch {
        setIsListingOwner(false);
      }
    } catch {
      setListing(null);
      setIsListingOwner(false);
    } finally {
      setLoading(false);
    }
  }, [getToken, id]);

  useEffect(() => {
    void loadListing();
  }, [loadListing]);

  useEffect(() => {
    void refreshFavorites().catch(() => undefined);
  }, [refreshFavorites]);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const refreshReportStatus = async () => {
        try {
          const token = await getToken();
          if (!token) {
            if (active) setHasReportedListing(false);
            return;
          }

          const response = await fetch(
            `/api/reports?listingId=${encodeURIComponent(id)}`,
            { headers: { Authorization: `Bearer ${token}` } },
          );
          if (!response.ok) throw new Error("Unable to load report status");
          const result = (await response.json()) as { reported: boolean };
          if (active) setHasReportedListing(result.reported);
        } catch {
          if (active) setHasReportedListing(false);
        }
      };

      void refreshReportStatus();
      return () => {
        active = false;
      };
    }, [getToken, id]),
  );

  const handleReportPress = async (listingId: string) => {
    if (reportStatusLoading) return;

    setReportStatusLoading(true);
    let reported = hasReportedListing;
    try {
      const token = await getToken();
      if (token) {
        const response = await fetch(
          `/api/reports?listingId=${encodeURIComponent(listingId)}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        if (response.ok) {
          const result = (await response.json()) as { reported: boolean };
          reported = result.reported;
          setHasReportedListing(reported);
        }
      }
    } catch {
      // The report endpoint still prevents duplicate submissions if this check fails.
    } finally {
      setReportStatusLoading(false);
    }

    if (reported) {
      router.push({
        pathname: "/report/success",
        params: { listingId },
      });
    } else {
      router.push({
        pathname: "/report",
        params: { listingId },
      });
    }
  };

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

  const listingUrl = ExpoLinking.createURL(`/listing/${id}`);

  const copyListingUrl = async () => {
    try {
      await Clipboard.setStringAsync(listingUrl);
      setActionMenuVisible(false);
    } catch {
      Alert.alert("Unable to copy link", "Please try again.");
    }
  };

  const shareListing = async () => {
    if (!listing) return;

    setActionMenuVisible(false);
    try {
      await Share.share({
        title: listing.title,
        message: `${listing.title} \u2014 ${formatPrice(listing.price)} in ${location}\n${listingUrl}`,
      });
    } catch {
      Alert.alert("Unable to share listing", "Please try again.");
    }
  };

  const updateOwnedListing = async (status: "active" | "sold" | "deleted") => {
    try {
      const token = await getToken();
      if (!token) throw new Error("Please sign in and try again.");

      const response = await fetch(`/api/listings/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });
      const result = (await response.json()) as {
        error?: string;
        listing?: Listing;
      };
      if (!response.ok) {
        throw new Error(result.error ?? "Unable to update listing.");
      }

      setActionMenuVisible(false);
      if (status === "deleted") {
        router.back();
      } else {
        setListing((current) =>
          current ? { ...current, status } : current,
        );
        Alert.alert(
          status === "sold" ? "Marked as sold" : "Listing available",
          status === "sold"
            ? "This listing is now marked as sold."
            : "This listing is active again.",
        );
      }
    } catch (error) {
      Alert.alert(
        "Unable to update listing",
        error instanceof Error ? error.message : "Please try again.",
      );
    }
  };

  const confirmOwnedListingAction = (
    status: "active" | "sold" | "deleted",
  ) => {
    setActionMenuVisible(false);
    const isDelete = status === "deleted";
    const isUnmark = status === "active";
    Alert.alert(
      isDelete
        ? "Delete listing?"
        : isUnmark
          ? "Unmark listing as sold?"
          : "Mark listing as sold?",
      isDelete
        ? "This listing will be removed from discovery."
        : isUnmark
          ? "Buyers will be able to see this listing again."
          : "Buyers will see that this item has been sold.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: isDelete
            ? "Delete"
            : isUnmark
              ? "Unmark as sold"
              : "Mark as sold",
          style: isDelete ? "destructive" : "default",
          onPress: () => void updateOwnedListing(status),
        },
      ],
    );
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
    return <ListingDetailSkeleton isDark={isDark} topInset={insets.top} />;
  if (!listing)
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background px-6">
        <StatusBar style={isDark ? "light" : "dark"} />
        <Ionicons name="alert-circle-outline" size={38} color={mutedColor} />
        <Text className="mt-4 text-center text-base font-bold text-foreground">
          This listing is no longer available.
        </Text>
        <Pressable
          className="mt-5 rounded-full bg-primary px-5 py-3"
          onPress={() => router.back()}
        >
          <Text className="font-semibold text-on-primary">Go back</Text>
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
    <View className="flex-1 bg-background">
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
            <View className="h-[300px] overflow-hidden bg-primary-soft">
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
                  <Ionicons name="image-outline" size={44} color={mutedColor} />
                  <Text className="mt-2 text-sm text-muted">
                    No photos available
                  </Text>
                </View>
              )}
              {disabled && (
                <View className="absolute bottom-4 left-4 rounded-full bg-warning px-3 py-1.5">
                  <Text className="text-xs font-bold text-on-warning">
                    Sold
                  </Text>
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
                  className="mt-1 min-w-0 flex-1 text-2xl font-bold leading-8 text-foreground"
                >
                  {listing.title}
                </Text>
                <Text className="ml-3 mt-1 shrink-0 text-right text-2xl font-bold leading-8 text-foreground">
                  {formatPrice(listing.price)}
                </Text>
              </View>
              <Text className="mb-2 mt-7 text-lg font-bold text-foreground">
                Description
              </Text>
              <Text className="text-[15px] leading-6 text-muted">
                {description}
              </Text>
              {longDescription && (
                <Pressable
                  className="mt-2 self-start"
                  onPress={() => setExpanded(!expanded)}
                >
                  <Text className="text-sm font-bold text-primary">
                    {expanded ? "Show less" : "Read more"}
                  </Text>
                </Pressable>
              )}

              <View className="mt-8">
                <Text className="mb-2 text-lg font-bold text-foreground">
                  Location
                </Text>
                <View className="flex-row">
                  <EvilIcons name="location" size={21} color={mutedColor} />
                  <Text className="mb-5 text-base text-muted">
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
                    <View className="h-12 flex-1 flex-row items-center rounded-full bg-surface px-4 shadow-sm">
                      <Ionicons
                        name="search"
                        size={18}
                        color={foregroundColor}
                      />
                      <Text
                        numberOfLines={1}
                        className="ml-3 flex-1 text-sm font-semibold text-muted"
                      >
                        Explore this area
                      </Text>
                    </View>
                    <View className="ml-3 h-12 w-12 items-center justify-center rounded-full bg-surface shadow-sm">
                      <Ionicons
                        name="expand-outline"
                        size={19}
                        color={foregroundColor}
                      />
                    </View>
                  </View>
                </Pressable>
              </View>
            </View>

            <View className="flex-row items-center px-5 pb-6 pt-5">
              <Text className="text-lg font-bold text-foreground">Contact</Text>
              <View className="ml-auto flex-row gap-3">
                <Pressable
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityLabel="Call seller"
                  className={`h-12 w-16 items-center justify-center rounded-full ${
                    disabled ? "bg-primary-soft" : "bg-surface"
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
                    color={disabled ? mutedColor : foregroundColor}
                  />
                </Pressable>
                <Pressable
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityLabel="Message seller on WhatsApp"
                  className={`h-12 w-16 items-center justify-center rounded-full ${
                    disabled ? "bg-primary-soft" : "bg-[#25D366]"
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
                    color={disabled ? mutedColor : "white"}
                  />
                </Pressable>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                hasReportedListing ? "Listing reported" : "Report this listing"
              }
              accessibilityState={{ disabled: reportStatusLoading }}
              disabled={reportStatusLoading}
              className="mx-5 mb-8 mt-2 min-h-14 flex-row items-center border-t border-border pt-5 active:opacity-70"
              onPress={() => void handleReportPress(listing.id)}
            >
              {reportStatusLoading ? (
                <ActivityIndicator size="small" color={foregroundColor} />
              ) : (
                <IconFlagFilled size={20} color={foregroundColor} />
              )}
              <Text className="ml-3 text-base font-medium text-foreground underline">
                {hasReportedListing
                  ? "Listing reported"
                  : "Report this listing"}
              </Text>
            </Pressable>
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
          className="h-12 w-12 items-center justify-center rounded-full bg-black/30"
          onPress={() => router.back()}
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={24} color="white" />
        </Pressable>
        <View className="flex-row gap-2">
          <Pressable
            className="h-12 w-12 items-center justify-center rounded-full bg-black/30"
            onPress={() => void handleToggleFavorite()}
            accessibilityRole="button"
            accessibilityState={{ selected: saved }}
            accessibilityLabel={
              saved ? "Remove from saved listings" : "Save listing"
            }
          >
            <Ionicons
              name={saved ? "heart" : "heart-outline"}
              size={24}
              color={saved ? dangerColor : "white"}
            />
          </Pressable>
          <Pressable
            className="h-12 w-12 items-center justify-center rounded-full bg-black/30"
            onPress={() => setActionMenuVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="More listing actions"
          >
            <Ionicons name="ellipsis-vertical" size={24} color="white" />
          </Pressable>
        </View>
      </Animated.View>
      <Modal
        visible={actionMenuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setActionMenuVisible(false)}
        statusBarTranslucent
      >
        <View className="flex-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close listing actions"
            className="absolute inset-0 bg-black/30"
            onPress={() => setActionMenuVisible(false)}
          />
          <View
            className="absolute overflow-hidden rounded-3xl border border-border bg-surface/90 shadow-2xl"
            style={{
              top: insets.top + 54,
              right: 16,
              width: Math.min(420, width * 0.58),
            }}
          >
            <Pressable
              className="h-14 flex-row items-center gap-4 px-5 active:opacity-60"
              onPress={() => void copyListingUrl()}
              accessibilityRole="button"
            >
              <IconLink size={21} color={foregroundColor} strokeWidth={2} />
              <Text className="text-base text-foreground">
                Copy listing URL
              </Text>
            </Pressable>
            <Pressable
              className="h-14 flex-row items-center gap-4 px-5 active:opacity-60"
              onPress={() => void shareListing()}
              accessibilityRole="button"
            >
              <IconShare size={21} color={foregroundColor} strokeWidth={2} />
              <Text className="text-base text-foreground">
                Share this listing
              </Text>
            </Pressable>
            {isListingOwner &&
              (listing.status === "active" || listing.status === "sold") && (
                <Pressable
                  className="h-14 flex-row items-center gap-4 px-5 active:opacity-60"
                  onPress={() =>
                    confirmOwnedListingAction(
                      listing.status === "sold" ? "active" : "sold",
                    )
                  }
                  accessibilityRole="button"
                >
                  <IconCircleCheck
                    size={21}
                    color={foregroundColor}
                    strokeWidth={2}
                  />
                  <Text className="text-base text-foreground">
                    {listing.status === "sold"
                      ? "Unmark as sold"
                      : "Mark as sold"}
                  </Text>
                </Pressable>
              )}
            {isListingOwner && (
              <>
                <View className="h-px bg-border" />
                <Pressable
                  className="h-14 flex-row items-center gap-4 px-5 active:opacity-60"
                  onPress={() => confirmOwnedListingAction("deleted")}
                  accessibilityRole="button"
                >
                  <IconTrash size={21} color={dangerColor} strokeWidth={2} />
                  <Text className="text-base text-danger">Delete</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function ListingDetailSkeleton({
  isDark,
  topInset,
}: {
  isDark: boolean;
  topInset: number;
}) {
  return (
    <View className="flex-1 bg-background">
      <StatusBar style={isDark ? "light" : "dark"} />
      <ScrollView showsVerticalScrollIndicator={false}>
        <View className="h-[300px] rounded-b-[28px] bg-primary-soft" />

        <View className="px-5 pb-8 pt-5">
          <View className="flex-row items-center justify-between">
            <View className="h-8 w-[58%] rounded-xl bg-border" />
            <View className="h-8 w-24 rounded-xl bg-border" />
          </View>

          <View className="mt-7">
            <View className="h-6 w-32 rounded-lg bg-border" />
            <View className="mt-4 h-4 w-full rounded-full bg-border" />
            <View className="mt-2 h-4 w-[94%] rounded-full bg-border" />
            <View className="mt-2 h-4 w-[72%] rounded-full bg-border" />
          </View>

          <View className="mt-8">
            <View className="mb-3 h-6 w-28 rounded-lg bg-border" />
            <View className="mb-5 flex-row items-center">
              <View className="mr-2 h-5 w-5 rounded-full bg-border" />
              <View className="h-4 w-[68%] rounded-full bg-border" />
            </View>
            <View className="h-[280px] overflow-hidden rounded-[28px] bg-primary-soft p-4">
              <View className="h-12 rounded-full bg-border" />
              <View className="ml-auto mt-4 h-11 w-11 rounded-full bg-border" />
            </View>
          </View>

          <View className="mt-8 flex-row items-center justify-between">
            <View className="h-6 w-24 rounded-lg bg-border" />
            <View className="flex-row gap-3">
              <View className="h-12 w-16 rounded-full bg-primary-soft" />
              <View className="h-12 w-16 rounded-full bg-primary-soft" />
            </View>
          </View>
        </View>
      </ScrollView>

      <View
        className="absolute left-4 right-4 flex-row items-center justify-between"
        style={{ top: topInset + 8 }}
      >
        <View className="h-10 w-10 rounded-full bg-border" />
        <View className="flex-row gap-2">
          <View className="h-10 w-10 rounded-full bg-border" />
          <View className="h-10 w-10 rounded-full bg-border" />
        </View>
      </View>
    </View>
  );
}
