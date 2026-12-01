import IconHeart from "@tabler/icons-react-native/IconHeart";
import IconHeartFilled from "@tabler/icons-react-native/IconHeartFilled";
import IconHome from "@tabler/icons-react-native/IconHome";
import IconHomeFilled from "@tabler/icons-react-native/IconHomeFilled";
import IconPlus from "@tabler/icons-react-native/IconPlus";
import IconSearch from "@tabler/icons-react-native/IconSearch";
import IconSearchFilled from "@tabler/icons-react-native/IconSearchFilled";
import IconUser from "@tabler/icons-react-native/IconUser";
import IconUserFilled from "@tabler/icons-react-native/IconUserFilled";
import { Tabs } from "expo-router";
import { NativeTabs } from "expo-router/unstable-native-tabs";
import { TabBarScrollProvider, useTabBarScroll } from "@/hooks/useTabBarScroll";
import {
  cssInterop,
  useColorScheme,
  useUnstableNativeVariable,
} from "nativewind";
import { useMemo, type ComponentType } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const tablerIconColorInterop = {
  className: { target: "style", nativeStyleToProp: { color: true } },
} as const;

cssInterop(IconHeart, tablerIconColorInterop);
cssInterop(IconHeartFilled, tablerIconColorInterop);
cssInterop(IconHome, tablerIconColorInterop);
cssInterop(IconHomeFilled, tablerIconColorInterop);
cssInterop(IconPlus, tablerIconColorInterop);
cssInterop(IconSearch, tablerIconColorInterop);
cssInterop(IconSearchFilled, tablerIconColorInterop);
cssInterop(IconUser, tablerIconColorInterop);
cssInterop(IconUserFilled, tablerIconColorInterop);

type TablerTabIconComponent = ComponentType<{
  size?: number | string;
  className?: string;
}>;

function TabIcon({
  icon: Icon,
  size,
  focused,
}: {
  icon: TablerTabIconComponent;
  size: number;
  focused: boolean;
}) {
  return (
    <Icon size={size} className={focused ? "text-foreground" : "text-muted"} />
  );
}

function TabLabel({
  children,
  focused,
}: {
  children: string;
  focused: boolean;
}) {
  return (
    <Text
      className={`text-[11px] font-semibold ${focused ? "text-foreground" : "text-muted"}`}
    >
      {children}
    </Text>
  );
}

function toHexColor(channels: unknown): string | undefined {
  if (typeof channels !== "string") return undefined;

  // NativeWind can expose CSS RGB tokens as either `18 18 18` or `rgb(18 18 18)`.
  const values = channels
    .match(/-?\d+(?:\.\d+)?/g)
    ?.slice(0, 3)
    .map(Number);
  if (
    !values ||
    values.length !== 3 ||
    values.some((value) => !Number.isFinite(value))
  ) {
    return undefined;
  }

  return `#${values
    .map((value) => {
      const channel = Math.round(Math.max(0, Math.min(255, value)));
      return channel.toString(16).padStart(2, "0");
    })
    .join("")}`;
}

function useThemeColor(variable: string) {
  const { colorScheme } = useColorScheme();
  const channels = useUnstableNativeVariable(variable);

  // Re-read the CSS token when NativeWind switches between light and dark mode.
  return useMemo(() => toHexColor(channels), [channels, colorScheme]);
}

function NativeIosTabs({
  activeTintColor,
  inactiveTintColor,
  tabBarBackgroundColor,
  hidden,
}: {
  activeTintColor?: string;
  inactiveTintColor?: string;
  tabBarBackgroundColor?: string;
  hidden: boolean;
}) {
  return (
    <NativeTabs
      minimizeBehavior="onScrollUp"
      hidden={hidden && Number.parseInt(String(Platform.Version), 10) < 26}
      backgroundColor={tabBarBackgroundColor}
      iconColor={{ default: inactiveTintColor, selected: activeTintColor }}
      labelStyle={{
        default: { color: inactiveTintColor },
        selected: { color: activeTintColor },
      }}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "house", selected: "house.fill" }}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="search">
        <NativeTabs.Trigger.Label>Search</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{
            default: "magnifyingglass",
            selected: "magnifyingglass.circle.fill",
          }}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="create">
        <NativeTabs.Trigger.Label hidden />
        <NativeTabs.Trigger.Icon sf="plus" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="saved">
        <NativeTabs.Trigger.Label>Saved</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "heart", selected: "heart.fill" }}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "person", selected: "person.fill" }}
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

function TabsNavigator() {
  const { hidden } = useTabBarScroll();
  const { bottom } = useSafeAreaInsets();
  const activeTintColor = useThemeColor("--color-foreground");
  const inactiveTintColor = useThemeColor("--color-muted");
  const tabBarBackgroundColor = useThemeColor("--color-background");

  if (Platform.OS === "ios") {
    return (
      <NativeIosTabs
        activeTintColor={activeTintColor}
        inactiveTintColor={inactiveTintColor}
        tabBarBackgroundColor={tabBarBackgroundColor}
        hidden={hidden}
      />
    );
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarBackground: () => (
          <View
            className="absolute inset-0 border-muted bg-background"
            style={{ borderTopWidth: StyleSheet.hairlineWidth }}
          />
        ),
        tabBarStyle: {
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          transform: [{ translateY: hidden ? 120 : 0 }],
          backgroundColor: "transparent",
          elevation: 0,
          shadowColor: activeTintColor,
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.06,
          shadowRadius: 16,
          height: 64 + bottom,
          paddingTop: 7,
          paddingBottom: Math.max(bottom, 10),
        },
        tabBarItemStyle: { paddingVertical: 0 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarLabel: ({ focused }) => (
            <TabLabel focused={focused}>Home</TabLabel>
          ),
          tabBarIcon: ({ focused }) => {
            const HomeIcon = (
              focused ? IconHomeFilled : IconHome
            ) as TablerTabIconComponent;
            return <TabIcon icon={HomeIcon} size={24} focused={focused} />;
          },
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: "Search",
          tabBarLabel: ({ focused }) => (
            <TabLabel focused={focused}>Search</TabLabel>
          ),
          tabBarIcon: ({ focused }) => {
            const SearchIcon = (
              focused ? IconSearchFilled : IconSearch
            ) as TablerTabIconComponent;
            return <TabIcon icon={SearchIcon} size={24} focused={focused} />;
          },
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: "Create",
          tabBarShowLabel: false,
          tabBarLabel: () => null,
          tabBarIcon: () => (
            <View className="h-11 w-11 items-center justify-center rounded-full bg-primary">
              <IconPlus size={26} className="text-background" />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="saved"
        options={{
          title: "Saved",
          tabBarLabel: ({ focused }) => (
            <TabLabel focused={focused}>Saved</TabLabel>
          ),
          tabBarIcon: ({ focused }) => {
            const HeartIcon = (
              focused ? IconHeartFilled : IconHeart
            ) as TablerTabIconComponent;
            return <TabIcon icon={HeartIcon} size={23} focused={focused} />;
          },
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarLabel: ({ focused }) => (
            <TabLabel focused={focused}>Profile</TabLabel>
          ),
          tabBarIcon: ({ focused }) => {
            const UserIcon = (
              focused ? IconUserFilled : IconUser
            ) as TablerTabIconComponent;
            return <TabIcon icon={UserIcon} size={24} focused={focused} />;
          },
        }}
      />
    </Tabs>
  );
}

export default function TabsLayout() {
  return (
    <TabBarScrollProvider>
      <TabsNavigator />
    </TabBarScrollProvider>
  );
}
