import { OnboardingFrame } from "@/components/onboarding/OnboardingFrame";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useColorScheme } from "nativewind";
import { Pressable, Text, View, useWindowDimensions } from "react-native";

export default function WelcomeScreen() {
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const { height, width } = useWindowDimensions();
  const isDark = colorScheme === "dark";
  const imageHeight = Math.min(height * 0.44, 400);
  const imageWidth = Math.min(imageHeight * (1920 / 1440), width + 48);

  return (
    <OnboardingFrame
      step={1}
      onContinue={() => router.push("/(onboarding)/seller-choice")}
      footerContent={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Already have an account? Sign in"
          className="items-center"
          onPress={() => router.push("/(auth)")}
        >
          <Text className="text-sm text-muted">
            Already have an account?{" "}
            <Text className="font-semibold text-foreground">Sign in</Text>
          </Text>
        </Pressable>
      }
    >
      <View className="flex-1 items-center pb-2 pt-10">
        <View className="items-center">
          <Text className="text-center text-[31px] font-bold leading-[37px] tracking-[-0.8px] text-foreground">
            Find it nearby.Sell it locally.
          </Text>
        </View>
        <View className="mx-4 items-center justify-center">
          <Image
            source={
              isDark
                ? require("../../../assets/images/phone-mockup-dark.png")
                : require("../../../assets/images/phone-mockup-light.png")
            }
            contentFit="contain"
            style={{ width: imageWidth, height: imageHeight }}
            accessibilityLabel="Preview of browsing local marketplace listings in Flick Mart"
          />
        </View>
        <View className="mt-4 items-center">
          <Text className="max-w-[330px] text-center text-lg leading-[22px] text-muted">
            Discover listings, save the ones you like, or post your own. Contact
            sellers directly by call or WhatsApp.
          </Text>
        </View>
      </View>
    </OnboardingFrame>
  );
}
