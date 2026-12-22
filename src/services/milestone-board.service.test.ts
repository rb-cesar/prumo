import { describe, expect, it } from "vitest";
import { expenseOf, incomeOf, makeMilestone, makeTask } from "@/tests/records";
import { MilestoneBoardService } from "./milestone-board.service";

const today = "2026-11-13";
const service = new MilestoneBoardService();

const room = makeMilestone({ dueDate: "2027-01-30" });
const site = makeMilestone({ id: "site", title: "Freela", dueDate: "2027-01-15" });
const english = makeMilestone({ id: "english", title: "Inglês" });

const tasks = [
  makeTask({ id: "piso", milestoneId: "room", money: expenseOf(128000), closedDate: "2026-11-12" }),
  makeTask({ id: "tinta", milestoneId: "room", money: expenseOf(24000) }),
  makeTask({ id: "tomadas", milestoneId: "room", money: expenseOf(35000), dueDate: today }),
  makeTask({ id: "medir", milestoneId: "room", closedDate: "2026-11-05" }),
  makeTask({ id: "receber", milestoneId: "site", money: incomeOf(60000) }),
  makeTask({ id: "solta" }),
  makeTask({ id: "solta-fechada", closedDate: today }),
];

describe("MilestoneBoardService", () => {
  it("soma o andamento e o dinheiro das tarefas de cada milestone", () => {
    const [first, second] = service.boardOf([room, site], tasks).open;

    expect(second).toEqual({
      milestone: room,
      taskCount: 4,
      closedCount: 2,
      progress: 0.5,
      expense: { plannedInCents: 187000, settledInCents: 128000, openInCents: 59000 },
      income: null,
    });
    expect(first?.income).toEqual({
      plannedInCents: 60000,
      settledInCents: 0,
      openInCents: 60000,
    });
  });

  it("sem tarefas, o andamento é zero", () => {
    expect(service.boardOf([english], []).open[0]).toMatchObject({ taskCount: 0, progress: 0 });
  });

  it("ordena por prazo, sem prazo por último, e separa os fechados", () => {
    const closed = makeMilestone({ id: "closed", closedDate: today });

    const board = service.boardOf([english, room, closed, site], tasks);

    expect(board.open.map(({ milestone }) => milestone.id)).toEqual(["site", "room", "english"]);
    expect(board.closed.map(({ milestone }) => milestone.id)).toEqual(["closed"]);
  });

  it("conta como soltas só as abertas sem milestone", () => {
    expect(service.boardOf([room], tasks).looseOpenCount).toBe(1);
  });

  it("o detalhe separa as abertas das fechadas; sem o milestone, não há detalhe", () => {
    const detail = service.detailOf([room], tasks, "room", today);

    expect(detail?.openTasks.map(({ id }) => id)).toEqual(["tomadas", "tinta"]);
    expect(detail?.closedTasks.map(({ id }) => id)).toEqual(["piso", "medir"]);
    expect(service.detailOf([room], tasks, "outro", today)).toBeNull();
  });
});
