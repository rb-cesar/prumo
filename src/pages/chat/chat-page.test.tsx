import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { createFakeCyclesData } from "../../data/cycles";
import { createFakeGoalsData } from "../../data/goals";
import { createFakeTasksData } from "../../data/tasks";
import { createFakeTransactionsData, type TransactionsData } from "../../data/transactions";
import { createFixedClock } from "../../infra/clock";
import { createFakePlanDrafter, type PlanDrafter } from "../../infra/plan-drafter";
import { createRulesPlanDrafter } from "../../infra/rules-plan-drafter";
import { createAppActions } from "../../shared/actions/app-actions";
import { Envelope } from "../../shared/finance/domain/envelope";
import { ServicesProvider } from "../../shared/services";
import { ChatPage } from "./chat-page";

afterEach(cleanup);

const today = "2026-11-13";
const envelopes = [
  Envelope.fromRecord({ id: "groceries", name: "Mercado", budgetInCents: 110000, isFixed: false }),
  Envelope.fromRecord({ id: "leisure", name: "Lazer", budgetInCents: 40000, isFixed: false }),
];

function renderChat(
  options: { planDrafter?: PlanDrafter; transactions?: TransactionsData; openedFrom?: string } = {},
) {
  const transactions = options.transactions ?? createFakeTransactionsData({ envelopes });
  let nextId = 0;
  const fakes = {
    cycles: createFakeCyclesData(),
    goals: createFakeGoalsData(),
    planDrafter: options.planDrafter ?? createRulesPlanDrafter(),
    tasks: createFakeTasksData(),
    transactions,
    clock: createFixedClock(today),
    generateId: () => {
      nextId += 1;
      return `id-${nextId}`;
    },
  };
  const services = { ...fakes, actions: createAppActions(fakes) };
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
  await screen.findByText("Diga o que você gastou");
  fireEvent.change(messageBox, { target: { value: phrase } });
  fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
}

const storedExpenses = async (transactions: TransactionsData) =>
  (await transactions.listTransactions()).map((transaction) => transaction.toRecord());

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
    renderChat({ planDrafter: createFakePlanDrafter({ items: [{ action: "apagarTudo" }] }) });

    await send("paguei 45 no mercado");

    expect((await screen.findByRole("alert")).textContent).toContain("Não consegui montar o plano");
    expect(screen.queryByRole("checkbox")).toBeNull();
    const messageBox = screen.getByRole("textbox", { name: "Mensagem" }) as HTMLInputElement;
    expect(messageBox.value).toBe("paguei 45 no mercado");
  });

  it("manda ao motor só a frase, o dia e os nomes dos envelopes (BR-C08)", async () => {
    const planDrafter = createFakePlanDrafter();
    renderChat({ planDrafter });

    await send("paguei 45 no mercado");

    await screen.findByText("Ainda não sei fazer isso");
    expect(planDrafter.requests).toEqual([
      { phrase: "paguei 45 no mercado", today, envelopeNames: ["Mercado", "Lazer"] },
    ]);
  });

  it("se a gravação falhar, avisa e mantém o plano", async () => {
    const transactions: TransactionsData = {
      ...createFakeTransactionsData({ envelopes }),
      saveTransactions: async () => {
        throw new Error("banco indisponível");
      },
    };
    renderChat({ transactions });
    await send("paguei 45 no mercado");

    fireEvent.click(await screen.findByRole("button", { name: "Confirmar 1 de 1" }));

    expect((await screen.findByRole("alert")).textContent).toContain("Nada foi gravado");
    expect(screen.getByRole("checkbox", { name: "Mercado" })).not.toBeNull();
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
      renderChat({ planDrafter: { ...createRulesPlanDrafter(), engine: "trained-model" } });
      expect(await screen.findByText("IA em teste: modelo treinado no aparelho")).not.toBeNull();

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
