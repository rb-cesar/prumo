import { describe, expect, it } from "vitest";
import { FixedClock } from "@/tests/fixed-clock";
import { makeMilestone, makeTask } from "@/tests/records";
import { InMemoryMilestoneRepository } from "../repositories/milestone.repository";
import { InMemoryTaskRepository } from "../repositories/task.repository";
import { MilestoneService } from "./milestone.service";
import { TaskService } from "./task.service";

const clock = new FixedClock("2026-11-13");

function setUp() {
  const tasks = new InMemoryTaskRepository([
    makeTask({ id: "dele", milestoneId: "room" }),
    makeTask({ id: "de-outro", milestoneId: "site" }),
  ]);
  const milestones = new InMemoryMilestoneRepository([makeMilestone()]);
  return {
    tasks,
    milestones,
    service: new MilestoneService(milestones, new TaskService(tasks, clock), clock),
  };
}

describe("MilestoneService", () => {
  it("cria aberto, com o título aparado", async () => {
    const { service } = setUp();

    expect(await service.create({ id: "a", title: " Viagem ", dueDate: null })).toEqual({
      id: "a",
      title: "Viagem",
      dueDate: null,
      closedDate: null,
    });
  });

  it("recusa sem título, e editar um que não existe", async () => {
    const { service } = setUp();

    await expect(service.create({ id: "a", title: " ", dueDate: null })).rejects.toMatchObject({
      reason: "title-required",
    });
    await expect(service.edit("nenhum", { title: "x" })).rejects.toMatchObject({
      reason: "milestone-not-found",
    });
  });

  it("fecha hoje e reabre, sem mexer nas tarefas", async () => {
    const { service, milestones, tasks } = setUp();

    await service.close("room");
    expect(await milestones.list()).toMatchObject([{ closedDate: "2026-11-13" }]);

    await service.reopen("room");
    expect(await milestones.list()).toMatchObject([{ closedDate: null }]);
    expect(tasks.recorded).toEqual([]);
  });

  it("remover deixa soltas as tarefas dele, e só as dele", async () => {
    const { service, milestones, tasks } = setUp();

    await service.remove("room");

    expect(await milestones.list()).toEqual([]);
    expect(await tasks.list()).toMatchObject([
      { id: "dele", milestoneId: null },
      { id: "de-outro", milestoneId: "site" },
    ]);
  });
});
