import type { Milestone } from "@prumo/shared/schemas/milestone.schema";
import { useCallback, useMemo, useState } from "react";
import {
  addBlock,
  type BlockPlace,
  canStartNow,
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
  readInputsOf,
  removeBlock,
  removeEdge,
  replaceBlock,
  withTriggerExamples,
} from "trama-engine/editor";
import { useNotice } from "@/app/components/molecules/notice";
import { flowBlockMapper } from "@/app/shared/flow-block.mapper";
import { type FlowFailure, flowFailureText, flowProblemText } from "@/app/shared/flow-texts";
import { useFlowQueries } from "@/queries/flow.queries";
import { useFlowRunQueries } from "@/queries/flow-run.queries";
import { useSheetSamples } from "@/queries/spreadsheet.queries";
import { useTaskQueries } from "@/queries/task.queries";
import { canvasBlocks, canvasEdges, type Focus, paletteOf } from "./canvas-view";
import { spreadsheetIdsIn, triggerExampleOf } from "./trigger-examples";
import { useBlockPlaces } from "./use-block-places";
import { useDiagramDraft } from "./use-diagram-draft";

export type FlowEditorProps = { flow: Flow; milestones: readonly Milestone[] };

function stateTextOf(isOn: boolean, problem: FlowProblem | null): string {
  if (!isOn) return "Desligado";
  return problem === null ? "Ligado" : "Pausado: diagrama incompleto";
}

/** O exemplo do Trigger é só da tela: não vai para o desenho guardado. */
function withoutExample(node: FlowNode): FlowNode {
  if (
    node.type !== "task-trigger" &&
    node.type !== "milestone-trigger" &&
    node.type !== "sheets-trigger"
  ) {
    return node;
  }
  const { example: _shown, ...settings } = node.settings;
  return { ...node, settings } as FlowNode;
}

/** Os formulários na base nova apontam o que falta no próprio campo. */
const FORMS_WITH_FIELD_ERRORS: readonly FlowNodeType[] = [
  "condition",
  "filter",
  "map",
  "task-trigger",
  "task-action",
  "github-trigger",
  "github-action",
  "sheets-action",
  "drive-action",
];

const isShownInForm = (type: FlowNodeType, reason: FlowProblem["reason"]) =>
  FORMS_WITH_FIELD_ERRORS.includes(type) &&
  ["missing-data", "missing-text", "missing-choice"].includes(reason);

