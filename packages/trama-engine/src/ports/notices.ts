/* Porta: enviar avisos. */

export type Notices = {
  /** `at` nulo avisa agora. `false` se o aparelho não deixou avisar. */
  send(notice: { id: string; text: string; at: Date | null }): Promise<boolean>;
};
