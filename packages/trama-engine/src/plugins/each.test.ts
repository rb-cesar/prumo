import { describe, expect, it } from "vitest";
import type { BlockRun } from "../kernel/block.ts";
import type { FlowTools } from "../ports/flow-tools.ts";
import { type GitHubActionSettings, gitHubAction } from "./external/github/github.action.ts";
import { type TaskActionSettings, taskAction } from "./internal/task/task.action.ts";

const linhas = [
  { conta: "Luz", valor: 80 },
  { conta: "", valor: 10 },
  { conta: "Água", valor: 50 },
];
const conta = { from: "field", name: "conta" } as const;

function world() {
  const calls: unknown[] = [];
  const tools = {
    tasks: {
      create: async (task: unknown) => void calls.push(task),
      createMany: async (tasks: unknown[]) => void calls.push(tasks),
    },
    github: {
      create: async (issue: unknown) => {
        calls.push(issue);
        return { number: 7, link: "https://github.test/7" };
      },
    },
  } as unknown as FlowTools;
  const context = <Settings>(settings: Settings, input: object = { linhas }) =>
    ({ settings, input, stepId: "passo", tools }) as unknown as BlockRun<Settings>;
  return { calls, context };
}

const tasks = (mode: "each" | "once") =>
  ({
    ...taskAction.initialSettings,
    operation: "create-each",
    list: "linhas",
    mode,
    title: conta,
    amount: { from: "field", name: "valor" },
  }) as TaskActionSettings;

const issues = (mode: "each" | "once") =>
  ({
    ...gitHubAction.initialSettings,
    operation: "create-each",
    repository: "ana/casa",
    list: "linhas",
    mode,
    title: mode === "each" ? conta : { from: "fixed", value: "Contas" },
    text: conta,
  }) as GitHubActionSettings;

describe("Para cada item", () => {
  it("de uma vez, um item ruim e nenhuma tarefa nasce", async () => {
    const { calls, context } = world();
    const result = await taskAction.run(context(tasks("once")));

    expect(result).toMatchObject({ kind: "fail", detail: "Item 2: sem título. Nada foi criado." });
    expect(calls).toEqual([]);
  });

  it("de uma vez, grava todas num pedido só", async () => {
    const { calls, context } = world();
    await taskAction.run(context(tasks("once"), { linhas: [linhas[0], linhas[2]] }));

    expect(calls).toMatchObject([
      [
        { id: "passo:0", title: "Luz", money: { amountInCents: 8000 } },
        { id: "passo:1", title: "Água" },
      ],
    ]);
  });

  it("a cada item, a falha de um não derruba os outros", async () => {
    const { calls, context } = world();
    const result = await taskAction.run(context(tasks("each")));

    expect(calls).toMatchObject([{ id: "passo:0" }, { id: "passo:2" }]);
    expect(result).toMatchObject({
      kind: "fail",
      detail: "Feitos 2 de 3. Falharam item 2: sem título.",
    });
  });

  it("no GitHub, de uma vez sai uma issue com os itens no texto", async () => {
    const { calls, context } = world();
    await gitHubAction.run(context(issues("once")));

    expect(calls).toEqual([
      { id: "passo", repository: "ana/casa", title: "Contas", body: "- Luz\n- Água" },
    ]);
  });

  it("no GitHub, a cada item sai uma issue por item", async () => {
    const { calls, context } = world();
    await gitHubAction.run(context(issues("each")));

    expect(calls).toMatchObject([{ title: "Luz" }, { title: "Água" }]);
  });
});
