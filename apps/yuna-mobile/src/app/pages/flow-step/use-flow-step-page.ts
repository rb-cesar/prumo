import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { type FlowDiagram, type FlowNode, removeBlock, removeStep } from "trama-engine/editor";
import { entryOf } from "@/app/shared/flows/catalog";
import { incomingOf, stepData } from "@/app/shared/flows/diagram-steps";
import { type FieldContext, fieldsOf } from "@/app/shared/flows/fields";
import { SERVICES } from "@/app/shared/flows/services";
import { useConnectionChoices } from "@/queries/connection.queries";
import { useMilestoneQueries } from "@/queries/milestone.queries";
import { useTaskQueries } from "@/queries/task.queries";
import { flowStepMapper, itemsOf } from "./flow-step.mapper";
import { useStepDraft } from "./use-step-draft";

export type StepTab = "input" | "settings" | "output";

const EMPTY: FlowDiagram = { nodes: [], edges: [] };

export function useFlowStepPage() {
  const params = useLocalSearchParams<{ flowId: string; nodeId: string }>();
  const { flowId = "", nodeId = "" } = params;
  const step = useStepDraft(flowId, nodeId);
  const choices = useConnectionChoices();
  const tasks = useTaskQueries();
  const milestones = useMilestoneQueries();
  const [tab, setTab] = useState<StepTab>("settings");
  const [item, setItem] = useState(0);
  const { node } = step;
  const diagram = step.diagram ?? EMPTY;
  const goBack = () =>
    router.canGoBack()
      ? router.back()
      : router.replace({ pathname: "/flow/[flowId]", params: { flowId } });

  const entry = node ? entryOf(node) : null;
  const tested = step.result?.steps.find((candidate) => candidate.nodeId === nodeId) ?? null;
  const arrived = tested?.input ?? {};
  const data = node ? stepData(diagram, node, entry, arrived) : { list: null, fields: [] };
  const lists = node ? incomingOf(diagram, nodeId).filter((field) => field.kind === "list") : [];
  const context: FieldContext = {
    kinds: Object.fromEntries(data.fields.map(({ name, kind }) => [name, kind])),
    calendars: choices.calendars,
    spreadsheets: choices.spreadsheets,
    repositories: choices.repositories,
    tasks: tasks.all.map(({ id, title }) => ({ id, name: title })),
    milestones: milestones.milestones.map(({ id, title }) => ({ id, name: title })),
  };
  const isTrigger = entry?.service === "trigger";
  const listKey = entry?.listKey ?? null;
  const output = tested?.output ?? {};

  return {
    state: {
      status: step.status,
      tab,
      isRunning: step.isRunning,
      errorText: tested?.error ?? step.result?.errorByNodeId[nodeId] ?? step.errorText,
    },
    view:
      node === null
        ? null
        : {
            node,
            title: entry?.title ?? "Passo",
            service: entry ? SERVICES[entry.service].name : null,
            isTrigger,
            isCode: node.type === "node",
            context,
            fields: fieldsOf(node, context),
            sample: itemsOf(arrived, data.list)[item] ?? {},
            codeNames: data.fields.map((field) => field.name),
            input: flowStepMapper.toPage(arrived, data.list, item),
            output: flowStepMapper.toPage(output, listOfOutput(node, data.list, output), item),
            /** "Uma vez" ou "em cada item", quando chega uma lista e a ação sabe percorrer. */
            perItem:
              listKey === null || lists.length === 0
                ? null
                : [
                    { value: "", label: "Uma vez" },
                    ...lists.map(({ name }) => ({ value: name, label: `Em cada item de ${name}` })),
                  ],
            list: data.list ?? "",
          },
    controls: {
      goBack,
      reload: step.reload,
      showTab: setTab,
      showItem: setItem,
    },
    actions: {
      changeSettings(settings: Record<string, unknown>): void {
        if (node) step.change({ ...node, settings } as FlowNode);
      },
      changeList(name: string): void {
        if (!node || listKey === null) return;
        const settings = { ...node.settings, [listKey]: name === "" ? null : name };
        step.change({ ...node, settings } as FlowNode);
      },
      changeAsksFirst(asksFirst: boolean): void {
        if (node) step.change({ ...node, asksFirst });
      },
      async execute(): Promise<void> {
        await step.run();
        setTab("output");
      },
      remove(): void {
        const drop = isTrigger ? removeBlock : removeStep;
        const confirm = async () => {
          if (await step.removeWith((current) => drop(current, nodeId))) goBack();
        };
        Alert.alert("Tirar este passo?", "O que foi preenchido nele se perde.", [
          { text: "Cancelar", style: "cancel" },
          { text: "Tirar", style: "destructive", onPress: () => void confirm() },
        ]);
      },
    },
  };
}

/** A saída por item é a própria lista; uma busca mostra os itens que achou. */
function listOfOutput(node: FlowNode, list: string | null, output: Record<string, unknown>) {
  if (node.type === "node") return list;
  const found = Object.keys(output).filter((name) => Array.isArray(output[name]));
  return found.at(-1) ?? null;
}
