/*
 * O diagrama na mão: onde está a vista e cada card. Tudo mora em valores compartilhados, que a tela
 * lê sem redesenhar os componentes a cada movimento do dedo.
 */

import { useCallback, useEffect, useState } from "react";
import { useSharedValue, withTiming } from "react-native-reanimated";
import {
  fitView,
  onScreen,
  type Point,
  type Port,
  type Positions,
  type View,
  zoomAround,
} from "./geometry";
import type { Tile } from "./types";

export type Draft = { from: string; port: Port; to: Point } | null;

const MOVE_MS = 180;

export function useCanvas(tiles: Tile[]) {
  const view = useSharedValue<View>({ x: 0, y: 0, k: 1 });
  const positions = useSharedValue<Positions>({});
  const draft = useSharedValue<Draft>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [isFitted, setIsFitted] = useState(false);
  const stored = JSON.stringify(tiles.map(({ id, position }) => [id, position]));

  useEffect(() => {
    positions.value = Object.fromEntries(
      (JSON.parse(stored) as [string, Point][]).map(([id, position]) => [id, position]),
    );
  }, [stored, positions]);

  const seeAll = useCallback(
    (animated = true) => {
      const next = fitView(Object.values(positions.value), size.width, size.height);
      view.value = animated ? withTiming(next, { duration: MOVE_MS }) : next;
    },
    [positions, view, size],
  );

  // Uma vez, quando a tela tem tamanho e o fluxo chegou.
  useEffect(() => {
    if (isFitted || size.width === 0 || tiles.length === 0) return;
    seeAll(false);
    setIsFitted(true);
  }, [isFitted, size, tiles.length, seeAll]);

  return {
    view,
    positions,
    draft,
    size,
    resize: (width: number, height: number) => setSize({ width, height }),
    seeAll,
    zoomBy(factor: number): void {
      const center = { x: size.width / 2, y: size.height / 2 };
      const next = zoomAround(view.value, view.value.k * factor, center);
      view.value = withTiming(next, { duration: MOVE_MS });
    },
    /** Traz um card novo para dentro da tela. */
    reveal(position: Point): void {
      const at = onScreen(position, view.value);
      const within = (value: number, low: number, high: number) =>
        Math.min(high, Math.max(low, value)) - value;
      const dx = within(at.x, 40, size.width - 140);
      const dy = within(at.y, 60, size.height - 220);
      if (dx === 0 && dy === 0) return;
      const { x, y, k } = view.value;
      view.value = withTiming({ x: x + dx, y: y + dy, k }, { duration: MOVE_MS });
    },
  };
}

export type Canvas = ReturnType<typeof useCanvas>;
