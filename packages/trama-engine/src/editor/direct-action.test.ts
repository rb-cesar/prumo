import { describe, expect, it, vi } from "vitest";
import {
  buildAction,
  directActions,
  directGuide,
  isDeletion,
  runAction,
  type ServiceTools,
} from "./direct-action.ts";

const directory = {
  calendars: [
    { id: "c1", name: "Trabalho" },
    { id: "c2", name: "Casa" },
  ],
  spreadsheets: [{ id: "s1", name: "Gastos" }],
  repositories: ["dona/app"],
  tasks: [],
  milestones: [],
};

const problemsOf = (action: string, params: Record<string, string> = {}) => {
  const built = buildAction({ action, params }, directory);
  return built.ok ? [] : built.problems;
};

describe("uma ação feita na hora", () => {
  it("só oferece o que age nos serviços de fora, e marca o que apaga", () => {
    const ids = directActions().map((action) => action.id);
    expect(ids).toContain("calendar-action:create");
    expect(ids.some((id) => id.startsWith("task-action"))).toBe(false);
    expect(ids.filter(isDeletion)).toEqual([
      "calendar-action:delete",
      "sheets-action:delete-row",
      "sheets-action:delete",
      "drive-action:delete",
    ]);
    expect(directGuide()).toContain("calendar-action:create Criar evento(calendar*, title*, day*");
  });

  it("diz o que falta, com o que há para escolher", () => {
    expect(problemsOf("calendar-action:list")).toEqual([
      "Buscar eventos: falta agenda. Há: Trabalho, Casa.",
    ]);
  });

  it("aceita o campo chamado pelo rótulo", () => {
    expect(problemsOf("calendar-action:list", { agenda: "Casa" })).toEqual([]);
  });

  it("cria o evento pelo nome da agenda, aceitando a data como AAAA-MM-DD", async () => {
    const built = buildAction(
      {
        action: "calendar-action:create",
        params: { calendar: "casa", title: "Dentista", day: "2027-01-04", time: "15:00" },
      },
      directory,
    );
    const create = vi.fn(async () => "done" as const);
    const tools = { now: () => new Date(), calendar: { create } } as unknown as ServiceTools;
    if (!built.ok) throw new Error(built.problems.join(" "));

    expect(await runAction(built.node, tools, "pedido")).toMatchObject({
      ok: true,
      data: { titulo: "Dentista", dia: "2027-01-04" },
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ id: "pedido", calendarId: "c2", time: "15:00" }),
    );
  });

  it("devolve por que o serviço não fez", async () => {
    const built = buildAction(
      { action: "github-action:list-issues", params: { repository: "dona/app" } },
      directory,
    );
    const tools = {
      now: () => new Date(),
      github: { list: async () => "not-connected" },
    } as unknown as ServiceTools;
    if (!built.ok) throw new Error(built.problems.join(" "));

    expect(await runAction(built.node, tools, "pedido")).toMatchObject({
      ok: false,
      reason: "github-not-connected",
    });
  });
});
