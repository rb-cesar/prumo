import { useState } from "react";
import { flowRunView } from "@/app/shared/flow-run-display";
import { joinedStatus } from "@/app/shared/screen-status";
import { taskRowView } from "@/app/shared/task-row";
import { useFlowRunController } from "@/controllers/automation.controller";
import { useFinanceController } from "@/controllers/finance.controller";
import { useTaskController } from "@/controllers/task.controller";
import { describeWeekday } from "@/helpers/day-labels";
import { Money } from "@/helpers/money";

/** Quantas execuções cabem em Hoje; as outras ficam na tela de Fluxos. */
const SHOWN_RUNS = 3;

export function useTodayPage() {
  const tasks = useTaskController();
  const finance = useFinanceController();
  const { finishedToday } = useFlowRunController();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const { board } = finance;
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
            rows: tasks.todayTasks.map((task) => taskRowView(task, tasks.today)),
            flowRuns: finishedToday
              .slice(0, SHOWN_RUNS)
              .map((run) => flowRunView(run, tasks.today)),
          },
    controls: { openForm: () => setIsFormOpen(true), closeForm: () => setIsFormOpen(false) },
  };
}
