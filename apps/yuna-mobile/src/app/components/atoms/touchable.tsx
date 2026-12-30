import { type ComponentRef, useRef, useState } from "react";
import { Pressable, type PressableProps, StyleSheet, View } from "react-native";
import { TOUCH_WAVE_IN_MS } from "@/app/styles/motion";
import { colors } from "@/app/styles/tokens";
import { WaterDrop } from "./water-drop";
import type { Drop } from "./water-wave";

type Props = Omit<PressableProps, "children"> & {
  children?: React.ReactNode;
  /** A cor da onda: a que aparece sobre o fundo do botão. */
  wave?: keyof typeof colors;
};

/**
 * Tudo que se toca no app: a ação é na hora e a gota responde onde o dedo encostou. O canto
 * arredondado do `className` também recorta a onda.
 */
export function Touchable({ children, onPressIn, wave = "accent", className, ...props }: Props) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const [drops, setDrops] = useState<(Drop & { id: number })[]>([]);
  const count = useRef(0);

  const splash = (pageX: number, pageY: number) =>
    box.current?.measure((_x, _y, width, height, left, top) => {
      const within = (value: number, size: number) => Math.min(size, Math.max(0, value));
      count.current += 1;
      const id = count.current;
      const drop = { id, x: within(pageX - left, width), y: within(pageY - top, height) };
      setDrops((past) => [...past, { ...drop, width, height }]);
      setTimeout(() => setDrops((past) => past.filter((one) => one.id !== id)), TOUCH_WAVE_IN_MS);
    });

  return (
    <Pressable
      {...props}
      ref={box}
      className={`overflow-hidden ${className ?? ""}`}
      onPressIn={(event) => {
        splash(event.nativeEvent.pageX, event.nativeEvent.pageY);
        onPressIn?.(event);
      }}
    >
      {children}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
        {drops.map((drop) => (
          <WaterDrop key={drop.id} drop={drop} color={colors[wave]} />
        ))}
      </View>
    </Pressable>
  );
}
