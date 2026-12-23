import { describe, expect, it, vi } from "vitest";
import type { FlowSignal } from "../events/signal.ts";
import type { FlowData } from "../model/data.ts";
import type { Flow } from "../model/flow.ts";
import type { ScriptOutcome } from "../ports/script-sandbox.ts";
import type { NewFlowTask } from "../ports/task-actions.ts";
import { makeEdge, makeFlow, makeNode } from "../testing/flow-builders.ts";
import { MemoryRunStore } from "../testing/memory-run-store.ts";
import { TramaEngine } from "./trama-engine.ts";

const closedTask: FlowData = {
  titulo: "Comprar tinta",
  valor: 240,
  tipo: "despesa",
  prazo: "2026-12-22",
  prioridade: "alta",
  milestone: null,
};

function taskSignal(change: "created" | "closed", data: FlowData = {}): FlowSignal {
  const task = { id: "t1", milestoneId: "quarto", data: { ...closedTask, ...data } };
  return { kind: "task", change, key: "7", task };
}

/** O motor com o mundo de fora na memória. O relógio começa em 22/12/2026 às 10h, uma terça-feira. */
function setUp(...flows: Flow[]) {
  const runs = new MemoryRunStore();
  const world = {
    now: new Date(2026, 11, 22, 10),
    createdTasks: [] as NewFlowTask[],
    dueDates: [] as string[],
    notices: [] as { text: string; at: Date | null }[],
    allowsNotices: true,
    script: { ok: true, output: {} } as ScriptOutcome,
  };
  const engine = new TramaEngine({
    flows: { listActive: async () => flows },
    runs,
    tools: {
      now: () => world.now,
      tasks: {
        create: async (task) => {
          world.createdTasks.push(task);
        },
        changeDueDate: async (taskId, dueDate) => {
          world.dueDates.push(dueDate);
          return taskId === "t1";
        },
      },
      notices: {
        send: async ({ text, at }) => {
          if (world.allowsNotices) world.notices.push({ text, at });
          return world.allowsNotices;
        },
      },
      scripts: { run: async () => world.script },
      calendar: { create: async () => "done" as const, move: async () => "done" as const },
    },
  });
  const signal = async (received: FlowSignal) => {
    const startedCount = await engine.receive(received);
    await engine.advance();
    return startedCount;
  };
  return { engine, runs, world, signal };
}

const statuses = (runs: MemoryRunStore) => runs.runs.map((run) => run.status);

/** Tarefa fechada → aviso com o título. */
const noticeFlow = () =>
  makeFlow([makeNode("in", "task-closed"), makeNode("out", "notify")], [makeEdge("in", "out")]);

describe("TramaEngine: começo", () => {
  it("leva os dados da entrada até a saída", async () => {
    const { signal, world, runs } = setUp(noticeFlow());

    await signal(taskSignal("closed"));

    expect(world.notices).toEqual([{ text: "Comprar tinta", at: null }]);
    expect(statuses(runs)).toEqual(["done"]);
  });

  it("não começa com um acontecimento que não é o da entrada", async () => {
    const { signal, runs } = setUp(noticeFlow());

    await signal(taskSignal("created"));

    expect(runs.runs).toEqual([]);
  });

  it("não começa com tarefa de outro milestone", async () => {
    const flow = makeFlow(
      [makeNode("in", "task-closed", { milestoneId: "site" }), makeNode("out", "notify")],
      [makeEdge("in", "out")],
    );
    const { signal } = setUp(flow);

    expect(await signal(taskSignal("closed"))).toBe(0);
  });

  it("recebe o mesmo sinal duas vezes e age uma vez só", async () => {
    const { signal, world } = setUp(noticeFlow());

    await signal(taskSignal("closed"));
    await signal(taskSignal("closed"));

    expect(world.notices).toHaveLength(1);
  });

  it("não roda um diagrama incompleto", async () => {
    const flow = makeFlow([makeNode("in", "task-closed"), makeNode("out", "notify")], []);
    const { signal, runs } = setUp(flow);

    await signal(taskSignal("closed"));

    expect(runs.runs).toEqual([]);
  });
});

