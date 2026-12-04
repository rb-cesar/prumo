import { describe, expect, it } from "vitest";
import { handleError } from "../helpers/handle-error";
import { InMemoryOpeningBalanceRepository } from "../repositories/opening-balance.repository";
import { OpeningBalanceService } from "./opening-balance.service";

describe("OpeningBalanceService (BR-F05)", () => {
  it("aceita zero", async () => {
    const service = new OpeningBalanceService(new InMemoryOpeningBalanceRepository());

    await service.save(0);

    expect(await service.get()).toBe(0);
  });

  it.each([-1, 10.5])("recusa %s e não grava", async (amountInCents) => {
    const service = new OpeningBalanceService(new InMemoryOpeningBalanceRepository());

    const outcome = await handleError(() => service.save(amountInCents));

    expect(outcome).toEqual({ ok: false, reason: "invalid-amount" });
    expect(await service.get()).toBeNull();
  });
});
