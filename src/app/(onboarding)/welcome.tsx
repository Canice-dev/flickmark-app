import { OnboardingFrame } from "@/components/onboarding/OnboardingFrame";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useColorScheme } from "nativewind";
import { Text, View, useWindowDimensions } from "react-native";

export default function WelcomeScreen() {
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const { height, width } = useWindowDimensions();
  const isDark = colorScheme === "dark";
  const imageHeight = Math.min(height * 0.44, 400);
  const imageWidth = Math.min(imageHeight * (1024 / 1365), width - 80);

  return (
    <OnboardingFrame
      step={1}
      onContinue={() => router.push("/(onboarding)/seller-choice")}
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
