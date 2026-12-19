import { SecureStorage } from "@aparajita/capacitor-secure-storage";

const STORAGE_KEY = "access-key";

/**
 * Guarda a chave de acesso no aparelho. No Android ela fica cifrada, no armazenamento protegido; no
 * navegador, que só se usa para desenvolver, fica no `localStorage`, sem proteção.
 */
export class AccessKeyStorage {
  /** `null` se não há chave, ou se ela não pode mais ser lida: a pessoa cola outra. */
  async read(): Promise<string | null> {
    try {
      const stored = await SecureStorage.get(STORAGE_KEY);
      return typeof stored === "string" ? stored : null;
    } catch (error) {
      console.error(error);
      return null;
    }
  }

  async write(accessKey: string): Promise<void> {
    await SecureStorage.set(STORAGE_KEY, accessKey);
  }

  async remove(): Promise<void> {
    await SecureStorage.remove(STORAGE_KEY);
  }
}
