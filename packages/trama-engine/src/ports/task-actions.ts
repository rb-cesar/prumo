/* Porta: criar e mudar tarefas. */

export type NewFlowTask = {
  /** Sempre o mesmo para o mesmo passo: repetir não cria outra tarefa. */
  id: string;
  title: string;
  milestoneId: string | null;
  money: { amountInCents: number; direction: "expense" | "income" } | null;
  isBornClosed: boolean;
};

export type TaskActions = {
  create(task: NewFlowTask): Promise<void>;
  /** `false` se a tarefa não existe mais. */
  changeDueDate(taskId: string, dueDate: string): Promise<boolean>;
};
