import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createEmptyDatabase, type TestDatabase } from "../../tests/test-database.ts";
import { readMigrationFiles } from "./migration-files.ts";
import { MigrationRunner } from "./migration-runner.ts";

/* O que já estava gravado tem de chegar inteiro ao modelo novo. */

const open = "00000000-0000-4000-8000-000000000001";
const posted = "00000000-0000-4000-8000-000000000002";
const notPosted = "00000000-0000-4000-8000-000000000003";
const posting = "00000000-0000-4000-8000-000000000004";
const byHand = "00000000-0000-4000-8000-000000000005";
const saving = "00000000-0000-4000-8000-000000000006";

let testDatabase: TestDatabase;
beforeAll(async () => {
  testDatabase = await createEmptyDatabase();
  const { database } = testDatabase;
  const runner = new MigrationRunner(database);
  const files = await readMigrationFiles();
  await runner.run(files.filter(({ name }) => name < "0007"));
  await database`
    INSERT INTO tasks (id, title, stage, priority, cycle_start, amount_in_cents, money_direction,
                       done_date)
    VALUES (${open}, 'Aberta', 'todo', 'high', null, 5000, 'expense', null),
           (${posted}, 'Paga', 'done', 'low', '2026-11-08', 9000, 'expense', '2026-11-10'),
           (${notPosted}, 'Sem lançar', 'done', 'medium', '2026-11-08', 700, 'income', '2026-11-09')
  `;
  await database`
    INSERT INTO transactions (id, kind, description, amount_in_cents, date, envelope_id, task_id)
    VALUES (${posting}, 'expense', 'Paga', 9500, '2026-11-11', 'groceries', ${posted}),
           (${byHand}, 'income', 'Salário', 620000, '2026-11-05', null, null),
           (${saving}, 'saving', 'Reserva', 60000, '2026-11-06', null, null)
  `;
  await runner.run(files);
});
afterAll(() => testDatabase?.drop());

describe("migração 0007: tarefas e lançamentos viram tarefas", () => {
  it("mantém o que estava aberto, paga o que foi lançado e converte os avulsos", async () => {
    const rows = await testDatabase.database`
      SELECT id, title, status, amount_in_cents, money_direction, envelope_id, closed_date
        FROM tasks
       ORDER BY id
    `;
    expect(rows.map((row) => Object.values(row))).toEqual([
      [open, "Aberta", "open", 5000, "expense", null, null],
      [posted, "Paga", "closed", 9500, "expense", "groceries", "2026-11-11"],
      [notPosted, "Sem lançar", "closed", null, null, null, "2026-11-09"],
      [byHand, "Salário", "closed", 620000, "income", null, "2026-11-05"],
      [saving, "Reserva", "closed", 60000, "expense", null, "2026-11-06"],
    ]);
  });
});
