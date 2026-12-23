/* Porta: criar e mudar tarefas. */

export type NewFlowTask = {
  /** Sempre o mesmo para o mesmo passo: repetir não cria outra tarefa. */
  id: string;
  title: string;
  milestoneId: string | null;
  money: { amountInCents: number; direction: "expense" | "income" } | null;
  isBornClosed: boolean;
  /** `AAAA-MM-DD`, ou `null` para nascer sem prazo. */
  dueDate: string | null;
  /** O evento da agenda de onde a tarefa veio; os dois ficam ligados. */
  eventId: string | null;
};

export type TaskActions = {
  create(task: NewFlowTask): Promise<void>;
  /** `false` se a tarefa não existe mais. */
  changeDueDate(taskId: string, dueDate: string): Promise<boolean>;
};
