import { BottomSheet } from "@/app/components/molecules/bottom-sheet";
import { Segmented } from "@/app/components/molecules/segmented";
import type { TaskStage } from "@/schemas/task.schema";
import { useTaskDetailSheet } from "./use-task-detail-sheet";

type TaskDetailSheetProps = {
  taskId: string;
  /** Mudar a etapa e puxar também se fazem na lista: quem sabe é a página. */
  onChangeStage: (stage: TaskStage) => void;
  onPullToCycle: () => void;
  onClose: () => void;
};

export function TaskDetailSheet({
  taskId,
  onChangeStage,
  onPullToCycle,
  onClose,
}: TaskDetailSheetProps) {
  const { view, actions } = useTaskDetailSheet(taskId);
  if (view === null) return null;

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
            actions.moveToBacklog();
            onClose();
          }}
        >
          Mover para o backlog
        </button>
      ) : null}
      {view.isConfirmingRemoval ? (
        <button
          className="btn btn-danger btn-block"
          type="button"
          onClick={() => {
            actions.remove();
            onClose();
          }}
        >
          Confirmar exclusão
        </button>
      ) : (
        <button
          className="btn btn-block bg-transparent text-neg-ink"
          type="button"
          onClick={actions.askRemoval}
        >
          Excluir tarefa
        </button>
      )}
    </BottomSheet>
  );
}
