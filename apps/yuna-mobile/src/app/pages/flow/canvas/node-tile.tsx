import { View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { Glyph } from "@/app/components/atoms/glyph";
import { GLYPHS } from "@/app/components/atoms/glyph-paths";
import { Text } from "@/app/components/atoms/text";
import { colors } from "@/app/styles/tokens";
import { NODE_SIZE, portHeight } from "./geometry";
import type { Tile } from "./types";
import type { Canvas } from "./use-canvas";

const PORT_COLOR = "#8C92AC";
const STATUS_COLORS = { done: colors.accent, failed: "#FF7A7A", waiting: colors.expense };

type Props = { tile: Tile; canvas: Canvas; isSelected: boolean };

function Ports({ tile }: { tile: Tile }) {
  return (
    <>
      {tile.ports.map((port) => (
        <View
          key={port}
          style={{
            position: "absolute",
            left: NODE_SIZE - 7,
            top: portHeight(port) - 7,
            width: 14,
            height: 14,
            borderRadius: 7,
            borderWidth: 2,
            borderColor: PORT_COLOR,
            backgroundColor: colors.bg,
          }}
        />
      ))}
      {tile.ports.length > 1
        ? tile.ports.map((port) => (
            <Text
              key={port}
              variant="muted"
              style={{ position: "absolute", left: NODE_SIZE + 8, top: portHeight(port) - 22 }}
            >
              {port === "yes" ? "sim" : "não"}
            </Text>
          ))
        : null}
    </>
  );
}

function Badge({ tile }: { tile: Tile }) {
  const mark = tile.status ?? (tile.hasWarning ? "waiting" : null);
  if (mark === null) return null;
  const isCheck = mark === "done";
  return (
    <View style={{ position: "absolute", right: 6, bottom: 4 }}>
      <Glyph
        path={isCheck ? GLYPHS.check : GLYPHS.warning}
        color={STATUS_COLORS[mark]}
        strokeWidth={isCheck ? 3 : 2.2}
      />
    </View>
  );
}

/** Um card do diagrama. Só desenha: quem sente o toque é o diagrama inteiro. */
export function NodeTile({ tile, canvas, isSelected }: Props) {
  const { view, positions } = canvas;
  const style = useAnimatedStyle(() => {
    const at = positions.value[tile.id] ?? tile.position;
    const { x, y, k } = view.value;
    return {
      transform: [{ translateX: at.x * k + x }, { translateY: at.y * k + y }, { scale: k }],
    };
  });
  const round = tile.isTrigger ? 44 : 18;
  const border = tile.status ? STATUS_COLORS[tile.status] : isSelected ? colors.ink : "#4A4F66";

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: "absolute", left: 0, top: 0, width: NODE_SIZE, transformOrigin: "0 0" },
        style,
      ]}
    >
      <View
        style={{
          width: NODE_SIZE,
          height: NODE_SIZE,
          alignItems: "center",
          justifyContent: "center",
          borderWidth: 2,
          borderColor: border,
          borderRadius: 18,
          borderTopLeftRadius: round,
          borderBottomLeftRadius: round,
          backgroundColor: colors.surface,
        }}
      >
        <Glyph path={tile.path} color={tile.color} size={40} strokeWidth={1.7} />
        <Badge tile={tile} />
      </View>
      {tile.isTrigger ? (
        <View style={{ position: "absolute", left: -26, top: 34 }}>
          <Glyph path={GLYPHS.start} color="#E8C677" />
        </View>
      ) : (
        <View
          style={{
            position: "absolute",
            left: -5,
            top: 34,
            width: 8,
            height: 20,
            borderRadius: 3,
            backgroundColor: "#6A7089",
          }}
        />
      )}
      <Ports tile={tile} />
      <View style={{ position: "absolute", left: -28, top: NODE_SIZE + 6, width: 144 }}>
        <Text variant="strong" className="text-center text-[15px]" numberOfLines={2}>
          {tile.title}
        </Text>
        <Text variant="muted" className="text-center text-[13px]" numberOfLines={1}>
          {tile.subtitle}
        </Text>
      </View>
    </Animated.View>
  );
}
