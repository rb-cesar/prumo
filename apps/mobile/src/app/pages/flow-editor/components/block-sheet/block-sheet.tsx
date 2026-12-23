import type { FlowDiagram, FlowNode, InspectedBlock } from "trama-engine/editor";
import { Icon } from "@/app/components/atoms/icon";
import { Switch } from "@/app/components/atoms/switch";
import { BottomSheet } from "@/app/components/organisms/bottom-sheet";
import type { FlowBlockView } from "@/app/shared/flow-block.mapper";
import type { PhraseContext } from "@/app/shared/flow-block-phrase";
import { CalendarActionForm } from "../calendar-action-form";
import { CalendarTriggerForm } from "../calendar-trigger-form";
import { NodeForm } from "../node-form";
import { TaskActionForm } from "../task-action-form";
import { TaskTriggerForm } from "../task-trigger-form";
import { PhraseEditor } from "./phrase-editor";

type BlockSheetProps = {
  block: InspectedBlock;
  view: FlowBlockView;
  /** O fluxo com este bloco como está na folha. */
  diagram: FlowDiagram;
  tasks: PhraseContext["tasks"];
  /** Ainda não entrou no fluxo. */
  isNew: boolean;
  /** O que falta neste bloco para o fluxo funcionar. */
  problemText: string | null;
  onChange: (node: FlowNode) => void;
  onSave: () => void;
  onRemove: () => void;
  onClose: () => void;
};

/** Os ajustes de um bloco. Nada vale antes de "Adicionar ao fluxo" ou "Salvar". */
export function BlockSheet(props: BlockSheetProps) {
  const { block, view, diagram, tasks, isNew, problemText, onChange } = props;
  const { node } = block;
  /** Antes de escolher o que a Action faz, não há o que salvar. */
  const isChoosing =
    (node.type === "task-action" || node.type === "calendar-action") &&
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
      {node.type === "node" ? (
        <NodeForm
          node={node}
          diagram={diagram}
          isIncomplete={block.isIncomplete}
          isNew={isNew}
          onChange={onChange}
        />
      ) : node.type === "task-trigger" ? (
        <TaskTriggerForm node={node} phrase={view.phrase} tasks={tasks} onChange={onChange} />
      ) : node.type === "task-action" ? (
        <TaskActionForm node={node} tasks={tasks} incoming={block.incoming} onChange={onChange} />
      ) : node.type === "calendar-trigger" ? (
        <CalendarTriggerForm node={node} phrase={view.phrase} onChange={onChange} />
      ) : node.type === "calendar-action" ? (
        <CalendarActionForm node={node} incoming={block.incoming} onChange={onChange} />
      ) : (
        <PhraseEditor phrase={view.phrase} onChange={onChange} />
      )}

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
            disabled={block.isIncomplete}
            onClick={props.onSave}
          >
            {isNew ? "Adicionar ao fluxo" : "Salvar"}
          </button>
        )}
      </div>
    </BottomSheet>
  );
}
