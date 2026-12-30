import { useEffect } from "react";
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

/*
 * A gota na água: a onda abre em círculo a partir do toque, bate nas bordas e volta mais fraca. A volta
 * é a mesma onda vista no espelho: um círculo com o centro do outro lado de cada borda.
 */

export const DROP_IN_MS = 520;
const RING = 2;
/** O quanto a onda passa do canto mais distante, para a volta aparecer. */
const OVERSHOOT = 1.35;
/** A volta de cada borda, mais fraca que a ida. */
const ECHO_STRENGTH = 0.45;

export type DropAt = { id: number; x: number; y: number; width: number; height: number };

type RingProps = {
  time: SharedValue<number>;
  x: number;
  y: number;
  reach: number;
  color: string;
  strength: number;
  /** Quanto depois da primeira esta onda sai. */
  delay?: number;
};

function Ring({ time, x, y, reach, color, strength, delay = 0 }: RingProps) {
  const style = useAnimatedStyle(() => {
    const t = Math.max(0, (time.value - delay) / (1 - delay));
    const radius = reach * (1 - (1 - t) * (1 - t));
    return {
      left: x - radius,
      top: y - radius,
      width: radius * 2,
      height: radius * 2,
      borderRadius: radius,
      opacity: t === 0 ? 0 : strength * (1 - t),
    };
  });

  return (
    <Animated.View
      style={[{ position: "absolute", borderWidth: RING, borderColor: color }, style]}
    />
  );
}

export function WaterDrop({ drop, color }: { drop: DropAt; color: string }) {
  const { x, y, width, height } = drop;
  const time = useSharedValue(0);
  const reach = Math.hypot(Math.max(x, width - x), Math.max(y, height - y)) * OVERSHOOT;

  useEffect(() => {
    time.value = withTiming(1, { duration: DROP_IN_MS, easing: Easing.linear });
  }, [time]);

  // O pingo, onde o dedo tocou.
  const splash = useAnimatedStyle(() => ({
    opacity: Math.max(0, 0.35 * (1 - time.value * 2.2)),
    transform: [{ scale: 0.4 + time.value * 2 }],
  }));

  const wave = { time, reach, color };
  const echoes = [
    { key: "left", x: -x, y },
    { key: "right", x: 2 * width - x, y },
    { key: "top", x, y: -y },
    { key: "bottom", x, y: 2 * height - y },
  ];

  return (
    <>
      <Animated.View
        style={[
          {
            position: "absolute",
            left: x - 9,
            top: y - 9,
            width: 18,
            height: 18,
            borderRadius: 9,
            backgroundColor: color,
          },
          splash,
        ]}
      />
      <Ring {...wave} x={x} y={y} strength={0.75} />
      <Ring {...wave} x={x} y={y} strength={0.4} delay={0.18} />
      {echoes.map((echo) => (
        <Ring key={echo.key} {...wave} x={echo.x} y={echo.y} strength={ECHO_STRENGTH} />
      ))}
    </>
  );
}
