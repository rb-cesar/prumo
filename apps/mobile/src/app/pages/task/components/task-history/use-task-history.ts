import { useTaskHistoryQueries } from "@/queries/task.queries";
import { taskHistoryMapper } from "./task-history.mapper";

export function useTaskHistory(taskId: string, today: string) {
  const { events } = useTaskHistoryQueries(taskId);
  return { view: { rows: taskHistoryMapper.toRows(events, today) } };
}