export function useFlowEditor({ flow, milestones }: FlowEditorProps) {
  const flows = useFlowQueries();
  const { recentRuns } = useFlowRunQueries();
  const notice = useNotice();
  const fail = (reason: FlowFailure) => notice.say(flowFailureText(reason));
  const draft = useDiagramDraft(flow, fail);
  const places = useBlockPlaces();
  const allTasks = useTaskQueries().matching("all");
  const [focus, setFocus] = useState<Focus>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [isRunning, setIsRunning] = useState(false);

  const { diagram, errorByNodeId } = draft;
  // A planilha escolhida na folha também conta, antes de ser salva.
  const sheets = useSheetSamples([
    ...new Set([
      ...spreadsheetIdsIn(diagram),
      ...(focus?.kind === "block" ? spreadsheetIdsIn(focus.diagram) : []),
    ]),
  ]);
  const context = useMemo(() => ({ milestones, tasks: allTasks }), [milestones, allTasks]);
  /** O diagrama com os dados das tarefas escolhidas, que é o que se mostra, lê e testa. */
  const prepare = useCallback(
    (from: FlowDiagram) =>
      withTriggerExamples(from, (node) =>
        triggerExampleOf(node, { tasks: allTasks, milestones, sheets }),
      ),
    [allTasks, milestones, sheets],
  );
  const shown = useMemo(() => prepare(diagram), [prepare, diagram]);
  const inspected = useMemo(() => inspectDiagram(shown, errorByNodeId), [shown, errorByNodeId]);
  const isOn = flow.activeSince !== null;

  /** A folha mostra o bloco no fluxo como ele fica se for salvo. */
  function openSheet() {
    if (focus?.kind !== "block") return null;
    // O que falta é lido do que está na folha, e não do que foi guardado antes.
    const sheetDiagram = prepare(focus.diagram);
    const { blocks, problem } = inspectDiagram(sheetDiagram, errorByNodeId);
    const block = blocks.find((candidate) => candidate.node.id === focus.nodeId);
    return block === undefined ? null : { block, problem, diagram: sheetDiagram };
  }

  function openNode(node: FlowNode, from: FlowDiagram = diagram): void {
    setFocus({ kind: "block", nodeId: node.id, diagram: from, isNew: false });
    places.reveal(node);
  }

  /** O bloco novo abre na folha e só entra no fluxo quando ela é salva. */
  function startBlock(type: FlowNodeType, place: BlockPlace): void {
    const added = addBlock(diagram, type, place);
    const { nodeId } = added;
    const node = added.diagram.nodes.find((candidate) => candidate.id === nodeId);
    let next = added.diagram;
    // Um Node que nasce ligado já lê os dados que a tela mostra.
    if (node?.type === "node") {
      const inputs = readInputsOf(prepare(next), nodeId);
      next = replaceBlock(next, { ...node, settings: { ...node.settings, inputs } });
    }
    setFocus({ kind: "block", nodeId, diagram: next, isNew: true });
  }

  function connect(edge: FlowEdge): void {
    const outcome = connectBlocks(diagram, edge, shown);
    if (outcome.ok) draft.change(outcome.diagram);
    else fail(outcome.reason);
    setFocus(null);
  }

  function problemTextOf(problem: FlowProblem, from: FlowDiagram): string {
    const block = inspectDiagram(prepare(from)).blocks.find(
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
    const tested = prepare(settled.diagram);
    const { problem, blocks } = inspectDiagram(tested, settled.errorByNodeId);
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
    const traced = await flows.trace(tested);
    if (traced.ok) setFocus({ kind: "test", diagram: tested, steps: traced.data.steps });
    else fail(traced.reason);
  }

  async function test(): Promise<void> {
    setFocus(null);
    setIsTesting(true);
    await runTest();
    setIsTesting(false);
  }

  /** Roda de verdade, agora: o fluxo inteiro, ou só o que leva até o Node aberto. */
  async function run(untilNodeId?: string): Promise<void> {
    setIsRunning(true);
    // O que está na folha também vale: é o que a pessoa está vendo.
    if (focus?.kind === "block") draft.change(focus.diagram);
    const settled = await draft.settle();
    const outcome = settled.ok ? await flows.runNow(flow.id, untilNodeId) : settled;
    if (!outcome.ok) fail(outcome.reason);
    else if (untilNodeId === undefined) {
      notice.say("Rodou. Toque num Node para ver o que entrou e saiu.");
    }
    setIsRunning(false);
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
    const { problem } = inspectDiagram(prepare(settled.diagram), settled.errorByNodeId);
    if (problem !== null) {
      showProblem(problem, settled.diagram);
      return;
    }
    const outcome = await flows.turnOn({ ...flow, diagram: settled.diagram });
    if (!outcome.ok) fail(outcome.reason);
  }

  const sheet = openSheet();
  return {
    state: { focus, isTesting, isRunning, canUndo: draft.canUndo },
    view: {
      isOn,
      canRun: diagram.nodes.some((node) => canStartNow(node.type)),
      runs: recentRuns.filter(({ run }) => run.flowId === flow.id),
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
                !focus.isNew &&
                sheet.problem?.nodeId === sheet.block.node.id &&
                !isShownInForm(sheet.block.node.type, sheet.problem.reason)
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
      /** Pergunta qual Node ou qual plugin; sem família, os dois cabem. */
      addAfter(nodeId: string, port: FlowPort, family?: FlowBlockFamily): void {
        const place = places.after(nodeId, port);
        setFocus({ kind: "palette", place, ...(family && { only: family }) });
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
            ? { ...current, diagram: replaceBlock(current.diagram, withoutExample(node)) }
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
      run,
      toggleActive,
    },
  };
}
