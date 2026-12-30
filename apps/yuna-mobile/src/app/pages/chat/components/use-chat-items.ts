import { milestoneCardMapper } from "@/app/pages/milestones/milestone-card.mapper";
import { taskRowMapper } from "@/app/shared/task-row.mapper";
import { useMilestoneQueries } from "@/queries/milestone.queries";
import { useTaskQueries } from "@/queries/task.queries";

/** As tarefas e os milestones que a conversa cita, como estão agora. */
export function useChatItems() {
  const tasks = useTaskQueries();
  const milestones = useMilestoneQueries();

  return {
    /** `null` se a tarefa já não existe. */
    taskRow: (id: string) => {
      const task = tasks.detailOf(id);
      return task === null ? null : taskRowMapper.toView(task, tasks.today);
    },
    milestoneCard: (id: string) => {
      const milestone = milestones.detailOf(id);
      return milestone === null ? null : milestoneCardMapper.toView(milestone, milestones.today);
    },
    /** O nome do que vai ser apagado. */
    titleOf: (id: string) => tasks.detailOf(id)?.title ?? milestones.detailOf(id)?.title ?? "Item",
  };
}
