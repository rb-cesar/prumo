import { LocalNotifications } from "@capacitor/local-notifications";

const LARGEST_ID = 2 ** 31 - 1;

/** O Android identifica cada aviso por um inteiro de 32 bits: o mesmo id dá sempre o mesmo número. */
export function noticeNumber(id: string): number {
  let hash = 0;
  for (const character of id) hash = (hash * 31 + (character.codePointAt(0) ?? 0)) | 0;
  return Math.abs(hash) % LARGEST_ID;
}

/** Os avisos do celular. O que é marcado para depois aparece mesmo com o app fechado. */
export class LocalNotifier {
  /** Pergunta à pessoa, se ainda não perguntou. O Android só mostra a pergunta com o app aberto. */
  async askPermission(): Promise<boolean> {
    const { display } = await LocalNotifications.requestPermissions();
    return display === "granted";
  }

  async isAllowed(): Promise<boolean> {
    const { display } = await LocalNotifications.checkPermissions();
    return display === "granted";
  }

  /** `showAt` nulo, ou que já passou, aparece na hora. */
  async send({ id, text, showAt }: { id: string; text: string; showAt: string | null }) {
    const isLater = showAt !== null && new Date(showAt) > new Date();
    // `allowWhileIdle` avisa também com o celular em repouso.
    const schedule = isLater ? { schedule: { at: new Date(showAt), allowWhileIdle: true } } : {};
    await LocalNotifications.schedule({
      notifications: [{ id: noticeNumber(id), title: "Prumo", body: text, ...schedule }],
    });
  }
}
