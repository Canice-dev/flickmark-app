import IconBell from "@tabler/icons-react-native/IconBell";
import IconChevronLeft from "@tabler/icons-react-native/IconChevronLeft";
import IconChevronRight from "@tabler/icons-react-native/IconChevronRight";
import IconHelp from "@tabler/icons-react-native/IconHelp";
import IconPalette from "@tabler/icons-react-native/IconPalette";
import IconShieldLock from "@tabler/icons-react-native/IconShieldLock";
import IconTrash from "@tabler/icons-react-native/IconTrash";
import IconUser from "@tabler/icons-react-native/IconUser";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useColorScheme, useUnstableNativeVariable } from "nativewind";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useAuth } from "@clerk/expo";
import { useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";

type SettingsIcon = typeof IconUser;

type SettingsItemProps = {
  icon: SettingsIcon;
  label: string;
  onPress: () => void;
  destructive?: boolean;
  disabled?: boolean;
  trailing?: React.ReactNode;
};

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

function SettingsItem({
  icon: Icon,
  label,
  onPress,
  destructive = false,
  disabled = false,
  trailing,
}: SettingsItemProps) {
  const { colorScheme } = useColorScheme();
  const foregroundColor = useGlobalColor(
    "--color-foreground",
    colorScheme === "dark" ? "#EEEEF0" : "#161616",
  );
  const dangerColor = useGlobalColor(
    "--color-danger",
    colorScheme === "dark" ? "#FF7070" : "#DC4848",
  );
  const iconColor = destructive ? dangerColor : foregroundColor;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      className="min-h-[54px] flex-row items-center px-4 active:opacity-70"
      disabled={disabled}
      onPress={onPress}
    >
      <Icon size={22} color={iconColor} strokeWidth={1.8} />
      <Text
        className={`ml-3 flex-1 text-[15px] font-medium ${
          destructive ? "text-danger" : "text-foreground"
        }`}
      >
        {label}
      </Text>
      {trailing ?? (
        <IconChevronRight size={17} color={iconColor} strokeWidth={1.8} />
      )}
    </Pressable>
  );
}

function SettingsSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View className="mb-5">
      <Text className="mb-2 ml-1 text-base font-medium text-muted">
        {title}
      </Text>
      <View className="overflow-hidden rounded-2xl bg-surface py-1">
        {children}
      </View>
    </View>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  const { getToken, signOut } = useAuth();
  const { colorScheme } = useColorScheme();
  const [isDeleting, setIsDeleting] = useState(false);
  const foregroundColor = useGlobalColor(
    "--color-foreground",
    colorScheme === "dark" ? "#EEEEF0" : "#161616",
  );

  const showComingSoon = (feature: string) => {
    Alert.alert(feature, "This setting is coming soon.");
  };

  const deleteAccount = async () => {
    setIsDeleting(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Your session has expired. Please sign in again.");

      const response = await fetch("/api/users/delete", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error("We couldn't delete your account. Please try again.");

      await signOut();
      router.replace("/(auth)");
    } catch (error) {
      Alert.alert(
        "Couldn't delete account",
        error instanceof Error
          ? error.message
          : "Please try again. Contact support if the problem continues.",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const confirmDeleteAccount = () => {
    Alert.alert(
      "Delete your account?",
      "This permanently deletes your account, listings, saved items, and uploaded photos. This can't be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete account",
          style: "destructive",
          onPress: () => void deleteAccount(),
        },
      ],
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
      <View className="h-12 flex-row items-center justify-center px-5">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          className="absolute left-5 h-12 w-12 items-center justify-center rounded-full bg-surface"
          onPress={() => router.back()}
        >
          <IconChevronLeft
            size={22}
            color={foregroundColor}
            strokeWidth={1.8}
          />
        </Pressable>
        <Text className="ml-4 text-xl font-bold text-foreground">Settings</Text>
      </View>

      <ScrollView
        contentContainerClassName="px-5 pb-10 pt-5"
        showsVerticalScrollIndicator={false}
      >
        <SettingsSection title="Account">
          <SettingsItem
            icon={IconUser}
            label="Profile"
            onPress={() => router.push("/edit-profile")}
          />
          <SettingsItem
            icon={IconBell}
            label="Notifications"
            onPress={() => showComingSoon("Notifications")}
          />
          <SettingsItem
            icon={IconPalette}
            label="Appearance"
            onPress={() => showComingSoon("Appearance")}
          />
        </SettingsSection>

        <SettingsSection title="Privacy & Security">
          <SettingsItem
            icon={IconShieldLock}
            label="Privacy"
            onPress={() => showComingSoon("Privacy")}
          />
          <SettingsItem
            icon={IconHelp}
            label="Contact support"
            onPress={() => showComingSoon("Contact support")}
          />
        </SettingsSection>

        <SettingsSection title="Account Management">
          <SettingsItem
            icon={IconTrash}
            label="Delete account"
            destructive
            disabled={isDeleting}
            trailing={
              isDeleting ? (
                <ActivityIndicator color={colorScheme === "dark" ? "#FF7070" : "#DC4848"} />
              ) : undefined
            }
            onPress={confirmDeleteAccount}
          />
        </SettingsSection>
      </ScrollView>
    </SafeAreaView>
  );
}
