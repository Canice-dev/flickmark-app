import { OnboardingFrame } from "@/components/onboarding/OnboardingFrame";
import { useUserStore } from "@/store/userStore";
import IconCheck from "@tabler/icons-react-native/IconCheck";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { cssInterop, useColorScheme } from "nativewind";
import { Text, View, useWindowDimensions } from "react-native";

cssInterop(IconCheck, {
  className: { target: "style", nativeStyleToProp: { color: true } },
});

export default function SellerInfoScreen() {
  const router = useRouter();
  const isSeller = useUserStore((state) => state.isSeller);
  const { colorScheme } = useColorScheme();
  const { height, width } = useWindowDimensions();
  const isDark = colorScheme === "dark";
  const imageHeight = Math.min(height * 0.44, 400);
  const imageWidth = Math.min(imageHeight * (1024 / 1365), width - 80);

  return (
    <OnboardingFrame
      step={3}
      onBack={() => router.back()}
      continueLabel="Get started"
      onContinue={() => router.replace("/(auth)")}
    >
      {isSeller ? (
        <View className="flex-1 items-center pb-3 pt-8">
          <Text className="max-w-[340px] text-center text-[31px] font-bold leading-[37px] tracking-[-0.8px] text-foreground">
            We want you to{"\n"} use Flick Mart for free
          </Text>

          <View className="w-full flex-1 items-center justify-center">
            <Image
              source={
                isDark
                  ? require("../../../assets/images/phone-mockup-dark.png")
                  : require("../../../assets/images/phone-mockup-light.png")
              }
              contentFit="contain"
              style={{ width: imageWidth, height: imageHeight }}
              accessibilityLabel="Preview of a Flick Mart nutrition listing"
            />
          </View>

          <View className="flex-row items-center gap-2 pt-2">
            <IconCheck
              size={28}
              className="text-foreground"
              strokeWidth={2.4}
            />
            <Text className="text-[20px] font-semibold text-foreground">
              No Payment Needed
            </Text>
          </View>
        </View>
      ) : (
        <View className="flex-1 items-center justify-center px-3 pb-4">
          <View className="mb-6 h-24 w-24 items-center justify-center rounded-full bg-primary-soft">
            <IconCheck
              size={58}
              className="text-foreground"
              strokeWidth={2.3}
            />
          </View>
          <Text className="text-center text-[31px] font-bold leading-[37px] tracking-[-0.8px] text-foreground">
            You’re all set!
          </Text>
          <Text className="mt-3 max-w-[320px] text-center text-[16px] leading-6 text-muted">
            Browse listings and contact sellers directly. You can start selling
            whenever you’re ready.
          </Text>
        </View>
      )}
    </OnboardingFrame>
  );
}
