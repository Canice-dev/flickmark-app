import { useFocusEffect } from "expo-router";
import {
  useCallback,
  createContext,
  useMemo,
  useState,
  useContext,
  useRef,
  type PropsWithChildren,
} from "react";
import {
  Platform,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";

type TabBarScrollContextValue = {
  hidden: boolean;
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  reset: () => void;
};

const TabBarScrollContext = createContext<TabBarScrollContextValue | null>(null);

function supportsNativeScrollMinimization() {
  if (Platform.OS !== "ios") return false;
  return Number.parseInt(String(Platform.Version), 10) >= 26;
}

export function TabBarScrollProvider({ children }: PropsWithChildren) {
  const [hidden, setHidden] = useState(false);
  const previousOffset = useRef(0);

  const reset = useCallback(() => {
    previousOffset.current = 0;
    setHidden(false);
  }, []);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (
        Platform.OS !== "android" &&
        !(Platform.OS === "ios" && !supportsNativeScrollMinimization())
      ) {
        return;
      }

      const offset = Math.max(0, event.nativeEvent.contentOffset.y);
      const delta = offset - previousOffset.current;
      previousOffset.current = offset;

      if (offset < 12) {
        setHidden(false);
      } else if (delta > 4) {
        setHidden(true);
      } else if (delta < -1) {
        setHidden(false);
      }
    },
    [],
  );

  const value = useMemo(
    () => ({ hidden, onScroll, reset }),
    [hidden, onScroll, reset],
  );

  return (
    <TabBarScrollContext.Provider value={value}>
      {children}
    </TabBarScrollContext.Provider>
  );
}

export function useTabBarScroll() {
  const context = useContext(TabBarScrollContext);
  if (!context) {
    throw new Error("useTabBarScroll must be used inside its provider");
  }

  const { reset } = context;
  useFocusEffect(
    useCallback(() => {
      reset();
    }, [reset]),
  );

  return context;
}
