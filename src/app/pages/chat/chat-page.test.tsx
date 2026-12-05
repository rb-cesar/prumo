import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { ServicesProvider } from "../../../controllers/_controller.context";
import { FakePlanDrafter } from "../../../infra/chat-engines/fake-plan-drafter";
import type { PlanDrafter } from "../../../infra/chat-engines/plan-drafter";
import { RulesPlanDrafter } from "../../../infra/chat-engines/rules-plan-drafter";
import { FixedClock } from "../../../infra/fixed-clock";
import {
  type ChatRequestRepository,
  InMemoryChatRequestRepository,
} from "../../../repositories/chat-request.repository";
import { InMemoryCycleClosingRepository } from "../../../repositories/cycle-closing.repository";
import { InMemoryCycleReviewRepository } from "../../../repositories/cycle-review.repository";
import { InMemoryEnvelopeRepository } from "../../../repositories/envelope.repository";
import { InMemoryGoalRepository } from "../../../repositories/goal.repository";
import { InMemoryOpeningBalanceRepository } from "../../../repositories/opening-balance.repository";
import { InMemoryTaskRepository, type TaskRepository } from "../../../repositories/task.repository";
import {
  InMemoryTransactionRepository,
  type TransactionRepository,
} from "../../../repositories/transaction.repository";
import { envelopeSchema } from "../../../schemas/envelope.schema";
import { ChatService } from "../../../services/chat.service";
import { CycleReviewService } from "../../../services/cycle-review.service";
import { CycleSettlementService } from "../../../services/cycle-settlement.service";
import { EnvelopeService } from "../../../services/envelope.service";
import { GoalService } from "../../../services/goal.service";
import { OpeningBalanceService } from "../../../services/opening-balance.service";
import { TaskService } from "../../../services/task.service";
import { TaskStageChangeService } from "../../../services/task-stage-change.service";
import { TransactionService } from "../../../services/transaction.service";
import { ChatPage } from "./chat-page";

afterEach(cleanup);

const today = "2026-11-13";
const envelopes = [
  envelopeSchema.parse({ id: "groceries", name: "Mercado", budgetInCents: 110000, isFixed: false }),
  envelopeSchema.parse({ id: "leisure", name: "Lazer", budgetInCents: 40000, isFixed: false }),
];

function renderChat(
  options: {
    planDrafter?: PlanDrafter;
    transactions?: TransactionRepository;
    tasks?: TaskRepository;
    chatRequests?: ChatRequestRepository;
    openedFrom?: string;
  } = {},
) {
  const transactions = options.transactions ?? new InMemoryTransactionRepository();
  const clock = new FixedClock(today);
  const envelopeRepository = new InMemoryEnvelopeRepository(envelopes);
  const openingBalance = new InMemoryOpeningBalanceRepository();
  const transactionService = new TransactionService(transactions, envelopeRepository, clock);
  const finance = {
    transactionService,
    envelopeService: new EnvelopeService(envelopeRepository),
    openingBalanceService: new OpeningBalanceService(openingBalance),
  };
  let nextId = 0;
  const taskRepository = options.tasks ?? new InMemoryTaskRepository();
  const taskService = new TaskService(taskRepository, clock);
  const generateId = () => {
    nextId += 1;
    return `id-${nextId}`;
  };
  const fakes = {
    chatService: new ChatService(
      options.chatRequests ?? new InMemoryChatRequestRepository(),
      options.planDrafter ?? new RulesPlanDrafter(),
      transactionService,
      taskService,
      clock,
      generateId,
    ),
    cycleReviewService: new CycleReviewService(new InMemoryCycleReviewRepository(), clock),
    cycleSettlementService: new CycleSettlementService(
      taskRepository,
      new InMemoryCycleClosingRepository(),
      taskService,
      clock,
    ),
    taskService,
    taskStageChangeService: new TaskStageChangeService(taskRepository, transactionService, clock),
    ...finance,
    clock,
    generateId,
  };
  const goalService = new GoalService(new InMemoryGoalRepository(), transactionService, clock);
  const services = { ...fakes, goalService };
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const history = options.openedFrom === undefined ? ["/chat"] : [options.openedFrom, "/chat"];
  render(
    <QueryClientProvider client={queryClient}>
      <ServicesProvider services={services}>
        <MemoryRouter initialEntries={history} initialIndex={history.length - 1}>
          <Routes>
            <Route path="/" element={<p>tela Hoje</p>} />
            <Route path="/money" element={<p>tela Finanças</p>} />
            <Route path="/chat" element={<ChatPage />} />
          </Routes>
        </MemoryRouter>
      </ServicesProvider>
    </QueryClientProvider>,
  );
  return transactions;
}

