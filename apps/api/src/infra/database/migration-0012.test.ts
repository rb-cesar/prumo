import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createEmptyDatabase, type TestDatabase } from "../../tests/test-database.ts";
import { readMigrationFiles } from "./migration-files.ts";
import { MigrationRunner } from "./migration-runner.ts";

/* O histórico das tarefas tem de chegar inteiro ao log. */

const taskId = "00000000-0000-4000-8000-000000000001";

let testDatabase: TestDatabase;
let copy: string;
beforeAll(async () => {
  testDatabase = await createEmptyDatabase();
  const { database } = testDatabase;
  const runner = new MigrationRunner(database);
  const files = await readMigrationFiles();
  await runner.run(files.filter(({ name }) => name < "0012"));
  await database`
    INSERT INTO tasks (id, title, status, priority) VALUES (${taskId}, 'Pagar', 'open', 'low')
  `;
  await database`
    INSERT INTO task_events (task_id, kind, origin, is_read_by_flows)
    VALUES (${taskId}, 'created', 'person', true), (${taskId}, 'edited', 'chat', false)
  `;
  await runner.run(files);
  const sql = files.find(({ name }) => name.startsWith("0012"))?.sql ?? "";
  copy = sql.slice(sql.indexOf("INSERT INTO events"));
});
afterAll(() => testDatabase?.drop());

const rows = async () =>
  (
    await testDatabase.database`
      SELECT type, actor, data, is_read_by_flows FROM events ORDER BY sequence
    `
  ).map((row) => Object.values(row));

describe("migração 0012: o histórico das tarefas vai para o log", () => {
  it("copia tudo e, rodando de novo, só traz o que faltava", async () => {
    expect(await rows()).toEqual([
      ["task.created", "person", { title: "Pagar" }, true],
      ["task.edited", "chat", { title: "Pagar", fields: [] }, false],
    ]);

    const { database } = testDatabase;
    await database`
      INSERT INTO task_events (task_id, kind, origin, is_read_by_flows)
      VALUES (${taskId}, 'closed', 'person', false)
    `;
    await database`UPDATE task_events SET is_read_by_flows = true WHERE kind = 'edited'`;
    await database.unsafe(copy);

    expect(await rows()).toEqual([
      ["task.created", "person", { title: "Pagar" }, true],
      ["task.edited", "chat", { title: "Pagar", fields: [] }, true],
      ["task.closed", "person", { title: "Pagar" }, false],
    ]);
  });
});
