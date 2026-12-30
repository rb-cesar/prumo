import { describeWeekday } from "@prumo/shared/helpers/day-labels";
import { Money } from "@prumo/shared/helpers/money";
import { useState } from "react";
import { activityMapper } from "@/app/shared/activity.mapper";
import { joinedStatus } from "@/app/shared/screen-status";
import { taskRowMapper } from "@/app/shared/task-row.mapper";
import { useActivityQueries } from "@/queries/activity.queries";
import { useFinanceQueries } from "@/queries/finance.queries";
import { useTaskQueries } from "@/queries/task.queries";

export function useTodayPage() {
  const tasks = useTaskQueries();
  const finance = useFinanceQueries();
  const activity = useActivityQueries();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isAppearanceOpen, setIsAppearanceOpen] = useState(false);
  const board = finance.finances;
  const status = joinedStatus(tasks.status, finance.status);

  return {
    state: { status, isFormOpen, isAppearanceOpen },
    /** `null` enquanto carrega ou se não carregou. */
    view:
      status !== "ready" || board === null
        ? null
        : {
            /** "terça, 22 de dezembro" */
            dateText: describeWeekday(tasks.today),
            /** BR-F06 a BR-F08. */
            allowanceText: Money.ofCents(board.everyday.allowancePerDayInCents).format(),
            rows: tasks.todayTasks.map((task) => taskRowMapper.toView(task, tasks.today)),
            activity: activity.items.map((item) => activityMapper.toView(item, activity.today)),
          },
    controls: {
      openForm: () => setIsFormOpen(true),
      closeForm: () => setIsFormOpen(false),
      openAppearance: () => setIsAppearanceOpen(true),
      closeAppearance: () => setIsAppearanceOpen(false),
    },
  };
}