describe("TramaEngine: todo dia", () => {
  const dailyFlow = (activeSince: Date) =>
    makeFlow(
      [
        makeNode("in", "daily", { time: "08:00" }),
        makeNode("out", "notify", { text: "Veja o dia" }),
      ],
      [makeEdge("in", "out")],
      { activeSince: activeSince.toISOString() },
    );

  it("avisa uma vez por dia, mesmo que o app só abra depois do horário", async () => {
    const { signal, world } = setUp(dailyFlow(new Date(2026, 11, 20)));

    await signal({ kind: "tick", now: world.now });
    await signal({ kind: "tick", now: new Date(2026, 11, 22, 15) });

    expect(world.notices).toHaveLength(1);
  });

  it("não vale para o horário que já tinha passado quando o fluxo foi ligado", async () => {
    const { signal, world } = setUp(dailyFlow(new Date(2026, 11, 22, 9)));

    await signal({ kind: "tick", now: world.now });

    expect(world.notices).toEqual([]);
  });
});

describe("TramaEngine: tratamento", () => {
  /** Tarefa fechada → passa de R$ 100? → sim: aviso "Sim"; não: aviso "Não". */
  const decisionFlow = () =>
    makeFlow(
      [
        makeNode("in", "task-closed"),
        makeNode("if", "condition", { test: "above-amount", amountInCents: 10000 }),
        makeNode("yes", "notify", { text: "Sim" }),
        makeNode("no", "notify", { text: "Não" }),
      ],
      [makeEdge("in", "if"), makeEdge("if", "yes", "yes"), makeEdge("if", "no", "no")],
    );

  it.each([
    ["sim", 100.01, "Sim"],
    ["não", 100, "Não"],
    ["não, quando a tarefa não tem valor", null, "Não"],
  ])("segue só o lado do %s", async (_side, valor, text) => {
    const { signal, world } = setUp(decisionFlow());

    await signal(taskSignal("closed", { valor }));

    expect(world.notices.map((notice) => notice.text)).toEqual([text]);
  });

  it.each([
    ["one-hour", new Date(2026, 11, 22, 11)],
    ["one-day", new Date(2026, 11, 23, 10)],
    ["until-monday", new Date(2026, 11, 28, 8)],
  ] as const)("espera (%s) e continua na hora certa", async (duration, end) => {
    const flow = makeFlow(
      [
        makeNode("in", "task-closed"),
        makeNode("wait", "wait", { duration }),
        makeNode("out", "notify"),
      ],
      [makeEdge("in", "wait"), makeEdge("wait", "out")],
    );
    const { engine, signal, runs, world } = setUp(flow);

    await signal(taskSignal("closed"));
    world.now = new Date(end.getTime() - 1);
    await engine.advance();
    expect(statuses(runs)).toEqual(["waiting"]);
    world.now = end;
    await engine.advance();

    expect(statuses(runs)).toEqual(["done"]);
    expect(world.notices).toHaveLength(1);
  });

  const scriptFlow = () =>
    makeFlow(
      [
        makeNode("in", "task-closed"),
        makeNode("js", "script", { body: "return {}", sampleOutput: { titulo: "Exemplo" } }),
        makeNode("out", "notify"),
      ],
      [makeEdge("in", "js"), makeEdge("js", "out")],
    );

  it("entrega ao próximo bloco o que o script devolveu", async () => {
    const { signal, world } = setUp(scriptFlow());
    world.script = { ok: true, output: { titulo: "Tratado" } };

    await signal(taskSignal("closed"));

    expect(world.notices[0]?.text).toBe("Tratado");
  });

  it("para no script que falha e guarda o que ele disse", async () => {
    const { signal, runs, world } = setUp(scriptFlow());
    world.script = { ok: false, reason: "script-error", detail: "x não existe" };

    await signal(taskSignal("closed"));

    expect(statuses(runs)).toEqual(["failed"]);
    expect(runs.steps.at(-1)).toMatchObject({
      failure: "script-error",
      failureDetail: "x não existe",
    });
    expect(world.notices).toEqual([]);
  });
});

