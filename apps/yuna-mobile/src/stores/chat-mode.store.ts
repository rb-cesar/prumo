import { create } from "zustand";
import { type ChatMode, ChatModeStorage } from "../infra/chat-mode-storage";

export type { ChatMode };

type ChatModeState = {
  mode: ChatMode;
  /** Busca o tamanho guardado no aparelho. */
  load: () => Promise<void>;
  /** Passa para o tamanho seguinte: no balão, em cima, na tela toda. */
  cycle: () => void;
};

const NEXT: Record<ChatMode, ChatMode> = { chat: "top", top: "full", full: "chat" };

const storage = new ChatModeStorage();

export const useChatModeStore = create<ChatModeState>()((set, get) => ({
  mode: "chat",
  async load() {
    set({ mode: await storage.read() });
  },
  cycle() {
    const mode = NEXT[get().mode];
    set({ mode });
    void storage.write(mode).catch((error) => console.error(error));
  },
}));
