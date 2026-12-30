import { useReactFlow } from "@xyflow/react";
import { BLOCK_WIDTH, type BlockPlace, type FlowNode, type FlowPort } from "trama-engine/editor";

type Position = FlowNode["position"];

/** Onde o bloco mostrado fica na tela: no alto, para a folha não o cobrir. */
const REVEAL_BELOW = 210;

const centeredAt = ({ x, y }: Position): Position => ({
  x: Math.round(x - BLOCK_WIDTH / 2),
  y: Math.round(y),
});

/** Os lugares do diagrama: onde um bloco novo entra e como trazer um deles à vista. */
export function useBlockPlaces() {
  const viewport = useReactFlow();
  return {
    /** Solto, no meio do que está à vista. */
    inView(): BlockPlace {
      const point = { x: window.innerWidth / 2, y: window.innerHeight / 3 };
      return { kind: "free", position: centeredAt(viewport.screenToFlowPosition(point)) };
    },
    /** Logo abaixo, ligado à saída dele. */
    after: (from: string, port: FlowPort): BlockPlace => ({ kind: "after", from, port }),
    /** Onde a ligação arrastada foi solta. */
    dropped: (from: string, port: FlowPort, position: Position): BlockPlace => ({
      kind: "after",
      from,
      port,
      position: centeredAt(position),
    }),
    reveal({ position }: FlowNode): void {
      const zoom = viewport.getZoom();
      const x = position.x + BLOCK_WIDTH / 2;
      void viewport.setCenter(x, position.y + REVEAL_BELOW / zoom, { zoom, duration: 200 });
    },
  };
}
