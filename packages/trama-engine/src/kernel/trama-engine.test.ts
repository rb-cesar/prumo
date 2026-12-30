import { describe, expect, it, vi } from "vitest";
import type { FlowSignal } from "../events/signal.ts";
import type { FlowData } from "../model/data.ts";
import type { Flow } from "../model/flow.ts";
import type { TaskActionSettings } from "../plugins/internal/task/task.action.ts";
import type { TaskTriggerEvent } from "../plugins/internal/task/task.trigger.ts";
import type { GitHubListedItem } from "../ports/github.ts";
import type { ScriptOutcome } from "../ports/script-sandbox.ts";
import type { ChangeAmountOutcome, NewFlowTask } from "../ports/task-actions.ts";
import {
  makeEdge,
  makeFlow,
  makeMilestoneTrigger,
  makeNode,
  makeNotice,
} from "../testing/flow-builders.ts";
import { MemoryRunStore } from "../testing/memory-run-store.ts";
import { TramaEngine } from "./trama-engine.ts";

type TaskChange = Extract<FlowSignal, { kind: "task" }>["change"];

const closedTask: FlowData = {
  titulo: "Comprar tinta",
  valor: 240,
  tipo: "despesa",
  prazo: "2026-12-22",
  prioridade: "alta",
  milestone: null,
};

function taskSignal(change: TaskChange, data: FlowData = {}): FlowSignal {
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
    completed: [] as string[],
    amounts: [] as number[],
    changeAmount: "done" as ChangeAmountOutcome,
    openPulls: [
      { numero: 7, titulo: "Ajusta o tema", autor: "ana", link: "l", criado: "2026-12-20" },
    ] as GitHubListedItem[],
    rows: [] as unknown[],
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
        list: async () => [],
        rename: async () => true,
        reopen: async () => true,
        remove: async () => {},
        createMany: async (tasks) => {
          world.createdTasks.push(...tasks);
        },
        create: async (task) => {
          world.createdTasks.push(task);
        },
        changeDueDate: async (taskId, dueDate) => {
          world.dueDates.push(dueDate);
          return taskId === "t1";
        },
        complete: async (taskId) => {
          world.completed.push(taskId);
          return true;
        },
        changeAmount: async (_taskId, amountInCents) => {
          if (world.changeAmount === "done") world.amounts.push(amountInCents);
          return world.changeAmount;
        },
      },
      calendar: {
        create: async () => "done",
        change: async () => "done",
        list: async () => [],
        find: async () => "event-not-found",
        remove: async () => "done",
      },
      milestones: {
        list: async () => [],
        create: async () => {},
        change: async () => true,
        setClosed: async () => true,
        remove: async () => {},
      },
      email: {} as never,
      files: {
        createSpreadsheet: async () => "not-connected",
        addRow: async () => "not-connected",
        addRows: async ({ rows }) => {
          world.rows.push(...rows);
          return { name: "Acompanhamento", link: "p" };
        },
        readRows: async () => "not-connected",
        createTextFile: async () => "not-connected",
        listFiles: async () => "not-connected",
        readFile: async () => "not-connected",
        changeFile: async () => "not-connected",
        removeFile: async () => "not-connected",
        changeRow: async () => "not-connected",
        removeRow: async () => "not-connected",
      },
      github: {
        list: async () => world.openPulls,
        create: async () => ({ number: 1, link: "" }),
        comment: async () => "done",
        close: async () => "done",
        find: async () => "issue-not-found",
        change: async () => "done",
        reopen: async () => "done",
      },
      notices: {
        send: async ({ text, at }) => {
          if (world.allowsNotices) world.notices.push({ text, at });
          return world.allowsNotices;
        },
      },
      scripts: { run: async () => world.script },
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

/** Uma Action que cria uma tarefa com o título que chegou, sem valor. */
const newTask = (id: string) =>
  makeNode(id, "milestone-action", {
    milestoneId: "quarto",
    title: { from: "field", name: "titulo" },
  });

