import { useTaskHistoryController } from "@/controllers/task.controller";
import { taskHistoryRows } from "./task-history-view";

export function useTaskHistory(taskId: string, today: string) {
  const { events } = useTaskHistoryController(taskId);
  return { view: { rows: taskHistoryRows(events, today) } };
}
