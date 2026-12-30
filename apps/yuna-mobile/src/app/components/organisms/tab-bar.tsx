import type { BottomTabBarProps } from "expo-router/js-tabs";
import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "@/app/components/atoms/icon";
import { TAB_SLIDE_IN_MS } from "@/app/styles/motion";
import { colors } from "@/app/styles/tokens";

const TABS: Record<string, { icon: IconName; label: string }> = {
  index: { icon: "message-circle", label: "Yuna" },
  tasks: { icon: "check-square", label: "Tarefas" },
};

const GAP = 4;
/** Quanto o marcador estica, no meio do caminho, para o lado em que vai. */
const STRETCH = 22;

/** O marcador da aba escolhida: desliza até ela e estica um pouco, como se fosse arrastado. */
function Indicator({ index, tabWidth }: { index: number; tabWidth: number }) {
  const position = useSharedValue(index);
  const direction = useSharedValue(1);
  const last = useRef(index);

  useEffect(() => {
    if (last.current === index) return;
    direction.value = index > last.current ? 1 : -1;
    last.current = index;
    position.value = withTiming(index, {
      duration: TAB_SLIDE_IN_MS,
      easing: Easing.inOut(Easing.cubic),
    });
  }, [index, position, direction]);

  const style = useAnimatedStyle(() => {
    const between = position.value - Math.floor(position.value);
    const stretch = STRETCH * Math.sin(Math.PI * between);
    const left = position.value * (tabWidth + GAP);
    return {
      left: direction.value > 0 ? left : left - stretch,
      width: tabWidth + stretch,
    };
  });

  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          top: 0,
          bottom: 0,
          borderRadius: 999,
          backgroundColor: colors["accent-soft"],
        },
        style,
      ]}
    />
  );
}

/** O menu de baixo: só ícones. */
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { bottom } = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const routes = state.routes.filter((route) => TABS[route.name] !== undefined);
  const tabWidth = (width - GAP * (routes.length - 1)) / routes.length;

  return (
    <View className="bg-bg px-3" style={{ paddingBottom: bottom + 12 }}>
      <View className="rounded-full border border-line bg-surface p-1">
        <View
          className="flex-row gap-1"
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        >
          {width === 0 ? null : <Indicator index={state.index} tabWidth={tabWidth} />}
          {routes.map((route) => {
            const tab = TABS[route.name] as (typeof TABS)[string];
            const isActive = state.routes[state.index]?.key === route.key;
            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityLabel={tab.label}
                accessibilityState={{ selected: isActive }}
                onPress={() => navigateToTab(route.key)}
                className="h-11 flex-1 items-center justify-center"
              >
                <Icon name={tab.icon} size={22} color={isActive ? "accent" : "muted"} />
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}
