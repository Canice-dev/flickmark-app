import useSocialAuth from "@/hooks/useSocialAuth";
import { OAUTH } from "@/utils/constants";
import { useAuth } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { Asset } from "expo-asset";
import { Redirect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as WebBrowser from "expo-web-browser";
import { useColorScheme, useUnstableNativeVariable } from "nativewind";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SvgUri } from "react-native-svg";

const googleLogo = Asset.fromModule(
  require("../../../assets/images/google-g.svg"),
).uri;
const LEGAL_URL = "https://shopdeck-app.pages.dev";
const PRIVACY_URL = `${LEGAL_URL}/privacy`;
const TERMS_URL = `${LEGAL_URL}/terms`;

function toHexColor(channels: unknown, fallback: string) {
  if (typeof channels !== "string") return fallback;
  const values = channels
    .match(/-?\d+(?:\.\d+)?/g)
    ?.slice(0, 3)
    .map(Number);
  if (
    !values ||
    values.length !== 3 ||
    values.some((value) => !Number.isFinite(value))
  ) {
    return fallback;
  }

  return `#${values
    .map((value) =>
      Math.round(Math.max(0, Math.min(255, value)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

export default function AuthIndexScreen() {
  const { isLoaded, isSignedIn } = useAuth();
  const { handleSocialAuth, loadingStrategy } = useSocialAuth();
  const { colorScheme } = useColorScheme();
  const foregroundColor = toHexColor(
    useUnstableNativeVariable("--color-foreground"),
    colorScheme === "dark" ? "#eeeeef" : "#161616",
  );
  const onPrimaryColor = toHexColor(
    useUnstableNativeVariable("--color-on-primary"),
    "#ffffff",
  );
  const { height } = useWindowDimensions();
  const isDark = colorScheme === "dark";

  if (!isLoaded) return null;
  if (isSignedIn) return <Redirect href="/(tabs)" />;

  const isGoogleLoading = loadingStrategy === OAUTH.GOOGLE_OAUTH;
  const isAppleLoading = loadingStrategy === OAUTH.APPLE_OAUTH;
  const isLoading = loadingStrategy !== null;
  const openLegalPage = (url: string) => {
    void WebBrowser.openBrowserAsync(url).catch(() => {
      Alert.alert("Unable to open page", "Please try again in a moment.");
    });
  };

  return (
    <View className="flex-1 bg-background">
      <StatusBar style={isDark ? "light" : "dark"} />
      <SafeAreaView className="flex-1" edges={["top", "bottom"]}>
        <View className="flex-[1.2] items-center justify-center overflow-hidden">
          <Image
            source={
              isDark
                ? require("../../../assets/images/phone-mockup-dark.png")
                : require("../../../assets/images/phone-mockup-light.png")
            }
            className="w-[130%]"
            style={{ height: Math.min(height * 0.59, 560) }}
            resizeMode="contain"
            accessibilityLabel={`Shopdeck marketplace preview in ${isDark ? "dark" : "light"} mode`}
          />
        </View>

        <View className="px-6 pb-3 pt-1">
          <View
            className="mb-7 items-center"
            style={{ transform: [{ translateY: -30 }] }}
          >
            <Text className="text-center text-[32px] font-semibold leading-[38px] tracking-[-1.1px] text-foreground">
              Find Your Next Favorite
            </Text>
            <Text className="mt-3 max-w-[330px] text-center text-[15px] leading-[23px] text-muted">
              Discover great finds from sellers near you and make every day a
              little more yours.
            </Text>
          </View>

          <View className="gap-3.5">
            {Platform.OS === "ios" && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Continue with Apple"
                className={`min-h-[53px] flex-row items-center justify-center gap-3 rounded-full ${
                  isDark ? "bg-surface" : "bg-primary"
                }`}
                disabled={isLoading}
                onPress={() => handleSocialAuth("oauth_apple")}
              >
                {isAppleLoading ? (
                  <ActivityIndicator
                    color={isDark ? foregroundColor : onPrimaryColor}
                  />
                ) : (
                  <>
                    <Ionicons
                      name="logo-apple"
                      size={21}
                      color={isDark ? foregroundColor : onPrimaryColor}
                    />
                    <Text
                      className={`text-base font-semibold ${isDark ? "text-foreground" : "text-on-primary"}`}
                    >
                      Continue with Apple
                    </Text>
                  </>
                )}
              </Pressable>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Continue with Google"
              className={`min-h-[53px] flex-row items-center justify-center gap-3 rounded-full border ${"border-border bg-background"}`}
              disabled={isLoading}
              onPress={() => handleSocialAuth("oauth_google")}
            >
              {isGoogleLoading ? (
                <ActivityIndicator color={foregroundColor} />
              ) : (
                <>
                  <SvgUri uri={googleLogo} width={20} height={20} />
                  <Text className="text-base font-semibold text-foreground">
                    Continue with Google
                  </Text>
                </>
              )}
            </Pressable>
          </View>

          <Text className="mt-4 text-center text-xs leading-5 text-muted">
            By continuing, you agree to our{" "}
            <Text
              accessibilityRole="link"
              className="font-bold text-foreground"
              onPress={() => openLegalPage(TERMS_URL)}
            >
              Terms of Service
            </Text>{" "}
            and{" "}
            <Text
              accessibilityRole="link"
              className="font-bold text-foreground"
              onPress={() => openLegalPage(PRIVACY_URL)}
            >
              Privacy Policy
            </Text>
            .
          </Text>
        </View>
      </SafeAreaView>
    </View>
  );
}
