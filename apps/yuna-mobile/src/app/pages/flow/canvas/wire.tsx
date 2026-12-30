import { View } from "react-native";
import Animated, { useAnimatedProps, useAnimatedStyle } from "react-native-reanimated";
import { Path } from "react-native-svg";
import { Glyph } from "@/app/components/atoms/glyph";
import { GLYPHS } from "@/app/components/atoms/glyph-paths";
import { Text } from "@/app/components/atoms/text";
import { colors } from "@/app/styles/tokens";
import { curve, intoOf, onScreen, outOf, type Port, STUB_LENGTH } from "./geometry";
import type { CanvasLink } from "./types";
import type { Canvas } from "./use-canvas";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const IDLE = "#6A7089";

type Props = { link: CanvasLink; canvas: Canvas; isSelected: boolean };

/** O fio e a ponta dele, desenhados já nas medidas da tela. */
export function Wire({ link, canvas, isSelected }: Props) {
  const { view, positions } = canvas;
  const color = isSelected ? colors.ink : link.count === null ? IDLE : colors.accent;
  const ends = () => {
    "worklet";
    const from = positions.value[link.from];
    const to = positions.value[link.to];
    if (!from || !to) return null;
    return {
      from: onScreen(outOf(from, link.port), view.value),
      to: onScreen(intoOf(to), view.value),
    };
  };
  const line = useAnimatedProps(() => {
    const at = ends();
    if (!at) return { d: "" };
    return { d: curve(at.from, { x: at.to.x - 3, y: at.to.y }, view.value.k) };
  });
  const arrow = useAnimatedProps(() => {
    const at = ends();
    if (!at) return { d: "" };
    const { x, y } = at.to;
    return { d: `M${x - 9} ${y - 5}L${x - 1} ${y}L${x - 9} ${y + 5}z` };
  });

  return (
    <>
      <AnimatedPath animatedProps={line} fill="none" stroke={color} strokeWidth={2.5} />
      <AnimatedPath animatedProps={arrow} fill={color} />
    </>
  );
}

/** O fio que está sendo puxado. */
export function DraftWire({ canvas }: { canvas: Canvas }) {
  const { view, positions, draft } = canvas;
  const line = useAnimatedProps(() => {
    const pulled = draft.value;
    const from = pulled ? positions.value[pulled.from] : null;
    if (!pulled || !from) return { d: "" };
    const start = onScreen(outOf(from, pulled.port), view.value);
    return { d: curve(start, onScreen(pulled.to, view.value), view.value.k) };
  });

  return (
    <AnimatedPath
      animatedProps={line}
      fill="none"
      stroke={colors.accent}
      strokeWidth={2.5}
      strokeDasharray="6 5"
    />
  );
}

/** Quantos itens passaram por um fio. */
export function WireCount({ link, canvas }: { link: CanvasLink; canvas: Canvas }) {
  const { view, positions } = canvas;
  const style = useAnimatedStyle(() => {
    const from = positions.value[link.from];
    const to = positions.value[link.to];
    if (!from || !to) return { opacity: 0 };
    const start = onScreen(outOf(from, link.port), view.value);
    const end = onScreen(intoOf(to), view.value);
    return {
      opacity: 1,
      transform: [
        { translateX: (start.x + end.x) / 2 - 16 },
        { translateY: (start.y + end.y) / 2 - 10 },
      ],
    };
  });
  if (link.count === null) return null;

  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0 }, style]}>
      <View className="rounded-full bg-bg px-2">
        <Text variant="strong" className="text-[10px] text-accent">
          {link.count === 1 ? "1 item" : `${link.count} itens`}
        </Text>
      </View>
    </Animated.View>
  );
}

type StubProps = { id: string; port: Port; canvas: Canvas };

/** O "+" ao lado de uma saída sem fio. */
export function Stub({ id, port, canvas }: StubProps) {
  const { view, positions } = canvas;
  const style = useAnimatedStyle(() => {
    const at = positions.value[id];
    if (!at) return { opacity: 0 };
    const out = outOf(at, port);
    const { x, y, k } = view.value;
    return {
      opacity: 1,
      transform: [{ translateX: out.x * k + x }, { translateY: out.y * k + y }, { scale: k }],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: "absolute", left: 0, top: 0, width: 0, height: 0, transformOrigin: "0 0" },
        style,
      ]}
    >
      <View
        style={{
          position: "absolute",
          left: 7,
          top: -1,
          width: STUB_LENGTH - 30,
          height: 2,
          backgroundColor: IDLE,
        }}
      />
      <View
        style={{
          position: "absolute",
          left: STUB_LENGTH - 24,
          top: -12,
          width: 24,
          height: 24,
          borderWidth: 1.5,
          borderColor: IDLE,
          borderRadius: 6,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.bg,
        }}
      >
        <Glyph path={GLYPHS.plus} color={colors.muted} size={16} strokeWidth={2.2} />
      </View>
    </Animated.View>
  );
}
