import { Link } from "react-router-dom";
import { CheckButton } from "@/app/components/atoms/check-button";
import { Chip } from "@/app/components/atoms/chip";
import { FormError } from "@/app/components/atoms/form-error";
import { EmptyCard, type EmptyText } from "@/app/components/molecules/empty-card";
import { ListRow } from "@/app/components/molecules/list-row";
import type { TaskRowView } from "@/app/shared/task-row.mapper";
import { useTaskList } from "./use-task-list";

type TaskListProps = { rows: TaskRowView[]; emptyText: EmptyText };

/**
 * Uma lista de tarefas: o círculo fecha ou reabre, e o título abre a tarefa. Fica na tela mesmo vazia,
 * porque é dela o aviso de "Desfazer" depois de fechar a última.
 */
export function TaskList({ rows, emptyText }: TaskListProps) {
  const { view, actions } = useTaskList();

  return (
    <>
      {rows.length === 0 ? (
        <EmptyCard {...emptyText} />
      ) : (
        <div className="card flush list">
          {rows.map((row) => (
            <div key={row.id} className="task-row" data-closed={row.isClosed}>
              <CheckButton
                label={`${row.isClosed ? "Reabrir" : "Fechar"}: ${row.title}`}
                isChecked={row.isClosed}
                onClick={() => void actions.toggle(row)}
              />
              <Link className="task-link" to={`/tasks/${row.id}`}>
                <span className="grow">
                  <span className="task-title">{row.title}</span>
                  <span className="task-meta">
                    {row.chips.map((chip) => (
                      <Chip key={chip.text} {...chip} />
                    ))}
                  </span>
                </span>
                {row.amount === null ? null : <ListRow.Amount {...row.amount} />}
              </Link>
            </div>
          ))}
        </div>
      )}

      <FormError text={view.errorText} />

      {view.closedTitle === null ? null : (
        <div className="toast" role="status">
          <span className="grow">Fechada: {view.closedTitle}</span>
          <button className="toast-action" type="button" onClick={() => void actions.undo()}>
            Desfazer
          </button>
        </div>
      )}
    </>
  );
}
