import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { Alert } from "react-native";
import {
  type BlockPlace,
  canStartNow,
  type FlowDiagram,
  type FlowEdge,
  type FlowPort,
  removeEdge,
  removeStep,
} from "trama-engine/editor";
import { failureMapper } from "@/app/shared/failure.mapper";
import { type CatalogEntry, entryOf } from "@/app/shared/flows/catalog";
import { addStep, addTrigger, connectSteps } from "@/app/shared/flows/diagram-steps";
import { useFlowQueries } from "@/queries/flow.queries";
import { type Hit, onScreen, type Point, placeAfter } from "./canvas/geometry";
import { useCanvas } from "./canvas/use-canvas";
import type { CanvasEvents } from "./canvas/use-canvas-gestures";
import { flowViewMapper } from "./flow-view.mapper";
import { useExecution } from "./use-execution";

/** De onde o card novo sai: de uma saída, do meio de um fio ou de lugar nenhum. */
export type Picking = { from?: { id: string; port: FlowPort }; at?: Point; between?: FlowEdge };

export type Selection = { kind: "node"; id: string } | { kind: "wire"; index: number } | null;

const DOUBLE_TAP_MS = 400;
const EMPTY: FlowDiagram = { nodes: [], edges: [] };

export function useFlowPage() {
  const { flowId = "" } = useLocalSearchParams<{ flowId: string }>();
  const flows = useFlowQueries();
  const execution = useExecution(flowId);
  const flow = flows.detailOf(flowId);
  const diagram = flow?.diagram ?? EMPTY;
  const tiles = flowViewMapper.toTiles(diagram, execution.steps);
  const links = flowViewMapper.toLinks(diagram, execution.steps);
  const canvas = useCanvas(tiles);
  const [picking, setPicking] = useState<Picking | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const [isEditingName, setIsEditingName] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const lastTap = useRef({ id: "", at: 0 });
  const trigger = diagram.nodes.find((node) => entryOf(node)?.service === "trigger") ?? null;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/automations"));
  const openStep = (nodeId: string) => {
    setSelection(null);
    router.push({ pathname: "/flow-step/[flowId]/[nodeId]", params: { flowId, nodeId } });
  };

  function report(outcome: { ok: boolean; reason?: string }): boolean {
    setMessage(outcome.ok ? null : failureMapper.toText(outcome.reason ?? ""));
    return outcome.ok;
  }

  async function save(next: FlowDiagram): Promise<void> {
    report(await flows.edit(flowId, { diagram: next }));
  }

  /** Muda o desenho: o que a execução mostrava deixa de valer. */
  function change(next: FlowDiagram): void {
    execution.clear();
    setSelection(null);
    void save(next);
  }

  function tapNode(id: string): void {
    const isDouble = lastTap.current.id === id && Date.now() - lastTap.current.at < DOUBLE_TAP_MS;
    lastTap.current = { id, at: Date.now() };
    if (isDouble) openStep(id);
    else setSelection({ kind: "node", id });
  }

  function tap(hit: Hit): void {
    if (hit.kind === "port") pick({ from: { id: hit.id, port: hit.port } });
    else if (hit.kind === "wire") setSelection({ kind: "wire", index: hit.index });
    else if (hit.kind === "node") tapNode(hit.id);
    else setSelection(null);
  }

  function pick(next: Picking): void {
    setSelection(null);
    setPicking(next);
  }

  const events: CanvasEvents = {
    onTap: tap,
    onPanned: () => setSelection(null),
    onMoved(id, position) {
      const nodes = diagram.nodes.map((node) => (node.id === id ? { ...node, position } : node));
      void save({ ...diagram, nodes });
    },
    onDropped(from, port, to, at) {
      if (to === null || to === from) return pick({ from: { id: from, port }, at });
      const outcome = connectSteps(diagram, { from, port, to });
      if (outcome.ok) change(outcome.diagram);
      else setMessage("Esse fio não dá: o fluxo não pode dar volta nem repetir ligação.");
    },
  };

  function placeOf(chosen: Picking): { place: BlockPlace; position: Point } {
    const taken = diagram.nodes.map((node) => node.position);
    const source = diagram.nodes.find((node) => node.id === chosen.from?.id);
    const dropped = chosen.at ? { x: chosen.at.x, y: chosen.at.y - 44 } : null;
    const position =
      dropped ?? placeAfter(taken, source?.position ?? null, chosen.from?.port ?? "out");
    if (chosen.between) return { place: { kind: "between", edge: chosen.between }, position };
    if (!chosen.from) return { place: { kind: "free", position }, position };
    const place = { kind: "after" as const, from: chosen.from.id, port: chosen.from.port };
    return { place, position };
  }

  /** O menu preso ao que está selecionado, nas medidas da tela. */
  function menuAt(): Point | null {
    if (selection === null) return null;
    if (selection.kind === "node") {
      const node = diagram.nodes.find((other) => other.id === selection.id);
      if (!node) return null;
      return onScreen({ x: node.position.x + 44, y: node.position.y }, canvas.view.value);
    }
    const edge = diagram.edges[selection.index];
    const from = diagram.nodes.find((node) => node.id === edge?.from);
    const to = diagram.nodes.find((node) => node.id === edge?.to);
    if (!from || !to) return null;
    const middle = {
      x: (from.position.x + 88 + to.position.x) / 2,
      y: (from.position.y + to.position.y + 88) / 2,
    };
    return onScreen(middle, canvas.view.value);
  }

  return {
    state: { status: flows.status, picking, selection, isEditingName, message },
    canvas,
    events,
    view: {
      flow:
        flow === null ? null : { id: flow.id, name: flow.name, isOn: flow.activeSince !== null },
      tiles,
      links,
      isEmpty: diagram.nodes.length === 0,
      needsTrigger: trigger === null,
      menuAt: menuAt(),
    },
    controls: {
      goBack,
      reload: flows.reload,
      openStep,
      add: () => pick({}),
      closePicker: () => setPicking(null),
      editName: () => setIsEditingName(true),
      closeName: () => setIsEditingName(false),
    },
    actions: {
      choose(entry: CatalogEntry): void {
        if (picking === null) return;
        const { place, position } = placeOf(picking);
        const added =
          entry.service === "trigger" ? addTrigger(diagram, entry) : addStep(diagram, entry, place);
        const nodes = added.diagram.nodes.map((node) =>
          node.id === added.nodeId ? { ...node, position } : node,
        );
        setPicking(null);
        change({ ...added.diagram, nodes });
        canvas.reveal(position);
      },
      removeNode: (nodeId: string) => change(removeStep(diagram, nodeId)),
      insertOnWire(index: number): void {
        const edge = diagram.edges[index];
        if (edge) pick({ from: { id: edge.from, port: edge.port }, between: edge });
      },
      removeWire(index: number): void {
        const edge = diagram.edges[index];
        if (edge) change(removeEdge(diagram, edge));
      },
      async execute(): Promise<void> {
        setSelection(null);
        const real = trigger !== null && canStartNow(trigger.type);
        report(await (real ? execution.run() : execution.test(diagram)));
      },
      async rename(name: string): Promise<void> {
        if (report(await flows.edit(flowId, { name }))) setIsEditingName(false);
      },
      async setActive(isOn: boolean): Promise<void> {
        report(await flows.setActive(flowId, isOn));
      },
      remove(): void {
        Alert.alert("Apagar esta automação?", "Não dá para desfazer.", [
          { text: "Cancelar", style: "cancel" },
          {
            text: "Apagar",
            style: "destructive",
            onPress: () => void flows.remove(flowId).then((outcome) => report(outcome) && goBack()),
          },
        ]);
      },
    },
  };
}
