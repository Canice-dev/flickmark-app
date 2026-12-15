import { Ionicons } from "@expo/vector-icons";
import { useColorScheme, useUnstableNativeVariable } from "nativewind";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

const categories = [
  { label: "All", value: "All" },
  { label: "Homes", value: "Housing" },
  { label: "Electronics", value: "Electronics" },
  { label: "Fashion", value: "Fashion" },
  { label: "Others", value: "Other" },
];

export type SearchFilters = {
  minPrice: string;
  maxPrice: string;
  category: string;
};

export const defaultSearchFilters: SearchFilters = {
  minPrice: "",
  maxPrice: "",
  category: "All",
};

type FilterModalProps = {
  visible: boolean;
  filters: SearchFilters;
  prices: number[];
  getResultCount: (filters: SearchFilters) => number;
  onClose: () => void;
  onApply: (filters: SearchFilters) => void;
};

function toHexColor(channels: unknown, fallback: string) {
  if (typeof channels !== "string") return fallback;
  const values = channels.trim().split(/\s+/).map(Number);
  if (values.length !== 3 || values.some((value) => !Number.isFinite(value))) {
    return fallback;
  }
  return `#${values.map((value) => Math.max(0, Math.min(255, value)).toString(16).padStart(2, "0")).join("")}`;
}

function useThemeColor(
  variable: string,
  lightFallback: string,
  darkFallback: string,
) {
  const { colorScheme } = useColorScheme();
  return toHexColor(
    useUnstableNativeVariable(variable),
    colorScheme === "dark" ? darkFallback : lightFallback,
  );
}

function formatPrice(value: number) {
  return `₦${Math.round(value).toLocaleString("en-NG")}`;
}

function parsePrice(value: string, fallback: number) {
  const parsed = Number(value.replace(/[^\d.]/g, ""));
  return Number.isFinite(parsed) ? parsed : fallback;
}

