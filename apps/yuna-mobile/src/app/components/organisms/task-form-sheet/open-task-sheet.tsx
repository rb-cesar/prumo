import { useTaskQueries } from "@/queries/task.queries";
import { useOpenTaskStore } from "@/stores/open-task.store";
import { TaskFormSheet } from "./task-form-sheet";

function SheetOf({ taskId }: { taskId: string }) {
  const tasks = useTaskQueries();
  const close = useOpenTaskStore((state) => state.close);
  const task = tasks.detailOf(taskId);
  return task === null ? null : <TaskFormSheet task={task} onClose={close} />;
}

/** O formulário da tarefa tocada, por cima da tela em que se está. */
export function OpenTaskSheet() {
  const taskId = useOpenTaskStore((state) => state.taskId);
  return taskId === null ? null : <SheetOf key={taskId} taskId={taskId} />;
}
