import type { Milestone } from "@prumo/shared/schemas/milestone.schema";
import { useCallback, useMemo, useState } from "react";
import {
  addBlock,
  type BlockPlace,
  connectBlocks,
  type Flow,
  type FlowBlockFamily,
  type FlowDiagram,
  type FlowEdge,
  type FlowNode,
  type FlowNodeType,
  type FlowPort,
  type FlowProblem,
  inspectDiagram,
  removeBlock,
  removeEdge,
  replaceBlock,
} from "trama-engine/editor";
import { useNotice } from "@/app/components/molecules/notice";
import { flowBlockMapper } from "@/app/shared/flow-block.mapper";
import { type FlowFailure, flowFailureText, flowProblemText } from "@/app/shared/flow-texts";
import { useFlowQueries } from "@/queries/flow.queries";
import { useTaskQueries } from "@/queries/task.queries";
import { canvasBlocks, canvasEdges, type Focus, paletteOf } from "./canvas-view";
import { useBlockPlaces } from "./use-block-places";
import { useDiagramDraft } from "./use-diagram-draft";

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
  const places = useBlockPlaces();
  const allTasks = useTaskQueries().matching("all");
  const [focus, setFocus] = useState<Focus>(null);
  const [isTesting, setIsTesting] = useState(false);

  const { diagram, errorByNodeId } = draft;
  const context = useMemo(() => ({ milestones, tasks: allTasks }), [milestones, allTasks]);
  const inspected = useMemo(() => inspectDiagram(diagram, errorByNodeId), [diagram, errorByNodeId]);
  const isOn = flow.activeSince !== null;

  /** A folha mostra o bloco no fluxo como ele fica se for salvo. */
  function openSheet() {
    if (focus?.kind !== "block") return null;
    // O que falta é lido do que está na folha, e não do que foi guardado antes.
    const { blocks, problem } = inspectDiagram(focus.diagram, errorByNodeId);
    const block = blocks.find((candidate) => candidate.node.id === focus.nodeId);
    return block === undefined ? null : { block, problem, diagram: focus.diagram };
  }

  function openNode(node: FlowNode, from: FlowDiagram = diagram): void {
    setFocus({ kind: "block", nodeId: node.id, diagram: from, isNew: false });
    places.reveal(node);
  }

  /** O bloco novo abre na folha e só entra no fluxo quando ela é salva. */
  function startBlock(type: FlowNodeType, place: BlockPlace): void {
    const added = addBlock(diagram, type, place);
    setFocus({ kind: "block", nodeId: added.nodeId, diagram: added.diagram, isNew: true });
  }

  function connect(edge: FlowEdge): void {
    const outcome = connectBlocks(diagram, edge);
    if (outcome.ok) draft.change(outcome.diagram);
    else fail(outcome.reason);
    setFocus(null);
  }

  function problemTextOf(problem: FlowProblem, from: FlowDiagram): string {
    const block = inspectDiagram(from).blocks.find(
      (candidate) => candidate.node.id === problem.nodeId,
    );
    const title = block === undefined ? "" : flowBlockMapper.toView(block, context).title;
    const arriving = block?.incoming.map((field) => field.name) ?? [];
    return flowProblemText(problem, title, arriving);
  }

  /** O que impede de ligar é dito aqui mesmo, e a folha do Node com o problema se abre. */
  function showProblem(problem: FlowProblem, settled: FlowDiagram): void {
    notice.say(problemTextOf(problem, settled));
    const node = settled.nodes.find((candidate) => candidate.id === problem.nodeId);
    if (node !== undefined) openNode(node, settled);
  }

  /** O teste vai até onde o fluxo chega, mesmo sem Action no fim. */
  async function runTest(): Promise<void> {
    const settled = await draft.settle();
    if (!settled.ok) {
      fail(settled.reason);
      return;
    }
    const { problem, blocks } = inspectDiagram(settled.diagram, settled.errorByNodeId);
    if (!blocks.some((block) => block.family === "input")) {
      fail("no-input");
      return;
    }
    const unfinished = blocks.find((block) => block.isIncomplete);
    if (unfinished !== undefined) {
      if (problem !== null) fail(problem.reason);
      openNode(unfinished.node, settled.diagram);
      return;
    }
    const traced = await flows.trace(settled.diagram);
    if (traced.ok) setFocus({ kind: "test", diagram: settled.diagram, steps: traced.data.steps });
    else fail(traced.reason);
  }

  async function test(): Promise<void> {
    setFocus(null);
    setIsTesting(true);
    await runTest();
    setIsTesting(false);
  }

  async function toggleActive(): Promise<void> {
    if (isOn) {
      const outcome = await flows.turnOff(flow.id);
      if (!outcome.ok) fail(outcome.reason);
      return;
    }
    const settled = await draft.settle();
    if (!settled.ok) {
      fail(settled.reason);
      return;
    }
    const { problem } = inspectDiagram(settled.diagram, settled.errorByNodeId);
    if (problem !== null) {
      showProblem(problem, settled.diagram);
      return;
    }
    const outcome = await flows.turnOn({ ...flow, diagram: settled.diagram });
    if (!outcome.ok) fail(outcome.reason);
  }

  const sheet = openSheet();
  return {
    state: { focus, isTesting, canUndo: draft.canUndo },
    view: {
      isOn,
      isPaused: isOn && inspected.problem !== null,
      stateText: stateTextOf(isOn, inspected.problem),
      isEmpty: diagram.nodes.length === 0,
      noticeText: focus?.kind === "linking" ? "Agora toque no Node de destino" : notice.text,
      blocks: useMemo(
        () => canvasBlocks(inspected, diagram.edges, context, focus),
        [inspected, diagram.edges, context, focus],
      ),
      edges: useMemo(() => canvasEdges(diagram, focus), [diagram, focus]),
      context,
      sheet:
        sheet === null || focus?.kind !== "block"
          ? null
          : {
              block: sheet.block,
              diagram: sheet.diagram,
              isNew: focus.isNew,
              view: flowBlockMapper.toView(sheet.block, context),
              problemText:
                !focus.isNew && sheet.problem?.nodeId === sheet.block.node.id
                  ? problemTextOf(sheet.problem, sheet.diagram)
                  : null,
            },
      palette:
        focus?.kind === "palette"
          ? paletteOf({
              place: focus.place,
              ...(focus.only && { only: focus.only }),
              hasInput: inspected.blocks.some((block) => block.family === "input"),
            })
          : null,
    },
    controls: {
      close: () => setFocus(null),
      openSettings: () => setFocus({ kind: "settings" }),
      openPalette: () => setFocus({ kind: "palette", place: places.inView() }),
      /** Um Node já abre a folha dele; uma Action pede primeiro o plugin. */
      addAfter(nodeId: string, family: FlowBlockFamily): void {
        const place = places.after(nodeId);
        if (family === "treatment") startBlock("node", place);
        else setFocus({ kind: "palette", place, only: family });
      },
      openPaletteAt: (from: string, port: FlowPort, position: FlowNode["position"]) =>
        setFocus({ kind: "palette", place: places.dropped(from, port, position) }),
      openPaletteBetween: useCallback(
        (edge: FlowEdge) => setFocus({ kind: "palette", place: { kind: "between", edge } }),
        [],
      ),
      tapPort: useCallback(
        (from: string, port: FlowPort) => setFocus({ kind: "linking", from, port }),
        [],
      ),
      tapEdge: (edge: FlowEdge) => setFocus({ kind: "edge", edge }),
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
        if (focus?.kind === "palette") startBlock(type, focus.place);
      },
      moveBlock(nodeId: string, position: FlowNode["position"]): void {
        const node = diagram.nodes.find((candidate) => candidate.id === nodeId);
        if (node !== undefined) draft.change(replaceBlock(diagram, { ...node, position }));
      },
      /** Muda só o que está na folha. */
      editBlock(node: FlowNode): void {
        setFocus((current) =>
          current?.kind === "block"
            ? { ...current, diagram: replaceBlock(current.diagram, node) }
            : current,
        );
      },
      saveBlock(): void {
        if (focus?.kind === "block") draft.change(focus.diagram);
        setFocus(null);
      },
      removeBlock(nodeId: string): void {
        draft.change(removeBlock(diagram, nodeId));
        setFocus(null);
      },
      removeEdge(edge: FlowEdge): void {
        draft.change(removeEdge(diagram, edge));
        setFocus(null);
      },
      undo(): void {
        draft.undo();
        setFocus(null);
      },
      test,
      toggleActive,
    },
  };
}
