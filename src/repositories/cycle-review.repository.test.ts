import { describe, expect, it } from "vitest";
import { TestDatabase } from "../infra/database/test-database";
import { FixedClock } from "../infra/fixed-clock";
import { cycleReviewSchema } from "../schemas/cycle-review.schema";
import {
  type CycleReviewRepository,
  InMemoryCycleReviewRepository,
  SqliteCycleReviewRepository,
} from "./cycle-review.repository";

const clock = new FixedClock("2026-11-25");

const review = cycleReviewSchema.parse({
  cycleStart: "2026-11-15",
  worked: "Planejei na segunda",
  hindered: "Contas no último dia",
  changeNext: "Pagar assim que chegar",
  savedOn: "2026-11-21",
});

const adapters: Array<[string, () => Promise<CycleReviewRepository>]> = [
  [
    "SQLite em memória",
    async () => new SqliteCycleReviewRepository(await TestDatabase.create(), clock),
  ],
  ["memória", async () => new InMemoryCycleReviewRepository()],
];

describe.each(adapters)("CycleReviewRepository (%s)", (_name, createAdapter) => {
  it("começa sem revisões", async () => {
    const repository = await createAdapter();

    expect(await repository.list()).toEqual([]);
  });

  it("devolve a revisão que foi gravada, igual", async () => {
    const repository = await createAdapter();

    await repository.save(review);

    expect(await repository.list()).toEqual([review]);
  });
});
