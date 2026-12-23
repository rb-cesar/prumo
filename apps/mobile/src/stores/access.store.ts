import { create } from "zustand";
import { AccessKeyStorage } from "../infra/access-key-storage";

type AccessState = {
  /** `null` enquanto a pessoa não colou uma chave que vale. */
  accessKey: string | null;
  /** A API deixou de aceitar a chave que estava em uso. */
  wasRejected: boolean;
  /** Busca a chave guardada no aparelho, ao abrir o app. */
  load: () => Promise<void>;
  /** Passa a usar uma chave já conferida. */
  enter: (accessKey: string) => Promise<void>;
  /** Esquece a chave recusada; a recusa atrasada de uma chave antiga não derruba a nova. */
  reject: (rejectedKey: string) => Promise<void>;
};

const accessKeyStorage = new AccessKeyStorage();

/** A chave de acesso em uso. As telas leem daqui, e o cliente da API também. */
export const useAccessStore = create<AccessState>()((set, get) => ({
  accessKey: null,
  wasRejected: false,
  async load() {
    set({ accessKey: await accessKeyStorage.read() });
  },
  async enter(accessKey) {
    await accessKeyStorage.write(accessKey);
    set({ accessKey, wasRejected: false });
  },
  async reject(rejectedKey) {
    if (get().accessKey !== rejectedKey) return;
    set({ accessKey: null, wasRejected: true });
    await accessKeyStorage.remove();
  },
}));