describe("TramaEngine: saída", () => {
  const taskFlow = (data: FlowData = {}, asksFirst = false) => {
    const settings = { hasReceivedMoney: true, isBornClosed: true };
    const flow = makeFlow(
      [makeNode("in", "task-closed"), makeNode("out", "create-task", settings, asksFirst)],
      [makeEdge("in", "out")],
    );
    return { ...setUp(flow), received: taskSignal("closed", data) };
  };

  it("cria a tarefa com o valor em centavos e o id do passo", async () => {
    const { signal, received, world } = taskFlow({ valor: 19.99 });

    await signal(received);

    expect(world.createdTasks).toEqual([
      {
        id: "flow:in:7/out",
        dueDate: null,
        eventId: null,
        title: "Comprar tinta",
        milestoneId: null,
        money: { amountInCents: 1999, direction: "expense" },
        isBornClosed: true,
      },
    ]);
  });

  it("cria a tarefa sem valor quando a que chegou não tem", async () => {
    const { signal, received, world } = taskFlow({ valor: null, tipo: null });

    await signal(received);

    expect(world.createdTasks[0]?.money).toBeNull();
  });

  it.each([
    ["valor negativo", { valor: -5 }],
    ["valor que não é número", { valor: "muito" }],
    ["tipo desconhecido", { tipo: "troco" }],
  ])("recusa %s", async (_name, data) => {
    const { signal, received, runs, world } = taskFlow(data);

    await signal(received);

    expect(runs.steps.at(-1)?.failure).toBe("invalid-data");
    expect(world.createdTasks).toEqual([]);
  });

  it("muda o prazo da tarefa que começou o fluxo", async () => {
    const flow = makeFlow(
      [
        makeNode("in", "task-created"),
        makeNode("out", "change-due-date", { change: "in-one-week" }),
      ],
      [makeEdge("in", "out")],
    );
    const { signal, world } = setUp(flow);

    await signal(taskSignal("created"));

    expect(world.dueDates).toEqual(["2026-12-29"]);
  });

  it.each([
    ["hoje, antes das 18h", new Date(2026, 11, 22, 10), new Date(2026, 11, 22, 18)],
    ["amanhã, depois das 18h", new Date(2026, 11, 22, 18, 1), new Date(2026, 11, 23, 18)],
  ])("marca o aviso das 18h para %s", async (_name, now, at) => {
    const flow = makeFlow(
      [makeNode("in", "task-closed"), makeNode("out", "notify", { time: "at-18" })],
      [makeEdge("in", "out")],
    );
    const { signal, world } = setUp(flow);
    world.now = now;

    await signal(taskSignal("closed"));

    expect(world.notices[0]?.at).toEqual(at);
  });

  it("espera o ok antes de agir, quando o bloco pede", async () => {
    const { engine, signal, received, runs, world } = taskFlow({}, true);

    await signal(received);
    expect(statuses(runs)).toEqual(["needs-approval"]);
    expect(world.createdTasks).toEqual([]);
    await engine.approve("flow:in:7/out");
    await engine.advance();

    expect(statuses(runs)).toEqual(["done"]);
    expect(world.createdTasks).toHaveLength(1);
  });

  it("não age quando a pessoa recusa", async () => {
    const { engine, signal, received, runs, world } = taskFlow({}, true);

    await signal(received);
    await engine.refuse("flow:in:7/out");
    await engine.advance();

    expect(statuses(runs)).toEqual(["refused"]);
    expect(world.createdTasks).toEqual([]);
  });

  it("só aceita o ok uma vez", async () => {
    const { engine, signal, received } = taskFlow({}, true);

    await signal(received);
    await engine.approve("flow:in:7/out");
    await engine.advance();

    expect(await engine.approve("flow:in:7/out")).toEqual({
      ok: false,
      reason: "step-not-waiting",
    });
  });
});

