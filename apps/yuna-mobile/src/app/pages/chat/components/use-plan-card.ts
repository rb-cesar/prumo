import { router } from "expo-router";
import { useState } from "react";
import { automationsPageMapper } from "@/app/pages/automations/automations-page.mapper";
import type { ChatEntry } from "@/app/pages/chat/chat-page.mapper";
import { failureMapper } from "@/app/shared/failure.mapper";
import { useFlowQueries } from "@/queries/flow.queries";
import { useYunaStore } from "@/stores/yuna.store";

export type PlanEntry = Extract<ChatEntry, { kind: "plan" }>;

export function usePlanCard({ planId, plan }: PlanEntry) {
  const flows = useFlowQueries();
  const [errorText, setErrorText] = useState<string | null>(null);
  const celebrate = useYunaStore((state) => state.celebrate);
  const created = flows.detailOf(planId);
  const [card] = created ? automationsPageMapper.toViews([created], flows.recentRuns) : [];

  const report = (outcome: Awaited<ReturnType<typeof flows.setActive>>) =>
    setErrorText(outcome.ok ? null : failureMapper.toText(outcome.reason));

  return {
    state: { errorText, isBusy: flows.isWriting || flows.status !== "ready" },
    view: { flow: card ?? null },
    controls: {
      open: () => router.push({ pathname: "/flow/[flowId]", params: { flowId: planId } }),
    },
    actions: {
      create: (isOn: boolean) =>
        void flows.createFromPlan(planId, plan, isOn).then((outcome) => {
          report(outcome);
          if (outcome.ok) celebrate();
        }),
      setActive: (isOn: boolean) => void flows.setActive(planId, isOn).then(report),
    },
  };
}
