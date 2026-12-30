import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { type BlockPlace, canStartNow } from "trama-engine/editor";
import { failureMapper } from "@/app/shared/failure.mapper";
import type { CatalogEntry } from "@/app/shared/flows/catalog";
import { entryOf } from "@/app/shared/flows/catalog";
import { addStep, addTrigger, orderedSteps, placeAtEnd } from "@/app/shared/flows/diagram-steps";
import { useFlowQueries } from "@/queries/flow.queries";
import { flowPageMapper } from "./flow-page.mapper";

/** `end` é o "+" do fim; uma ligação, o "+" entre dois passos. */
type Adding = { kind: "trigger" } | { kind: "action"; place: BlockPlace } | null;

export function useFlowPage() {
  const { flowId = "" } = useLocalSearchParams<{ flowId: string }>();
  const flows = useFlowQueries();
  const [adding, setAdding] = useState<Adding>(null);
  const [isRenaming, setIsRenaming] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const flow = flows.detailOf(flowId);
  const diagram = flow?.diagram ?? { nodes: [], edges: [] };
  const steps = orderedSteps(diagram);
  const trigger = steps.find((node) => entryOf(node)?.service === "trigger") ?? null;

  const openStep = (nodeId: string) =>
    router.push({ pathname: "/flow-step/[flowId]/[nodeId]", params: { flowId, nodeId } });
  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/automations"));

  function report(outcome: { ok: boolean; reason?: string }, done: string | null = null) {
    if (!outcome.ok) {
      setMessage({ text: failureMapper.toText(outcome.reason ?? ""), isError: true });
    } else setMessage(done === null ? null : { text: done, isError: false });
    return outcome.ok;
  }

  return {
    state: { status: flows.status, adding: adding?.kind ?? null, isRenaming, message },
    view: {
      flow:
        flow === null ? null : { id: flow.id, name: flow.name, isOn: flow.activeSince !== null },
      steps: flowPageMapper.toViews(diagram),
      needsTrigger: trigger === null,
      canRun: trigger !== null && canStartNow(trigger.type),
    },
    controls: {
      goBack,
      reload: flows.reload,
      openStep,
      addFirst: () => setAdding({ kind: "trigger" }),
      addAtEnd: () => setAdding({ kind: "action", place: placeAtEnd(diagram) }),
      addBetween: (edge: Extract<BlockPlace, { kind: "between" }>["edge"]) =>
        setAdding({ kind: "action", place: { kind: "between", edge } }),
      closeAdding: () => setAdding(null),
      startRenaming: () => setIsRenaming(true),
      stopRenaming: () => setIsRenaming(false),
    },
    actions: {
      async pick(entry: CatalogEntry): Promise<void> {
        if (adding === null || flows.isWriting) return;
        const added =
          adding.kind === "trigger"
            ? addTrigger(diagram, entry)
            : addStep(diagram, entry, adding.place);
        setAdding(null);
        if (report(await flows.edit(flowId, { diagram: added.diagram }))) openStep(added.nodeId);
      },
      async rename(name: string): Promise<void> {
        if (report(await flows.edit(flowId, { name }))) setIsRenaming(false);
      },
      async setActive(isOn: boolean): Promise<void> {
        report(await flows.setActive(flowId, isOn));
      },
      async run(): Promise<void> {
        report(await flows.run(flowId), "Rodou. O que pedir o seu ok aparece aqui.");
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