describe("TramaEngine: caminhos que se juntam", () => {
  /** Tarefa fechada → tem valor? → sim: espera 1 hora → aviso; não: direto ao mesmo aviso. */
  const joinFlow = () =>
    makeFlow(
      [
        makeNode("in", "task-closed"),
        makeNode("if", "condition", { test: "has-money" }),
        makeNode("wait", "wait", { duration: "one-hour" }),
        makeNode("out", "notify"),
      ],
      [
        makeEdge("in", "if"),
        makeEdge("if", "wait", "yes"),
        makeEdge("if", "out", "no"),
        makeEdge("wait", "out"),
      ],
    );

  it("não espera o caminho que a decisão descartou", async () => {
    const { signal, runs, world } = setUp(joinFlow());

    await signal(taskSignal("closed", { valor: null }));

    expect(world.notices).toHaveLength(1);
    expect(statuses(runs)).toEqual(["done"]);
  });

  it("espera os dois caminhos e roda uma vez só, com os dados dos dois", async () => {
    const flow = makeFlow(
      [
        makeNode("in", "task-closed"),
        makeNode("wait", "wait", { duration: "one-hour" }),
        makeNode("js", "script", { body: "", sampleOutput: { titulo: "Exemplo" } }),
        makeNode("out", "notify"),
      ],
      [
        makeEdge("in", "wait"),
        makeEdge("in", "js"),
        makeEdge("wait", "out"),
        makeEdge("js", "out"),
      ],
    );
    const { engine, signal, runs, world } = setUp(flow);
    world.script = { ok: true, output: { titulo: "Tratado" } };

    await signal(taskSignal("closed"));
    expect(world.notices).toEqual([]);
    world.now = new Date(2026, 11, 22, 11);
    await engine.advance();

    expect(world.notices.map((notice) => notice.text)).toEqual(["Tratado"]);
    expect(runs.steps.at(-1)?.input).toMatchObject({ titulo: "Tratado", valor: 240 });
  });

  it("segue pelo outro caminho quando a pessoa recusa um deles", async () => {
    const flow = makeFlow(
      [
        makeNode("in", "task-closed"),
        makeNode("a", "wait", { duration: "one-hour" }, true),
        makeNode("b", "condition", { test: "has-money" }),
        makeNode("out", "notify"),
      ],
      [makeEdge("in", "a"), makeEdge("in", "b"), makeEdge("a", "out"), makeEdge("b", "out", "yes")],
    );
    const { engine, signal, world } = setUp(flow);

    await signal(taskSignal("closed"));
    expect(world.notices).toEqual([]);
    await engine.refuse("flow:in:7/a");
    await engine.advance();

    expect(world.notices).toHaveLength(1);
  });
});

describe("TramaEngine: dinheiro depois de um script", () => {
  const moneyFlow = (hasReceivedMoney: boolean) =>
    makeFlow(
      [
        makeNode("in", "task-closed"),
        makeNode("js", "script", {
          body: "",
          sampleOutput: { titulo: "Tinta", valor: 10, tipo: "despesa" },
        }),
        makeNode("out", "create-task", { hasReceivedMoney }),
      ],
      [makeEdge("in", "js"), makeEdge("js", "out")],
    );

  it("pede o ok mesmo que o bloco não peça", async () => {
    const { signal, runs, world } = setUp(moneyFlow(true));

    await signal(taskSignal("closed"));

    expect(statuses(runs)).toEqual(["needs-approval"]);
    expect(world.createdTasks).toEqual([]);
  });

  it("não pede quando a tarefa criada não leva valor", async () => {
    const { signal, runs, world } = setUp(moneyFlow(false));
    world.script = { ok: true, output: { titulo: "Tinta" } };

    await signal(taskSignal("closed"));

    expect(statuses(runs)).toEqual(["done"]);
  });
});

describe("TramaEngine: falhas e paradas", () => {
  it("tenta de novo só o que faltou", async () => {
    const flow = makeFlow(
      [
        makeNode("in", "task-closed"),
        makeNode("task", "create-task"),
        makeNode("notice", "notify"),
      ],
      [makeEdge("in", "task"), makeEdge("in", "notice")],
    );
    const { engine, signal, runs, world } = setUp(flow);
    world.allowsNotices = false;

    await signal(taskSignal("closed"));
    expect(statuses(runs)).toEqual(["failed"]);
    world.allowsNotices = true;
    await engine.retry("flow:in:7/notice");
    await engine.advance();

    expect(statuses(runs)).toEqual(["done"]);
    expect(world.createdTasks).toHaveLength(1);
    expect(world.notices).toHaveLength(1);
  });

  it("não cai quando algo de fora quebra", async () => {
    const { signal, runs, world } = setUp(noticeFlow());
    const silence = vi.spyOn(console, "error").mockImplementation(() => {});
    world.notices.push = () => {
      throw new Error("sem conexão");
    };

    await signal(taskSignal("closed"));

    expect(runs.steps.at(-1)?.failure).toBe("unexpected");
    silence.mockRestore();
  });

  it("para o que estava esperando quando o fluxo é desligado", async () => {
    const flow = makeFlow(
      [makeNode("in", "task-closed"), makeNode("wait", "wait"), makeNode("out", "notify")],
      [makeEdge("in", "wait"), makeEdge("wait", "out")],
    );
    const { engine, signal, runs, world } = setUp(flow);

    await signal(taskSignal("closed"));
    await engine.cancelRunsOf("flow");
    world.now = new Date(2026, 11, 23);
    await engine.advance();

    expect(statuses(runs)).toEqual(["cancelled"]);
    expect(world.notices).toEqual([]);
  });
});
