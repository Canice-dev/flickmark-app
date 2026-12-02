import IconChevronLeft from "@tabler/icons-react-native/IconChevronLeft";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useColorScheme } from "nativewind";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ReportSuccessScreen() {
  const router = useRouter();
  const { listingId: rawListingId } = useLocalSearchParams<{
    listingId?: string | string[];
  }>();
  const listingId = Array.isArray(rawListingId)
    ? rawListingId[0]
    : rawListingId;
  const { colorScheme } = useColorScheme();
  const foreground = colorScheme === "dark" ? "#EEEEF0" : "#222222";

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
      <View className="flex-1">
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-6 pb-8"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            className="mb-8 mt-4 items-center justify-center self-start"
            onPress={() => router.back()}
          >
            <IconChevronLeft size={30} color={foreground} />
          </Pressable>

          <Text className="text-[36px] font-bold leading-[43px] tracking-tight text-foreground">
            We got your report
          </Text>
          <Text className="mt-5 text-[18px] leading-7 text-muted">
            Thanks for taking the time to let us know what’s going on. Reports
            like yours help keep the FlickMart community safe and secure.
          </Text>
        </ScrollView>

        <View className="border-t border-border px-6 pb-4 pt-4">
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              if (!listingId) {
                router.back();
                return;
              }
              router.replace({
                pathname: "/listing/[id]",
                params: { id: listingId },
              });
            }}
            className="min-h-14 items-center justify-center rounded-2xl bg-foreground"
          >
            <Text className="text-lg font-semibold text-background">OK</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
