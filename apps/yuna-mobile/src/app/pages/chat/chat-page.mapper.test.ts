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

    expect(entries.map(({ kind }) => kind)).toEqual([
      "steps",
      "milestones",
      "steps",
      "tasks",
      "bubble",
      "undo",
    ]);
    expect(entries.at(-1)).toMatchObject({ steps: [{ kind: "remove-task", id: "t" }] });
  });

  it("pede o ok para apagar", () => {
    const [, entry] = chatPageMapper.toEntries([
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

    expect(entries.map(({ kind }) => kind)).toEqual(["steps", "tasks"]);
  });

  it("só o último plano de automação tem os botões; o que falta não vira cartão", () => {
    const plan = (planId: string) => done("propose_automation", { planId, name: "n", lines: [] });

    const entries = chatPageMapper.toEntries([
      reply("1", plan("a")),
      reply("2", done("propose_automation", { problems: ["falta agenda"] })),
      reply("3", plan("b")),
    ]);

    expect(entries.filter((entry) => entry.kind === "plan")).toMatchObject([
      { planId: "a", isLatest: false },
      { planId: "b", isLatest: true },
    ]);
  });

  it("mostra as etapas e os três pontinhos enquanto a resposta não vem", () => {
    const asked = { id: "1", role: "user", parts: [{ type: "text", text: "oi" }] } as UIMessage;

    const entries = chatPageMapper.toEntries([asked], true);

    expect(entries.map(({ kind }) => kind)).toEqual(["bubble", "steps", "typing"]);
  });

  it("risca cada etapa quando ela termina", () => {
    const [steps] = chatPageMapper.toEntries(
      [
        reply("1", done("create_task", { id: "t" }), {
          type: "tool-create_milestone",
          state: "input-available",
          input: { title: "Casa" },
        }),
      ],
      true,
    );

    expect(steps).toMatchObject({
      steps: [
        { label: "Entender o pedido", state: "done" },
        { label: "Criar a tarefa", state: "done" },
        { label: "Criar o milestone", name: "Casa", state: "now" },
        { label: "Escrever a resposta", state: "next" },
      ],
    });
  });

  it("num dia que passou não oferece desfazer nem pede ok", () => {
    const entries = chatPageMapper.toPastEntries([
      reply("1", {
        type: "tool-delete_task",
        state: "approval-requested",
        input: { taskId: "t" },
        approval: { id: "a" },
      }),
      reply("2", done("create_task", { id: "t" })),
    ]);

    expect(entries.map(({ kind }) => kind)).not.toContain("undo");
    expect(entries.map(({ kind }) => kind)).not.toContain("approval");
    expect(entries.map(({ kind }) => kind)).toContain("tasks");
  });

  it("antes de apagar num serviço, diz o nome do que a busca achou", () => {
    const found = { evento: "c1|e1", titulo: "Dentista", dia: "2027-01-04" };
    const request = { action: "calendar-action:delete", params: { event: "c1|e1" } };
    const entries = chatPageMapper.toEntries([
      reply("1", done("use_service", { result: { eventos: [found] } })),
      reply("2", {
        type: "tool-use_service",
        state: "approval-requested",
        input: request,
        approval: { id: "a" },
      }),
    ]);

    expect(entries.find((entry) => entry.kind === "approval")).toMatchObject({
      question: "Apagar evento?",
      title: "Dentista (2027-01-04)",
    });
  });

  it("mostra na hora o que ainda espera a vez, sem tirar os pontinhos de quem responde", () => {
    const asked = (id: string) =>
      ({ id, role: "user", parts: [{ type: "text", text: id }] }) as unknown as UIMessage;

    const waiting = chatPageMapper.toLiveEntries([], [asked("oi")], false);
    expect(waiting.map(({ kind }) => kind)).toEqual(["bubble", "steps", "typing"]);

    const behind = chatPageMapper.toLiveEntries([asked("oi")], [asked("e mais")], true);
    expect(behind.map(({ kind }) => kind)).toEqual(["bubble", "steps", "typing", "bubble"]);
  });
});
