/*
 * Como uma tela dá lugar à outra. Só as rotas usam: as telas não sabem da transição, e uma tela nova
 * ganha a mesma sem fazer nada.
 */

import { CardStyleInterpolators, type StackNavigationOptions } from "expo-router/js-stack";
import type { BottomTabNavigationOptions } from "expo-router/js-tabs";
import { Easing } from "react-native";
import { TRANSITION_CURVE, TRANSITION_IN_MS } from "@/app/styles/motion";

const TIMING = {
  animation: "timing",
  config: { duration: TRANSITION_IN_MS, easing: Easing.bezier(...TRANSITION_CURVE) },
} as const;

/** Abrir uma tela por cima e voltar. A pilha é a em JavaScript porque a do Android não deixa escolher. */
export const STACK_TRANSITION: StackNavigationOptions = {
  cardStyleInterpolator: CardStyleInterpolators.forHorizontalIOS,
  transitionSpec: { open: TIMING, close: TIMING },
};

/** Trocar de aba: as telas deslizam lado a lado, na largura da tela. */
export function tabsTransition(width: number): BottomTabNavigationOptions {
  return {
    animation: "shift",
    transitionSpec: TIMING,
    sceneStyleInterpolator: ({ current }) => ({
      sceneStyle: {
        transform: [
          {
            translateX: current.progress.interpolate({
              inputRange: [-1, 0, 1],
              outputRange: [-width, 0, width],
            }),
          },
        ],
      },
    }),
  };
}
