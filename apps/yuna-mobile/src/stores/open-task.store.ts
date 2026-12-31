import { create } from "zustand";

type OpenTaskState = {
  /** A tarefa com o formulário aberto; `null` sem nenhuma. */
  taskId: string | null;
  open: (taskId: string) => void;
  close: () => void;
};

/**
 * Qual tarefa se está editando. Fica fora das telas porque o formulário é um só: abre igual de qualquer
 * cartão, e não se perde se o cartão mudar de lugar na lista.
 */
export const useOpenTaskStore = create<OpenTaskState>()((set) => ({
  taskId: null,
  open: (taskId) => set({ taskId }),
  close: () => set({ taskId: null }),
}));
