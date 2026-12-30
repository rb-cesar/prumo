import type { BottomTabBarProps } from "expo-router/js-tabs";
import { useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Glyph } from "@/app/components/atoms/glyph";
import { GLYPHS } from "@/app/components/atoms/glyph-paths";
import { Icon, type IconName } from "@/app/components/atoms/icon";
import { Touchable } from "@/app/components/atoms/touchable";
import { TRANSITION_CURVE, TRANSITION_IN_MS } from "@/app/styles/motion";
import { colors } from "@/app/styles/tokens";

/** `glyph` é um desenho próprio, para o que o conjunto de ícones não tem. */
type Tab = { label: string } & ({ icon: IconName } | { glyph: string });

const TABS: Record<string, Tab> = {
  index: { icon: "message-circle", label: "Yuna" },
  tasks: { icon: "check-square", label: "Tarefas" },
  automations: { glyph: GLYPHS.diagram, label: "Automações" },
  profile: { icon: "user", label: "Perfil" },
};

const GAP = 4;
/** O verde da borda, bem fraco (um quarto de opacidade). */
const BORDER = `${colors.accent}40`;
/** Quanto o marcador se alonga no caminho, como se uma ponta fosse arrastando a outra. */
const STRETCH = 44;
/** Quanto ele afina enquanto está esticado. */
const SQUEEZE = 0.14;

/** A mesma aceleração e o mesmo freio das telas, de 0 a 1. */
const eased = Easing.bezierFn(...TRANSITION_CURVE);

/** De onde o marcador sai, para onde vai e em que ponto do caminho está. */
function useSlide(index: number) {
  const from = useSharedValue(index);
  const to = useSharedValue(index);
  const time = useSharedValue(1);
  const target = useRef(index);

  const slideTo = useCallback(
    (next: number) => {
      if (target.current === next) return;
      target.current = next;
      from.value = from.value + (to.value - from.value) * eased(time.value);
      to.value = next;
      time.value = 0;
      time.value = withTiming(1, { duration: TRANSITION_IN_MS, easing: Easing.linear });
    },
    [from, to, time],
  );

  // A troca que não veio do toque no menu (um pedido escrito em Tarefas, por exemplo).
  useEffect(() => slideTo(index), [index, slideTo]);

  return { from, to, time, slideTo };
}

type IndicatorProps = { slide: ReturnType<typeof useSlide>; tabWidth: number };

/**
 * O marcador da aba escolhida. Só muda por `transform`, que o celular anima sem refazer o desenho da
 * tela.
 */
function Indicator({ slide, tabWidth }: IndicatorProps) {
  const { from, to, time } = slide;

  const style = useAnimatedStyle(() => {
    const step = tabWidth + GAP;
    const way = to.value - from.value;
    const position = from.value + way * eased(time.value);
    const middle = way === 0 ? 0 : Math.sin(Math.PI * time.value);
    // Nunca passa do destino: a ponta da frente chega e a de trás a alcança.
    const stretch = Math.min(STRETCH * middle, Math.abs(to.value - position) * step);
    return {
      transform: [
        { translateX: position * step + (Math.sign(way) * stretch) / 2 },
        { scaleX: (tabWidth + stretch) / tabWidth },
        { scaleY: 1 - SQUEEZE * middle },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          top: 0,
          bottom: 0,
          left: 0,
          width: tabWidth,
          borderRadius: 999,
          borderWidth: 1,
          borderColor: BORDER,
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
  const slide = useSlide(state.index);
  const routes = state.routes.filter((route) => TABS[route.name] !== undefined);
  const tabWidth = (width - GAP * (routes.length - 1)) / routes.length;

  return (
    <View className="bg-bg px-3" style={{ paddingBottom: bottom + 12 }}>
      <View className="rounded-full border border-line bg-surface p-1">
        <View
          className="flex-row gap-1"
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        >
          {width === 0 ? null : <Indicator slide={slide} tabWidth={tabWidth} />}
          {routes.map((route, index) => {
            const tab = TABS[route.name] as (typeof TABS)[string];
            const isActive = state.routes[state.index]?.key === route.key;
            return (
              <Touchable
                key={route.key}
                accessibilityRole="tab"
                accessibilityLabel={tab.label}
                accessibilityState={{ selected: isActive }}
                onPress={() => {
                  // O marcador sai no toque, sem esperar a tela nova.
                  slide.slideTo(index);
                  navigateToTab(route.key);
                }}
                className="h-11 flex-1 items-center justify-center rounded-full"
              >
                {"icon" in tab ? (
                  <Icon name={tab.icon} size={22} color={isActive ? "accent" : "muted"} />
                ) : (
                  <Glyph
                    path={tab.glyph}
                    size={22}
                    color={isActive ? colors.accent : colors.muted}
                  />
                )}
              </Touchable>
            );
          })}
        </View>
      </View>
    </View>
  );
}
