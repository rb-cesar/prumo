import type { Flow, FlowBlockFamily, InspectedBlock, InspectedDiagram } from "trama-engine/editor";
import { BLOCK_DISPLAYS } from "@/app/shared/flow-block-displays";
import { flowFailureText } from "@/app/shared/flow-texts";
import { type MiniDiagram, miniDiagramOf } from "./mini-diagram";

export type FlowCardView = {
  id: string;
  name: string;
  /** "De Tarefas para Avisos" ou o que falta para o fluxo funcionar. */
  summary: string;
  isIncomplete: boolean;
  isOn: boolean;
  miniDiagram: MiniDiagram;
};

const listFormat = new Intl.ListFormat("pt-BR", { type: "conjunction" });

/** Os conectores de uma ponta, sem repetir. */
function connectorsOf(blocks: readonly InspectedBlock[], family: FlowBlockFamily): string {
  const names = blocks
    .filter((block) => block.family === family)
    .map((block) => BLOCK_DISPLAYS[block.node.type].source);
  return listFormat.format(new Set(names));
}

function toView(flow: Flow, { problem, blocks }: InspectedDiagram): FlowCardView {
  return {
    id: flow.id,
    name: flow.name,
    summary:
      problem === null
        ? `De ${connectorsOf(blocks, "input")} para ${connectorsOf(blocks, "output")}`
        : flowFailureText(problem.reason),
    isIncomplete: problem !== null,
    isOn: flow.activeSince !== null,
    miniDiagram: miniDiagramOf(blocks, flow.diagram.edges),
  };
}

export const flowCardMapper = { toView };
