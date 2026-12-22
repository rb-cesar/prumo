import type { TaskStageRequest } from "@prumo/shared/schemas/task.schema";
import { useState } from "react";
import { BottomSheet } from "@/app/components/molecules/bottom-sheet";
import { Segmented } from "@/app/components/molecules/segmented";
import type { TaskDetailView } from "./task-detail-sheet.mapper";

type TaskDetailSheetProps = {
  view: TaskDetailView;
  onChangeStage: (stage: TaskStageRequest["stage"]) => void;
  onPullToCycle: () => void;
  onMoveToBacklog: () => void;
  onRemove: () => void;
  onClose: () => void;
};

export function TaskDetailSheet({
  view,
  onChangeStage,
  onPullToCycle,
  onMoveToBacklog,
  onRemove,
  onClose,
}: TaskDetailSheetProps) {
  const [isConfirmingRemoval, setIsConfirmingRemoval] = useState(false);

  return (
    <BottomSheet onClose={onClose}>
      <BottomSheet.Title>{view.title}</BottomSheet.Title>
      <Segmented
        kind="choice"
        label="Etapa"
        value={view.stage}
        onChange={onChangeStage}
        options={view.stageOptions}
      />
      <dl className="detail-grid">
        {view.rows.map(([term, value]) => (
          <div key={term} className="contents">
            <dt>{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {view.pullText === null ? null : (
        <button
          className="btn btn-secondary btn-block"
          type="button"
          onClick={() => {
            onPullToCycle();
            onClose();
          }}
        >
          {view.pullText}
        </button>
      )}
      {view.canMoveToBacklog ? (
        <button
          className="btn btn-secondary btn-block"
          type="button"
          onClick={() => {
            onMoveToBacklog();
            onClose();
          }}
        >
          Mover para o backlog
        </button>
      ) : null}
      {isConfirmingRemoval ? (
        <button
          className="btn btn-danger btn-block"
          type="button"
          onClick={() => {
            onRemove();
            onClose();
          }}
        >
          Confirmar exclusão
        </button>
      ) : (
        <button
          className="btn btn-block bg-transparent text-neg-ink"
          type="button"
          onClick={() => setIsConfirmingRemoval(true)}
        >
          Excluir tarefa
        </button>
      )}
    </BottomSheet>
  );
}
