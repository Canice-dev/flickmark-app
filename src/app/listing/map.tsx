import { ListingMap } from "@/components/ListingMap";
import { FontAwesome5, Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useColorScheme } from "nativewind";
import { useState } from "react";
import { Alert, Linking, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function ListingMapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";
  const [openingMap, setOpeningMap] = useState(false);
  const {
    latitude = "0",
    longitude = "0",
    title = "Location",
    address = "",
  } = useLocalSearchParams<{
    latitude: string;
    longitude: string;
    title: string;
    address: string;
  }>();

  const destination =
    Number(latitude) !== 0 || Number(longitude) !== 0
      ? `${latitude},${longitude}`
      : address || title;
  const encodedDestination = encodeURIComponent(destination);

  const openMap = async (url: string) => {
    if (openingMap) return;
    setOpeningMap(true);
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert("Unable to open maps", "Please try again in a moment.");
    } finally {
      setOpeningMap(false);
    }
  };

  return (
    <View className="flex-1 bg-background">
      <StatusBar style={isDark ? "light" : "dark"} />
      <ListingMap latitude={latitude} longitude={longitude} interactive />

      <View
        className="absolute left-4 right-4 flex-row items-center justify-center gap-3"
        style={{ top: insets.top + 12 }}
      >
        <Pressable
          onPress={() => router.back()}
          className="h-12 w-12 items-center justify-center rounded-full bg-surface/70 shadow-lg"
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons
            name="chevron-back"
            size={25}
            color={isDark ? "#EEEEF0" : "#161616"}
          />
        </Pressable>
        <View className="min-w-0 flex-1 items-center rounded-full bg-surface/70 px-4 py-3.5 shadow-lg">
          <Text
            numberOfLines={1}
            className="ml-3 flex-1 text-lg text-foreground"
          >
            {address || title}
          </Text>
        </View>
      </View>

      <View
        className="absolute right-4 items-end gap-3"
        style={{ bottom: insets.bottom + 24 }}
      >
        <Pressable
          onPress={() =>
            void openMap(
              `https://www.google.com/maps/dir/?api=1&destination=${encodedDestination}`,
            )
          }
          className="flex-row items-center rounded-full bg-[#087F8C] px-5 py-3.5 shadow-lg"
          accessibilityRole="button"
          accessibilityLabel="Get directions"
        >
          <FontAwesome5 name="directions" size={19} color="white" />
          <Text className="ml-2 text-base font-bold text-white">
            Directions
          </Text>
        </Pressable>

        <Pressable
          onPress={() =>
            void openMap(
              `https://www.google.com/maps/search/?api=1&query=${encodedDestination}`,
            )
          }
          className="flex-row items-center rounded-full bg-surface px-5 py-3.5 shadow-lg"
          accessibilityRole="button"
          accessibilityLabel="Open in Google Maps"
        >
          <Ionicons
            name="map-outline"
            size={19}
            color={isDark ? "#EEEEF0" : "#161616"}
          />
          <Text className="ml-2 text-base font-bold text-foreground">
            Open in Google Maps
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
