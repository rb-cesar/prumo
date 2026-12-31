import { create } from "zustand";

type YunaState = {
  /** Quantas coisas foram concluídas com o app aberto. */
  doneCount: number;
  /** Algo deu certo na tela, sem passar pela conversa: ela comemora. */
  celebrate: () => void;
};

export const useYunaStore = create<YunaState>()((set, get) => ({
  doneCount: 0,
  celebrate: () => set({ doneCount: get().doneCount + 1 }),
}));
