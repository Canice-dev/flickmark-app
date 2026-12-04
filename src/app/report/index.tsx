import IconChevronLeft from "@tabler/icons-react-native/IconChevronLeft";
import IconFlag from "@tabler/icons-react-native/IconFlag";
import IconFlagFilled from "@tabler/icons-react-native/IconFlagFilled";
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

          {reasons.map((reason) => {
            const selected = selectedReason === reason;
            const ReasonIcon = selected ? IconFlagFilled : IconFlag;
            return (
              <Pressable
                key={reason}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setSelectedReason(reason)}
                className={[
                  "mb-3 min-h-[80px] flex-row items-center gap-4 rounded-3xl border-2 bg-surface px-4 py-4",
                  selected
                    ? "border-foreground"
                    : "border-border dark:border-muted/40",
                ].join(" ")}
              >
                <View className="h-12 w-12 items-center justify-center rounded-full bg-primary-soft">
                  <ReasonIcon size={23} color={foreground} strokeWidth={1.8} />
                </View>

                <View className="min-w-0 flex-1">
                  <Text className="text-[17px] font-semibold text-foreground">
                    {reason}
                  </Text>
                </View>

                <View
                  className={[
                    "h-6 w-6 items-center justify-center rounded-full border-2",
                    selected ? "border-foreground" : "border-muted",
                  ].join(" ")}
                >
                  {selected ? (
                    <View className="h-2.5 w-2.5 rounded-full bg-foreground" />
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
