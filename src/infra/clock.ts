/** Fonte do "agora" e do "hoje". Entra por parâmetro nas regras que dependem do tempo (R3). */
export type Clock = {
  now(): Date;
  /** Data local de hoje, no formato `AAAA-MM-DD`. */
  today(): string;
};
