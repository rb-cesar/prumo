import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { DOT_HOP_IN_MS } from "@/app/styles/motion";
import { colors } from "@/app/styles/tokens";

/*
 * Os três pontinhos: a cada pulo, o primeiro passa por cima dos outros dois e vai para o fim, e eles
 * andam uma casa. Depois de três pulos, todos voltaram ao lugar.
 */

const DOTS = [0, 1, 2];
const SIZE = 7;
const SLOT = 13;
const JUMP = 10;

function Dot({ index, turn }: { index: number; turn: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const hop = Math.floor(turn.value);
    // O pulo acaba antes da vez do próximo: há um respiro entre um e outro.
    const elapsed = Math.min(1, (turn.value - hop) * 1.3);
    const eased = 0.5 - 0.5 * Math.cos(Math.PI * elapsed);
    const from = (((index - hop) % DOTS.length) + DOTS.length) % DOTS.length;
    const isJumping = from === 0;
    const to = isJumping ? DOTS.length - 1 : from - 1;
    return {
      transform: [
        { translateX: (from + (to - from) * eased) * SLOT },
        { translateY: isJumping ? -JUMP * Math.sin(Math.PI * eased) : 0 },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          bottom: 0,
          width: SIZE,
          height: SIZE,
          borderRadius: SIZE / 2,
          backgroundColor: colors.muted,
        },
        style,
      ]}
    />
  );
}

export function TypingDots() {
  const turn = useSharedValue(0);

  useEffect(() => {
    turn.value = withRepeat(
      withTiming(DOTS.length, { duration: DOT_HOP_IN_MS * DOTS.length, easing: Easing.linear }),
      -1,
    );
  }, [turn]);

  return (
    <View
      accessibilityLabel="Yuna está escrevendo"
      style={{ width: SLOT * (DOTS.length - 1) + SIZE, height: SIZE + JUMP, marginVertical: 2 }}
    >
      {DOTS.map((index) => (
        <Dot key={index} index={index} turn={turn} />
      ))}
    </View>
  );
}
