import { describe, expect, it } from "vitest";
import { createTestAutomation } from "../tests/automation.ts";

describe("as ferramentas de CRUD dos fluxos", () => {
  it("cria, busca, renomeia e apaga um milestone e uma tarefa", async () => {
    const { automation } = createTestAutomation();
    const { milestones, tasks } = automation.tools;

    await milestones.create({ id: "m", title: "Reforma", dueDate: null });
    const [milestone] = await milestones.list("open");
    expect(milestone).toMatchObject({ titulo: "Reforma", situacao: "aberta" });

    await tasks.create({
      id: "t",
      title: "Pintar",
      milestoneId: milestone?.id ?? null,
      money: { amountInCents: 1000, direction: "expense" },
      dueDate: null,
      eventId: null,
    });
    const [task] = await tasks.list({ situation: "open", money: "expense", milestoneId: null });
    expect(task).toMatchObject({ titulo: "Pintar", valor: 10, milestone: "Reforma" });

    expect(await tasks.rename(task?.id ?? "", "Pintar a sala")).toBe(true);
    await tasks.remove(task?.id ?? "");
    expect(await tasks.list({ situation: "all", money: "any", milestoneId: null })).toEqual([]);
    expect(await milestones.setClosed(milestone?.id ?? "", true)).toBe(true);
    await milestones.remove(milestone?.id ?? "");
    expect(await milestones.list("all")).toEqual([]);
  });
});
