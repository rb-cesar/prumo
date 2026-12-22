import initSqlJs, { type Database } from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm-browser.wasm?url";
import { IndexedDbFile } from "./indexed-db-file";
import type { SqlCommand, SqlDatabase, SqlValue } from "./sql-database";

/**
 * Banco para o navegador (desenvolvimento e plano B), com o sql.js direto: o código e o `.wasm` vêm do
 * mesmo pacote, então não divergem. O banco inteiro fica guardado no IndexedDB, regravado depois de
 * cada escrita fora de uma transação.
 */
export class WebDatabase implements SqlDatabase {
  private readonly database: Database;
  private readonly file: IndexedDbFile;
  private isInTransaction = false;

  private constructor(database: Database, file: IndexedDbFile) {
    this.database = database;
    this.file = file;
  }

  static async open(): Promise<WebDatabase> {
    const sqlJs = await initSqlJs({ locateFile: () => wasmUrl });
    const file = new IndexedDbFile();
    const savedBytes = await file.read();
    const database = savedBytes === null ? new sqlJs.Database() : new sqlJs.Database(savedBytes);
    return new WebDatabase(database, file);
  }

  async runScript(sql: string): Promise<void> {
    const command = sql.trim().toUpperCase();
    if (command === "BEGIN") this.isInTransaction = true;
    this.database.exec(sql);
    if (command === "COMMIT" || command === "ROLLBACK") this.isInTransaction = false;
    await this.persist();
  }

  async run(sql: string, parameters: SqlValue[] = []): Promise<void> {
    this.database.run(sql, parameters);
    await this.persist();
  }

  async runAll(commands: readonly SqlCommand[]): Promise<void> {
    this.database.exec("BEGIN");
    try {
      for (const { sql, parameters } of commands) this.database.run(sql, parameters);
      this.database.exec("COMMIT");
    } catch (error) {
      this.database.exec("ROLLBACK");
      throw error;
    }
    await this.persist();
  }

  async queryAll<Row>(sql: string, parameters: SqlValue[] = []): Promise<Row[]> {
    const statement = this.database.prepare(sql, parameters);
    const rows: Row[] = [];
    while (statement.step()) rows.push(statement.getAsObject() as Row);
    statement.free();
    return rows;
  }

  /** Exportar o banco encerra a transação em andamento, então só salva fora de uma. */
  private async persist(): Promise<void> {
    if (!this.isInTransaction) await this.file.save(this.database.export());
  }
}
