/* O diagrama em miniatura, só com o formato: caixas da cor da família e as linhas entre elas. */

import type { FlowBlockFamily, FlowDiagram, InspectedBlock } from "@/controllers/flow.controller";

export const MINI_WIDTH = 104;
export const MINI_HEIGHT = 112;
export const BOX_WIDTH = 34;
export const BOX_HEIGHT = 14;

type Point = { x: number; y: number };
export type MiniDiagram = {
  boxes: Array<Point & { id: string; family: FlowBlockFamily }>;
  wires: Array<{ id: string; path: string }>;
};

const MARGIN = 9;

/** Põe `value`, que vai de `min` a `max`, dentro do desenho. Tudo no mesmo lugar fica no centro. */
function placeIn(size: number, boxSize: number, values: readonly number[]) {
  const min = Math.min(...values);
  const range = Math.max(...values) - min;
  const room = size - boxSize - 2 * MARGIN;
  return (value: number) =>
    range === 0 ? (size - boxSize) / 2 : MARGIN + ((value - min) / range) * room;
}

function wirePath(from: Point, to: Point): string {
  const start = { x: from.x + BOX_WIDTH / 2, y: from.y + BOX_HEIGHT };
  const end = { x: to.x + BOX_WIDTH / 2, y: to.y };
  const middle = (start.y + end.y) / 2;
  return `M${start.x} ${start.y}C${start.x} ${middle} ${end.x} ${middle} ${end.x} ${end.y}`;
}

export function miniDiagramOf(
  blocks: readonly InspectedBlock[],
  edges: FlowDiagram["edges"],
): MiniDiagram {
  const positions = blocks.map((block) => block.node.position);
  const placeX = placeIn(
    MINI_WIDTH,
    BOX_WIDTH,
    positions.map(({ x }) => x),
  );
  const placeY = placeIn(
    MINI_HEIGHT,
    BOX_HEIGHT,
    positions.map(({ y }) => y),
  );
  const boxes = blocks.map(({ node, family }) => ({
    id: node.id,
    family,
    x: placeX(node.position.x),
    y: placeY(node.position.y),
  }));
  return {
    boxes,
    wires: edges.flatMap(({ from, port, to }) => {
      const start = boxes.find((box) => box.id === from);
      const end = boxes.find((box) => box.id === to);
      if (start === undefined || end === undefined) return [];
      return [{ id: `${from}:${port}:${to}`, path: wirePath(start, end) }];
    }),
  };
}
