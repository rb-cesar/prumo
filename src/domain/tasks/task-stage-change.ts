import type { Transaction } from "../../schemas/transaction.schema";
import type { Task, TaskStage } from "./task";
import { TaskCompletion } from "./task-completion";

/**
 * A mudança de etapa de uma tarefa e o que ela mexe no financeiro: concluir uma tarefa com valor
 * pergunta se lança, e reabrir uma concluída remove o lançamento que ela gerou. Imutável.
 */
export class TaskStageChange {
  private readonly task: Task;
  private readonly stage: TaskStage;

  private constructor(task: Task, stage: TaskStage) {
    this.task = task;
    this.stage = stage;
  }

  static of(task: Task, stage: TaskStage): TaskStageChange {
    return new TaskStageChange(task, stage);
  }

  /** O lançamento a perguntar à pessoa. `null`: a mudança vale na hora. */
  get completionToAsk(): TaskCompletion | null {
    const isCompleting = this.stage === "done" && this.task.stage !== "done";
    return isCompleting ? TaskCompletion.of(this.task) : null;
  }

  get removesPostedTransaction(): boolean {
    return this.task.stage === "done" && this.stage !== "done";
  }

  movedTask(today: string): Task {
    return this.task.moveToStage(this.stage, today);
  }

  /** O lançamento, se a pessoa quis lançar. `null` quando esta mudança não tem o que lançar. */
  postedTransaction(input: {
    id: string;
    today: string;
    envelopeId: string | null;
  }): Transaction | null {
    return this.completionToAsk?.toTransaction(input) ?? null;
  }
}
