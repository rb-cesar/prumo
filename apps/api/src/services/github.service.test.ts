import { createTaskRequestSchema } from "@prumo/shared/schemas/task.schema";
import type { Flow } from "trama-engine";
import { makeEdge, makeFlow, makeNode } from "trama-engine/testing";
import { describe, expect, it } from "vitest";
import { createTestAutomation } from "../tests/automation.ts";
import { FakeGitHub } from "../tests/fake-github.ts";

const taskId = "0b8f5d0e-6d3c-4b6e-9a57-0f2a7f6a1c11";
const repository = "ana/casa";
const fromField = (name: string) => ({ from: "field" as const, name });
const fixed = (value: string) => ({ from: "fixed" as const, value });

const onIssue = (event: "issue-opened" | "issue-closed") =>
  makeNode("in", "github-trigger", { event, repository });

const issueToNotice = (event: "issue-opened" | "issue-closed") =>
  makeFlow(
    [
      onIssue(event),
      makeNode("out", "notice-action", { message: { from: "field", name: "titulo" } }),
    ],
    [makeEdge("in", "out")],
    { id: event },
  );

/** Issue aberta → comenta e, sem pedir ok, fecha a mesma issue. */
const answerAndClose = makeFlow(
  [
    onIssue("issue-opened"),
    makeNode("say", "github-action", {
      operation: "comment",
      repository,
      issue: fromField("numero"),
      text: fixed("Vi aqui"),
    }),
    makeNode("end", "github-action", {
      operation: "close",
      repository,
      issue: fromField("numero"),
    }),
  ],
  [makeEdge("in", "say"), makeEdge("in", "end")],
  { id: "answer" },
);

/** Tarefa concluída → cria uma issue. */
const taskToIssue = (where: string, asksFirst = false) =>
  makeFlow(
    [
      makeNode("in", "task-trigger", { event: "completed", taskId }),
      makeNode(
        "out",
        "github-action",
        { operation: "create", repository: where, title: fromField("titulo") },
        asksFirst,
      ),
    ],
    [makeEdge("in", "out")],
    { id: "create" },
  );

async function setUp(...flows: Flow[]) {
  const github = new FakeGitHub();
  const test = createTestAutomation(null, github);
  for (const flow of flows) await test.flowRepository.add(flow);
  const connection = await test.gitHubConnectionRepository.find();
  await test.gitHubConnectionRepository.save({ ...connection, token: "chave" });
  // A primeira olhada só marca o ponto de partida.
  await test.automation.catchUp();
  const noticeTexts = async () =>
    (await test.flowNoticeRepository.listUndelivered()).map((notice) => notice.text);
  const completeTask = async (title: string) => {
    await test.taskService.create(createTaskRequestSchema.parse({ id: taskId, title }), "person");
    await test.taskService.changeStatus(taskId, "closed", "person");
  };
  return { ...test, github, noticeTexts, completeTask };
}

describe("GitHub nos fluxos", () => {
  it("avisa da issue nova uma vez só, e só do repositório escolhido", async () => {
    const { automation, github, noticeTexts } = await setUp(issueToNotice("issue-opened"));

    github.personOpens("Trocar a torneira");
    github.personOpens("De outro lugar", "ana/outro");
    await automation.catchUp();
    await automation.catchUp();

    expect(await noticeTexts()).toEqual(["Trocar a torneira"]);
  });

  it("comenta e fecha a issue que chegou, e o próprio fechamento não dispara fluxo", async () => {
    const { automation, github, noticeTexts } = await setUp(
      answerAndClose,
      issueToNotice("issue-closed"),
    );

    github.personOpens("Trocar a torneira");
    await automation.catchUp();
    await automation.catchUp();

    expect(github.comments).toEqual([{ repository, number: 1, body: "Vi aqui" }]);
    expect(github.issues[0]?.closed_at).not.toBeNull();
    expect(await noticeTexts()).toEqual([]);
  });

  it("a issue criada por um fluxo não volta como issue nova", async () => {
    const { automation, github, noticeTexts, completeTask } = await setUp(
      taskToIssue(repository),
      issueToNotice("issue-opened"),
    );

    await completeTask("Pintar o muro");
    await automation.catchUp();
    await automation.catchUp();

    expect(github.issues.map((issue) => issue.title)).toEqual(["Pintar o muro"]);
    expect(await noticeTexts()).toEqual([]);
  });

  it("só escreve depois do ok quando a Action pede", async () => {
    const { automation, github, completeTask } = await setUp(taskToIssue(repository, true));

    await completeTask("Pintar o muro");
    await automation.catchUp();

    expect(github.issues).toEqual([]);
  });

  it("conta que a chave não deixa escrever no repositório", async () => {
    const { automation, flowRunRepository, completeTask } = await setUp(
      taskToIssue("outra/publica"),
    );

    await completeTask("Pintar o muro");
    await automation.catchUp();

    const [run] = await flowRunRepository.listRecent(1);
    const steps = await flowRunRepository.listSteps(run?.id ?? "");
    expect(steps.at(-1)?.failure).toBe("github-not-allowed");
  });

  it("chave recusada pede para conectar de novo, e sem fluxo ligado não pergunta nada", async () => {
    const watching = await setUp(issueToNotice("issue-opened"));
    watching.github.isRevoked = true;
    await watching.automation.catchUp();

    expect((await watching.gitHubConnectionRepository.find()).needsReconnect).toBe(true);

    const idle = await setUp();
    await idle.automation.catchUp();
    expect(idle.github.listCount).toBe(0);
  });
});
