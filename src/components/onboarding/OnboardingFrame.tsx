import IconArrowLeft from "@tabler/icons-react-native/IconArrowLeft";
import { StatusBar } from "expo-status-bar";
import { cssInterop, useColorScheme } from "nativewind";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

cssInterop(IconArrowLeft, {
  className: { target: "style", nativeStyleToProp: { color: true } },
});

type OnboardingFrameProps = {
  children: ReactNode;
  step: 1 | 2 | 3;
  footerContent?: ReactNode;
  onBack?: () => void;
  onContinue: () => void;
  continueDisabled?: boolean;
  continueLabel?: string;
};

export function OnboardingFrame({
  children,
  step,
  footerContent,
  onBack,
  onContinue,
  continueDisabled = false,
  continueLabel = "Continue",
}: OnboardingFrameProps) {
  const { colorScheme } = useColorScheme();

  return (
    <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-background">
      <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
      <View className="flex-1 px-6">
        <View className="mb-4 mt-5 w-full flex-row items-center gap-3">
          {onBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              className="h-12 w-12 items-center justify-center rounded-full bg-surface active:opacity-80"
              onPress={onBack}
            >
              <IconArrowLeft
                size={24}
                className="text-foreground"
                strokeWidth={1.8}
              />
            </Pressable>
          ) : null}
          <View
            accessible
            accessibilityLabel={"Onboarding progress, step " + step + " of 3"}
            className="flex-1 flex-row gap-2"
          >
            {[1, 2, 3].map((progressStep) => (
              <View
                key={progressStep}
                className={
                  progressStep <= step
                    ? "h-1.5 flex-1 rounded-full bg-primary"
                    : "h-1.5 flex-1 rounded-full bg-border"
                }
              />
            ))}
          </View>
        </View>

        <View className="flex-1">{children}</View>

        <View className="pb-2 pt-4">
          {footerContent ? <View className="pb-4">{footerContent}</View> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: continueDisabled }}
            disabled={continueDisabled}
            onPress={onContinue}
            className={[
              "min-h-[53px] items-center justify-center rounded-full bg-primary",
              continueDisabled ? "opacity-50" : "active:opacity-80",
            ].join(" ")}
          >
            <Text className="text-[17px] font-semibold tracking-[0.1px] text-background">
              {continueLabel}
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
