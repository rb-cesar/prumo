export type SqlValue = string | number | null;

export type SqlCommand = { sql: string; parameters: SqlValue[] };

/** A parte do banco que o app usa. O banco do aparelho, o do navegador e o dos testes a implementam. */
export type SqlDatabase = {
  runScript(sql: string): Promise<void>;
  run(sql: string, parameters?: SqlValue[]): Promise<void>;
  /** Todos os comandos numa transação: ou valem todos, ou nenhum. */
  runAll(commands: readonly SqlCommand[]): Promise<void>;
  queryAll<Row>(sql: string, parameters?: SqlValue[]): Promise<Row[]>;
};
