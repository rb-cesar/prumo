import { cleanup, fireEvent, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { answerWith, breakTrainedModel, neverAnswer, useTrainedModel } from "@/tests/chat-engine";
import { freezeDay, today } from "@/tests/freeze-day";
import { breakWrites, savedChatRequests, savedTasks, savedTransactions } from "@/tests/records";
import { renderWithQuery } from "@/tests/render-with-query";
import { ChatPage } from "./chat-page";

beforeEach(() => freezeDay());
afterEach(cleanup);

/** Os envelopes que o app já traz, na ordem em que vêm. */
const envelopeNames = [
  "Moradia",
  "Mercado",
  "Transporte",
  "Lazer",
  "Saúde",
  "Assinaturas",
  "Restaurantes",
];

function renderChat(openedFrom?: string) {
  const history = openedFrom === undefined ? ["/chat"] : [openedFrom, "/chat"];
  renderWithQuery(
    <MemoryRouter initialEntries={history} initialIndex={history.length - 1}>
      <Routes>
        <Route path="/" element={<p>tela Hoje</p>} />
        <Route path="/money" element={<p>tela Finanças</p>} />
        <Route path="/chat" element={<ChatPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function send(phrase: string) {
  const messageBox = await screen.findByRole("textbox", { name: "Mensagem" });
  await screen.findByText("Diga o que você gastou ou precisa fazer");
  fireEvent.change(messageBox, { target: { value: phrase } });
  fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
}

describe("ChatPage: tarefas", () => {
  it("monta o cartão sem gravar, e grava a tarefa só depois de confirmar", async () => {
    renderChat();

    await send("preciso ligar para a dentista amanhã");

    const mark = await screen.findByRole("checkbox", {
      name: "preciso ligar para a dentista amanhã",
    });
    expect((mark as HTMLInputElement).checked).toBe(true);
    expect(screen.getByText("Amanhã · Ciclo 8 a 14 nov")).not.toBeNull();
    expect(await savedTasks()).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 1" }));

    expect(await screen.findByText("1 tarefa gravada.")).not.toBeNull();
    expect(await savedTasks()).toMatchObject([
      {
        title: "preciso ligar para a dentista amanhã",
        stage: "todo",
        dueDate: "2026-11-14",
        cycleStart: "2026-11-08",
      },
    ]);
  });

  it("a hora dita vale para hoje, e vai junto da tarefa", async () => {
    renderChat();

    await send("preciso ligar para minha mãe às 20h30");

    expect(await screen.findByText("Hoje · 20:30 · Ciclo 8 a 14 nov")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 1" }));
    await screen.findByText("1 tarefa gravada.");
    expect(await savedTasks()).toMatchObject([{ dueDate: today, dueTime: "20:30" }]);
  });

  it("sem prazo, vai para o backlog e o cartão avisa, sem desmarcar", async () => {
    renderChat();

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
    expect(await savedTasks()).toMatchObject([{ dueDate: null, cycleStart: null }]);
  });

  it("trocar para o ciclo tira a nota e grava a tarefa no ciclo", async () => {
    renderChat();
    await send("preciso ligar pro banco");
    await screen.findByText(/Vai para o backlog/);

    fireEvent.click(screen.getByRole("button", { name: "Ciclo 8 a 14 nov" }));

    expect(screen.queryByText(/Vai para o backlog/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 1" }));
    await screen.findByText("1 tarefa gravada.");
    expect(await savedTasks()).toMatchObject([{ cycleStart: "2026-11-08" }]);
  });

  it("o valor da tarefa aparece no cartão e conta como coberto", async () => {
    renderChat();

    await send("preciso pagar 80 da internet");

    expect(await screen.findByText("R$ 80,00")).not.toBeNull();
    expect(screen.queryByText(/não está em nenhum cartão/)).toBeNull();
  });

  it("grava o gasto e a tarefa da mesma frase juntos", async () => {
    renderChat();

    await send("paguei 45 no mercado e preciso ligar pro banco");

    fireEvent.click(await screen.findByRole("button", { name: "Confirmar 2 de 2" }));

    expect(await screen.findByText("1 gasto e 1 tarefa gravados.")).not.toBeNull();
    expect(await savedTransactions()).toHaveLength(1);
    expect(await savedTasks()).toHaveLength(1);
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
    renderChat();
    await send("paguei 45 no mercado e preciso ligar pro banco");

    fireEvent.click(await screen.findByRole("checkbox", { name: "preciso ligar pro banco" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 2" }));

    expect(await screen.findByText("1 gasto gravado.")).not.toBeNull();
    expect(await savedTransactions()).toHaveLength(1);
    expect(await savedTasks()).toEqual([]);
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
    breakWrites("tasks");
    renderChat();
    await send("preciso ligar pro banco");

    fireEvent.click(await screen.findByRole("button", { name: "Confirmar 1 de 1" }));

    expect((await screen.findByRole("alert")).textContent).toContain("Não foi possível gravar");
    expect(screen.getByRole("checkbox", { name: "preciso ligar pro banco" })).not.toBeNull();
  });

  it("uma tarefa vinda do modelo, com dias e hora em números, vira o prazo certo", async () => {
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
    answerWith({ items: [item] });
    renderChat();

    await send("levar o carro na oficina na segunda às 14");

    expect(await screen.findByText("seg, 16 nov · 14:00 · Backlog")).not.toBeNull();
  });

  it("uma tarefa que a pessoa já fez vem como 'Já feita' e é gravada concluída", async () => {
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
    answerWith({ items: [item] });
    renderChat();

    await send("joguei LOL ontem");

    expect(await screen.findByText(/Já feita · Ontem/)).not.toBeNull();
    expect(screen.getByText("Você disse: “joguei LOL ontem”")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 1" }));
    await screen.findByText("1 tarefa gravada.");
    expect(await savedTasks()).toMatchObject([
      { title: "Jogar LOL", stage: "done", cycleStart: "2026-11-08" },
    ]);
  });
});

describe("ChatPage", () => {
  it("monta o plano sem gravar, e grava só depois de confirmar", async () => {
    renderChat();

    await send("paguei 45 no mercado");

    const mark = await screen.findByRole("checkbox", { name: "Mercado" });
    expect((mark as HTMLInputElement).checked).toBe(true);
    expect(await savedTransactions()).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 1" }));

    expect(await screen.findByText("1 gasto gravado.")).not.toBeNull();
    expect(await savedTransactions()).toMatchObject([
      { kind: "expense", amountInCents: 4500, envelopeId: "groceries", date: today },
    ]);
  });

  it("grava só os cartões marcados", async () => {
    renderChat();
    await send("paguei 45 no mercado e 40 no cinema");

    fireEvent.click(await screen.findByRole("checkbox", { name: "Cinema" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 2" }));

    await screen.findByText("1 gasto gravado.");
    expect(await savedTransactions()).toMatchObject([{ description: "Mercado" }]);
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
    answerWith({ items: [{ action: "apagarTudo" }] });
    renderChat();

    await send("paguei 45 no mercado");

    expect((await screen.findByRole("alert")).textContent).toContain("Não consegui montar o plano");
    expect(screen.queryByRole("checkbox")).toBeNull();
    const messageBox = screen.getByRole("textbox", { name: "Mensagem" }) as HTMLInputElement;
    expect(messageBox.value).toBe("paguei 45 no mercado");
  });

  it("manda ao motor só a frase, o dia e os nomes dos envelopes (BR-C08)", async () => {
    const planDrafter = answerWith();
    renderChat();

    await send("paguei 45 no mercado");

    await screen.findByText("Ainda não sei fazer isso");
    expect(planDrafter.requests).toEqual([
      { phrase: "paguei 45 no mercado", today, envelopeNames },
    ]);
  });

  it("se a gravação falhar, avisa e mantém o plano", async () => {
    breakWrites("transactions");
    renderChat();
    await send("paguei 45 no mercado");

    fireEvent.click(await screen.findByRole("button", { name: "Confirmar 1 de 1" }));

    expect((await screen.findByRole("alert")).textContent).toContain("Nada foi gravado");
    expect(screen.getByRole("checkbox", { name: "Mercado" })).not.toBeNull();
  });

  describe("guarda o histórico dos pedidos", () => {
    it("ao enviar, guarda a frase e o que o motor respondeu, antes de qualquer confirmação", async () => {
      renderChat();

      await send("paguei 45 no mercado");
      await screen.findByRole("checkbox", { name: "Mercado" });

      expect(await savedChatRequests()).toMatchObject([
        {
          phrase: "paguei 45 no mercado",
          sentOn: today,
          engine: "rules",
          envelopeNames,
          reply: { items: [{ action: "createExpense", amountInCents: 4500 }] },
          failure: null,
          review: null,
        },
      ]);
    });

    it("ao confirmar, anota como cada cartão ficou, inclusive o desmarcado", async () => {
      renderChat();
      await send("paguei 45 no mercado e 40 no cinema");

      fireEvent.click(await screen.findByRole("checkbox", { name: "Cinema" }));
      fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 2" }));
      await screen.findByText("1 gasto gravado.");

      expect((await savedChatRequests())[0]?.review).toEqual({
        outcome: "confirmed",
        cards: [
          { description: "Mercado", amountInCents: 4500, envelopeName: "Mercado", wasMarked: true },
          { description: "Cinema", amountInCents: 4000, envelopeName: "Lazer", wasMarked: false },
        ],
      });
    });

    it("ao cancelar, anota que o plano foi cancelado", async () => {
      renderChat();
      await send("paguei 45 no mercado");

      fireEvent.click(await screen.findByRole("button", { name: "Cancelar" }));

      await screen.findByText("Diga o que você gastou ou precisa fazer");
      expect((await savedChatRequests())[0]?.review?.outcome).toBe("cancelled");
    });

    it("guarda também a frase que não virou cartão, como uma correção falada", async () => {
      renderChat();
      await send("paguei 45 no mercado");
      await screen.findByRole("checkbox", { name: "Mercado" });

      fireEvent.change(screen.getByRole("textbox", { name: "Mensagem" }), {
        target: { value: "na verdade foi 54" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
      await screen.findByRole("alert");
      fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 1" }));
      await screen.findByText("1 gasto gravado.");

      const [first, correction] = await savedChatRequests();
      expect(first?.review?.outcome).toBe("confirmed");
      expect(correction).toMatchObject({ phrase: "na verdade foi 54", review: null });
    });

    it("se o motor falhar, guarda a frase e o motivo", async () => {
      breakTrainedModel("Failed to load model");
      renderChat();

      await send("paguei 45 no mercado");
      await screen.findByRole("alert");

      expect(await savedChatRequests()).toMatchObject([
        { phrase: "paguei 45 no mercado", reply: null, failure: "Failed to load model" },
      ]);
    });

    it("se a resposta vier fora do formato, guarda o que veio", async () => {
      const response = { items: [{ action: "apagarTudo" }] };
      answerWith(response);
      renderChat();

      await send("paguei 45 no mercado");
      await screen.findByRole("alert");

      expect(await savedChatRequests()).toMatchObject([
        { reply: response, failure: "resposta fora do formato" },
      ]);
    });

    it("se o histórico falhar, o chat monta o plano e grava os gastos do mesmo jeito", async () => {
      breakWrites("chat_requests");
      renderChat();
      await send("paguei 45 no mercado");

      fireEvent.click(await screen.findByRole("button", { name: "Confirmar 1 de 1" }));

      expect(await screen.findByText("1 gasto gravado.")).not.toBeNull();
      expect(await savedTransactions()).toHaveLength(1);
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
      useTrainedModel();
      renderChat();
      expect(await screen.findByText("IA em teste: modelo treinado")).not.toBeNull();

      await send("paguei 45 no mercado");

      expect(await screen.findByText(/^IA em teste · respondeu em \d+,\d s$/)).not.toBeNull();
    });

    it("enquanto o modelo trabalha, diz que está lendo a frase", async () => {
      neverAnswer();
      renderChat();

      await send("paguei 45 no mercado");

      expect(await screen.findByText(/Lendo a frase/)).not.toBeNull();
    });

    it("se o modelo falhar, mostra o motivo para o teste", async () => {
      breakTrainedModel("Failed to load model");
      renderChat();

      await send("paguei 45 no mercado");

      expect((await screen.findByRole("alert")).textContent).toContain(
        "Motivo (teste): Failed to load model",
      );
    });
  });

  it("a seta volta para a tela de onde a pessoa veio", async () => {
    renderChat("/money");

    fireEvent.click(await screen.findByRole("button", { name: "Voltar" }));

    expect(screen.getByText("tela Finanças")).not.toBeNull();
  });
});