function PriceRangeChart({
  prices,
  minPrice,
  maxPrice,
  onRangeChange,
}: {
  prices: number[];
  minPrice: string;
  maxPrice: string;
  onRangeChange: (minPrice: string, maxPrice: string) => void;
}) {
  const sliderColor = useThemeColor("--color-foreground", "#161616", "#EEEEF0");
  const [trackWidth, setTrackWidth] = useState(0);
  const minStart = useSharedValue(0);
  const maxStart = useSharedValue(0);
  const minPosition = useSharedValue(0);
  const maxPosition = useSharedValue(0);

  const domain = useMemo(() => {
    const validPrices = prices.filter(
      (price) => Number.isFinite(price) && price >= 0,
    );
    const rawMax = validPrices.length ? Math.max(...validPrices) : 1_000_000;
    const step = rawMax > 10_000_000 ? 1_000_000 : 100_000;
    const max = Math.max(step, Math.ceil(rawMax / step) * step);
    return { min: 0, max };
  }, [prices]);

  const histogram = useMemo(() => {
    const bins = Array.from({ length: 20 }, () => 0);
    prices.forEach((price) => {
      if (!Number.isFinite(price) || price < domain.min || price > domain.max)
        return;
      const index = Math.min(
        bins.length - 1,
        Math.floor(
          ((price - domain.min) / (domain.max - domain.min)) * bins.length,
        ),
      );
      bins[index] += 1;
    });
    const peak = Math.max(...bins, 1);
    return bins.map((count, index) => ({
      height: prices.length
        ? Math.max(5, (count / peak) * 52)
        : 10 + ((index * 13) % 35),
      value:
        domain.min + ((index + 0.5) / bins.length) * (domain.max - domain.min),
    }));
  }, [domain, prices]);

  const valueToPosition = useCallback(
    (value: number) =>
      trackWidth *
      Math.max(
        0,
        Math.min(1, (value - domain.min) / (domain.max - domain.min)),
      ),
    [domain.max, domain.min, trackWidth],
  );

  useEffect(() => {
    if (!trackWidth) return;
    const minValue = minPrice ? parsePrice(minPrice, domain.min) : domain.min;
    const maxValue = maxPrice ? parsePrice(maxPrice, domain.max) : domain.max;
    minPosition.set(valueToPosition(Math.min(minValue, maxValue)));
    maxPosition.set(valueToPosition(Math.max(minValue, maxValue)));
  }, [
    domain.max,
    domain.min,
    maxPrice,
    minPrice,
    trackWidth,
    valueToPosition,
    minPosition,
    maxPosition,
  ]);

  const minHandleStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: minPosition.get() - 22 }],
  }));
  const maxHandleStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: maxPosition.get() - 22 }],
  }));
  const selectedTrackStyle = useAnimatedStyle(() => ({
    left: minPosition.get() + 12,
    width: Math.max(0, maxPosition.get() - minPosition.get()),
  }));

  const commitRange = useCallback(
    (minValue: number, maxValue: number) => {
      const roundedMin = Math.round(minValue / 10_000) * 10_000;
      const roundedMax = Math.round(maxValue / 10_000) * 10_000;
      onRangeChange(
        roundedMin <= domain.min ? "" : String(roundedMin),
        roundedMax >= domain.max ? "" : String(roundedMax),
      );
    },
    [domain.max, domain.min, onRangeChange],
  );

  const minGesture = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(0)
        .onBegin(() => minStart.set(minPosition.get()))
        .onUpdate((event) => {
          minPosition.set(
            Math.max(
              0,
              Math.min(maxPosition.get(), minStart.get() + event.translationX),
            ),
          );
        })
        .onEnd(() => {
          const minValue =
            domain.min +
            (minPosition.get() / Math.max(trackWidth, 1)) *
              (domain.max - domain.min);
          const maxValue =
            domain.min +
            (maxPosition.get() / Math.max(trackWidth, 1)) *
              (domain.max - domain.min);
          scheduleOnRN(commitRange, minValue, maxValue);
        }),
    [
      commitRange,
      domain.max,
      domain.min,
      maxPosition,
      minPosition,
      minStart,
      trackWidth,
    ],
  );

  const maxGesture = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(0)
        .onBegin(() => maxStart.set(maxPosition.get()))
        .onUpdate((event) => {
          maxPosition.set(
            Math.min(
              trackWidth,
              Math.max(minPosition.get(), maxStart.get() + event.translationX),
            ),
          );
        })
        .onEnd(() => {
          const minValue =
            domain.min +
            (minPosition.get() / Math.max(trackWidth, 1)) *
              (domain.max - domain.min);
          const maxValue =
            domain.min +
            (maxPosition.get() / Math.max(trackWidth, 1)) *
              (domain.max - domain.min);
          scheduleOnRN(commitRange, minValue, maxValue);
        }),
    [
      commitRange,
      domain.max,
      domain.min,
      maxPosition,
      maxStart,
      minPosition,
      trackWidth,
    ],
  );

  const activeMin = minPrice ? parsePrice(minPrice, domain.min) : domain.min;
  const activeMax = maxPrice ? parsePrice(maxPrice, domain.max) : domain.max;

  return (
    <View>
      <View className="h-[66px] flex-row items-end justify-between gap-1 px-1">
        {histogram.map((bar, index) => {
          const active = bar.value >= activeMin && bar.value <= activeMax;
          return (
            <View
              key={index}
              className="flex-1 rounded-t-[3px] bg-border"
              style={{
                height: bar.height,
                backgroundColor: active ? sliderColor : undefined,
              }}
            />
          );
        })}
      </View>

      <View
        className="mt-2 h-8 justify-center"
        onLayout={(event) =>
          setTrackWidth(Math.max(0, event.nativeEvent.layout.width - 24))
        }
      >
        <View className="absolute left-3 right-3 h-1 rounded-full bg-border" />
        <Animated.View
          className="absolute left-3 h-1 rounded-full"
          style={[{ backgroundColor: sliderColor }, selectedTrackStyle]}
        />
        <GestureDetector gesture={minGesture}>
          <Animated.View
            accessibilityRole="adjustable"
            accessibilityLabel="Minimum price range handle"
            className="absolute left-3 h-11 w-11 items-center justify-center"
            style={minHandleStyle}
          >
            <View
              className="h-6 w-6 rounded-full border-2 bg-background shadow-sm"
              style={{ borderColor: sliderColor }}
            />
          </Animated.View>
        </GestureDetector>
        <GestureDetector gesture={maxGesture}>
          <Animated.View
            accessibilityRole="adjustable"
            accessibilityLabel="Maximum price range handle"
            className="absolute left-3 h-11 w-11 items-center justify-center"
            style={maxHandleStyle}
          >
            <View
              className="h-6 w-6 rounded-full border-2 bg-background shadow-sm"
              style={{ borderColor: sliderColor }}
            />
          </Animated.View>
        </GestureDetector>
      </View>
      <View className="mt-1 flex-row justify-between">
        <Text className="text-xs text-muted">{formatPrice(domain.min)}</Text>
        <Text className="text-xs text-muted">{formatPrice(domain.max)}</Text>
      </View>
    </View>
  );
}

