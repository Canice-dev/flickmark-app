import { useTabBarScroll } from "@/hooks/useTabBarScroll";
import { useUserStore } from "@/store/userStore";
import { useAuth, useUser } from "@clerk/expo";
import * as Sentry from "@sentry/react-native";
import IconChevronRight from "@tabler/icons-react-native/IconChevronRight";
import IconCirclePlus from "@tabler/icons-react-native/IconCirclePlus";
import IconCreditCard from "@tabler/icons-react-native/IconCreditCard";
import IconFileText from "@tabler/icons-react-native/IconFileText";
import IconHelp from "@tabler/icons-react-native/IconHelp";
import IconLogout from "@tabler/icons-react-native/IconLogout";
import IconShieldLock from "@tabler/icons-react-native/IconShieldLock";
import IconSettings2 from "@tabler/icons-react-native/IconSettings2";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as WebBrowser from "expo-web-browser";
import { useColorScheme, useUnstableNativeVariable } from "nativewind";
import { useState } from "react";
import {
  Alert,
  Button,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { getFullName } from "@/utils/displayName";

type MenuItemProps = {
  icon: typeof IconSettings2;
  label: string;
  onPress: () => void;
  destructive?: boolean;
};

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

function useGlobalColor(variable: string, fallback: string) {
  return toHexColor(useUnstableNativeVariable(variable), fallback);
}

function MenuItem({
  icon,
  label,
  onPress,
  destructive = false,
}: MenuItemProps) {
  const { colorScheme } = useColorScheme();
  const foregroundColor = useGlobalColor(
    "--color-foreground",
    colorScheme === "dark" ? "#EEEEF0" : "#161616",
  );
  const dangerColor = useGlobalColor(
    "--color-danger",
    colorScheme === "dark" ? "#FF7070" : "#DC4848",
  );
  const Icon = icon;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      className="py-4 flex-row items-center px-4 active:opacity-70"
      onPress={onPress}
    >
      <Icon
        size={22}
        color={destructive ? dangerColor : foregroundColor}
        strokeWidth={1.8}
      />
      <Text
        className={`ml-4 flex-1 text-[15px] font-medium ${
          destructive ? "text-danger" : "text-foreground"
        }`}
      >
        {label}
      </Text>
      <IconChevronRight
        size={19}
        color={destructive ? dangerColor : foregroundColor}
        strokeWidth={1.8}
      />
    </Pressable>
  );
}

function MenuGroup({ children }: { children: React.ReactNode }) {
  return (
    <View className="overflow-hidden rounded-2xl bg-surface py-1">
      {children}
    </View>
  );
}

export default function ProfileScreen() {
  const { onScroll } = useTabBarScroll();
  const { signOut } = useAuth();
  const { user } = useUser();
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const isSeller = useUserStore((state) => state.isSeller);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const displayName =
    getFullName(user?.firstName, user?.lastName) ?? "FlickMart member";
  const email = user?.primaryEmailAddress?.emailAddress;

  const handleSignOut = () => {
    Alert.alert("Sign out?", "You can sign back in whenever you need to.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log out",
        style: "destructive",
        onPress: async () => {
          try {
            await signOut();
            router.replace("/(auth)");
          } catch (error) {
            console.error("Error signing out:", error);
            Alert.alert("Couldn't sign out", "Please try again.");
          }
        },
      },
    ]);
  };

  const showComingSoon = (feature: string) => {
    Alert.alert(feature, "This section is coming soon.");
  };

  const openLegalPage = async (url: string) => {
    try {
      await WebBrowser.openBrowserAsync(url);
    } catch {
      Alert.alert("Unable to open page", "Please try again in a moment.");
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
      <ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerClassName="px-5 pb-32"
        showsVerticalScrollIndicator={false}
      >
        <View className="items-center pb-8 pt-8">
          <View className="h-[116px] w-[116px] items-center justify-center rounded-full p-1">
            {user?.imageUrl && !avatarFailed ? (
              <Image
                source={{ uri: user.imageUrl }}
                contentFit="cover"
                style={{ width: 90, height: 90, borderRadius: 52 }}
                onError={() => setAvatarFailed(true)}
              />
            ) : (
              <View className="h-[104px] w-[104px] items-center justify-center rounded-full bg-primary-soft">
                <Text className="text-4xl font-semibold text-primary">
                  {displayName.slice(0, 1).toUpperCase()}
                </Text>
              </View>
            )}
          </View>

          <Text
            className="max-w-full text-center text-[20px] font-semibold tracking-tight text-foreground"
            numberOfLines={1}
          >
            {displayName}
          </Text>
          <Text
            className="mt-1 text-[14px] font-medium text-muted"
            numberOfLines={1}
          >
            {email}
          </Text>
          <Text className="mt-1 text-[14px] text-primary">
            {isSeller ? "Seller account" : "Buyer account"}
          </Text>

          <Pressable
            accessibilityRole="button"
            className="mt-6 min-h-[50px] items-center justify-center rounded-full bg-primary px-8 active:opacity-80"
            onPress={() => router.push("/edit-profile")}
          >
            <Text className="text-base font-bold text-background">
              Edit Profile
            </Text>
          </Pressable>
        </View>

        <Text className="mb-2 text-base font-semibold text-muted">General</Text>
        <MenuGroup>
          <MenuItem
            icon={IconSettings2}
            label="Settings"
            onPress={() => router.push("/settings")}
          />
          <MenuItem
            icon={IconCreditCard}
            label="Billing details"
            onPress={() => showComingSoon("Billing details")}
          />
          {isSeller && (
            <MenuItem
              icon={IconCirclePlus}
              label="Create list"
              onPress={() => router.push("/(tabs)/create")}
            />
          )}
          {!isSeller && (
            <MenuItem
              icon={IconCirclePlus}
              label="Become a seller"
              onPress={() => router.push("/become-seller")}
            />
          )}
        </MenuGroup>

        <View className="mt-5">
          <Text className="mb-2 text-base font-semibold text-muted">Legal</Text>
          <MenuGroup>
            <MenuItem
              icon={IconFileText}
              label="Terms of Service"
              onPress={() => void openLegalPage(TERMS_URL)}
            />
            <MenuItem
              icon={IconShieldLock}
              label="Privacy Policy"
              onPress={() => void openLegalPage(PRIVACY_URL)}
            />
          </MenuGroup>
        </View>

        <View className="mt-5">
          <Text className="mb-2 text-base font-semibold text-muted">
            Support
          </Text>
          <MenuGroup>
            <MenuItem
              icon={IconHelp}
              label="Help & Support"
              onPress={() => showComingSoon("Help & Support")}
            />
            <MenuItem
              icon={IconLogout}
              label="Log out"
              destructive
              onPress={handleSignOut}
            />
          </MenuGroup>
        </View>

        <View className="mt-6 px-1">
          <Button
            title="Try!"
            onPress={() => {
              Sentry.captureException(new Error("First error"));
            }}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
