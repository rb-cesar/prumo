import * as SecureStore from "expo-secure-store";

const STORAGE_KEY = "access-key";

/** Guarda a chave de acesso no cofre do celular. */
export class AccessKeyStorage {
  /** `null` se não há chave, ou se ela não pode mais ser lida: a pessoa cola outra. */
  async read(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(STORAGE_KEY);
    } catch (error) {
      console.error(error);
      return null;
    }
  }

  async write(accessKey: string): Promise<void> {
    await SecureStore.setItemAsync(STORAGE_KEY, accessKey);
  }

  async remove(): Promise<void> {
    await SecureStore.deleteItemAsync(STORAGE_KEY);
  }
}
