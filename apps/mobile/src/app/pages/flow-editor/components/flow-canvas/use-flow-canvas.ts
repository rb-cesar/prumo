import {
  type Connection,
  type OnConnectEnd,
  type OnNodesChange,
  useReactFlow,
} from "@xyflow/react";
import { useEffect, useMemo, useState } from "react";
import type { FlowBlockFamily, FlowEdge, FlowNode, FlowPort } from "trama-engine/editor";
import {
  type BlockNode,
  blockNodes,
  type CanvasBlock,
  type CanvasEdge,
  type WireEdge,
  wireEdges,
} from "./canvas-elements";

type Position = FlowNode["position"];

export type FlowCanvasProps = {
  blocks: readonly CanvasBlock[];
  edges: readonly CanvasEdge[];
  onTapBlock: (nodeId: string) => void;
  onTapPort: (nodeId: string, port: FlowPort) => void;
  onTapEdge: (edge: FlowEdge) => void;
  onTapPane: () => void;
  onMoveBlock: (nodeId: string, position: Position) => void;
  onConnect: (edge: FlowEdge) => void;
  /** Uma saída arrastada até um lugar vazio. */
  onDropPort: (from: string, port: FlowPort, position: Position) => void;
  onInsertInEdge: (edge: FlowEdge) => void;
  onAddAfter: (nodeId: string, port: FlowPort, family?: FlowBlockFamily) => void;
  onRemoveEdge: (edge: FlowEdge) => void;
};

/** A grade em que um bloco solto encaixa. */
const snap = (value: number) => Math.round(value / 8) * 8;

export function useFlowCanvas(props: FlowCanvasProps) {
  const { blocks, edges, onTapPort, onInsertInEdge, onAddAfter, onRemoveEdge } = props;
  const { screenToFlowPosition } = useReactFlow();
  // Enquanto um bloco é arrastado, a posição dele vive só aqui; ao soltar, vai para o diagrama.
  const [nodes, setNodes] = useState<BlockNode[]>(() => blockNodes(blocks, []));

  useEffect(() => setNodes((current) => blockNodes(blocks, current)), [blocks]);

  const changeNodes: OnNodesChange<BlockNode> = (changes) =>
    setNodes((current) => changes.applyTo(current));

  const onConnectEnd: OnConnectEnd = (event, { fromNode, fromHandle, toNode }) => {
    if (fromNode === null || toNode !== null) return;
    const pointer = "changedTouches" in event ? event.changedTouches[0] : event;
    if (pointer === undefined) return;
    props.onDropPort(
      fromNode.id,
      fromHandle.id as FlowPort,
      screenToFlowPosition({ x: pointer.clientX, y: pointer.clientY }),
    );
  };

  return {
    view: { nodes, edges: useMemo(() => wireEdges(edges), [edges]) },
    canvasActions: useMemo(
      () => ({
        tapPort: onTapPort,
        insertInEdge: onInsertInEdge,
        addAfter: onAddAfter,
        removeEdge: onRemoveEdge,
      }),
      [onTapPort, onInsertInEdge, onAddAfter, onRemoveEdge],
    ),
    actions: {
      changeNodes,
      stopDragging: (_event: unknown, { id, position }: BlockNode) =>
        props.onMoveBlock(id, { x: snap(position.x), y: snap(position.y) }),
      tapNode: (_event: unknown, node: BlockNode) => props.onTapBlock(node.id),
      tapEdge: (_event: unknown, { data }: WireEdge) => {
        if (data !== undefined) props.onTapEdge(data.edge);
      },
      connect: ({ source, sourceHandle, target }: Connection) =>
        props.onConnect({ from: source, port: sourceHandle as FlowPort, to: target }),
      onConnectEnd,
    },
  };
}
