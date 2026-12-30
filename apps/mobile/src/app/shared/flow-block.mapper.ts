/* De um bloco inspecionado para o que o desenho dele mostra. */

import type { FlowBlockFamily, FlowPort, InspectedBlock } from "trama-engine/editor";
import type { IconName } from "@/app/components/atoms/icon";
import { BLOCK_DISPLAYS, FAMILY_DISPLAYS } from "./flow-block-displays";
import { type PhraseContext, type PhrasePart, phraseOf } from "./flow-block-phrase";

/** Uma ponta do bloco. `isData` diz que o texto é um dado que passa, e não um conector. */
export type FlowBlockLine = { label: string; text: string; isData: boolean };

export type FlowBlockView = {
  id: string;
  title: string;
  icon: IconName;
  family: FlowBlockFamily;
  familyLabel: string;
  familyIcon: IconName;
  /** "Vem de Tarefas" ou "Entra a tarefa". */
  enters: FlowBlockLine;
  leaves: FlowBlockLine;
  phrase: PhrasePart[];
  asksApproval: boolean;
  isLoose: boolean;
  ports: readonly FlowPort[];
};

/** Tudo o que o desenho de um bloco mostra. */
function toView(block: InspectedBlock, context: PhraseContext): FlowBlockView {
  const { node, family, dataFrom, isLoose, asksApproval } = block;
  const { title, icon, source, dataName } = BLOCK_DISPLAYS[node.type];
  const received = dataFrom === null ? "nada ainda" : BLOCK_DISPLAYS[dataFrom].dataName;
  return {
    id: node.id,
    title: node.type === "node" ? node.settings.name || title : title,
    icon,
    family,
    familyLabel: FAMILY_DISPLAYS[family].label,
    familyIcon: FAMILY_DISPLAYS[family].icon,
    enters:
      family === "input"
        ? { label: "Vem de", text: source, isData: false }
        : { label: "Entra", text: received ?? "", isData: dataFrom !== null },
    leaves:
      family === "output"
        ? { label: "Vai para", text: source, isData: false }
        : { label: "Sai", text: dataName ?? received ?? "", isData: true },
    phrase: phraseOf(block, context),
    asksApproval,
    isLoose,
    ports: block.ports,
  };
}

export const flowBlockMapper = { toView };
