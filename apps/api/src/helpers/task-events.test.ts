import { describe, expect, it } from "vitest";
import { milestone, task } from "../tests/tasks.ts";
import { milestoneEditEvents, milestoneStatusEvents } from "./milestone-events.ts";
import { taskEditEvents } from "./task-events.ts";

const money = { amountInCents: 5000, direction: "expense", envelopeId: null } as const;

describe("eventos de uma mudança", () => {
  it("separa prazo, valor e o resto, com o antes e o depois", () => {
    const before = task({ title: "Pagar", money });
    const after = {
      ...before,
      dueDate: "2026-12-30",
      priority: "high" as const,
      money: { ...money, amountInCents: 7000 },
    };
    const events = taskEditEvents(before, after, "person");
    expect(events.map(({ type }) => type)).toEqual([
      "task.due-date-changed",
      "task.amount-changed",
      "task.edited",
    ]);
    expect(events[1]?.data).toMatchObject({
      before: { amountInCents: 5000 },
      after: { amountInCents: 7000 },
    });
    expect(events[2]?.data).toEqual({ title: "Pagar", fields: ["priority"] });
  });

  it("trocar só o envelope é edição", () => {
    const before = task({ money });
    const after = { ...before, money: { ...money, envelopeId: "groceries" } };
    expect(taskEditEvents(before, after, "person").map(({ type }) => type)).toEqual([
      "task.edited",
    ]);
  });

  it("milestone sem mudança não gera evento", () => {
    const room = milestone();
    expect(milestoneEditEvents(room, room, "person")).toEqual([]);
    expect(milestoneStatusEvents(room, room, "person")).toEqual([]);
  });
});
