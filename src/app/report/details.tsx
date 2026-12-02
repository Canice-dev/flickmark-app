import { useAuth } from "@clerk/expo";
import IconChevronLeft from "@tabler/icons-react-native/IconChevronLeft";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useColorScheme } from "nativewind";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const MAX_DETAIL_LENGTH = 1_000;

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function ReportDetailsScreen() {
  const params = useLocalSearchParams<{
    listingId?: string | string[];
    reason?: string | string[];
  }>();
  const listingId = getParam(params.listingId);
  const reason = getParam(params.reason);
  const router = useRouter();
  const { getToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const [detail, setDetail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const foreground = colorScheme === "dark" ? "#EEEEF0" : "#222222";
  const normalizedReason = reason?.toLowerCase() ?? "";
  const isScamReport = normalizedReason.includes("scam");
  const isOtherReport = normalizedReason.includes("something else");
  const requiresDetail = isScamReport || isOtherReport;
  const prompt = normalizedReason.includes("inaccurate")
    ? {
        title: "Describe what’s inaccurate",
        example:
          "Ex. The listing says the item is in excellent condition, but...",
      }
    : normalizedReason.includes("not a real item")
      ? {
          title: "Describe why it’s not a real item",
          example: "Ex. The photos show an item that doesn’t actually exist...",
        }
      : isScamReport
        ? {
            title: "Describe how it’s a scam",
            example: "Ex. It’s a scam because the description says...",
          }
        : normalizedReason.includes("offensive")
          ? {
              title: "Describe what’s offensive",
              example: "Ex. The listing includes language that...",
            }
          : {
              title: "Tell us more",
              example: "Ex. This listing should be reviewed because...",
            };
  const canContinue = Boolean(
    listingId && reason && (!requiresDetail || detail.trim().length >= 10),
  );

  const handleSubmit = async () => {
    if (!canContinue || !listingId || !reason || isSubmitting) return;

    setIsSubmitting(true);
    setError("");
    try {
      const token = await getToken();
      if (!token)
        throw new Error("Please sign in again to submit this report.");

      const response = await fetch("/api/reports", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          listingId,
          reason,
          detail: detail.trim() || null,
        }),
      });

      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(
          result.error || "We couldn’t submit your report. Try again.",
        );
      }

      router.replace({ pathname: "/report/success", params: { listingId } });
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "We couldn’t submit your report. Try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
      <View className="flex-1">
        <ScrollView
          className="flex-1"
          keyboardShouldPersistTaps="handled"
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
            {prompt.title}
          </Text>
          <Text className="mb-8 mt-4 text-[18px] leading-7 text-muted">
            Please provide specific details.
          </Text>

          <Text className="text-base leading-6 text-muted">
            "{prompt.example}"
          </Text>
          <TextInput
            accessibilityLabel="Report details"
            value={detail}
            onChangeText={(value) => {
              setDetail(value);
              if (error) setError("");
            }}
            multiline
            maxLength={MAX_DETAIL_LENGTH}
            textAlignVertical="top"
            placeholder="Add details here..."
            placeholderTextColor={
              colorScheme === "dark" ? "#99999E" : "#808084"
            }
            className="mt-2 h-28 rounded-2xl border border-border bg-surface px-4 py-4 text-base text-foreground shadow-sm shadow-black/5"
          />
          <Text className="mt-5 text-base text-foreground">
            {detail.length} characters
          </Text>
          {requiresDetail &&
          detail.trim().length > 0 &&
          detail.trim().length < 10 ? (
            <Text className="mt-2 text-sm text-danger">
              Please add at least 10 characters.
            </Text>
          ) : null}
          {error ? (
            <Text
              accessibilityRole="alert"
              className="mt-4 text-sm text-danger"
            >
              {error}
            </Text>
          ) : null}
        </ScrollView>

        <View className="border-t border-border px-6 pb-4 pt-4">
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !canContinue || isSubmitting }}
            disabled={!canContinue || isSubmitting}
            onPress={() => void handleSubmit()}
            className={`min-h-14 flex-row items-center justify-center rounded-2xl ${
              canContinue ? "bg-foreground" : "bg-border"
            }`}
          >
            {isSubmitting ? (
              <ActivityIndicator
                color={colorScheme === "dark" ? "#111111" : "#FFFFFF"}
              />
            ) : (
              <Text
                className={`text-lg font-semibold ${
                  canContinue ? "text-background" : "text-muted"
                }`}
              >
                Next
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
