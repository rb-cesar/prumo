/** O relógio é externo: entra pelo construtor, e os testes usam um parado. */
export type Clock = {
  now(): Date;
  /** O dia de hoje para a pessoa, `AAAA-MM-DD`. */
  today(): string;
};