async function send(phrase: string) {
  const messageBox = await screen.findByRole("textbox", { name: "Mensagem" });
  await screen.findByText("Diga o que você gastou ou precisa fazer");
  fireEvent.change(messageBox, { target: { value: phrase } });
  fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
}

const storedExpenses = (transactions: TransactionRepository) => transactions.list();

const storedTasks = (tasks: TaskRepository) => tasks.list();

describe("ChatPage: tarefas", () => {
  it("monta o cartão sem gravar, e grava a tarefa só depois de confirmar", async () => {
    const tasks = new InMemoryTaskRepository();
    renderChat({ tasks });

    await send("preciso ligar para a dentista amanhã");

    const mark = await screen.findByRole("checkbox", {
      name: "preciso ligar para a dentista amanhã",
    });
    expect((mark as HTMLInputElement).checked).toBe(true);
    expect(screen.getByText("Amanhã · Ciclo 8 a 14 nov")).not.toBeNull();
    expect(await storedTasks(tasks)).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 1" }));

    expect(await screen.findByText("1 tarefa gravada.")).not.toBeNull();
    expect(await storedTasks(tasks)).toMatchObject([
      {
        title: "preciso ligar para a dentista amanhã",
        stage: "todo",
        dueDate: "2026-11-14",
        cycleStart: "2026-11-08",
      },
    ]);
  });

  it("a hora dita vale para hoje, e vai junto da tarefa", async () => {
    const tasks = new InMemoryTaskRepository();
    renderChat({ tasks });

    await send("preciso ligar para minha mãe às 20h30");

    expect(await screen.findByText("Hoje · 20:30 · Ciclo 8 a 14 nov")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 1" }));
    await screen.findByText("1 tarefa gravada.");
    expect(await storedTasks(tasks)).toMatchObject([{ dueDate: today, dueTime: "20:30" }]);
  });

  it("sem prazo, vai para o backlog e o cartão avisa, sem desmarcar", async () => {
    const tasks = new InMemoryTaskRepository();
    renderChat({ tasks });

    await send("preciso ligar pro banco");

    expect(
      await screen.findByText(
        "Vai para o backlog e não aparece em Hoje até você puxá-la para o ciclo.",
      ),
    ).not.toBeNull();
    const mark = screen.getByRole("checkbox", { name: "preciso ligar pro banco" });
    expect((mark as HTMLInputElement).checked).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 1" }));
    await screen.findByText("1 tarefa gravada.");
    expect(await storedTasks(tasks)).toMatchObject([{ dueDate: null, cycleStart: null }]);
  });

  it("trocar para o ciclo tira a nota e grava a tarefa no ciclo", async () => {
    const tasks = new InMemoryTaskRepository();
    renderChat({ tasks });
    await send("preciso ligar pro banco");
    await screen.findByText(/Vai para o backlog/);

    fireEvent.click(screen.getByRole("button", { name: "Ciclo 8 a 14 nov" }));

    expect(screen.queryByText(/Vai para o backlog/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 1" }));
    await screen.findByText("1 tarefa gravada.");
    expect(await storedTasks(tasks)).toMatchObject([{ cycleStart: "2026-11-08" }]);
  });

  it("o valor da tarefa aparece no cartão e conta como coberto", async () => {
    renderChat();

    await send("preciso pagar 80 da internet");

    expect(await screen.findByText("R$ 80,00")).not.toBeNull();
    expect(screen.queryByText(/não está em nenhum cartão/)).toBeNull();
  });

  it("grava o gasto e a tarefa da mesma frase juntos", async () => {
    const tasks = new InMemoryTaskRepository();
    const transactions = renderChat({ tasks });

    await send("paguei 45 no mercado e preciso ligar pro banco");

    fireEvent.click(await screen.findByRole("button", { name: "Confirmar 2 de 2" }));

    expect(await screen.findByText("1 gasto e 1 tarefa gravados.")).not.toBeNull();
    expect(await storedExpenses(transactions)).toHaveLength(1);
    expect(await storedTasks(tasks)).toHaveLength(1);
  });

  it("o 'amanhã' de uma tarefa não faz o gasto da mesma frase desconfiar de outro dia", async () => {
    renderChat();

    await send("paguei 45 no mercado e preciso ligar pro banco amanhã");

    const expense = await screen.findByRole("checkbox", { name: "Mercado" });
    expect((expense as HTMLInputElement).checked).toBe(true);
    expect(screen.queryByText(/outro dia/)).toBeNull();
    expect(screen.getByRole("button", { name: "Confirmar 2 de 2" })).not.toBeNull();
  });

  it("desmarcar a tarefa grava só o gasto", async () => {
    const tasks = new InMemoryTaskRepository();
    const transactions = renderChat({ tasks });
    await send("paguei 45 no mercado e preciso ligar pro banco");

    fireEvent.click(await screen.findByRole("checkbox", { name: "preciso ligar pro banco" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 2" }));

    expect(await screen.findByText("1 gasto gravado.")).not.toBeNull();
    expect(await storedExpenses(transactions)).toHaveLength(1);
    expect(await storedTasks(tasks)).toEqual([]);
  });

  it("sem título, o cartão fica bloqueado até a pessoa escrever um", async () => {
    renderChat();
    await send("preciso ligar pro banco");

    fireEvent.change(await screen.findByLabelText("O que precisa ser feito?"), {
      target: { value: "" },
    });

    expect(screen.getByText("Falta resolver: escreva o que precisa ser feito.")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Nada marcado" }).hasAttribute("disabled")).toBe(
      true,
    );

    fireEvent.change(screen.getByLabelText("O que precisa ser feito?"), {
      target: { value: "Ligar pro banco" },
    });

    expect(screen.getByRole("button", { name: "Confirmar 1 de 1" })).not.toBeNull();
  });

  it("se a gravação falhar, avisa e mantém o cartão", async () => {
    const tasks: TaskRepository = Object.assign(new InMemoryTaskRepository(), {
      save: async () => {
        throw new Error("banco indisponível");
      },
    });
    renderChat({ tasks });
    await send("preciso ligar pro banco");

    fireEvent.click(await screen.findByRole("button", { name: "Confirmar 1 de 1" }));

    expect((await screen.findByRole("alert")).textContent).toContain("Não foi possível gravar");
    expect(screen.getByRole("checkbox", { name: "preciso ligar pro banco" })).not.toBeNull();
  });

  it("uma tarefa vinda do modelo, com dias e hora em números, vira o prazo certo", async () => {
    const tasks = new InMemoryTaskRepository();
    const item = {
      action: "createTask",
      sourceText: "levar o carro na oficina",
      title: "",
      days: 3,
      time: "14:00",
      done: false,
      amountInCents: null,
      direction: null,
    };
    renderChat({ tasks, planDrafter: new FakePlanDrafter({ items: [item] }) });

    await send("levar o carro na oficina na segunda às 14");

    expect(await screen.findByText("seg, 16 nov · 14:00 · Backlog")).not.toBeNull();
  });

  it("uma tarefa que a pessoa já fez vem como 'Já feita' e é gravada concluída", async () => {
    const tasks = new InMemoryTaskRepository();
    const item = {
      action: "createTask",
      sourceText: "joguei LOL ontem",
      title: "Jogar LOL",
      days: -1,
      time: null,
      done: true,
      amountInCents: null,
      direction: null,
    };
    renderChat({ tasks, planDrafter: new FakePlanDrafter({ items: [item] }) });

    await send("joguei LOL ontem");

    expect(await screen.findByText(/Já feita · Ontem/)).not.toBeNull();
    expect(screen.getByText("Você disse: “joguei LOL ontem”")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 1" }));
    await screen.findByText("1 tarefa gravada.");
    expect(await storedTasks(tasks)).toMatchObject([
      { title: "Jogar LOL", stage: "done", cycleStart: "2026-11-08" },
    ]);
  });
});

describe("ChatPage", () => {
  it("monta o plano sem gravar, e grava só depois de confirmar", async () => {
    const transactions = renderChat();

    await send("paguei 45 no mercado");

    const mark = await screen.findByRole("checkbox", { name: "Mercado" });
    expect((mark as HTMLInputElement).checked).toBe(true);
    expect(await storedExpenses(transactions)).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 1" }));

    expect(await screen.findByText("1 gasto gravado.")).not.toBeNull();
    expect(await storedExpenses(transactions)).toMatchObject([
      { kind: "expense", amountInCents: 4500, envelopeId: "groceries", date: today },
    ]);
  });

  it("grava só os cartões marcados", async () => {
    const transactions = renderChat();
    await send("paguei 45 no mercado e 40 no cinema");

    fireEvent.click(await screen.findByRole("checkbox", { name: "Cinema" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 2" }));

    await screen.findByText("1 gasto gravado.");
    expect(await storedExpenses(transactions)).toMatchObject([{ description: "Mercado" }]);
  });

  it("pede o envelope quando o motor não sabe, e libera o cartão depois da escolha", async () => {
    renderChat();
    await send("gastei 12 num negócio ali");

    expect(await screen.findByText("Falta resolver: escolha o envelope.")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Nada marcado" }).hasAttribute("disabled")).toBe(
      true,
    );

    fireEvent.click(screen.getByRole("button", { name: "Lazer" }));

    expect(screen.getByRole("button", { name: "Confirmar 1 de 1" })).not.toBeNull();
  });

  it("diz que ainda não sabe fazer, sem criar cartão", async () => {
    renderChat();

    await send("me lembra da academia toda segunda");

    expect(await screen.findByText("Ainda não sei fazer isso")).not.toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("com um plano na tela, um pedido que não entende não desfaz o plano", async () => {
    renderChat();
    await send("paguei 45 no mercado");
    await screen.findByRole("checkbox", { name: "Mercado" });

    fireEvent.change(screen.getByRole("textbox", { name: "Mensagem" }), {
      target: { value: "na verdade foi 54" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));

    expect((await screen.findByRole("alert")).textContent).toContain("corrigir conversando");
    expect(screen.getByRole("checkbox", { name: "Mercado" })).not.toBeNull();
  });

  it("uma resposta fora do formato não vira cartão, e o texto fica na caixa", async () => {
    renderChat({ planDrafter: new FakePlanDrafter({ items: [{ action: "apagarTudo" }] }) });

    await send("paguei 45 no mercado");

    expect((await screen.findByRole("alert")).textContent).toContain("Não consegui montar o plano");
    expect(screen.queryByRole("checkbox")).toBeNull();
    const messageBox = screen.getByRole("textbox", { name: "Mensagem" }) as HTMLInputElement;
    expect(messageBox.value).toBe("paguei 45 no mercado");
  });

  it("manda ao motor só a frase, o dia e os nomes dos envelopes (BR-C08)", async () => {
    const planDrafter = new FakePlanDrafter();
    renderChat({ planDrafter });

    await send("paguei 45 no mercado");

    await screen.findByText("Ainda não sei fazer isso");
    expect(planDrafter.requests).toEqual([
      { phrase: "paguei 45 no mercado", today, envelopeNames: ["Mercado", "Lazer"] },
    ]);
  });

  it("se a gravação falhar, avisa e mantém o plano", async () => {
    const transactions = new InMemoryTransactionRepository();
    transactions.saveAll = async () => {
      throw new Error("banco indisponível");
    };
    renderChat({ transactions });
    await send("paguei 45 no mercado");

    fireEvent.click(await screen.findByRole("button", { name: "Confirmar 1 de 1" }));

    expect((await screen.findByRole("alert")).textContent).toContain("Nada foi gravado");
    expect(screen.getByRole("checkbox", { name: "Mercado" })).not.toBeNull();
  });

  describe("guarda o histórico dos pedidos", () => {
    const recorded = (chatRequests: ChatRequestRepository) => chatRequests.list();

    it("ao enviar, guarda a frase e o que o motor respondeu, antes de qualquer confirmação", async () => {
      const chatRequests = new InMemoryChatRequestRepository();
      renderChat({ chatRequests });

      await send("paguei 45 no mercado");
      await screen.findByRole("checkbox", { name: "Mercado" });

      expect(await recorded(chatRequests)).toMatchObject([
        {
          phrase: "paguei 45 no mercado",
          sentOn: today,
          engine: "rules",
          envelopeNames: ["Mercado", "Lazer"],
          reply: { items: [{ action: "createExpense", amountInCents: 4500 }] },
          failure: null,
          review: null,
        },
      ]);
    });

    it("ao confirmar, anota como cada cartão ficou, inclusive o desmarcado", async () => {
      const chatRequests = new InMemoryChatRequestRepository();
      renderChat({ chatRequests });
      await send("paguei 45 no mercado e 40 no cinema");

      fireEvent.click(await screen.findByRole("checkbox", { name: "Cinema" }));
      fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 2" }));
      await screen.findByText("1 gasto gravado.");

      expect((await recorded(chatRequests))[0]?.review).toEqual({
        outcome: "confirmed",
        cards: [
          { description: "Mercado", amountInCents: 4500, envelopeName: "Mercado", wasMarked: true },
          { description: "Cinema", amountInCents: 4000, envelopeName: "Lazer", wasMarked: false },
        ],
      });
    });

    it("ao cancelar, anota que o plano foi cancelado", async () => {
      const chatRequests = new InMemoryChatRequestRepository();
      renderChat({ chatRequests });
      await send("paguei 45 no mercado");

      fireEvent.click(await screen.findByRole("button", { name: "Cancelar" }));

      await screen.findByText("Diga o que você gastou ou precisa fazer");
      expect((await recorded(chatRequests))[0]?.review?.outcome).toBe("cancelled");
    });

    it("guarda também a frase que não virou cartão, como uma correção falada", async () => {
      const chatRequests = new InMemoryChatRequestRepository();
      renderChat({ chatRequests });
      await send("paguei 45 no mercado");
      await screen.findByRole("checkbox", { name: "Mercado" });

      fireEvent.change(screen.getByRole("textbox", { name: "Mensagem" }), {
        target: { value: "na verdade foi 54" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
      await screen.findByRole("alert");
      fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 1" }));
      await screen.findByText("1 gasto gravado.");

      const [first, correction] = await recorded(chatRequests);
      expect(first?.review?.outcome).toBe("confirmed");
      expect(correction).toMatchObject({ phrase: "na verdade foi 54", review: null });
    });

    it("se o motor falhar, guarda a frase e o motivo", async () => {
      const chatRequests = new InMemoryChatRequestRepository();
      const brokenModel: PlanDrafter = {
        engine: "trained-model",
        draftPlan: async () => {
          throw new Error("Failed to load model");
        },
      };
      renderChat({ chatRequests, planDrafter: brokenModel });

      await send("paguei 45 no mercado");
      await screen.findByRole("alert");

      expect(await recorded(chatRequests)).toMatchObject([
        { phrase: "paguei 45 no mercado", reply: null, failure: "Failed to load model" },
      ]);
    });

    it("se a resposta vier fora do formato, guarda o que veio", async () => {
      const chatRequests = new InMemoryChatRequestRepository();
      const response = { items: [{ action: "apagarTudo" }] };
      renderChat({ chatRequests, planDrafter: new FakePlanDrafter(response) });

      await send("paguei 45 no mercado");
      await screen.findByRole("alert");

      expect(await recorded(chatRequests)).toMatchObject([
        { reply: response, failure: "resposta fora do formato" },
      ]);
    });

    it("se o histórico falhar, o chat monta o plano e grava os gastos do mesmo jeito", async () => {
      const unavailable = async () => {
        throw new Error("histórico indisponível");
      };
      const transactions = renderChat({
        chatRequests: { list: async () => [], save: unavailable, saveReview: unavailable },
      });
      await send("paguei 45 no mercado");

      fireEvent.click(await screen.findByRole("button", { name: "Confirmar 1 de 1" }));

      expect(await screen.findByText("1 gasto gravado.")).not.toBeNull();
      expect(await storedExpenses(transactions)).toHaveLength(1);
    });
  });

  describe("mostra quem está respondendo", () => {
    it("com as regras, diz que o motor é provisório e não fala em IA", async () => {
      renderChat();
      expect(await screen.findByText(/Motor provisório/)).not.toBeNull();

      await send("paguei 45 no mercado");

      await screen.findByRole("checkbox", { name: "Mercado" });
      expect(screen.queryByText(/IA em teste/)).toBeNull();
    });

    it("com o modelo treinado, avisa antes e diz quanto a resposta demorou", async () => {
      const rules = new RulesPlanDrafter();
      renderChat({
        planDrafter: { engine: "trained-model", draftPlan: (request) => rules.draftPlan(request) },
      });
      expect(await screen.findByText("IA em teste: modelo treinado")).not.toBeNull();

      await send("paguei 45 no mercado");

      expect(await screen.findByText(/^IA em teste · respondeu em \d+,\d s$/)).not.toBeNull();
    });

    it("enquanto o modelo trabalha, diz que está lendo a frase", async () => {
      const neverAnswers: PlanDrafter = {
        engine: "trained-model",
        draftPlan: () => new Promise(() => {}),
      };
      renderChat({ planDrafter: neverAnswers });

      await send("paguei 45 no mercado");

      expect(await screen.findByText(/Lendo a frase/)).not.toBeNull();
    });

    it("se o modelo falhar, mostra o motivo para o teste", async () => {
      const brokenModel: PlanDrafter = {
        engine: "trained-model",
        draftPlan: async () => {
          throw new Error("Failed to load model");
        },
      };
      renderChat({ planDrafter: brokenModel });

      await send("paguei 45 no mercado");

      expect((await screen.findByRole("alert")).textContent).toContain(
        "Motivo (teste): Failed to load model",
      );
    });
  });

  it("a seta volta para a tela de onde a pessoa veio", async () => {
    renderChat({ openedFrom: "/money" });

    fireEvent.click(await screen.findByRole("button", { name: "Voltar" }));

    expect(screen.getByText("tela Finanças")).not.toBeNull();
  });
});
