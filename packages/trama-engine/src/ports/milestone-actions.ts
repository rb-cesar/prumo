/* Porta: os milestones. */

export type ListedFlowMilestone = {
  id: string;
  titulo: string;
  prazo: string | null;
  situacao: string;
  tarefas: number;
  concluidas: number;
};

export type MilestoneActions = {
  /** Só lê. */
  list(situation: "open" | "closed" | "all"): Promise<ListedFlowMilestone[]>;
  /** O mesmo `id` não cria outro. */
  create(milestone: { id: string; title: string; dueDate: string | null }): Promise<void>;
  /** `null` mantém o que há; `false` se o milestone não existe mais. */
  change(
    milestoneId: string,
    change: { title: string | null; dueDate: string | null },
  ): Promise<boolean>;
  /** `false` se o milestone não existe mais. */
  setClosed(milestoneId: string, isClosed: boolean): Promise<boolean>;
  /** As tarefas dele ficam, soltas. */
  remove(milestoneId: string): Promise<void>;
};
