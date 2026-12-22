import { daysBetween } from "@prumo/shared/helpers/iso-date";
import type { Task, TaskBoardResponse, TaskPriority } from "@prumo/shared/schemas/task.schema";
import type { AgendaService } from "./agenda.service.ts";
import type { CycleService } from "./cycle.service.ts";
import type { CycleTallyService } from "./cycle-tally.service.ts";

const PRIORITY_RANK: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };

/** Monta o que as telas mostram das tarefas, já calculado. "Hoje" entra por parâmetro. */
export class TaskBoardService {
  private readonly cycleService: CycleService;
  private readonly cycleTallyService: CycleTallyService;
  private readonly agendaService: AgendaService;

  constructor(
    cycleService: CycleService,
    cycleTallyService: CycleTallyService,
    agendaService: AgendaService,
  ) {
    this.cycleService = cycleService;
    this.cycleTallyService = cycleTallyService;
    this.agendaService = agendaService;
  }

  boardOf(tasks: readonly Task[], today: string): TaskBoardResponse {
    const cycle = this.cycleService.containing(today);
    return {
      today,
      cycle: {
        ...cycle,
        label: this.cycleService.labelOf(cycle),
        ...this.cycleTallyService.of(tasks, cycle),
        daysLeft: daysBetween(today, cycle.end),
      },
      tasks: this.inListOrder(tasks).map((task) => ({
        ...task,
        overdueDays: this.agendaService.overdueDays(task, today),
        cycleLabel:
          task.cycleStart === null
            ? null
            : this.cycleService.labelOf(this.cycleService.containing(task.cycleStart)),
      })),
      agenda: this.agendaService.of(tasks, today),
    };
  }

  /** BR-T05: por prazo (sem prazo por último) e, no empate, por prioridade. */
  private inListOrder(tasks: readonly Task[]): Task[] {
    return [...tasks].sort((first, second) => {
      const firstDue = first.dueDate ?? "9999-12-31";
      const secondDue = second.dueDate ?? "9999-12-31";
      if (firstDue !== secondDue) return firstDue < secondDue ? -1 : 1;
      return PRIORITY_RANK[first.priority] - PRIORITY_RANK[second.priority];
    });
  }
}
