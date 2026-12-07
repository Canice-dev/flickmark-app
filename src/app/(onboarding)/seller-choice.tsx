import { OnboardingFrame } from "@/components/onboarding/OnboardingFrame";
import {
  clearPendingSellerChoice,
  savePendingSellerChoice,
} from "@/lib/pendingSellerChoice";
import { useUserStore } from "@/store/userStore";
import { useAuth } from "@clerk/expo";
import * as Sentry from "@sentry/react-native";
import IconSearch from "@tabler/icons-react-native/IconSearch";
import IconSearchFilled from "@tabler/icons-react-native/IconSearchFilled";
import IconTag from "@tabler/icons-react-native/IconTag";
import IconTagFilled from "@tabler/icons-react-native/IconTagFilled";
import { useRouter } from "expo-router";
import { cssInterop } from "nativewind";
import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";

const tablerIconColorInterop = {
  className: { target: "style", nativeStyleToProp: { color: true } },
} as const;

cssInterop(IconSearch, tablerIconColorInterop);
cssInterop(IconSearchFilled, tablerIconColorInterop);
cssInterop(IconTag, tablerIconColorInterop);
cssInterop(IconTagFilled, tablerIconColorInterop);

type SellerChoice = "seller" | "buyer";

const choices: {
  id: SellerChoice;
  title: string;
  Icon: typeof IconTag;
  FilledIcon: typeof IconTagFilled;
}[] = [
  {
    id: "seller",
    title: "Yes, I want to sell",
    Icon: IconTag,
    FilledIcon: IconTagFilled,
  },
  {
    id: "buyer",
    title: "No, just browsing",
    Icon: IconSearch,
    FilledIcon: IconSearchFilled,
  },
];

export default function SellerChoiceScreen() {
  const router = useRouter();
  const { getToken, isSignedIn } = useAuth();
  const [selectedChoice, setSelectedChoice] = useState<SellerChoice | null>(
    null,
  );
  const [isSavingChoice, setIsSavingChoice] = useState(false);
  const setIsSeller = useUserStore((state) => state.setIsSeller);

  const handleContinue = async () => {
    if (!selectedChoice || isSavingChoice) return;
    const isSeller = selectedChoice === "seller";
    setIsSavingChoice(true);

    try {
      await savePendingSellerChoice(isSeller);

      if (isSignedIn) {
        const token = await getToken();
        if (!token) throw new Error("Unable to authenticate user profile sync");

        const response = await fetch("/api/users/sync", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ onboardingIsSeller: isSeller }),
        });

        if (!response.ok) throw new Error("Unable to save seller choice");
        await clearPendingSellerChoice();
      }

      setIsSeller(isSeller);
      router.push("/(onboarding)/seller-info");
    } catch (error) {
      Sentry.captureException(error, {
        tags: {
          feature: "onboarding",
          action: "save_seller_choice",
        },
      });
      Alert.alert(
        "Couldn't save your choice",
        "Please try again before continuing.",
      );
    } finally {
      setIsSavingChoice(false);
    }
  };

  return (
    <OnboardingFrame
      step={2}
      onBack={() => router.back()}
      continueDisabled={!selectedChoice || isSavingChoice}
      onContinue={handleContinue}
    >
      <View className="flex-1 pb-4 pt-10">
        <View>
          <Text className="text-[31px] font-bold leading-[37px] tracking-[-0.8px] text-foreground">
            Would you like to sell on Shopdeck?
          </Text>
          <Text className="mt-3 text-[16px] leading-6 text-muted">
            You can browse now and start selling whenever you’re ready.
          </Text>
        </View>

        <View className="mt-8 gap-3">
          {choices.map(({ id, title, Icon, FilledIcon }) => {
            const selected = selectedChoice === id;
            const ChoiceIcon = selected ? FilledIcon : Icon;

            return (
              <Pressable
                key={id}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setSelectedChoice(id)}
                className={[
                  "min-h-[80px] flex-row items-center gap-4 rounded-3xl border-2 bg-surface px-4 py-4",
                  selected
                    ? "border-foreground"
                    : "border-border dark:border-muted/40",
                ].join(" ")}
              >
                <View className="h-12 w-12 items-center justify-center rounded-full bg-primary-soft">
                  <ChoiceIcon
                    size={23}
                    className="text-foreground"
                    strokeWidth={1.8}
                  />
                </View>

                <View className="min-w-0 flex-1">
                  <Text className="text-[17px] font-semibold text-foreground">
                    {title}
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
        </View>
      </View>
    </OnboardingFrame>
  );
}
