import { describe, expect, it } from "vitest";
import { noticeMessageOf, phoneAlertOf } from "./notice.ts";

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

describe("phoneAlertOf", () => {
  it("leva o texto e os nomes das tarefas, menos o que a agenda já toca", () => {
    const alert = phoneAlertOf([
      { key: "a", subject: "time", text: "Médico", taskId: "1", ringsElsewhere: true },
      { key: "b", subject: "due", text: "Luz", taskId: "2" },
    ]);

    expect(alert).toEqual({ title: "Yuna", body: "Para hoje:\nLuz" });
  });

  it("não toca quando tudo já toca em outro app", () => {
    const item = { key: "a", subject: "time" as const, text: "Médico", ringsElsewhere: true };

    expect(phoneAlertOf([item])).toBeNull();
  });
});
