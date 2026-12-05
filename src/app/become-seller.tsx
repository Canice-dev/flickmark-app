import { useUserStore } from "@/store/userStore";
import { useAuth } from "@clerk/expo";
import IconArrowLeft from "@tabler/icons-react-native/IconArrowLeft";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useColorScheme } from "nativewind";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const sellerMockups = [
  {
    source: require("../../assets/mockups/shot 1.png"),
    darkSource: require("../../assets/mockups/dark/shot 1.png"),
    scale: 1.3,
  },
  {
    source: require("../../assets/mockups/shot 2.png"),
    darkSource: require("../../assets/mockups/dark/shot 2.png"),
    scale: 1,
  },
  {
    source: require("../../assets/mockups/shot 3.png"),
    darkSource: require("../../assets/mockups/dark/shot 3.png"),
    scale: 1,
  },
  {
    source: require("../../assets/mockups/shot 4.png"),
    darkSource: require("../../assets/mockups/dark/shot 4.png"),
    scale: 1.3,
  },
  {
    source: require("../../assets/mockups/shot 5.png"),
    darkSource: require("../../assets/mockups/dark/shot 5.png"),
    scale: 1,
  },
  {
    source: require("../../assets/mockups/shot 6.png"),
    darkSource: require("../../assets/mockups/dark/shot 6.png"),
    scale: 1.3,
  },
  {
    source: require("../../assets/mockups/shot 7.png"),
    darkSource: require("../../assets/mockups/dark/shot 7.png"),
    scale: 1.45,
  },
];

export default function BecomeSellerScreen() {
  const router = useRouter();
  const { getToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const setIsSeller = useUserStore((state) => state.setIsSeller);
  const { width } = useWindowDimensions();
  const [activeMockup, setActiveMockup] = useState(0);
  const [isActivating, setIsActivating] = useState(false);
  const mockupOpacity = useRef(new Animated.Value(1)).current;
  const mockupScale = useRef(
    new Animated.Value(sellerMockups[0].scale),
  ).current;
  const isDark = colorScheme === "dark";
  const mockupWidth = width - 48;
  const currentMockup = sellerMockups[activeMockup];
  const mockupHeight = mockupWidth * 0.75 * 1.45;

  useEffect(() => {
    const interval = setInterval(() => {
      Animated.timing(mockupOpacity, {
        toValue: 0,
        duration: 300,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          setActiveMockup((current) => (current + 1) % sellerMockups.length);
        }
      });
    }, 3000);

    return () => {
      clearInterval(interval);
      mockupOpacity.stopAnimation();
      mockupScale.stopAnimation();
    };
  }, [mockupOpacity, mockupScale]);

  useEffect(() => {
    mockupOpacity.setValue(0);
    mockupScale.setValue(currentMockup.scale * 0.95);
    Animated.parallel([
      Animated.timing(mockupOpacity, {
        toValue: 1,
        duration: 700,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(mockupScale, {
        toValue: currentMockup.scale,
        duration: 700,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
    ]).start();
  }, [activeMockup, currentMockup.scale, mockupOpacity, mockupScale]);

  const becomeSeller = async () => {
    if (isActivating) return;
    setIsActivating(true);

    try {
      const token = await getToken();
      if (!token)
        throw new Error("Your session has expired. Please sign in again.");

      const response = await fetch("/api/users/sync", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ onboardingIsSeller: true }),
      });

      if (!response.ok) {
        throw new Error("We couldn't update your account. Please try again.");
      }

      setIsSeller(true);
      router.replace("/(tabs)/create");
    } catch (error) {
      Alert.alert(
        "Couldn't enable seller tools",
        error instanceof Error
          ? error.message
          : "Please check your connection and try again.",
      );
    } finally {
      setIsActivating(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <View className="flex-1">
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-6 pb-6"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            className="mb-7 mt-3 h-12 w-12 items-center justify-center rounded-full bg-surface active:opacity-70"
            onPress={() => router.back()}
          >
            <IconArrowLeft
              size={24}
              color={isDark ? "#EEEEF0" : "#222222"}
              strokeWidth={1.8}
            />
          </Pressable>

          <Text className="text-center text-[30px] font-bold leading-[36px] tracking-tight text-foreground">
            Ready to start selling?
          </Text>
          <Text className="mx-auto mt-3 max-w-[340px] text-center text-base leading-6 text-muted">
            Create a listing, add photos, and help local buyers find what you
            have to offer.
          </Text>

          <View className="mt-5 items-center">
            <View
              className="items-center justify-center overflow-hidden"
              style={{ width: mockupWidth, height: mockupHeight }}
            >
              <Animated.View
                style={{
                  width: mockupWidth,
                  height: mockupWidth * 0.75,
                  opacity: mockupOpacity,
                  transform: [{ scale: mockupScale }],
                }}
              >
                <Image
                  source={isDark ? currentMockup.darkSource : currentMockup.source}
                  contentFit="contain"
                  style={{
                    width: mockupWidth,
                    height: mockupWidth * 0.75,
                    alignSelf: "center",
                  }}
                  accessibilityLabel={`Seller app preview ${activeMockup + 1} of ${sellerMockups.length}`}
                />
              </Animated.View>
            </View>
            <View
              className="mt-2 flex-row items-center gap-2"
              accessibilityLabel={`Preview ${activeMockup + 1} of ${sellerMockups.length}`}
            >
              {sellerMockups.map((_, index) => (
                <View
                  key={index}
                  className={`h-2 rounded-full ${
                    activeMockup === index ? "w-5 bg-primary" : "w-2 bg-border"
                  }`}
                />
              ))}
            </View>
          </View>
        </ScrollView>

        <View className="px-6 pb-3 pt-4">
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: isActivating }}
            disabled={isActivating}
            onPress={() => void becomeSeller()}
            className={`min-h-[54px] flex-row items-center justify-center rounded-full bg-primary ${
              isActivating ? "opacity-70" : "active:opacity-80"
            }`}
          >
            {isActivating ? (
              <ActivityIndicator color={isDark ? "#121212" : "#FFFFFF"} />
            ) : (
              <Text className="text-[17px] font-semibold text-background">
                Become a seller
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
