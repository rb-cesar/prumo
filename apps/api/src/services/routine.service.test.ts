import { describe, expect, it } from "vitest";
import { InMemoryRoutineRepository } from "../repositories/routine.repository.ts";
import { FixedClock } from "../tests/fixed-clock.ts";
import { type RoutineItem, RoutineService } from "./routine.service.ts";

function counting(name: RoutineItem["name"], fails = false) {
  const seen: (Date | null)[] = [];
  const item: RoutineItem = {
    name,
    run: async (since) => {
      seen.push(since);
      if (fails) throw new Error("fora do ar");
      return {};
    },
  };
  return { item, seen };
}

describe("RoutineService", () => {
  it("atende cada horário uma vez só", async () => {
    const { item, seen } = counting("tasks");
    const routine = new RoutineService(new InMemoryRoutineRepository(), [item], new FixedClock());

    await routine.runIfDue();
    await routine.runIfDue();

    expect(seen).toEqual([null]);
  });

  it("uma parte que falha não segura as outras nem anda com a marca", async () => {
    const broken = counting("emails", true);
    const working = counting("tasks");
    const routine = new RoutineService(
      new InMemoryRoutineRepository(),
      [broken.item, working.item],
      new FixedClock(),
    );

    const first = await routine.runNow();
    await routine.runNow();

    expect(first.failed).toEqual(["emails"]);
    expect(broken.seen).toEqual([null, null]);
    expect(working.seen[1]).toBeInstanceOf(Date);
  });

  it("acorda na próxima hora dentro da janela", async () => {
    const clock = new FixedClock("2026-12-30");
    const routine = new RoutineService(new InMemoryRoutineRepository(), [], clock);

    await routine.saveWindow({ from: "23:59", to: "23:59" });
    const next = await routine.nextRunAt();

    expect(next?.getTime()).toBeGreaterThan(clock.now().getTime());
  });
});
