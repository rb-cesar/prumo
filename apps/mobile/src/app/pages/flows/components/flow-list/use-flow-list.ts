import { generateId } from "@prumo/shared/helpers/ids";
import { useNavigate } from "react-router-dom";
import { useNotice } from "@/app/components/molecules/notice";
import { type FlowFailure, flowFailureText } from "@/app/shared/flow-texts";
import { useFlowQueries } from "@/queries/flow.queries";
import { type FlowCardView, flowCardMapper } from "../flow-card";
import { newFlowName } from "./flow-name";

export function useFlowList() {
  const { flows, flowOf, create, turnOn, turnOff } = useFlowQueries();
  const navigate = useNavigate();
  const notice = useNotice();
  const say = (reason: FlowFailure) => notice.say(flowFailureText(reason));

  return {
    view: {
      flows: flows.map(({ flow, inspected }) => flowCardMapper.toView(flow, inspected)),
      noticeText: notice.text,
    },
    actions: {
      /** Um fluxo novo nasce vazio e abre no diagrama. */
      async create(): Promise<void> {
        const id = generateId();
        const outcome = await create({ id, name: newFlowName(flows.map(({ flow }) => flow.name)) });
        if (outcome.ok) navigate(`/flows/${id}`);
        else say(outcome.reason);
      },
      async toggle({ id, isOn }: FlowCardView): Promise<void> {
        const flow = flowOf(id);
        if (flow === null) return;
        const outcome = await (isOn ? turnOff(id) : turnOn(flow));
        if (!outcome.ok) say(outcome.reason);
      },
    },
  };
}
