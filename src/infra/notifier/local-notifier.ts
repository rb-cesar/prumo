import { LocalNotifications } from "@capacitor/local-notifications";
import type { Notices } from "trama-engine";

const LARGEST_ID = 2 ** 31 - 1;

/** O Android identifica cada aviso por um inteiro de 32 bits: o mesmo passo dá sempre o mesmo número. */
export function noticeNumber(id: string): number {
  let hash = 0;
  for (const character of id) hash = (hash * 31 + (character.codePointAt(0) ?? 0)) | 0;
  return Math.abs(hash) % LARGEST_ID;
}

/** Os avisos do celular. O que é marcado para depois aparece mesmo com o app fechado. */
export class LocalNotifier implements Notices {
  /** Pergunta à pessoa, se ainda não perguntou. O Android só mostra a pergunta com o app aberto. */
  async askPermission(): Promise<boolean> {
    const { display } = await LocalNotifications.requestPermissions();
    return display === "granted";
  }

  async send({ id, text, at }: { id: string; text: string; at: Date | null }): Promise<boolean> {
    if (!(await this.askPermission())) return false;
    // Sem `schedule`, aparece na hora. `allowWhileIdle` avisa também com o celular em repouso.
    const schedule = at === null ? {} : { schedule: { at, allowWhileIdle: true } };
    await LocalNotifications.schedule({
      notifications: [{ id: noticeNumber(id), title: "Prumo", body: text, ...schedule }],
    });
    return true;
  }
}
