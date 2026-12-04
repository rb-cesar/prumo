import { describe, expect, it } from "vitest";
import { TestDatabase } from "../infra/database/test-database";
import { FixedClock } from "../infra/fixed-clock";
import {
  InMemoryOpeningBalanceRepository,
  type OpeningBalanceRepository,
  SqliteOpeningBalanceRepository,
} from "./opening-balance.repository";

const clock = new FixedClock("2026-11-13");

const adapters: Array<[string, () => Promise<OpeningBalanceRepository>]> = [
  [
    "SQLite em memória",
    async () => new SqliteOpeningBalanceRepository(await TestDatabase.create(), clock),
  ],
  ["memória", async () => new InMemoryOpeningBalanceRepository()],
];

describe.each(adapters)("OpeningBalanceRepository (%s)", (_name, createAdapter) => {
  it("começa sem saldo inicial e guarda o que for informado", async () => {
    const repository = await createAdapter();
    expect(await repository.get()).toBeNull();

    await repository.save(420000);
    await repository.save(500000);

    expect(await repository.get()).toBe(500000);
  });

  it("aceita saldo inicial zero", async () => {
    const repository = await createAdapter();

    await repository.save(0);

    expect(await repository.get()).toBe(0);
  });
});
