import { router } from "expo-router";
import { useState } from "react";
import { failureMapper } from "@/app/shared/failure.mapper";
import { useConnectionQueries } from "@/queries/connection.queries";
import { useFlowQueries } from "@/queries/flow.queries";
import { automationsPageMapper } from "./automations-page.mapper";

export function useAutomationsPage() {
  const flows = useFlowQueries();
  const { google, gitHub } = useConnectionQueries();
  const connected = [google?.status, gitHub].filter((status) => status === "connected").length;
  const [errorText, setErrorText] = useState<string | null>(null);
  const cards = automationsPageMapper.toViews(flows.flows, flows.recentRuns);
  const open = (flowId: string) => router.push({ pathname: "/flow/[flowId]", params: { flowId } });

  return {
    state: { status: flows.status, errorText },
    view: {
      count: cards.length,
      connected,
      on: cards.filter((card) => card.isOn),
      off: cards.filter((card) => !card.isOn),
    },
    controls: {
      open,
      openIntegrations: () => router.push("/integrations"),
      reload: flows.reload,
    },
    actions: {
      async create(): Promise<void> {
        if (flows.isWriting) return;
        const outcome = await flows.create("Nova automação");
        if (outcome.ok) open(outcome.id);
        else setErrorText(failureMapper.toText(outcome.reason));
      },
      async setActive(flowId: string, isOn: boolean): Promise<void> {
        const outcome = await flows.setActive(flowId, isOn);
        setErrorText(outcome.ok ? null : failureMapper.toText(outcome.reason));
      },
    },
  };
}
