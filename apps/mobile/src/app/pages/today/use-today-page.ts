import { describeWeekday } from "@prumo/shared/helpers/day-labels";
import { Money } from "@prumo/shared/helpers/money";
import { useState } from "react";
import { flowRunMapper } from "@/app/shared/flow-run.mapper";
import { joinedStatus } from "@/app/shared/screen-status";
import { taskRowMapper } from "@/app/shared/task-row.mapper";
import { useFinanceQueries } from "@/queries/finance.queries";
import { useFlowRunQueries } from "@/queries/flow-run.queries";
import { useTaskQueries } from "@/queries/task.queries";

/** Quantas execuções cabem em Hoje; as outras ficam na tela de Fluxos. */
const SHOWN_RUNS = 3;

export function useTodayPage() {
  const tasks = useTaskQueries();
  const finance = useFinanceQueries();
  const { finishedToday } = useFlowRunQueries();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const board = finance.finances;
  const status = joinedStatus(tasks.status, finance.status);

  return {
    state: { status, isFormOpen },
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
            flowRuns: finishedToday
              .slice(0, SHOWN_RUNS)
              .map((run) => flowRunMapper.toView(run, tasks.today)),
          },
    controls: { openForm: () => setIsFormOpen(true), closeForm: () => setIsFormOpen(false) },
  };
}
