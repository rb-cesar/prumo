import { describe, expect, it } from "vitest";
import { Cycle } from "../domain/tasks/cycle";
import { CycleReview } from "../domain/tasks/cycle-review";
import { Task } from "../domain/tasks/task";
import { bundledMigrations } from "../infra/database/bundled-migrations";
import { MigrationRunner } from "../infra/database/migration-runner";
import { TestDatabase } from "../infra/database/test-database";
import { FixedClock } from "../infra/fixed-clock";
import {
  type CyclesRepository,
  createFakeCyclesRepository,
  createSqliteCyclesRepository,
} from "./cycles";
import { createSqliteTasksRepository } from "./tasks";

const clock = new FixedClock("2026-11-25");

const review = CycleReview.create({
  cycleStart: "2026-11-15",
  worked: "Planejei na segunda",
  hindered: "Contas no último dia",
  changeNext: "Pagar assim que chegar",
  savedOn: "2026-11-21",
});

const adapters: Array<[string, () => Promise<CyclesRepository>]> = [
  [
    "SQLite em memória",
    async () => createSqliteCyclesRepository(await TestDatabase.create(), clock),
  ],
  ["fake", async () => createFakeCyclesRepository()],
];

describe.each(adapters)("CyclesRepository (%s)", (_name, createAdapter) => {
  it("começa sem fechamentos nem revisões", async () => {
    const repository = await createAdapter();

    expect(await repository.listClosings()).toEqual([]);
    expect(await repository.listReviews()).toEqual([]);
  });

  it("anota os fechamentos e nunca sobrescreve um que já existe", async () => {
    const repository = await createAdapter();
    await repository.recordClosings([
      { cycleStart: "2026-11-08", plannedCount: 6 },
      { cycleStart: "2026-11-15", plannedCount: null },
    ]);

    await repository.recordClosings([{ cycleStart: "2026-11-08", plannedCount: 99 }]);

    expect(await repository.listClosings()).toEqual([
      { cycleStart: "2026-11-08", plannedCount: 6 },
      { cycleStart: "2026-11-15", plannedCount: null },
    ]);
  });

  it("devolve a revisão que foi gravada, igual", async () => {
    const repository = await createAdapter();

    await repository.saveReview(review);

    const stored = await repository.listReviews();
    expect(stored.map((storedReview) => storedReview.toRecord())).toEqual([review.toRecord()]);
  });
});

describe("migração 0005 (SQLite)", () => {
  it("marca como desconhecido o ciclo que já tinha acabado e deixa o de hoje de fora", async () => {
    const database = await TestDatabase.create([]);
    await new MigrationRunner(database).run(
      bundledMigrations.filter((migration) => !migration.name.startsWith("0005")),
    );
    const tasks = createSqliteTasksRepository(database, clock);
    const lastWeek = Cycle.containing("2000-01-05");
    await tasks.save(Task.create({ id: "old", title: "Antiga", cycle: lastWeek }));
    await tasks.save(
      Task.create({ id: "now", title: "De agora", cycle: Cycle.containing(todayOnDevice()) }),
    );

    await new MigrationRunner(database).run(bundledMigrations);

    const closings = await createSqliteCyclesRepository(database, clock).listClosings();
    expect(closings).toEqual([{ cycleStart: lastWeek.start, plannedCount: null }]);
  });
});

/** O dia de hoje no aparelho, como a migração o calcula (`date('now', 'localtime')`). */
function todayOnDevice(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}
