/* As chaves dos avisos que já foram para a conversa. */

type Sql = <Row>(strings: TemplateStringsArray, ...values: (string | number | null)[]) => Row[];

export class AnnouncedStore {
  private readonly sql: Sql;

  constructor(sql: Sql) {
    this.sql = sql;
    this.sql`CREATE TABLE IF NOT EXISTS announced (key TEXT PRIMARY KEY)`;
  }

  has(key: string): boolean {
    return this.sql`SELECT key FROM announced WHERE key = ${key}`.length > 0;
  }

  add(key: string): void {
    this.sql`INSERT OR IGNORE INTO announced (key) VALUES (${key})`;
  }
}
