import { describe, expect, it } from "vitest";
import { noticeMessageOf } from "./notice.ts";

describe("noticeMessageOf", () => {
  it("junta por assunto, com a caixa de tarefas depois da frase", () => {
    const message = noticeMessageOf(
      [
        { key: "a", subject: "automations", text: "Conta registrada." },
        { key: "b", subject: "due", text: "Luz", taskId: "1" },
        { key: "c", subject: "due", text: "Água", taskId: "2" },
      ],
      "notice:1",
    );

    expect(message.parts).toEqual([
      { type: "text", text: "Para hoje:" },
      {
        type: "data-tasks",
        data: {
          tasks: [
            { id: "1", title: "Luz" },
            { id: "2", title: "Água" },
          ],
        },
      },
      { type: "text", text: "Automações:\nConta registrada." },
    ]);
  });
});
