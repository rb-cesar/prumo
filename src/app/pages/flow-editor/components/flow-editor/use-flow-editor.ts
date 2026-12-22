import { useCallback, useMemo, useState } from "react";
import { useNotice } from "@/app/components/molecules/notice";
import { flowBlockView } from "@/app/shared/flow-block-display";
import { FLOW_REFUSAL_TEXTS } from "@/app/shared/flow-texts";
import {
  type Flow,
  type FlowDiagram,
  type FlowEdge,
  type FlowNode,
  type FlowNodeType,
  type FlowPort,
  type FlowProblem,
  useFlowController,
} from "@/controllers/flow.controller";
import { type BlockPlace, useFlowEditingController } from "@/controllers/flow-editing.controller";
import type { Milestone } from "@/schemas/milestone.schema";
import { canvasBlocks, canvasEdges, type Focus, paletteOf } from "./canvas-view";
import { useBlockPlaces } from "./use-block-places";
import { useDiagramDraft } from "./use-diagram-draft";
import { useFlowTest } from "./use-flow-test";

export type FlowEditorProps = { flow: Flow; milestones: readonly Milestone[] };

function stateTextOf(isOn: boolean, problem: FlowProblem | null): string {
  if (!isOn) return "Desligado";
  return problem === null ? "Ligado" : "Pausado: diagrama incompleto";
}

export function useFlowEditor({ flow, milestones }: FlowEditorProps) {
  const editing = useFlowEditingController();
  const flows = useFlowController();
  const draft = useDiagramDraft(flow);
  const notice = useNotice();
  const flowTest = useFlowTest(notice.say);
  const places = useBlockPlaces(draft.diagram);
  const [focus, setFocus] = useState<Focus>(null);

  const { diagram, errorByNodeId } = draft;
  const inspected = useMemo(
    () => editing.inspect(diagram, errorByNodeId),
    [editing, diagram, errorByNodeId],
  );
  const openBlock =
    focus?.kind === "block"
      ? (inspected.blocks.find((block) => block.node.id === focus.nodeId) ?? null)
      : null;
  const isOn = flow.activeSince !== null;

  /** Qualquer coisa que a pessoa faça tira o teste da tela. */
  const focusOn = useCallback(
    (next: Focus) => {
      flowTest.clear();
      setFocus(next);
    },
    [flowTest.clear],
  );

  function openNode(node: FlowNode): void {
    focusOn({ kind: "block", nodeId: node.id });
    places.reveal(node);
  }

  function connect(edge: FlowEdge): void {
    const outcome = editing.connect(diagram, edge);
    if (outcome.ok) draft.change(outcome.diagram);
    else notice.say(FLOW_REFUSAL_TEXTS[outcome.reason]);
    focusOn(null);
  }

  function addBlock(type: FlowNodeType, place: BlockPlace): void {
    const added = editing.add(diagram, type, place);
    draft.change(added.diagram);
    const node = added.diagram.nodes.find((candidate) => candidate.id === added.nodeId);
    if (node !== undefined) openNode(node);
  }

  /** O problema de um bloco aparece na folha dele; o do diagrama, num recado. */
  function showProblem({ reason, nodeId }: FlowProblem, { nodes }: FlowDiagram): void {
    const node = nodes.find((candidate) => candidate.id === nodeId);
    if (node === undefined) notice.say(FLOW_REFUSAL_TEXTS[reason]);
    else openNode(node);
  }

  async function test(): Promise<void> {
    focusOn(null);
    const settled = await draft.settle();
    const ready = editing.inspect(settled.diagram, settled.errorByNodeId);
    if (ready.problem === null) flowTest.start(ready);
    else showProblem(ready.problem, settled.diagram);
  }

  async function toggleActive(): Promise<void> {
    if (isOn) {
      await flows.turnOff(flow.id);
      return;
    }
    await draft.settle();
    const outcome = await flows.turnOn(flow.id);
    if (!outcome.ok) notice.say(FLOW_REFUSAL_TEXTS[outcome.reason]);
  }

  const { litIds } = flowTest;
  return {
    state: { focus, isTesting: flowTest.isRunning, canUndo: draft.canUndo },
    view: {
      isOn,
      isPaused: isOn && inspected.problem !== null,
      stateText: stateTextOf(isOn, inspected.problem),
      isEmpty: diagram.nodes.length === 0,
      noticeText: focus?.kind === "linking" ? "Agora toque no bloco de destino" : notice.text,
      blocks: useMemo(
        () => canvasBlocks(inspected, milestones, focus, litIds),
        [inspected, milestones, focus, litIds],
      ),
      edges: useMemo(() => canvasEdges(diagram, focus, litIds), [diagram, focus, litIds]),
      blockTypes: editing.blockTypes,
      openBlock:
        openBlock === null
          ? null
          : {
              block: openBlock,
              view: flowBlockView(openBlock, milestones),
              problemText:
                inspected.problem?.nodeId === openBlock.node.id
                  ? FLOW_REFUSAL_TEXTS[inspected.problem.reason]
                  : null,
            },
      palette:
        focus?.kind === "palette"
          ? paletteOf({
              place: focus.place,
              hasInput: inspected.blocks.some((block) => block.family === "input"),
            })
          : null,
    },
    controls: {
      close: () => focusOn(null),
      openSettings: () => focusOn({ kind: "settings" }),
      openPalette: () => focusOn({ kind: "palette", place: places.inView() }),
      openPaletteAfter: (nodeId: string, ports: readonly FlowPort[]) =>
        focusOn({ kind: "palette", place: places.after(nodeId, ports) }),
      openPaletteAt: (from: string, port: FlowPort, position: FlowNode["position"]) =>
        focusOn({ kind: "palette", place: places.dropped(from, port, position) }),
      openPaletteBetween: useCallback(
        (edge: FlowEdge) => focusOn({ kind: "palette", place: { kind: "between", edge } }),
        [focusOn],
      ),
      tapPort: useCallback(
        (from: string, port: FlowPort) => focusOn({ kind: "linking", from, port }),
        [focusOn],
      ),
      tapEdge: (edge: FlowEdge) => focusOn({ kind: "edge", edge }),
      tapBlock(nodeId: string): void {
        if (focus?.kind === "linking") {
          connect({ from: focus.from, port: focus.port, to: nodeId });
          return;
        }
        const node = diagram.nodes.find((candidate) => candidate.id === nodeId);
        if (node !== undefined) openNode(node);
      },
    },
    actions: {
      connect,
      pickBlock(type: FlowNodeType): void {
        if (focus?.kind === "palette") addBlock(type, focus.place);
      },
      moveBlock(nodeId: string, position: FlowNode["position"]): void {
        const node = diagram.nodes.find((candidate) => candidate.id === nodeId);
        if (node !== undefined) draft.change(editing.replace(diagram, { ...node, position }));
      },
      changeBlock(node: FlowNode): void {
        const next = editing.replace(diagram, node);
        if (node.type === "script") draft.changeQuietly(next);
        else draft.change(next);
      },
      fillScript: (nodeId: string) => draft.change(editing.fillScript(diagram, nodeId)),
      removeBlock(nodeId: string): void {
        draft.change(editing.removeNode(diagram, nodeId));
        focusOn(null);
      },
      removeEdge(edge: FlowEdge): void {
        draft.change(editing.removeEdge(diagram, edge));
        focusOn(null);
      },
      undo(): void {
        draft.undo();
        focusOn(null);
      },
      test,
      toggleActive,
    },
  };
}
