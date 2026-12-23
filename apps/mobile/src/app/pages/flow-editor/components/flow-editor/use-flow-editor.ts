import type { Milestone } from "@prumo/shared/schemas/milestone.schema";
import { useCallback, useMemo, useState } from "react";
import {
  addBlock as addBlockTo,
  type BlockPlace,
  type Flow,
  type FlowDiagram,
  type FlowEdge,
  type FlowNode,
  type FlowNodeType,
  type FlowPort,
  type FlowProblem,
  fillScript,
  inspectDiagram,
  link,
  listBlockTypes,
  removeBlock,
  removeEdge,
  replaceBlock,
} from "trama-engine/editor";
import { useNotice } from "@/app/components/molecules/notice";
import { flowBlockMapper } from "@/app/shared/flow-block.mapper";
import { type FlowFailure, flowFailureText } from "@/app/shared/flow-texts";
import { useFlowQueries } from "@/queries/flow.queries";
import { canvasBlocks, canvasEdges, type Focus, paletteOf } from "./canvas-view";
import { useBlockPlaces } from "./use-block-places";
import { useDiagramDraft } from "./use-diagram-draft";
import { useFlowTest } from "./use-flow-test";

/** Os blocos que existem não mudam com o app aberto. */
const BLOCK_TYPES = listBlockTypes();

export type FlowEditorProps = { flow: Flow; milestones: readonly Milestone[] };

function stateTextOf(isOn: boolean, problem: FlowProblem | null): string {
  if (!isOn) return "Desligado";
  return problem === null ? "Ligado" : "Pausado: diagrama incompleto";
}

export function useFlowEditor({ flow, milestones }: FlowEditorProps) {
  const flows = useFlowQueries();
  const notice = useNotice();
  const fail = (reason: FlowFailure) => notice.say(flowFailureText(reason));
  const draft = useDiagramDraft(flow, fail);
  const flowTest = useFlowTest(notice.say);
  const places = useBlockPlaces(draft.diagram);
  const [focus, setFocus] = useState<Focus>(null);

  const { diagram, errorByNodeId } = draft;
  const inspected = useMemo(() => inspectDiagram(diagram, errorByNodeId), [diagram, errorByNodeId]);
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
    const outcome = link(diagram, edge);
    if (outcome.ok) draft.change(outcome.diagram);
    else fail(outcome.reason);
    focusOn(null);
  }

  function addBlock(type: FlowNodeType, place: BlockPlace): void {
    const added = addBlockTo(diagram, type, place);
    draft.change(added.diagram);
    const node = added.diagram.nodes.find((candidate) => candidate.id === added.nodeId);
    if (node !== undefined) openNode(node);
  }

  /** O problema de um bloco aparece na folha dele; o do diagrama, num recado. */
  function showProblem({ reason, nodeId }: FlowProblem, { nodes }: FlowDiagram): void {
    const node = nodes.find((candidate) => candidate.id === nodeId);
    if (node === undefined) fail(reason);
    else openNode(node);
  }

  async function test(): Promise<void> {
    focusOn(null);
    const settled = await draft.settle();
    if (!settled.ok) {
      fail(settled.reason);
      return;
    }
    const ready = inspectDiagram(settled.diagram, settled.errorByNodeId);
    if (ready.problem === null) flowTest.start(ready);
    else showProblem(ready.problem, settled.diagram);
  }

  async function toggleActive(): Promise<void> {
    if (isOn) {
      const outcome = await flows.turnOff(flow.id);
      if (!outcome.ok) fail(outcome.reason);
      return;
    }
    const settled = await draft.settle();
    const outcome = settled.ok
      ? await flows.turnOn({ ...flow, diagram: settled.diagram })
      : settled;
    if (!outcome.ok) fail(outcome.reason);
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
      blockTypes: BLOCK_TYPES,
      openBlock:
        openBlock === null
          ? null
          : {
              block: openBlock,
              view: flowBlockMapper.toView(openBlock, milestones),
              problemText:
                inspected.problem?.nodeId === openBlock.node.id
                  ? flowFailureText(inspected.problem.reason)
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
        if (node !== undefined) draft.change(replaceBlock(diagram, { ...node, position }));
      },
      changeBlock(node: FlowNode): void {
        const next = replaceBlock(diagram, node);
        if (node.type === "script") draft.changeQuietly(next);
        else draft.change(next);
      },
      fillScript: (nodeId: string) => draft.change(fillScript(diagram, nodeId)),
      removeBlock(nodeId: string): void {
        draft.change(removeBlock(diagram, nodeId));
        focusOn(null);
      },
      removeEdge(edge: FlowEdge): void {
        draft.change(removeEdge(diagram, edge));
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