export default function FilterModal({
  visible,
  filters,
  prices,
  getResultCount,
  onClose,
  onApply,
}: FilterModalProps) {
  const closeColor = useThemeColor("--color-foreground", "#161616", "#EEEEF0");
  const mutedColor = useThemeColor("--color-muted", "#808084", "#99999E");
  const reduceMotion = useReducedMotion();
  const { height: windowHeight } = useWindowDimensions();
  const [draft, setDraft] = useState(filters);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const sheetTranslateY = useSharedValue(0);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetTranslateY.get() }],
  }));

  const dismissGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY(8)
        .failOffsetX([-24, 24])
        .onUpdate((event) => {
          sheetTranslateY.set(Math.max(0, event.translationY));
        })
        .onEnd((event) => {
          if (event.translationY > 110 || event.velocityY > 850) {
            if (reduceMotion) {
              sheetTranslateY.set(windowHeight);
              scheduleOnRN(onClose);
              return;
            }

            sheetTranslateY.set(
              withSpring(
                windowHeight,
                {
                  duration: 300,
                  dampingRatio: 0.8,
                  velocity: event.velocityY,
                },
                (finished) => {
                  if (finished) scheduleOnRN(onClose);
                },
              ),
            );
            return;
          }

          sheetTranslateY.set(
            withSpring(0, {
              duration: 300,
              dampingRatio: 0.8,
              velocity: event.velocityY,
            }),
          );
        }),
    [onClose, reduceMotion, sheetTranslateY, windowHeight],
  );

  useEffect(() => {
    if (visible) {
      setDraft(filters);
      sheetTranslateY.set(0);
    }
  }, [filters, sheetTranslateY, visible]);

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showSubscription = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates.height);
    });
    const hideSubscription = Keyboard.addListener(hideEvent, () =>
      setKeyboardHeight(0),
    );
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  const applyFilters = () => {
    Keyboard.dismiss();
    onApply(draft);
    onClose();
  };

  const resetFilters = () => setDraft(defaultSearchFilters);
  const resultCount = getResultCount(draft);
  const updateRange = useCallback((minPrice: string, maxPrice: string) => {
    setDraft((value) => ({ ...value, minPrice, maxPrice }));
  }, []);

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? "none" : "slide"}
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View className="flex-1 justify-end bg-black/40">
          <Pressable
            className="flex-1"
            accessibilityLabel="Close filters"
            onPress={onClose}
          />
          <Animated.View
            className="max-h-[88%] rounded-t-[30px] bg-surface px-5 pb-6 pt-2"
            style={[{ marginBottom: keyboardHeight }, sheetStyle]}
          >
            <GestureDetector gesture={dismissGesture}>
              <Animated.View
                accessible
                accessibilityRole="button"
                accessibilityLabel="Drag down to close filters"
                className="mb-1 h-6 items-center justify-center"
              >
                <View
                  className="h-1 w-10 rounded-full"
                  style={{ backgroundColor: mutedColor }}
                />
              </Animated.View>
            </GestureDetector>
            <View className="mb-3 flex-row items-center">
              <View className="flex-1">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close filters"
                  className="h-11 w-11 items-center justify-center rounded-full bg-background/45"
                  onPress={onClose}
                >
                  <Ionicons name="close" size={21} color={closeColor} />
                </Pressable>
              </View>
              <Text className="text-lg font-bold text-foreground">Filters</Text>
              <View className="flex-1 items-end">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Reset filters"
                  className="h-11 justify-center px-2"
                  onPress={resetFilters}
                >
                  <Text className="text-sm font-semibold text-muted">
                    Reset
                  </Text>
                </Pressable>
              </View>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerClassName="pb-4"
            >
              <View className="rounded-3xl bg-background/45 p-4">
                <View className="flex-row items-start justify-between">
                  <View>
                    <Text className="text-base font-bold text-foreground">
                      Price range
                    </Text>
                    <Text className="mt-1 text-xs text-muted">
                      Set a minimum and maximum price
                    </Text>
                  </View>
                  <Ionicons
                    name="bar-chart-outline"
                    size={19}
                    color={mutedColor}
                  />
                </View>

                <View className="mt-4">
                  <PriceRangeChart
                    prices={prices}
                    minPrice={draft.minPrice}
                    maxPrice={draft.maxPrice}
                    onRangeChange={updateRange}
                  />
                </View>

                <View className="mt-4 flex-row gap-3">
                  <View className="flex-1">
                    <Text className="mb-2 text-xs font-medium text-muted">
                      Minimum
                    </Text>
                    <View className="h-12 justify-center rounded-2xl border border-border bg-surface px-3">
                      <TextInput
                        value={draft.minPrice}
                        onChangeText={(minPrice) =>
                          setDraft((value) => ({ ...value, minPrice }))
                        }
                        placeholder="No minimum"
                        placeholderTextColor={mutedColor}
                        keyboardType="numeric"
                        className="text-sm font-semibold text-foreground"
                        accessibilityLabel="Minimum price"
                      />
                    </View>
                  </View>
                  <View className="flex-1">
                    <Text className="mb-2 text-xs font-medium text-muted">
                      Maximum
                    </Text>
                    <View className="h-12 justify-center rounded-2xl border border-border bg-surface px-3">
                      <TextInput
                        value={draft.maxPrice}
                        onChangeText={(maxPrice) =>
                          setDraft((value) => ({ ...value, maxPrice }))
                        }
                        placeholder="No maximum"
                        placeholderTextColor={mutedColor}
                        keyboardType="numeric"
                        className="text-sm font-semibold text-foreground"
                        accessibilityLabel="Maximum price"
                      />
                    </View>
                  </View>
                </View>
              </View>

              <View className="mt-5">
                <Text className="mb-3 text-base font-bold text-foreground">
                  Category
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, paddingRight: 20 }}
                >
                  {categories.map((item) => {
                    const selected = draft.category === item.value;
                    return (
                      <Pressable
                        key={item.value}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        className={`min-h-10 justify-center rounded-full px-5 ${selected ? "bg-[#1ED760]" : "bg-background/45"}`}
                        onPress={() =>
                          setDraft((value) => ({
                            ...value,
                            category: item.value,
                          }))
                        }
                      >
                        <Text
                          className={`text-sm ${selected ? "text-[#111111]" : "text-foreground"}`}
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            </ScrollView>

            <View className="border-t border-border pt-4">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  resultCount > 0
                    ? `Show ${resultCount} ${resultCount === 1 ? "result" : "results"}`
                    : "No results found"
                }
                className="min-h-[53px] items-center justify-center rounded-full bg-primary"
                onPress={applyFilters}
              >
                <Text className="text-[17px] font-semibold tracking-[0.1px] text-background">
                  {resultCount > 0
                    ? `Show ${resultCount} ${resultCount === 1 ? "result" : "results"}`
                    : "No results found"}
                </Text>
              </Pressable>
            </View>
          </Animated.View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}
