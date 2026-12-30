import type { ViewStyle } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { APPEAR_IN_MS } from "@/app/styles/motion";

const ENTERING = FadeIn.duration(APPEAR_IN_MS);

/** O que chega à tela ou toma o lugar de outra coisa surge, em vez de piscar. */
export function Appear({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return (
    <Animated.View entering={ENTERING} style={style}>
      {children}
    </Animated.View>
  );
}
