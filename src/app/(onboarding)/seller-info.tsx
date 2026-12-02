import { OnboardingFrame } from "@/components/onboarding/OnboardingFrame";
import { useRouter } from "expo-router";
import { Text, View } from "react-native";

export default function SellerInfoScreen() {
  const router = useRouter();

  return (
    <OnboardingFrame
      step={3}
      onBack={() => router.back()}
      continueLabel="Get started"
      onContinue={() => router.replace("/(auth)")}
    >
      <View className="flex-1 items-center justify-center">
        <Text className="text-2xl font-bold text-foreground">Seller Info</Text>
      </View>
    </OnboardingFrame>
  );
}
