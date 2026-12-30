import type { UIMessage } from "ai";
import { describe, expect, it } from "vitest";
import { chatPageMapper } from "./chat-page.mapper";

const reply = (id: string, ...parts: object[]) =>
  ({ id, role: "assistant", parts }) as unknown as UIMessage;
const done = (name: string, output: object) => ({
  type: `tool-${name}`,
  state: "output-available",
  output,
});

describe("chatPageMapper", () => {
  it("mostra o cartão do que criou e oferece desfazer só na última resposta", () => {
    const entries = chatPageMapper.toEntries([
      reply("1", done("create_milestone", { id: "m" })),
      reply("2", done("create_task", { id: "t" }), { type: "text", text: "Pronto." }),
    ]);

    expect(entries.map(({ kind }) => kind)).toEqual(["milestones", "tasks", "bubble", "undo"]);
    expect(entries.at(-1)).toMatchObject({ steps: [{ kind: "remove-task", id: "t" }] });
  });

  it("pede o ok para apagar", () => {
    const [entry] = chatPageMapper.toEntries([
      reply("1", {
        type: "tool-delete_task",
        state: "approval-requested",
        input: { taskId: "t" },
        approval: { id: "a" },
      }),
    ]);

    expect(entry).toMatchObject({ kind: "approval", approvalId: "a", targetId: "t" });
  });

  it("não desfaz o que só foi listado nem o que deu erro", () => {
    const entries = chatPageMapper.toEntries([
      reply("1", done("list_tasks", { count: 0, tasks: [] }), done("create_task", { error: "x" })),
    ]);

    expect(entries.map(({ kind }) => kind)).toEqual(["tasks"]);
  });
});
