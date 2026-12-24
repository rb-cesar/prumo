import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useChatStore } from "@/stores/chat.store";
import { chatAnswer, expenseCard } from "@/tests/chat";
import { fakeApi } from "@/tests/fake-api";
import { today } from "@/tests/freeze-day";
import { renderWithQuery } from "@/tests/render-with-query";
import { listedTask } from "@/tests/tasks";
import { ChatPage } from "./chat-page";

afterEach(cleanup);

function renderChat(openedFrom?: string) {
  const history = openedFrom === undefined ? ["/chat"] : [openedFrom, "/chat"];
  return renderWithQuery(
    <MemoryRouter initialEntries={history} initialIndex={history.length - 1}>
      <Routes>
        <Route path="/" element={<p>tela Hoje</p>} />
        <Route path="/money" element={<p>tela Finanças</p>} />
        <Route path="/chat" element={<ChatPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

const messageBox = () => screen.getByRole("textbox", { name: "Mensagem" }) as HTMLInputElement;

async function send(phrase: string) {
  await screen.findByRole("button", { name: "Conversas" });
  await waitFor(() => expect(screen.queryByText("Carregando…")).toBeNull());
  fireEvent.change(messageBox(), { target: { value: phrase } });
  fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
}

const saved = {
  expenses: [
    { id: "expense-1", description: "Mercado", amountInCents: 4500, envelopeId: "groceries" },
  ],
  tasks: [],
};

async function renderWithPlan(answer = chatAnswer({ expenses: [expenseCard()] })) {
  fakeApi.answer("POST /chat/messages", 200, answer);
  const view = renderChat();
  await send("paguei 45 no mercado");
  await screen.findByRole("heading", { name: "Confira antes de gravar" });
  return view;
}

const lastBodyOf = (endpoint: string) => fakeApi.requestsTo(endpoint).at(-1)?.body;

describe("ChatPage: a conversa", () => {
  it("o balão aparece na hora, a caixa fica limpa e o enviar vira parar", async () => {
    fakeApi.hold("POST /chat/messages");
    renderChat();

    await send("paguei 45 no mercado");

    expect(screen.getByText("paguei 45 no mercado", { selector: "p" })).not.toBeNull();
    expect(messageBox().value).toBe("");
    expect(screen.getByRole("status", { name: "Lendo a frase" })).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Enviar" })).toBeNull();
  });

  it("parar devolve a frase para a caixa", async () => {
    fakeApi.hold("POST /chat/messages");
    renderChat();
    await send("paguei 45 no mercado");

    fireEvent.click(screen.getByRole("button", { name: "Parar" }));

    await waitFor(() => expect(messageBox().value).toBe("paguei 45 no mercado"));
    expect(screen.queryByRole("status", { name: "Lendo a frase" })).toBeNull();
    expect(screen.queryByText("paguei 45 no mercado", { selector: "p" })).toBeNull();
  });

  it("sem internet, a frase continua na conversa, com tentar de novo", async () => {
    renderChat();
    await screen.findByText("Diga o que você gastou ou precisa fazer");
    fakeApi.goOffline();
    await send("paguei 45 no mercado");
    expect((await screen.findByRole("alert")).textContent).toContain("Confira a internet");

    fakeApi.goOffline(false);
    fakeApi.answer("POST /chat/messages", 200, chatAnswer({ expenses: [expenseCard()] }));
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));

    expect(await screen.findByRole("checkbox", { name: "Mercado" })).not.toBeNull();
    const [first, again] = fakeApi.requestsTo("POST /chat/messages");
    expect(again?.body).toEqual(first?.body);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("se o motor não montar o plano, diz isso na frase e não cria cartão", async () => {
    fakeApi.answer("POST /chat/messages", 200, { ...chatAnswer(), notice: "drafter-failed" });
    renderChat();

    await send("paguei 45 no mercado");

    expect((await screen.findByRole("alert")).textContent).toContain("Não consegui montar o plano");
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("diz que ainda não sabe fazer, sem criar cartão", async () => {
    const answer = chatAnswer({ unsupportedPieces: ["me lembra da academia"] });
    fakeApi.answer("POST /chat/messages", 200, answer);
    renderChat();

    await send("me lembra da academia");

    expect(await screen.findByText("Ainda não sei fazer isso")).not.toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("um pedido que não muda o plano mantém os cartões e explica", async () => {
    await renderWithPlan();
    const unchanged = chatAnswer({ expenses: [expenseCard()] });
    fakeApi.answer("POST /chat/messages", 200, { ...unchanged, notice: "cannot-change-plan" });

    await send("na verdade foi 54");

    expect((await screen.findByRole("alert")).textContent).toContain("corrigir conversando");
    expect(screen.getByRole("checkbox", { name: "Mercado" })).not.toBeNull();
    expect(lastBodyOf("POST /chat/messages")).toMatchObject({
      phrase: "na verdade foi 54",
      plan: { expenses: [{ id: "expense-1" }] },
    });
  });

  it("avisa quando quem respondeu foram as regras, no lugar da IA", async () => {
    fakeApi.answer("GET /chat/sessions", 200, { engine: "trained-model", sessions: [] });
    fakeApi.answer("POST /chat/messages", 200, chatAnswer({ expenses: [expenseCard()] }));
    renderChat();
    expect(await screen.findByText("IA em teste")).not.toBeNull();

    await send("paguei 45 no mercado");

    expect((await screen.findByRole("alert")).textContent).toContain("regras simples");
  });

  it("abre uma conversa guardada e mostra o que foi feito nela", async () => {
    const sessionId = "4f6a0a52-4a4b-4a52-9d2e-0c9c3f1a7b11";
    fakeApi.answer("GET /chat/sessions", 200, {
      engine: "rules",
      sessions: [{ id: sessionId, title: "gastei 40 no cinema" }],
    });
    fakeApi.answer(`GET /chat/sessions/${sessionId}`, 200, {
      requests: [
        {
          id: "old",
          phrase: "gastei 40 no cinema",
          sentOn: "2026-11-12",
          outcome: "confirmed",
          expenses: [
            {
              description: "Cinema",
              amountInCents: 4000,
              envelopeName: "Lazer",
              wasMarked: true,
            },
          ],
        },
      ],
    });
    renderChat();
    fireEvent.click(await screen.findByRole("button", { name: "Conversas" }));
    const list = within(screen.getByRole("dialog", { name: "Conversas" }));

    fireEvent.click(await list.findByRole("button", { name: "gastei 40 no cinema" }));

    expect(await screen.findByText("Gravado: Cinema R$ 40,00")).not.toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("uma conversa nova começa vazia, e a anterior guarda o plano", async () => {
    await renderWithPlan();
    const firstSession = useChatStore.getState().sessionId;

    fireEvent.click(screen.getByRole("button", { name: "Conversas" }));
    fireEvent.click(screen.getByRole("button", { name: "Nova conversa" }));

    expect(screen.getByText("Diga o que você gastou ou precisa fazer")).not.toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(useChatStore.getState().plans[firstSession]).toBeDefined();
  });

  it("a seta volta para a tela de onde a pessoa veio", async () => {
    renderChat("/money");

    fireEvent.click(await screen.findByRole("button", { name: "Voltar" }));

    expect(screen.getByText("tela Finanças")).not.toBeNull();
  });
});

describe("ChatPage: o plano", () => {
  it("confirmar manda o plano e mostra o que foi gravado", async () => {
    await renderWithPlan();
    fakeApi.answer("POST /chat/plan/confirm", 200, saved);

    fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 1" }));

    expect(await screen.findByText("1 gasto gravado.")).not.toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(lastBodyOf("POST /chat/plan/confirm")).toMatchObject({
      plan: { expenses: [{ id: "expense-1", isMarked: true }] },
    });
  });

  it("se a gravação falhar, avisa e mantém o plano", async () => {
    await renderWithPlan();
    fakeApi.answer("POST /chat/plan/confirm", 500);

    fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 1" }));

    expect((await screen.findByRole("alert")).textContent).toContain("Confira a internet");
    expect(screen.getByRole("checkbox", { name: "Mercado" })).not.toBeNull();
  });

  it("marcar e desmarcar é um pedido à API", async () => {
    await renderWithPlan();
    const unmarked = chatAnswer({ expenses: [expenseCard({ isMarked: false })] });
    fakeApi.answer("POST /chat/plan/change", 200, unmarked);

    fireEvent.click(screen.getByRole("checkbox", { name: "Mercado" }));

    expect(await screen.findByRole("button", { name: "Nada marcado" })).not.toBeNull();
    expect(lastBodyOf("POST /chat/plan/change")).toMatchObject({
      change: { type: "toggle-expense", cardId: "expense-1" },
    });
  });

  it("o que se digita aparece na hora e vai para a API", async () => {
    await renderWithPlan();
    const blank = expenseCard({
      amountText: "",
      amountInCents: null,
      isMarked: false,
      blocking: ["missing-amount"],
    });
    fakeApi.answer("POST /chat/plan/change", 200, chatAnswer({ expenses: [blank] }));

    fireEvent.change(screen.getByLabelText("Valor"), { target: { value: "" } });

    expect((screen.getByLabelText("Valor") as HTMLInputElement).value).toBe("");
    expect(await screen.findByText("Falta resolver: informe o valor.")).not.toBeNull();
    expect(lastBodyOf("POST /chat/plan/change")).toMatchObject({
      change: { type: "change-expense", cardId: "expense-1", change: { amountText: "" } },
    });
    expect(useChatStore.getState().edits).toEqual({});
  });

  it("sem internet, mantém o digitado e só confirma depois de mandar", async () => {
    await renderWithPlan();
    fakeApi.goOffline();
    fireEvent.change(screen.getByLabelText("Valor"), { target: { value: "54" } });
    await screen.findByRole("alert");

    fireEvent.click(screen.getByRole("button", { name: "Confirmar 1 de 1" }));
    await waitFor(() => expect(fakeApi.requestsTo("POST /chat/plan/change")).toHaveLength(2));

    expect((screen.getByLabelText("Valor") as HTMLInputElement).value).toBe("54");
    expect(fakeApi.requestsTo("POST /chat/plan/confirm")).toEqual([]);
  });

  it("cancelar tira o plano na hora e avisa a API", async () => {
    await renderWithPlan();
    fakeApi.answer("POST /chat/plan/cancel", 204);

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("checkbox")).toBeNull();
    await waitFor(() => expect(fakeApi.requestsTo("POST /chat/plan/cancel")).toHaveLength(1));
  });

  it("ao voltar para a tela, o plano é conferido de novo", async () => {
    const view = await renderWithPlan();
    view.unmount();
    const unmarked = chatAnswer({
      expenses: [expenseCard({ isMarked: false, wasUnmarkedByNewAlert: true })],
    });
    fakeApi.answer("POST /chat/plan/check", 200, unmarked);

    renderChat();

    expect(await screen.findByText("Desmarquei:")).not.toBeNull();
  });
});

describe("ChatPage: pesquisar e excluir", () => {
  const task = listedTask({ title: "Pagar a academia" });

  async function lookUp(verb: "mostra" | "apaga") {
    let sent: { requestId: string; sessionId: string } | null = null;
    fakeApi.answer("GET /tasks", 200, { today: "2026-11-13", tasks: [task] });
    fakeApi.answer("POST /chat/understand", 200, {
      understanding: {
        kind: "lookup",
        mode: verb === "apaga" ? "delete" : "find",
        target: { type: null, name: "academia", date: null, status: null, amountInCents: null },
        changes: {},
      },
    });
    fakeApi.answerWith(({ endpoint, body }) => {
      if (endpoint === "POST /chat/lookups") {
        sent = body as { requestId: string; sessionId: string };
        return { status: 200, body: { found: [{ type: "task", id: task.id }] } };
      }
      if (sent === null) return null;
      const request = {
        id: sent.requestId,
        phrase: "academia",
        sentOn: "2026-11-13",
        mode: verb === "apaga" ? "delete" : "find",
        found: [{ type: "task", id: task.id }],
        outcome: null,
        expenses: [],
      };
      if (endpoint === "GET /chat/sessions") {
        const session = { id: sent.sessionId, title: "academia", updatedAt: "" };
        return { status: 200, body: { engine: "rules", sessions: [session] } };
      }
      if (endpoint === `GET /chat/sessions/${sent.sessionId}`) {
        return { status: 200, body: { requests: [request] } };
      }
      return null;
    });
    renderChat();
    await send(`${verb} a academia`);
  }

  it("mostra o que achou, com o caminho para abrir", async () => {
    await lookUp("mostra");

    expect((await screen.findByRole("link", { name: "Abrir" })).getAttribute("href")).toBe(
      `/tasks/${task.id}`,
    );
  });

  it("não vem nada marcado, e só exclui o que a pessoa marcar", async () => {
    fakeApi.answer(`DELETE /tasks/${task.id}`, 204);
    await lookUp("apaga");

    await screen.findByRole("checkbox", { name: "Pagar a academia" });
    expect(screen.getByRole<HTMLInputElement>("checkbox").checked).toBe(false);
    fireEvent.click(screen.getByRole("checkbox", { name: "Pagar a academia" }));
    fireEvent.click(screen.getByRole("button", { name: "Excluir 1" }));

    expect(await screen.findByText("Excluído: Pagar a academia")).not.toBeNull();
    expect(fakeApi.requestsTo(`DELETE /tasks/${task.id}`)).toHaveLength(1);
  });
});

describe("ChatPage: o que a IA entendeu", () => {
  const dentist = listedTask({ id: "task-9", title: "Dentista", dueDate: today });

  function understandsPostponing() {
    fakeApi.hasTasks([dentist]);
    fakeApi.answer("POST /chat/understand", 200, {
      understanding: {
        kind: "lookup",
        mode: "edit",
        target: { type: null, name: "dentista", date: null, status: null, amountInCents: null },
        changes: { title: "Dentista da Ana" },
      },
    });
    const found = [{ type: "task", id: dentist.id }];
    const changes = { title: "Dentista da Ana" };
    fakeApi.answer("POST /chat/lookups", 200, { found, changes });
    fakeApi.answerWith(({ endpoint }) => {
      if (endpoint === "GET /chat/sessions") {
        const sessionId = useChatStore.getState().sessionId;
        return {
          status: 200,
          body: {
            engine: "trained-model",
            sessions: [{ id: sessionId, title: "x", updatedAt: "" }],
          },
        };
      }
      if (!endpoint.startsWith("GET /chat/sessions/")) return null;
      const asked = fakeApi.requestsTo("POST /chat/lookups").at(-1)?.body as { requestId: string };
      if (asked === undefined) return { status: 200, body: { requests: [] } };
      return {
        status: 200,
        body: {
          requests: [
            {
              id: asked.requestId,
              phrase: "renomeia o dentista",
              sentOn: today,
              mode: "edit",
              found,
              changes,
              outcome: null,
              expenses: [],
            },
          ],
        },
      };
    });
  }

  it("mostra o antes e o depois, e só grava depois de confirmar", async () => {
    understandsPostponing();
    fakeApi.answer("PATCH /tasks/task-9", 204);
    renderChat();

    await send("renomeia o dentista");

    const confirm = await screen.findByRole("button", { name: "Confirmar" });
    expect(screen.getByText("Dentista da Ana")).not.toBeNull();
    expect(fakeApi.requestsTo("PATCH /tasks/task-9")).toHaveLength(0);
    expect(fakeApi.requestsTo("POST /chat/messages")).toHaveLength(0);
    fireEvent.click(confirm);
    await screen.findByText("Salvo.");
    expect(lastBodyOf("PATCH /tasks/task-9")).toEqual({ title: "Dentista da Ana" });
  });
});

describe("ChatPage: falar em vez de escrever", () => {
  class FakeRecorder {
    static granted = true;
    state = "inactive";
    mimeType = "audio/webm";
    ondataavailable: ((event: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;
    stream: { getTracks: () => Array<{ stop: () => void }> };
    constructor(stream: FakeRecorder["stream"]) {
      this.stream = stream;
    }
    start() {
      this.state = "recording";
    }
    stop() {
      this.state = "inactive";
      this.ondataavailable?.({ data: new Blob(["fala"]) });
      this.onstop?.();
    }
  }
  const stopTrack = vi.fn();

  beforeEach(() => {
    FakeRecorder.granted = true;
    vi.stubGlobal("MediaRecorder", FakeRecorder);
    vi.stubGlobal("navigator", {
      mediaDevices: {
        async getUserMedia() {
          if (!FakeRecorder.granted) throw new Error("NotAllowedError");
          return { getTracks: () => [{ stop: stopTrack }] };
        },
      },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  const record = async () =>
    fireEvent.click(await screen.findByRole("button", { name: "Gravar áudio" }));

  it("escreve na caixa o que foi dito, sem enviar", async () => {
    fakeApi.answer("POST /voice/transcriptions", 200, { text: "apaga a academia" });
    renderChat();

    await record();
    fireEvent.click(await screen.findByRole("button", { name: "Concluir áudio" }));

    await waitFor(() => expect(messageBox().value).toBe("apaga a academia"));
    expect(lastBodyOf("POST /voice/transcriptions")).toEqual({ audio: btoa("fala") });
    expect(screen.getByRole("button", { name: "Enviar" })).not.toBeNull();
    expect(fakeApi.requestsTo("POST /chat/messages")).toHaveLength(0);
    expect(stopTrack).toHaveBeenCalled();
  });

  it("enviar durante a gravação manda o que foi dito", async () => {
    fakeApi.answer("POST /voice/transcriptions", 200, { text: "paguei 45 no mercado" });
    fakeApi.answer("POST /chat/messages", 200, chatAnswer({ expenses: [expenseCard()] }));
    renderChat();

    await record();
    await screen.findByRole("button", { name: "Concluir áudio" });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));

    await waitFor(() =>
      expect(lastBodyOf("POST /chat/messages")).toMatchObject({ phrase: "paguei 45 no mercado" }),
    );
    expect(messageBox().value).toBe("");
  });

  it("descartar não transcreve nada", async () => {
    renderChat();

    await record();
    fireEvent.click(await screen.findByRole("button", { name: "Descartar áudio" }));

    expect(await screen.findByRole("button", { name: "Gravar áudio" })).not.toBeNull();
    expect(fakeApi.requestsTo("POST /voice/transcriptions")).toHaveLength(0);
  });

  it("avisa quando o microfone é negado", async () => {
    FakeRecorder.granted = false;
    renderChat();

    await record();

    expect((await screen.findByRole("alert")).textContent).toContain("microfone");
  });
});
