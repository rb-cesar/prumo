export type SqlValue = string | number | null;

/** A parte do banco que o app usa. O banco do aparelho, o do navegador e o dos testes a implementam. */
export type SqlDatabase = {
  runScript(sql: string): Promise<void>;
  run(sql: string, parameters?: SqlValue[]): Promise<void>;
  queryAll<Row>(sql: string, parameters?: SqlValue[]): Promise<Row[]>;
};
