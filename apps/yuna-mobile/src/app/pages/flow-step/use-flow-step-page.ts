import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  actionOf,
  type FlowDiagram,
  type FlowNode,
  incomingOf,
  type ParamContext,
  stepData,
  visibleParams,
} from "trama-engine/editor";
import { lookOf, SERVICES, serviceOf } from "@/app/shared/flows/services";
import { useConnectionChoices } from "@/queries/connection.queries";
import { useMilestoneQueries } from "@/queries/milestone.queries";
import { useTaskQueries } from "@/queries/task.queries";
import type { StepTab } from "./components/step-tabs";
import { flowStepMapper, itemsOf } from "./flow-step.mapper";
import { useStepDraft } from "./use-step-draft";

const EMPTY: FlowDiagram = { nodes: [], edges: [] };

export function useFlowStepPage() {
  const params = useLocalSearchParams<{ flowId: string; nodeId: string }>();
  const { flowId = "", nodeId = "" } = params;
  const step = useStepDraft(flowId, nodeId);
  const choices = useConnectionChoices();
  const tasks = useTaskQueries();
  const milestones = useMilestoneQueries();
  const [tab, setTab] = useState<StepTab>("settings");
  const { node } = step;
  const diagram = step.diagram ?? EMPTY;
  const goBack = () =>
    router.canGoBack()
      ? router.back()
      : router.replace({ pathname: "/flow/[flowId]", params: { flowId } });

  const action = node ? actionOf(node) : null;
  const tested = step.result?.steps.find((candidate) => candidate.nodeId === nodeId) ?? null;
  const arrived = tested?.input ?? {};
  const data = node ? stepData(diagram, node, action, arrived) : { list: null, fields: [] };
  const lists = node ? incomingOf(diagram, nodeId).filter((field) => field.kind === "list") : [];
  const context: ParamContext = {
    kinds: Object.fromEntries(data.fields.map(({ name, kind }) => [name, kind])),
    calendars: choices.calendars,
    spreadsheets: choices.spreadsheets,
    repositories: choices.repositories,
    tasks: tasks.all.map(({ id, title }) => ({ id, name: title })),
    milestones: milestones.milestones.map(({ id, title }) => ({ id, name: title })),
  };
  const isTrigger = action?.family === "input";
  const listKey = action?.listKey ?? null;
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
            title: action?.title ?? "Passo",
            service: action ? SERVICES[serviceOf(action)].name : null,
            look: action ? lookOf(action) : null,
            isTrigger,
            isCode: node.type === "node",
            context,
            params: visibleParams(action?.params ?? [], node.settings as Record<string, unknown>),
            sample: itemsOf(arrived, data.list)[0] ?? {},
            codeNames: data.fields.map((field) => field.name),
            input: flowStepMapper.toItems(arrived, data.list),
            output: flowStepMapper.toItems(output, listOfOutput(node, data.list, output)),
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
        // No código o resultado aparece embaixo dele.
        if (node?.type !== "node") setTab("output");
      },
      async remove(): Promise<void> {
        if (await step.remove()) goBack();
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
