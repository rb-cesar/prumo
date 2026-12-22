import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { CycleClosingMapper } from "../mappers/cycle-closing.mapper.ts";
import { CycleReviewMapper } from "../mappers/cycle-review.mapper.ts";
import { createTestDatabase, type TestDatabase } from "../tests/test-database.ts";
import {
  type CycleClosingRepository,
  InMemoryCycleClosingRepository,
  PostgresCycleClosingRepository,
} from "./cycle-closing.repository.ts";
import {
  type CycleReviewRepository,
  InMemoryCycleReviewRepository,
  PostgresCycleReviewRepository,
} from "./cycle-review.repository.ts";

let testDatabase: TestDatabase;
beforeAll(async () => {
  testDatabase = await createTestDatabase();
});
afterAll(() => testDatabase?.drop());
beforeEach(async () => {
  await testDatabase.database`TRUNCATE cycle_closings, cycle_reviews`;
});

describe.each<[string, () => CycleClosingRepository]>([
  [
    "Postgres",
    () => new PostgresCycleClosingRepository(testDatabase.database, new CycleClosingMapper()),
  ],
  ["memória", () => new InMemoryCycleClosingRepository()],
])("fechamentos: %s", (_name, createRepository) => {
  it("guarda em ordem de ciclo e não sobrescreve o que já está anotado", async () => {
    const closings = createRepository();
    const first = { cycleStart: "2026-11-01", plannedCount: 3 };
    const second = { cycleStart: "2026-11-08", plannedCount: 5 };
    await closings.record([second, first]);
    await closings.record([{ ...first, plannedCount: 1 }]);
    expect(await closings.list()).toEqual([first, second]);
  });
});

describe.each<[string, () => CycleReviewRepository]>([
  [
    "Postgres",
    () => new PostgresCycleReviewRepository(testDatabase.database, new CycleReviewMapper()),
  ],
  ["memória", () => new InMemoryCycleReviewRepository()],
])("revisões: %s", (_name, createRepository) => {
  it("guarda uma por ciclo: salvar de novo substitui", async () => {
    const reviews = createRepository();
    const review = {
      cycleStart: "2026-11-08",
      worked: "Sim",
      hindered: "—",
      changeNext: "—",
      savedOn: "2026-11-13",
    };
    await reviews.save(review);
    await reviews.save({ ...review, worked: "Muito" });
    expect(await reviews.list()).toEqual([{ ...review, worked: "Muito" }]);
  });
});
