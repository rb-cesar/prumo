import { Text } from "@/app/components/atoms/text";
import type { TaskRowView } from "@/app/shared/task-row.mapper";
import { TaskCard } from "./task-card";
import { useTaskList } from "./use-task-list";

/** Uma lista de tarefas: o círculo conclui ou reabre, e o cartão abre o formulário dela. */
export function TaskList({ rows }: { rows: TaskRowView[] }) {
  const { view, actions } = useTaskList();
  return (
    <>
      {rows.map((row) => (
        <TaskCard key={row.id} row={row} onToggle={() => void actions.toggle(row)} />
      ))}
      {view.errorText === null ? null : <Text variant="danger">{view.errorText}</Text>}
    </>
  );
}
