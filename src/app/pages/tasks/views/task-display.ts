import { Money } from "../../../../helpers/money";
import type { MoneyDirection, Task, TaskStage } from "../../../../schemas/task.schema";
import { AgendaService } from "../../../../services/agenda.service";
import { CycleService } from "../../../../services/cycle.service";
import { TaskChips } from "../../../shared/task-chips";
import { TaskDue } from "../../../shared/task-due";

export type ChipView = { text: string; tone: "neg" | "near" | "pos" | "steel" | null };

export type TaskRowView = {
  id: string;
  title: string;
  stage: TaskStage;
  isDone: boolean;
  chips: ChipView[];
  money: { amountText: string; label: string; direction: MoneyDirection } | null;
};

export type TaskDetailView = {
  title: string;
  stage: TaskStage;
  /** Fazendo só existe dentro de um ciclo. */
  canBeDoing: boolean;
  isInBacklog: boolean;
  canMoveToBacklog: boolean;
  /** Pares de termo e valor, só do que a tarefa tem. */
  rows: Array<[term: string, value: string]>;
};

const agendaService = new AgendaService();
const cycleService = new CycleService();

const PRIORITY_NAMES: Record<string, string> = { high: "Alta", medium: "Média", low: "Baixa" };

/** O que a tela mostra de uma tarefa: a linha da lista e a folha de detalhes, já decididas. */
export class TaskDisplay {
  private readonly task: Task;

  constructor(task: Task) {
    this.task = task;
  }

  /** Tudo o que a linha de uma tarefa mostra. A linha só desenha. */
  toRowView(today: string): TaskRowView {
    const { task } = this;
    return {
      id: task.id,
      title: task.title,
      stage: task.stage,
      isDone: this.isDone,
      // Prazo e prioridade só aparecem enquanto a tarefa está aberta.
      chips: this.isDone ? [] : new TaskChips(task).toViews(today),
      money: this.rowMoney(),
    };
  }

  /** Tudo o que a folha de detalhes mostra. */
  toDetailView(today: string): TaskDetailView {
    const { task } = this;
    const dueText =
      task.dueDate === null
        ? "Sem prazo"
        : `${new TaskDue(task).toText(today)}${agendaService.isOverdue(task, today) ? " (atrasada)" : ""}`;
    const rows: TaskDetailView["rows"] = [
      ["Prazo", dueText],
      ["Prioridade", PRIORITY_NAMES[task.priority] ?? task.priority],
      [
        "Onde está",
        task.cycleStart === null
          ? "Backlog"
          : `Ciclo ${cycleService.startingOn(task.cycleStart).label}`,
      ],
    ];
    if (task.money !== null) {
      const directionText = task.money.direction === "income" ? "a receber" : "a pagar";
      rows.push(["Valor", `${Money.ofCents(task.money.amountInCents).format()} ${directionText}`]);
    }
    const isInBacklog = task.cycleStart === null;
    return {
      title: task.title,
      stage: task.stage,
      canBeDoing: !isInBacklog,
      isInBacklog,
      canMoveToBacklog: !isInBacklog && task.stage !== "done",
      rows,
    };
  }

  private get isDone(): boolean {
    return this.task.stage === "done";
  }

  private rowMoney(): TaskRowView["money"] {
    const { money } = this.task;
    if (money === null) return null;
    return {
      amountText: Money.ofCents(money.amountInCents).format(),
      label: this.moneyLabel(money.direction),
      direction: money.direction,
    };
  }

  private moneyLabel(direction: MoneyDirection): string {
    if (direction === "income") return this.isDone ? "recebido" : "a receber";
    return this.isDone ? "pago" : "a pagar";
  }
}
