import * as SecureStore from "expo-secure-store";

/** `chat`: só o rosto no balão; `top`: ela em cima da conversa; `full`: na tela toda. */
export type ChatMode = "chat" | "top" | "full";

const STORAGE_KEY = "chat-mode";

/** Lembra, no celular, o tamanho escolhido. */
export class ChatModeStorage {
  async read(): Promise<ChatMode> {
    try {
      const saved = await SecureStore.getItemAsync(STORAGE_KEY);
      return saved === "top" || saved === "full" ? saved : "chat";
    } catch (error) {
      console.error(error);
      return "chat";
    }
  }

  async write(mode: ChatMode): Promise<void> {
    await SecureStore.setItemAsync(STORAGE_KEY, mode);
  }
}
