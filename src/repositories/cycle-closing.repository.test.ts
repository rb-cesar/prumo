import { describe, expect, it } from "vitest";
import { addDays, parseIsoDate } from "../helpers/iso-date";
import { bundledMigrations } from "../infra/database/bundled-migrations";
import { MigrationRunner } from "../infra/database/migration-runner";
import { TestDatabase } from "../infra/database/test-database";
import { FixedClock } from "../infra/fixed-clock";
import { newTaskSchema } from "../schemas/task.schema";
import {
  type CycleClosingRepository,
  InMemoryCycleClosingRepository,
  SqliteCycleClosingRepository,
} from "./cycle-closing.repository";
import { SqliteTaskRepository } from "./task.repository";

const clock = new FixedClock("2026-11-25");

const adapters: Array<[string, () => Promise<CycleClosingRepository>]> = [
  [
    "SQLite em memória",
    async () => new SqliteCycleClosingRepository(await TestDatabase.create(), clock),
  ],
  ["memória", async () => new InMemoryCycleClosingRepository()],
];

describe.each(adapters)("CycleClosingRepository (%s)", (_name, createAdapter) => {
  it("começa sem fechamentos", async () => {
    const repository = await createAdapter();

    expect(await repository.list()).toEqual([]);
  });

  it("anota os fechamentos e nunca sobrescreve um que já existe", async () => {
    const repository = await createAdapter();
    await repository.record([
      { cycleStart: "2026-11-08", plannedCount: 6 },
      { cycleStart: "2026-11-15", plannedCount: null },
    ]);

    await repository.record([{ cycleStart: "2026-11-08", plannedCount: 99 }]);

    expect(await repository.list()).toEqual([
      { cycleStart: "2026-11-08", plannedCount: 6 },
      { cycleStart: "2026-11-15", plannedCount: null },
    ]);
  });
});

describe("migração 0005 (SQLite)", () => {
  it("marca como desconhecido o ciclo que já tinha acabado e deixa o de hoje de fora", async () => {
    const database = await TestDatabase.create([]);
    await new MigrationRunner(database).run(
      bundledMigrations.filter((migration) => !migration.name.startsWith("0005")),
    );
    const tasks = new SqliteTaskRepository(database, clock);
    const lastWeekStart = "2000-01-02";
    await tasks.save(
      newTaskSchema.parse({ id: "old", title: "Antiga", cycleStart: lastWeekStart }),
    );
    await tasks.save(
      newTaskSchema.parse({
        id: "now",
        title: "De agora",
        cycleStart: sundayOf(todayOnDevice()),
      }),
    );

    await new MigrationRunner(database).run(bundledMigrations);

    const closings = await new SqliteCycleClosingRepository(database, clock).list();
    expect(closings).toEqual([{ cycleStart: lastWeekStart, plannedCount: null }]);
  });
});

/** O domingo da semana do dia dado. */
function sundayOf(day: string): string {
  return addDays(day, -parseIsoDate(day).getUTCDay());
}

/** O dia de hoje no aparelho, como a migração o calcula (`date('now', 'localtime')`). */
function todayOnDevice(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}
