import IconChevronLeft from "@tabler/icons-react-native/IconChevronLeft";
import IconCheckFilled from "@tabler/icons-react-native/IconCheckFilled";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useColorScheme } from "nativewind";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const reasons = [
  "It’s inaccurate or incorrect",
  "It’s not a real item",
  "It’s a scam",
  "It’s offensive",
  "It’s something else",
] as const;

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function ReportReasonScreen() {
  const { listingId: rawListingId } = useLocalSearchParams<{
    listingId?: string | string[];
  }>();
  const listingId = getParam(rawListingId);
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const [selectedReason, setSelectedReason] = useState<string | null>(null);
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

          <Text
            numberOfLines={2}
            className="text-[32px] font-bold leading-[38px] tracking-tight text-foreground"
          >
            Why are you reporting this listing?
          </Text>
          <Text className="mb-6 mt-4 text-[18px] leading-7 text-muted">
            This won’t be shared with the seller.
          </Text>

          {reasons.map((reason, index) => {
            const selected = selectedReason === reason;
            return (
              <Pressable
                key={reason}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => setSelectedReason(reason)}
                className={`min-h-20 flex-row items-center justify-between py-4 ${
                  index < reasons.length - 1 ? "border-b border-border" : ""
                }`}
              >
                <Text className="mr-4 flex-1 text-[18px] leading-7 text-foreground">
                  {reason}
                </Text>
                <View
                  className={`h-8 w-8 items-center justify-center rounded-full border-2 ${
                    selected
                      ? "border-foreground bg-foreground"
                      : "border-border"
                  }`}
                >
                  {selected ? (
                    <IconCheckFilled size={18} color={colorScheme === "dark" ? "#111111" : "#FFFFFF"} />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        <View className="border-t border-border px-6 pb-4 pt-4">
          <Pressable
            accessibilityRole="button"
            disabled={!selectedReason || !listingId}
            onPress={() => {
              if (!selectedReason || !listingId) return;
              router.push({
                pathname: "/report/details",
                params: { listingId, reason: selectedReason },
              });
            }}
            className={`min-h-14 items-center justify-center rounded-2xl ${
              selectedReason && listingId ? "bg-foreground" : "bg-border"
            }`}
          >
            <Text
              className={`text-lg font-semibold ${
                selectedReason && listingId ? "text-background" : "text-muted"
              }`}
            >
              Next
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
