import Animated, { useAnimatedStyle } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import type { Canvas } from "./use-canvas";

const STEP = 22;

/** Os pontos do fundo, num desenho só que anda junto com a vista. */
export function DotGrid({ canvas }: { canvas: Canvas }) {
  const { width, height } = canvas.size;
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: (canvas.view.value.x % STEP) - STEP },
      { translateY: (canvas.view.value.y % STEP) - STEP },
    ],
  }));
  let dots = "";
  for (let x = 0; x <= width + STEP * 2; x += STEP) {
    for (let y = 0; y <= height + STEP * 2; y += STEP) dots += `M${x} ${y}h.01`;
  }

  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0 }, style]}>
      <Svg width={width + STEP * 2} height={height + STEP * 2}>
        <Path d={dots} stroke="#3A3F55" strokeWidth={2.4} strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}
