import { useEffect } from "react";
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import {
  type Drop,
  REACH,
  radiusAt,
  type Source,
  sourcesOf,
  strengthAt,
  WAVE_IN_MS,
} from "./water-wave";

/*
 * Cada onda é um círculo do tamanho final, desenhado uma vez: o que se anima é só a escala e a
 * transparência, que o celular faz sem refazer o desenho da tela a cada quadro. É isso que a deixa lisa.
 */

export const DROP_IN_MS = WAVE_IN_MS;
/* Uma crista e, por baixo, um halo largo e fraco: a borda fica macia como a de uma onda. */
const LAYERS = [
  { key: "halo", width: 12, strength: 0.16 },
  { key: "crest", width: 4, strength: 0.55 },
];
/** A segunda ondinha, atrás da primeira. */
const SECOND = { delay: 0.22, strength: 0.5 };

type RingProps = {
  time: SharedValue<number>;
  source: Source;
  color: string;
  delay?: number;
  strength?: number;
};

function Ring({ time, source, color, delay = 0, strength = 1 }: RingProps) {
  const style = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, (time.value - delay) / (1 - delay)));
    return {
      opacity: strengthAt(t) * strength * source.strength,
      transform: [{ scale: radiusAt(t) / REACH }],
    };
  });

  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          left: source.x - REACH,
          top: source.y - REACH,
          width: REACH * 2,
          height: REACH * 2,
        },
        style,
      ]}
    >
      {LAYERS.map((layer) => (
        <Animated.View
          key={layer.key}
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            borderRadius: REACH,
            borderWidth: layer.width,
            borderColor: color,
            opacity: layer.strength,
          }}
        />
      ))}
    </Animated.View>
  );
}

export function WaterDrop({ drop, color }: { drop: Drop; color: string }) {
  const time = useSharedValue(0);

  useEffect(() => {
    time.value = withTiming(1, { duration: WAVE_IN_MS, easing: Easing.linear });
  }, [time]);

  // O pingo, onde o dedo tocou.
  const splash = useAnimatedStyle(() => ({
    opacity: Math.max(0, 0.3 * (1 - time.value * 2.5)),
    transform: [{ scale: 0.6 + time.value * 2.4 }],
  }));

  return (
    <>
      <Animated.View
        style={[
          {
            position: "absolute",
            left: drop.x - 10,
            top: drop.y - 10,
            width: 20,
            height: 20,
            borderRadius: 10,
            backgroundColor: color,
          },
          splash,
        ]}
      />
      {sourcesOf(drop).map((source) => (
        <Ring key={source.key} time={time} source={source} color={color} />
      ))}
      <Ring
        time={time}
        source={{ key: "second", x: drop.x, y: drop.y, strength: SECOND.strength }}
        color={color}
        delay={SECOND.delay}
      />
    </>
  );
}
