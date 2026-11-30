import { ListingMap } from "@/components/ListingMap";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ListingMapScreen() {
  const router = useRouter();
  const { latitude = "0", longitude = "0", title = "Location", address = "" } =
    useLocalSearchParams<{
      latitude: string;
      longitude: string;
      title: string;
      address: string;
    }>();

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top", "left", "right"]}>
      <View className="px-5 pb-5 pt-2">
        <View className="flex-row items-center">
          <Pressable
            onPress={() => router.back()}
            className="mr-4 h-11 w-11 items-center justify-center rounded-full bg-[#F2F4F3]"
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={22} color="#202A27" />
          </Pressable>
          <View className="flex-1">
            <Text numberOfLines={1} className="text-lg font-bold text-[#202A27]">
              {title}
            </Text>
            <Text numberOfLines={1} className="mt-1 text-sm text-[#7E8985]">
              {address}
            </Text>
          </View>
        </View>
      </View>
      <View className="flex-1 px-4 pb-4">
        <ListingMap
          latitude={latitude}
          longitude={longitude}
          interactive
        />
      </View>
    </SafeAreaView>
  );
}
