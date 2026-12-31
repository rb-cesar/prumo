/** O que aparece na barra de avisos do celular. */
export type PhoneAlert = { title: string; body: string };

/** Por onde um aviso chega ao aparelho com o app fechado. */
export type PushSender = {
  /** `unknown-device`: o aparelho não existe mais, e o endereço dele pode ser esquecido. */
  send(token: string, alert: PhoneAlert): Promise<"sent" | "unknown-device">;
};
