import { describe, expect, it } from "vitest";
import { SqliteTaskRepository } from "@/repositories/task.repository";
import { LedgerService } from "@/services/ledger.service";
import { TestDatabase } from "@/tests/test-database";
import { bundledMigrations } from "./bundled-migrations";
import { MigrationRunner } from "./migration-runner";

const before = bundledMigrations.filter(({ name }) => name < "0008");
const at = "2026-11-13T12:00:00.000Z";

/** O banco de quem já usava o app, levado à versão nova. */
async function migrate(oldRecords: string) {
  const database = await TestDatabase.create(before);
  await database.runScript(oldRecords);
  await new MigrationRunner(database).run(bundledMigrations);
  const tasks = await new SqliteTaskRepository(database).list();
  return { database, tasks, byId: new Map(tasks.map((task) => [task.id, task])) };
}

const task = (id: string, stage: string, change: Record<string, string | number> = {}) => {
  const row = { id, title: id, stage, priority: "medium", updated_at: at, ...change };
  const values = Object.values(row).map((value) => JSON.stringify(value).replaceAll('"', "'"));
  return `INSERT INTO tasks (${Object.keys(row).join(", ")}) VALUES (${values.join(", ")});`;
};

const transaction = (id: string, kind: string, cents: number, change = {}) => {
  const row = {
    id,
    kind,
    amount_in_cents: cents,
    date: "2026-11-10",
    description: id,
    updated_at: at,
    ...change,
  };
  const values = Object.values(row).map((value) => JSON.stringify(value).replaceAll('"', "'"));
  return `INSERT INTO transactions (${Object.keys(row).join(", ")}) VALUES (${values.join(", ")});`;
};

const money = (cents: number, envelope = "housing") => ({
  amount_in_cents: cents,
  money_direction: "expense",
  envelope_id: envelope,
});

describe("migração 0008: tarefas e lançamentos viram um registro só", () => {
  it("mantém as tarefas abertas, também as que estavam em Fazendo, com prazo e valor", async () => {
    const { byId } = await migrate(
      task("luz", "todo", {
        ...money(18740),
        priority: "high",
        due_date: "2026-11-14",
        due_time: "20:30",
      }) + task("site", "doing", { cycle_start: "2026-11-08" }),
    );

    expect(byId.get("luz")).toEqual({
      id: "luz",
      title: "luz",
      status: "open",
      priority: "high",
      dueDate: "2026-11-14",
      dueTime: "20:30",
      milestoneId: null,
      money: { amountInCents: 18740, direction: "expense", envelopeId: "housing" },
      closedDate: null,
    });
    expect(byId.get("site")?.status).toBe("open");
  });

  it("a tarefa concluída fica com o valor, o envelope e o dia do lançamento dela, sem duplicar", async () => {
    const { tasks } = await migrate(
      task("aluguel", "done", { ...money(150000), done_date: "2026-11-11" }) +
        transaction("lancamento", "expense", 165000, {
          envelope_id: "housing",
          task_id: "aluguel",
          date: "2026-11-05",
        }),
    );

    expect(tasks).toMatchObject([
      {
        id: "aluguel",
        status: "closed",
        closedDate: "2026-11-05",
        money: { amountInCents: 165000, direction: "expense", envelopeId: "housing" },
      },
    ]);
  });

  it("a tarefa concluída sem lançar fica sem valor, porque nunca contou no saldo", async () => {
    const { tasks } = await migrate(
      task("luz", "done", { ...money(18740), done_date: "2026-11-11" }),
    );

    expect(tasks).toMatchObject([{ status: "closed", closedDate: "2026-11-11", money: null }]);
  });

  it("cada lançamento avulso vira uma tarefa fechada no dia dele", async () => {
    const { byId } = await migrate(
      transaction("mercado", "expense", 4500, { envelope_id: "groceries" }) +
        transaction("salario", "income", 620000),
    );

    expect(byId.get("mercado")).toMatchObject({
      status: "closed",
      closedDate: "2026-11-10",
      money: { amountInCents: 4500, direction: "expense", envelopeId: "groceries" },
    });
    expect(byId.get("salario")?.money?.direction).toBe("income");
  });

  it("não traz de volta o que a pessoa tinha excluído, mas mantém o lançamento de tarefa excluída", async () => {
    const { tasks } = await migrate(
      task("excluida", "done", { done_date: "2026-11-11", deleted_at: at }) +
        transaction("dela", "expense", 900, { envelope_id: "leisure", task_id: "excluida" }) +
        transaction("apagado", "income", 100, { deleted_at: at }),
    );

    expect(tasks.map(({ id }) => id)).toEqual(["dela"]);
  });

  it("o saldo continua o mesmo, com o aporte em meta contando como despesa sem envelope", async () => {
    const { tasks } = await migrate(
      transaction("salario", "income", 620000) +
        transaction("mercado", "expense", 55000, { envelope_id: "groceries" }) +
        transaction("Aporte: Viagem", "saving", 60000),
    );
    const ledger = new LedgerService();

    expect(ledger.accountBalanceInCents(ledger.entriesOf(tasks), 100000)).toBe(
      100000 + 620000 - 55000 - 60000,
    );
    expect(tasks.at(-1)?.money).toEqual({
      amountInCents: 60000,
      direction: "expense",
      envelopeId: null,
    });
  });

  it("guarda as tabelas antigas inteiras", async () => {
    const { database } = await migrate(
      task("a", "todo", { deleted_at: at }) + transaction("b", "income", 100),
    );

    expect(await database.queryAll("SELECT id FROM legacy_tasks")).toHaveLength(1);
    expect(await database.queryAll("SELECT id FROM legacy_transactions")).toHaveLength(1);
  });
});
