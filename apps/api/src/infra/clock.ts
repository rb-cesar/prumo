/** Injetado para os testes pararem o tempo. */
export type Clock = {
  now(): Date;
  /** O dia de hoje para a pessoa, `AAAA-MM-DD`. */
  today(): string;
};
