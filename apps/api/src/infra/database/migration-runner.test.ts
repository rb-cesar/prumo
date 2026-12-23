import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createEmptyDatabase, type TestDatabase } from "../../tests/test-database.ts";
import { MigrationRunner } from "./migration-runner.ts";

const first = {
  name: "0001-first.sql",
  sql: "CREATE TABLE first (id int); CREATE TABLE extra (id int);",
};
const second = { name: "0002-second.sql", sql: "ALTER TABLE first ADD COLUMN name text;" };

describe("MigrationRunner", () => {
  let testDatabase: TestDatabase;
  beforeEach(async () => {
    testDatabase = await createEmptyDatabase();
  });
  afterEach(() => testDatabase.drop());

  it("aplica em ordem de nome, e cada uma só uma vez", async () => {
    const runner = new MigrationRunner(testDatabase.database);
    expect(await runner.run([second, first])).toEqual([first.name, second.name]);
    expect(await runner.run([first, second])).toEqual([]);
  });

  it("aplica só a que falta", async () => {
    const runner = new MigrationRunner(testDatabase.database);
    await runner.run([first]);
    expect(await runner.run([first, second])).toEqual([second.name]);
  });

  it("não deixa nada de uma migração que falhou no meio", async () => {
    const runner = new MigrationRunner(testDatabase.database);
    const broken = {
      name: "0001-broken.sql",
      sql: "CREATE TABLE half (id int); SELECT nada FROM nada;",
    };
    await expect(runner.run([broken])).rejects.toThrow();

    const [row] = await testDatabase.database`SELECT to_regclass('half') AS half`;
    expect(row?.half).toBeNull();
    expect(await runner.run([first])).toEqual([first.name]);
  });
});
