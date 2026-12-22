import { describe, expect, it } from "vitest";
import { FixedClock } from "@/tests/fixed-clock";
import { makeMilestone } from "@/tests/records";
import { TestDatabase } from "@/tests/test-database";
import {
  InMemoryMilestoneRepository,
  type MilestoneRepository,
  SqliteMilestoneRepository,
} from "./milestone.repository";

const clock = new FixedClock("2026-11-13");

const adapters: Array<[string, () => Promise<MilestoneRepository>]> = [
  [
    "SQLite em memória",
    async () => new SqliteMilestoneRepository(await TestDatabase.create(), clock),
  ],
  ["memória", async () => new InMemoryMilestoneRepository()],
];

describe.each(adapters)("MilestoneRepository (%s)", (_name, createAdapter) => {
  it("grava, regrava sem duplicar e devolve igual", async () => {
    const milestones = await createAdapter();
    const room = makeMilestone({ dueDate: "2027-01-30" });
    await milestones.save(room);

    await milestones.save({ ...room, closedDate: "2026-11-13" });

    expect(await milestones.list()).toEqual([{ ...room, closedDate: "2026-11-13" }]);
  });

  it("não lista o milestone removido", async () => {
    const milestones = await createAdapter();
    await milestones.save(makeMilestone());

    await milestones.remove("room");

    expect(await milestones.list()).toEqual([]);
  });
});
