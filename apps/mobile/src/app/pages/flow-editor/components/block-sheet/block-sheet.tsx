import { useState } from "react";
import { Icon } from "@/app/components/atoms/icon";
import { Switch } from "@/app/components/atoms/switch";
import { BottomSheet } from "@/app/components/organisms/bottom-sheet";
import { BlockForm, type BlockFormProps } from "./block-form";

type BlockSheetProps = Omit<BlockFormProps, "onPendingChange"> & {
  /** O que falta neste bloco para o fluxo funcionar. */
  problemText: string | null;
  onSave: () => void;
  onRemove: () => void;
  onClose: () => void;
};

/** Os ajustes de um bloco. Nada vale antes de "Adicionar ao fluxo" ou "Salvar". */
export function BlockSheet(props: BlockSheetProps) {
  const { block, view, isNew, problemText, onChange } = props;
  const { node } = block;
  /** O código de um Node ainda está sendo testado: salvar agora guardaria a saída antiga. */
  const [isPending, setIsPending] = useState(false);
  /** Antes de escolher o que a Action faz, não há o que salvar. */
  const isChoosing =
    (node.type === "task-action" ||
      node.type === "calendar-action" ||
      node.type === "github-action" ||
      node.type === "sheets-action") &&
    node.settings.operation === null;

  return (
    <BottomSheet
      title={isNew && node.type === "node" ? "Novo Node" : view.title}
      onClose={props.onClose}
      action={
        isNew ? undefined : (
          <button
            className="flow-round-button"
            type="button"
            data-tone="neg"
            aria-label="Apagar do fluxo"
            onClick={props.onRemove}
          >
            <Icon name="trash" />
          </button>
        )
      }
    >
      {problemText === null ? null : <p className="flow-problem">{problemText}</p>}
      <BlockForm
        block={block}
        view={view}
        diagram={props.diagram}
        context={props.context}
        isNew={isNew}
        onChange={onChange}
        onPendingChange={setIsPending}
      />

      {block.family !== "output" || isChoosing ? null : (
        <div className="row between">
          <span className="small">
            Pedir meu ok antes
            {block.alwaysAsksApproval ? (
              <span className="tiny block">Sempre ligado quando mexe com dinheiro.</span>
            ) : null}
          </span>
          <Switch
            label="Pedir meu ok antes"
            isOn={block.asksApproval}
            isDisabled={block.alwaysAsksApproval}
            onToggle={() => onChange({ ...node, asksFirst: !node.asksFirst })}
          />
        </div>
      )}

      <div className="row">
        <button className="btn btn-secondary grow" type="button" onClick={props.onClose}>
          Cancelar
        </button>
        {isChoosing ? null : (
          <button
            className="btn btn-primary grow"
            type="button"
            disabled={block.isIncomplete || isPending}
            onClick={props.onSave}
          >
            {isNew ? "Adicionar ao fluxo" : "Salvar"}
          </button>
        )}
      </div>
    </BottomSheet>
  );
}
