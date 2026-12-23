import { useParams } from "react-router-dom";
import { joinedStatus } from "@/app/shared/screen-status";
import { useFlowQueries } from "@/queries/flow.queries";
import { useMilestoneQueries } from "@/queries/milestone.queries";

export function useFlowEditorPage() {
  const { flowId = "" } = useParams();
  const flows = useFlowQueries();
  const { status: milestoneStatus, milestones } = useMilestoneQueries();
  const status = joinedStatus(flows.status, milestoneStatus);
  const flow = flows.flowOf(flowId);

  return {
    state: { status },
    /** `null` enquanto carrega, se não carregou ou se o fluxo não existe. */
    view: status !== "ready" || flow === null ? null : { flow, milestones },
  };
}
