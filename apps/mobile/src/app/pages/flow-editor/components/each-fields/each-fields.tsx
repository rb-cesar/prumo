import type { ReactNode } from "react";
import type { EachMode, FlowField } from "trama-engine/editor";
import { Segmented } from "@/app/components/molecules/segmented";
import { ListSelect } from "../plugin-form/list-select";

/** Uma lista que chega, com as colunas dos itens dela. */
export type ItemList = { name: string; columns: FlowField[] };

const MODES: Array<{ value: EachMode; label: string }> = [
  { value: "once", label: "No fim, de uma vez" },
  { value: "each", label: "A cada item" },
];

type EachFieldsProps = {
  list: string | null;
  mode: EachMode;
  lists: readonly ItemList[];
  incoming: readonly FlowField[];
  /** O que cada modo faz neste serviço, dito para a pessoa. */
  explanations: Record<EachMode, string>;
  onList: (name: string | null, columns: FlowField[]) => void;
  onMode: (mode: EachMode) => void;
  /** Os campos da Action, depois de escolhida a lista, com as colunas do item. */
  children: (columns: FlowField[]) => ReactNode;
};

/** O começo das Actions "para cada item": a lista e quando agir. */
export function EachFields(props: EachFieldsProps) {
  const { list, mode, lists, incoming, explanations, onList, onMode, children } = props;
  const columnsOfList = (name: string | null) =>
    lists.find((candidate) => candidate.name === name)?.columns ?? [];
  return (
    <>
      <ListSelect
        value={list}
        lists={lists}
        incoming={incoming}
        onChange={(name) => onList(name, columnsOfList(name))}
      />
      {list === null ? null : (
        <>
          <Segmented
            kind="choice"
            label="Quando agir"
            value={mode}
            onChange={onMode}
            options={MODES}
          />
          <p className="small muted">{explanations[mode]} O ok é um só, para a lista toda.</p>
          {children(columnsOfList(list))}
        </>
      )}
    </>
  );
}