/** Tarefa fechada → aviso com o título. */
const noticeFlow = () =>
  makeFlow([makeMilestoneTrigger("in", "closed"), makeNotice("out")], [makeEdge("in", "out")]);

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
      [makeMilestoneTrigger("in", "closed", "site"), makeNotice("out")],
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
    const flow = makeFlow([makeMilestoneTrigger("in", "closed"), makeNotice("out")], []);
    const { signal, runs } = setUp(flow);

    await signal(taskSignal("closed"));

    expect(runs.runs).toEqual([]);
  });
});

describe("TramaEngine: todo dia", () => {
  const dailyFlow = (activeSince: Date) =>
    makeFlow(
      [makeNode("in", "schedule-trigger", { time: "08:00" }), makeNotice("out", "Veja o dia")],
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

/** Um Node que recebe o nome e o valor da tarefa e entrega um nome. */
const codeNode = (id: string, body = "return { titulo };") =>
  makeNode(id, "node", {
    inputs: [
      { name: "titulo", kind: "text", example: "Comprar tinta" },
      { name: "valor", kind: "number", example: 240 },
    ],
    body,
    outputs: [{ name: "titulo", kind: "text" }],
    sampleOutput: { titulo: "Exemplo" },
  });

describe("TramaEngine: Node", () => {
  const nodeFlow = () =>
    makeFlow(
      [makeMilestoneTrigger("in", "closed"), codeNode("js"), makeNotice("out")],
      [makeEdge("in", "js"), makeEdge("js", "out")],
    );

  it("entrega ao próximo só os campos combinados", async () => {
    const { signal, world, runs } = setUp(nodeFlow());
    world.script = { ok: true, output: { titulo: "Tratado", sobra: 1 } };

    await signal(taskSignal("closed"));

    expect(world.notices[0]?.text).toBe("Tratado");
    expect(runs.steps.find((step) => step.nodeId === "js")?.output).toEqual({ titulo: "Tratado" });
  });

  it("para o caminho, sem erro, quando o código devolve null", async () => {
    const { signal, world, runs } = setUp(nodeFlow());
    world.script = { ok: true, output: null };

    await signal(taskSignal("closed"));

    expect(statuses(runs)).toEqual(["done"]);
    expect(world.notices).toEqual([]);
  });

  it.each([
    ["falta um campo", {}, "Falta “titulo” no return."],
    ["o tipo não é o combinado", { titulo: 5 }, "“titulo” deveria ser um texto."],
  ])("falha quando %s no que saiu", async (_case, output, detail) => {
    const { signal, world, runs } = setUp(nodeFlow());
    world.script = { ok: true, output };

    await signal(taskSignal("closed"));

    expect(runs.steps.at(-1)).toMatchObject({ failure: "output-mismatch", failureDetail: detail });
  });

  it("falha quando o que chegou não é do tipo que o Node espera", async () => {
    const { signal, runs } = setUp(nodeFlow());

    await signal(taskSignal("closed", { valor: "muito" }));

    expect(runs.steps.at(-1)).toMatchObject({ failure: "invalid-data", failureDetail: "valor" });
  });

  it("para no código que falha e guarda o que ele disse", async () => {
    const { signal, runs, world } = setUp(nodeFlow());
    world.script = { ok: false, reason: "script-error", detail: "x não existe" };

    await signal(taskSignal("closed"));

    expect(statuses(runs)).toEqual(["failed"]);
    expect(runs.steps.at(-1)).toMatchObject({ failureDetail: "x não existe" });
    expect(world.notices).toEqual([]);
  });
});

describe("TramaEngine: Trigger de Tarefa", () => {
  const taskTriggerFlow = (event: TaskTriggerEvent, daysBefore: 0 | 1 = 1) =>
    makeFlow(
      [makeNode("in", "task-trigger", { taskId: "t1", event, daysBefore }), makeNotice("out")],
      [makeEdge("in", "out")],
      { activeSince: new Date(2026, 11, 20).toISOString() },
    );

  it.each([
    ["completed", "closed"],
    ["reopened", "reopened"],
    ["due-changed", "due-changed"],
    ["amount-changed", "amount-changed"],
  ] as const)("começa quando a tarefa escolhida é %s", async (event, change) => {
    const { signal } = setUp(taskTriggerFlow(event));

    expect(await signal(taskSignal(change))).toBe(1);
  });

  it("não começa com outra tarefa", async () => {
    const flow = makeFlow(
      [makeNode("in", "task-trigger", { taskId: "outra", event: "completed" }), makeNotice("out")],
      [makeEdge("in", "out")],
    );

    expect(await setUp(flow).signal(taskSignal("closed"))).toBe(0);
  });

  const due = (now: Date): FlowSignal => ({
    kind: "task-due",
    now,
    dueDate: "2026-12-23",
    task: { id: "t1", milestoneId: null, data: closedTask },
  });

  it.each([
    ["na véspera, às 8h", 1, new Date(2026, 11, 22, 7, 59), new Date(2026, 11, 22, 8)],
    ["no dia, às 8h", 0, new Date(2026, 11, 23, 7, 59), new Date(2026, 11, 23, 8)],
  ] as const)("avisa do prazo %s, uma vez só", async (_case, daysBefore, early, onTime) => {
    const { signal, world } = setUp(taskTriggerFlow("due-soon", daysBefore));

    expect(await signal(due(early))).toBe(0);
    expect(await signal(due(onTime))).toBe(1);
    expect(await signal(due(new Date(2026, 11, 23, 9)))).toBe(0);
    expect(world.notices).toHaveLength(1);
  });

  it("não avisa de um prazo que já passou", async () => {
    const { signal } = setUp(taskTriggerFlow("due-soon"));

    expect(await signal(due(new Date(2026, 11, 24, 9)))).toBe(0);
  });
});

describe("TramaEngine: Action de Tarefa", () => {
  const actionFlow = (settings: Partial<TaskActionSettings>, asksFirst = false) =>
    makeFlow(
      [makeMilestoneTrigger("in", "closed"), makeNode("out", "task-action", settings, asksFirst)],
      [makeEdge("in", "out")],
    );

  it("conclui a tarefa escolhida", async () => {
    const target = { from: "task", taskId: "outra" } as const;
    const { signal, world } = setUp(actionFlow({ operation: "complete", target }));

    await signal(taskSignal("closed"));

    expect(world.completed).toEqual(["outra"]);
  });

  it.each([
    ["escrito no Node", { from: "fixed", value: "2027-01-10" }, "2027-01-10"],
    ["que chegou pelo fluxo", { from: "field", name: "prazo" }, "2026-12-22"],
  ] as const)("muda o prazo para o dia %s", async (_case, value, expected) => {
    const { signal, world } = setUp(actionFlow({ operation: "change-due-date", value }));

    await signal(taskSignal("closed"));

    expect(world.dueDates).toEqual([expected]);
  });

  it("não muda o prazo quando o dia não chegou", async () => {
    const value = { from: "field", name: "prazo" } as const;
    const { signal, runs } = setUp(actionFlow({ operation: "change-due-date", value }));

    await signal(taskSignal("closed", { prazo: null }));

    // O fluxo confere os exemplos ao ligar; na hora, o dado de verdade pode vir vazio.
    expect(runs.steps.at(-1)?.failure).toBe("missing-due-date");
  });

  const amountFlow = () =>
    actionFlow({ operation: "change-amount", value: { from: "fixed", value: 19.99 } });

  it("sempre pede o ok antes de mudar um valor", async () => {
    const { engine, signal, runs, world } = setUp(amountFlow());

    await signal(taskSignal("closed"));
    expect(statuses(runs)).toEqual(["needs-approval"]);
    await engine.approve("flow:in:7/out");
    await engine.advance();

    expect(world.amounts).toEqual([1999]);
  });

  it("diz quando a tarefa não tem valor para mudar", async () => {
    const { engine, signal, runs, world } = setUp(amountFlow());
    world.changeAmount = "no-money";

    await signal(taskSignal("closed"));
    await engine.approve("flow:in:7/out");
    await engine.advance();

    expect(runs.steps.at(-1)?.failure).toBe("task-without-money");
  });
});

describe("TramaEngine: saída", () => {
  const taskFlow = (data: FlowData = {}, asksFirst = false) => {
    const settings = {
      milestoneId: "quarto",
      title: { from: "field", name: "titulo" },
      amount: { from: "field", name: "valor" },
    } as const;
    const flow = makeFlow(
      [
        makeMilestoneTrigger("in", "closed"),
        makeNode("out", "milestone-action", settings, asksFirst),
      ],
      [makeEdge("in", "out")],
    );
    return { ...setUp(flow), received: taskSignal("closed", data) };
  };

  it("cria a tarefa com o valor em centavos e o id do passo", async () => {
    const { engine, signal, received, world } = taskFlow({ valor: 19.99 });

    await signal(received);
    await engine.approve("flow:in:7/out");
    await engine.advance();

    expect(world.createdTasks).toEqual([
      {
        id: "flow:in:7/out",
        dueDate: null,
        eventId: null,
        title: "Comprar tinta",
        milestoneId: "quarto",
        money: { amountInCents: 1999, direction: "expense" },
      },
    ]);
  });

  it("cria a tarefa sem valor quando a que chegou não tem", async () => {
    const { engine, signal, received, world } = taskFlow({ valor: null });

    await signal(received);
    await engine.approve("flow:in:7/out");
    await engine.advance();

    expect(world.createdTasks[0]?.money).toBeNull();
  });

  it.each([
    ["valor negativo", { valor: -5 }],
    ["valor que não é número", { valor: "muito" }],
  ])("recusa %s", async (_name, data) => {
    const { engine, signal, received, runs, world } = taskFlow(data);

    await signal(received);
    await engine.approve("flow:in:7/out");
    await engine.advance();

    expect(runs.steps.at(-1)?.failure).toBe("invalid-data");
    expect(world.createdTasks).toEqual([]);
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
  const joinFlow = () =>
    makeFlow(
      [makeMilestoneTrigger("in", "closed"), codeNode("a"), newTask("b"), makeNotice("out")],
      [makeEdge("in", "a"), makeEdge("in", "b"), makeEdge("a", "out")],
    );

  it("roda cada caminho e junta os dados de quem chega", async () => {
    const flow = makeFlow(
      [makeMilestoneTrigger("in", "closed"), codeNode("a"), makeNotice("out")],
      [makeEdge("in", "a"), makeEdge("in", "out"), makeEdge("a", "out")],
    );
    const { signal, runs, world } = setUp(flow);
    world.script = { ok: true, output: { titulo: "Tratado" } };

    await signal(taskSignal("closed"));

    expect(world.notices.map((notice) => notice.text)).toEqual(["Tratado"]);
    expect(runs.steps.at(-1)?.input).toMatchObject({ titulo: "Tratado", valor: 240 });
  });

  it("não espera o caminho que o código parou", async () => {
    const { signal, runs, world } = setUp(joinFlow());
    world.script = { ok: true, output: null };

    await signal(taskSignal("closed"));

    expect(statuses(runs)).toEqual(["done"]);
    expect(world.notices).toEqual([]);
    expect(world.createdTasks).toHaveLength(1);
  });
});

describe("TramaEngine: dinheiro", () => {
  const moneyFlow = (hasMoney: boolean) => {
    const amount = hasMoney ? ({ from: "field", name: "valor" } as const) : null;
    const settings = {
      milestoneId: "quarto",
      title: { from: "field", name: "titulo" },
      amount,
    } as const;
    return makeFlow(
      [makeMilestoneTrigger("in", "closed"), makeNode("out", "milestone-action", settings)],
      [makeEdge("in", "out")],
    );
  };

  it("pede o ok mesmo que o bloco não peça", async () => {
    const { signal, runs, world } = setUp(moneyFlow(true));

    await signal(taskSignal("closed"));

    expect(statuses(runs)).toEqual(["needs-approval"]);
    expect(world.createdTasks).toEqual([]);
  });

  it("não pede quando a tarefa criada não leva valor", async () => {
    const { signal, runs } = setUp(moneyFlow(false));

    await signal(taskSignal("closed"));

    expect(statuses(runs)).toEqual(["done"]);
  });
});

describe("TramaEngine: falhas e paradas", () => {
  it("tenta de novo só o que faltou", async () => {
    const flow = makeFlow(
      [makeMilestoneTrigger("in", "closed"), newTask("task"), makeNotice("notice")],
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

  it("para o que esperava o ok quando o fluxo é desligado", async () => {
    const flow = makeFlow(
      [makeMilestoneTrigger("in", "closed"), makeNotice("out", undefined, true)],
      [makeEdge("in", "out")],
    );
    const { engine, signal, runs, world } = setUp(flow);

    await signal(taskSignal("closed"));
    await engine.cancelRunsOf("flow");
    await engine.advance();

    expect(statuses(runs)).toEqual(["cancelled"]);
    expect(world.notices).toEqual([]);
  });
});

/** Manual → pull requests abertos → linhas na planilha → aviso. */
const reportFlow = () =>
  makeFlow(
    [
      makeNode("in", "manual-trigger"),
      makeNode("list", "github-action", { operation: "list-pulls", repository: "ana/casa" }),
      makeNode("sheet", "sheets-action", {
        operation: "add-rows",
        spreadsheet: { id: "s1", name: "Acompanhamento" },
        list: "pull_requests",
      }),
      makeNotice("out", "Planilha atualizada"),
    ],
    [makeEdge("in", "list"), makeEdge("list", "sheet"), makeEdge("sheet", "out")],
    { activeSince: null },
  );

describe("TramaEngine: rodar na hora", () => {
  it("roda o fluxo desligado e leva o que a Action devolve para a próxima", async () => {
    const flow = reportFlow();
    const { engine, runs, world } = setUp(flow);

    expect(await engine.runNow(flow, { requestId: "1" })).toEqual({ ok: true, startedCount: 1 });
    await engine.advance();

    expect(world.rows).toEqual([{ ...world.openPulls[0], criado: "20/12/2026" }]);
    expect(world.notices).toHaveLength(1);
    expect(statuses(runs)).toEqual(["done"]);
  });

  it("roda só até o Node pedido", async () => {
    const flow = reportFlow();
    const { engine, runs, world } = setUp(flow);

    await engine.runNow(flow, { requestId: "1", untilNodeId: "list" });
    await engine.advance();

    expect(runs.steps.map((step) => step.nodeId)).toEqual(["in", "list"]);
    expect(runs.steps[1]?.output?.total).toBe(1);
    expect(world.rows).toEqual([]);
  });

  it("não roda de novo o mesmo pedido", async () => {
    const flow = reportFlow();
    const { engine, world } = setUp(flow);

    await engine.runNow(flow, { requestId: "1" });
    await engine.runNow(flow, { requestId: "1" });
    await engine.advance();

    expect(world.notices).toHaveLength(1);
  });

  it("diz quando o Trigger só começa com um acontecimento", async () => {
    const flow = noticeFlow();
    const { engine } = setUp(flow);

    expect(await engine.runNow(flow, { requestId: "1" })).toEqual({
      ok: false,
      reason: "needs-event",
    });
  });
});
