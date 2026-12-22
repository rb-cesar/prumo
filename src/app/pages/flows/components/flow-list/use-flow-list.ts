import { useNavigate } from "react-router-dom";
import { useNotice } from "@/app/components/molecules/notice";
import { FLOW_REFUSAL_TEXTS } from "@/app/shared/flow-texts";
import { type FlowRefusal, useFlowController } from "@/controllers/flow.controller";
import { generateId } from "@/helpers/ids";
import { type FlowCardView, flowCardView } from "../flow-card";
import { newFlowName } from "./flow-name";

export function useFlowList() {
  const { flows, create, turnOn, turnOff } = useFlowController();
  const navigate = useNavigate();
  const notice = useNotice();
  const say = (reason: FlowRefusal) => notice.say(FLOW_REFUSAL_TEXTS[reason]);

  return {
    view: {
      flows: flows.map(({ flow, inspected }) => flowCardView(flow, inspected)),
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
        const outcome = await (isOn ? turnOff(id) : turnOn(id));
        if (!outcome.ok) say(outcome.reason);
      },
    },
  };
}
