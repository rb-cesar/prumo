/* Os aparelhos que recebem os avisos com o app fechado. */

type Sql = <Row>(strings: TemplateStringsArray, ...values: (string | number | null)[]) => Row[];

export class DeviceStore {
  private readonly sql: Sql;

  constructor(sql: Sql) {
    this.sql = sql;
    this.sql`CREATE TABLE IF NOT EXISTS devices (token TEXT PRIMARY KEY)`;
  }

  list(): string[] {
    return this.sql<{ token: string }>`SELECT token FROM devices`.map(({ token }) => token);
  }

  add(token: string): void {
    this.sql`INSERT OR IGNORE INTO devices (token) VALUES (${token})`;
  }

  remove(token: string): void {
    this.sql`DELETE FROM devices WHERE token = ${token}`;
  }
}
