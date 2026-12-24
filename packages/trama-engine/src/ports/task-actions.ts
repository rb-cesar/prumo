/* Porta: criar e mudar tarefas. */

export type NewFlowTask = {
  /** Sempre o mesmo para o mesmo passo: repetir não cria outra tarefa. */
  id: string;
  title: string;
  milestoneId: string | null;
  money: { amountInCents: number; direction: "expense" | "income" } | null;
  /** `AAAA-MM-DD`, ou `null` para nascer sem prazo. */
  dueDate: string | null;
  /** O evento da agenda de onde a tarefa veio; os dois ficam ligados. */
  eventId: string | null;
};

export type TaskActions = {
  create(task: NewFlowTask): Promise<void>;
  /** Várias de uma vez: todas ou nenhuma. */
  createMany(tasks: NewFlowTask[]): Promise<void>;
  /** `false` se a tarefa não existe mais. */
  changeDueDate(taskId: string, dueDate: string): Promise<boolean>;
  /** `false` se a tarefa não existe mais. Concluir a que já está concluída não muda nada. */
  complete(taskId: string): Promise<boolean>;
  /** Muda o valor e mantém se é receita ou despesa; por isso a tarefa precisa já ter um valor. */
  changeAmount(taskId: string, amountInCents: number): Promise<ChangeAmountOutcome>;
};

export type ChangeAmountOutcome = "done" | "task-not-found" | "no-money";
