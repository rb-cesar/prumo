import "@xyflow/react/dist/base.css";
import { Background, BackgroundVariant, ReactFlow } from "@xyflow/react";
import { BlockNode } from "./block-node";
import { CanvasZoom } from "./canvas-zoom";
import { CanvasActionsProvider } from "./use-canvas-actions";
import { type FlowCanvasProps, useFlowCanvas } from "./use-flow-canvas";
import { WireEdge } from "./wire-edge";

const NODE_TYPES = { block: BlockNode };
const EDGE_TYPES = { wire: WireEdge };
/** Como o diagrama inteiro aparece na tela. */
export const FIT_VIEW = { maxZoom: 1, padding: "8%" } as const;

/**
 * O diagrama, com o React Flow: arrastar, aproximar com dois dedos e ligar os blocos. Precisa de um
 * `ReactFlowProvider` em volta.
 */
export function FlowCanvas(props: FlowCanvasProps) {
  const { view, canvasActions, actions } = useFlowCanvas(props);
  return (
    <CanvasActionsProvider value={canvasActions}>
      <ReactFlow
        className="flow-canvas"
        aria-label="Diagrama do fluxo"
        nodes={view.nodes}
        edges={view.edges}
        nodeTypes={NODE_TYPES}
        edgeTypes={EDGE_TYPES}
        onNodesChange={actions.changeNodes}
        onNodeDragStop={actions.stopDragging}
        onNodeClick={actions.tapNode}
        onEdgeClick={actions.tapEdge}
        onPaneClick={props.onTapPane}
        onConnect={actions.connect}
        onConnectEnd={actions.onConnectEnd}
        // Tocar numa saída e depois num bloco é da tela: vale o bloco inteiro, não só o encaixe.
        connectOnClick={false}
        nodesFocusable={false}
        edgesFocusable={false}
        deleteKeyCode={null}
        minZoom={0.4}
        maxZoom={1.6}
        nodeDragThreshold={6}
        fitView
        fitViewOptions={FIT_VIEW}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} />
      </ReactFlow>
      <CanvasZoom fitOptions={FIT_VIEW} />
    </CanvasActionsProvider>
  );
}
