import { useReactFlow } from "@xyflow/react";
import type { FlowDiagram, FlowNode, FlowPort } from "@/controllers/flow.controller";
import { BLOCK_WIDTH, type BlockPlace } from "@/controllers/flow-editing.controller";

type Position = FlowNode["position"];

/** Onde o bloco mostrado fica na tela: no alto, para a folha não o cobrir. */
const REVEAL_BELOW = 210;

const centeredAt = ({ x, y }: Position): Position => ({
  x: Math.round(x - BLOCK_WIDTH / 2),
  y: Math.round(y),
});

/** Os lugares do diagrama: onde um bloco novo entra e como trazer um deles à vista. */
export function useBlockPlaces({ edges }: FlowDiagram) {
  const viewport = useReactFlow();
  return {
    /** Solto, no meio do que está à vista. */
    inView(): BlockPlace {
      const point = { x: window.innerWidth / 2, y: window.innerHeight / 3 };
      return { kind: "free", position: centeredAt(viewport.screenToFlowPosition(point)) };
    },
    /** Na primeira saída livre: a decisão continua pelo "sim" e, se ele já segue, pelo "não". */
    after(nodeId: string, ports: readonly FlowPort[]): BlockPlace {
      const isFree = (port: FlowPort) =>
        !edges.some((edge) => edge.from === nodeId && edge.port === port);
      return { kind: "after", from: nodeId, port: ports.find(isFree) ?? ports.at(-1) ?? "out" };
    },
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
