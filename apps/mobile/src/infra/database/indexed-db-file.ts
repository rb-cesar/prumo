const STORE_NAME = "prumo-web-database";
const STORE_KEY = "database-bytes";

/** Os bytes do banco do navegador, guardados no IndexedDB. */
export class IndexedDbFile {
  async read(): Promise<Uint8Array | null> {
    const store = await this.open();
    return new Promise((resolve, reject) => {
      const request = store.transaction("files").objectStore("files").get(STORE_KEY);
      request.onsuccess = () => resolve((request.result as Uint8Array | undefined) ?? null);
      request.onerror = () => reject(request.error);
    });
  }

  async save(bytes: Uint8Array): Promise<void> {
    const store = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = store.transaction("files", "readwrite");
      transaction.objectStore("files").put(bytes, STORE_KEY);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  private open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(STORE_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore("files");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
}
