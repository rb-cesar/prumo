import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeApi } from "@/tests/fake-api";
import {
  keepFlows,
  makeEdge,
  makeFlow,
  makeMilestoneTrigger,
  makeNode,
  makeNotice,
  recordedRun,
} from "@/tests/flows";
import { freezeDay } from "@/tests/freeze-day";
import { openAppAt } from "@/tests/open-app";
import { listedTask, milestoneSummary } from "@/tests/tasks";

/** O jsdom não mede nada: o React Flow só precisa que o observador exista. */
class SilentObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  freezeDay("2026-12-22");
  vi.stubGlobal("ResizeObserver", SilentObserver);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const button = (name: string | RegExp) => screen.findByRole("button", { name });
const click = async (name: string | RegExp) => fireEvent.click(await button(name));

describe("FlowEditorPage", () => {
  it("monta um fluxo pelo toque: o Node só entra quando se adiciona", async () => {
    const savedFlows = keepFlows();
    openAppAt("/flows");
    await click("Montar um fluxo");
    expect(await screen.findByText("O que começa o fluxo?")).not.toBeNull();

    await click("Node");
    await click(/Horário/);
    expect(savedFlows()[0]?.diagram.nodes).toEqual([]);
    await click("Adicionar ao fluxo");

    fireEvent.click(await screen.findByLabelText("Criar Action aqui"));
    await click(/Aviso/);
    expect(((await button("Adicionar ao fluxo")) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(await screen.findByLabelText("Mensagem"), { target: { value: "fixed" } });
    fireEvent.change(await screen.findByLabelText("Texto"), { target: { value: "Veja o dia" } });
    await click("Adicionar ao fluxo");

    await waitFor(() =>
      expect(savedFlows()[0]?.diagram.nodes.map((node) => node.type)).toEqual([
        "schedule-trigger",
        "notice-action",
      ]),
    );
    expect(savedFlows()[0]).toMatchObject({ name: "Fluxo 1", activeSince: null });
    expect(savedFlows()[0]?.diagram.edges).toHaveLength(1);
  });

  it("muda o Trigger pela palavra da frase, salva, e Desfazer volta", async () => {
    const savedFlows = keepFlows(
      makeFlow([makeNode("in", "schedule-trigger")], [], { id: "f", activeSince: null }),
    );
    openAppAt("/flows/f");
    fireEvent.click(await screen.findByLabelText("Horário, Trigger"));

    const sheet = await screen.findByRole("dialog", { name: "Horário" });
    fireEvent.click(within(sheet).getByRole("button", { name: "8:00" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "18:00" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(savedFlows()[0]?.diagram.nodes[0]?.settings).toEqual({ time: "18:00" }),
    );

    await click("Desfazer");
    await waitFor(() =>
      expect(savedFlows()[0]?.diagram.nodes[0]?.settings).toEqual({ time: "08:00" }),
    );
  });

  it("monta o Trigger e a Action de Milestone pelos campos", async () => {
    const id = "7a1c2f64-9d0e-4f6b-8b0a-2c5d1e9f3a44";
    fakeApi.hasMilestones([milestoneSummary({ id, title: "Casa" })]);
    const savedFlows = keepFlows(makeFlow([], [], { id: "f", activeSince: null }));
    openAppAt("/flows/f");
    const choose = async (label: string, value: string) =>
      fireEvent.change(await screen.findByRole("combobox", { name: label }), { target: { value } });

    await click("Node");
    await click(/Milestone/);
    await choose("Quando", "closed");
    await screen.findByRole("option", { name: "Casa" });
    await choose("Milestone", id);
    await click("Adicionar ao fluxo");

    fireEvent.click(await screen.findByLabelText("Criar Action aqui"));
    await click(/Milestone.*criar tarefa/);
    await choose("Milestone", id);
    await choose("Título", "field:titulo");
    await choose("Valor", "field:valor");
    await click("Receita");
    await click("Adicionar ao fluxo");

    await waitFor(() => expect(savedFlows()[0]?.diagram.nodes).toHaveLength(2));
    expect(savedFlows()[0]?.diagram.nodes.map((node) => node.settings)).toEqual([
      expect.objectContaining({ milestoneId: id, event: "closed" }),
      {
        milestoneId: id,
        title: { from: "field", name: "titulo" },
        dueDate: null,
        amount: { from: "field", name: "valor" },
        direction: "income",
      },
    ]);
  });

  it("cria um Node com o código escrito na folha", async () => {
    const savedFlows = keepFlows(
      makeFlow([makeMilestoneTrigger("in", "closed")], [], { id: "f", activeSince: null }),
    );
    openAppAt("/flows/f");

    fireEvent.click(await screen.findByLabelText("Criar Node aqui"));
    await click(/trata os dados com o seu código/);
    const sheet = await screen.findByRole("dialog", { name: "Novo Node" });
    fireEvent.change(within(sheet).getByLabelText("Código do Node"), {
      target: { value: "  return null;" },
    });
    const add = within(sheet).getByRole<HTMLButtonElement>("button", {
      name: "Adicionar ao fluxo",
    });
    await waitFor(() => expect(add.disabled).toBe(false), { timeout: 3000 });
    fireEvent.click(add);

    await waitFor(() =>
      expect(savedFlows()[0]?.diagram.nodes[1]).toMatchObject({
        type: "node",
        settings: { body: "  return null;" },
      }),
    );
  });

  it("monta uma Condição no formulário e oferece o que vem depois de cada lado", async () => {
    const savedFlows = keepFlows(
      makeFlow([makeMilestoneTrigger("in", "closed")], [], { id: "f", activeSince: null }),
    );
    openAppAt("/flows/f");

    fireEvent.click(await screen.findByLabelText("Criar Node aqui"));
    await click(/Condição/);
    const sheet = await screen.findByRole("dialog", { name: "Condição" });
    const choose = (label: string, value: string) =>
      fireEvent.change(within(sheet).getByLabelText(label), { target: { value } });
    choose("Se o dado", "valor");
    choose("Comparação", "greater");
    fireEvent.change(
      within(sheet)
        .getByRole("group", { name: "Valor para comparar" })
        .querySelector("input") as HTMLInputElement,
      { target: { value: "100" } },
    );
    fireEvent.click(within(sheet).getByRole("button", { name: "Adicionar ao fluxo" }));

    await waitFor(() =>
      expect(savedFlows()[0]?.diagram.nodes[1]).toMatchObject({
        type: "condition",
        settings: {
          field: "valor",
          kind: "number",
          comparison: "greater",
          operand: { from: "fixed", value: 100 },
        },
      }),
    );
    expect(screen.getByLabelText("Criar depois do Sim")).toBeDefined();
    expect(screen.getByLabelText("Criar depois do Não")).toBeDefined();
  });

  it("monta um Filter e um Map sobre a lista que um Node devolve", async () => {
    const source = makeNode("lista", "node", {
      body: "return { linhas: [] };",
      outputs: [{ name: "linhas", kind: "list" }],
      sampleOutput: { linhas: [{ nome: "Luz", valor: 80 }] },
    });
    const savedFlows = keepFlows(
      makeFlow([makeMilestoneTrigger("in", "closed"), source], [makeEdge("in", "lista")], {
        id: "f",
        activeSince: null,
      }),
    );
    openAppAt("/flows/f");

    fireEvent.click(await screen.findByLabelText("Criar Node aqui"));
    await click(/fica só com alguns itens/);
    const sheet = await screen.findByRole("dialog", { name: "Filter" });
    const choose = (label: string, value: string) =>
      fireEvent.change(within(sheet).getByLabelText(label), { target: { value } });
    choose("Lista", "linhas");
    choose("Coluna", "valor");
    choose("Fica o item que", "empty");
    fireEvent.click(within(sheet).getByRole("button", { name: "Adicionar ao fluxo" }));

    fireEvent.click(await screen.findByLabelText("Criar Node aqui"));
    await click(/muda as colunas/);
    const map = await screen.findByRole("dialog", { name: "Map" });
    fireEvent.change(within(map).getByLabelText("Lista"), { target: { value: "linhas" } });
    fireEvent.click(within(map).getByRole("button", { name: "Adicionar ao fluxo" }));

    await waitFor(() =>
      expect(savedFlows()[0]?.diagram.nodes).toMatchObject([
        {},
        {},
        { type: "filter", settings: { list: "linhas", column: "valor", comparison: "empty" } },
        { type: "map", settings: { columns: [{ name: "nome" }, { name: "valor" }] } },
      ]),
    );
  });

  it("monta o Trigger das Planilhas e mostra as linhas de verdade como exemplo", async () => {
    const savedFlows = keepFlows(makeFlow([], [], { id: "f", activeSince: null }));
    fakeApi.answer("GET /connections/google/spreadsheets", 200, {
      access: "ready",
      spreadsheets: [{ id: "abc", name: "Gastos" }],
    });
    fakeApi.answer("GET /connections/google/spreadsheets/abc/rows", 200, {
      rows: [{ Conta: "Luz" }],
    });
    openAppAt("/flows/f");

    await click("Node");
    await click(/trazer as linhas/);
    const sheet = await screen.findByRole("dialog", { name: "Google Planilhas" });
    await within(sheet).findByRole("option", { name: "Gastos" });
    fireEvent.change(within(sheet).getByLabelText("Planilha"), { target: { value: "abc" } });
    await waitFor(() =>
      expect(fakeApi.requestsTo("GET /connections/google/spreadsheets/abc/rows")).not.toHaveLength(
        0,
      ),
    );
    fireEvent.click(within(sheet).getByRole("button", { name: "Adicionar ao fluxo" }));

    await waitFor(() =>
      expect(savedFlows()[0]?.diagram.nodes[0]).toMatchObject({
        type: "sheets-trigger",
        settings: { spreadsheet: { id: "abc", name: "Gastos" }, time: "08:00" },
      }),
    );
    // O exemplo é só da tela.
    expect(savedFlows()[0]?.diagram.nodes[0]?.settings).not.toHaveProperty("example");
  });

  it("monta a Action que cria uma tarefa por item de uma lista", async () => {
    const source = makeNode("lista", "node", {
      body: "return { linhas: [] };",
      outputs: [{ name: "linhas", kind: "list" }],
      sampleOutput: { linhas: [{ conta: "Luz", valor: 80 }] },
    });
    const savedFlows = keepFlows(
      makeFlow([makeMilestoneTrigger("in", "closed"), source], [makeEdge("in", "lista")], {
        id: "f",
        activeSince: null,
      }),
    );
    openAppAt("/flows/f");

    fireEvent.click(await screen.findByLabelText("Criar Action aqui"));
    await click(/Tarefa.*criar/);
    await click(/Criar uma por item/);
    const sheet = await screen.findByRole("dialog", { name: "Tarefa" });
    fireEvent.change(within(sheet).getByLabelText("Lista"), { target: { value: "linhas" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Adicionar ao fluxo" }));

    await waitFor(() =>
      expect(savedFlows()[0]?.diagram.nodes[2]).toMatchObject({
        type: "task-action",
        settings: {
          operation: "create-each",
          list: "linhas",
          mode: "once",
          title: { from: "field", name: "conta" },
        },
      }),
    );
  });

  it("monta o Trigger da Google Agenda com a agenda escolhida", async () => {
    const savedFlows = keepFlows(makeFlow([], [], { id: "f", activeSince: null }));
    fakeApi.answer("GET /connections/google/calendars", 200, {
      calendars: [{ id: "pessoal", name: "Pessoal" }],
    });
    openAppAt("/flows/f");

    await click("Node");
    await click(/Google Agenda/);
    const sheet = await screen.findByRole("dialog", { name: "Google Agenda" });
    await within(sheet).findByRole("option", { name: "Pessoal" });
    fireEvent.change(within(sheet).getByLabelText("Quando"), { target: { value: "created" } });
    fireEvent.change(within(sheet).getByLabelText("Agenda"), { target: { value: "pessoal" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Adicionar ao fluxo" }));

    await waitFor(() =>
      expect(savedFlows()[0]?.diagram.nodes[0]).toMatchObject({
        type: "calendar-trigger",
        settings: { event: "created", calendar: { id: "pessoal", name: "Pessoal" } },
      }),
    );
  });

  it("monta a Action que cria um evento, campo a campo", async () => {
    const savedFlows = keepFlows(
      makeFlow([makeMilestoneTrigger("in", "closed")], [], { id: "f", activeSince: null }),
    );
    fakeApi.answer("GET /connections/google/calendars", 200, {
      calendars: [{ id: "pessoal", name: "Pessoal" }],
    });
    openAppAt("/flows/f");

    fireEvent.click(await screen.findByLabelText("Criar Action aqui"));
    await click(/Google Agenda/);
    await click(/Criar evento/);
    const sheet = await screen.findByRole("dialog", { name: "Google Agenda" });
    await within(sheet).findByRole("option", { name: "Pessoal" });
    const choose = (label: string, value: string) =>
      fireEvent.change(within(sheet).getByLabelText(label), { target: { value } });
    choose("Agenda", "pessoal");
    choose("Título", "field:titulo");
    choose("Dia", "field:prazo");
    choose("Hora", "field:hora");
    fireEvent.click(within(sheet).getByRole("button", { name: "Adicionar ao fluxo" }));

    await waitFor(() =>
      expect(savedFlows()[0]?.diagram.nodes[1]).toMatchObject({
        type: "calendar-action",
        settings: { operation: "create", title: { from: "field", name: "titulo" }, duration: 60 },
      }),
    );
  });

  it("monta a Action que põe uma linha numa planilha, com um dado numa coluna", async () => {
    const savedFlows = keepFlows(
      makeFlow([makeMilestoneTrigger("in", "closed")], [], { id: "f", activeSince: null }),
    );
    fakeApi.answer("GET /connections/google/spreadsheets", 200, {
      access: "ready",
      spreadsheets: [{ id: "abc", name: "Gastos" }],
    });
    openAppAt("/flows/f");

    fireEvent.click(await screen.findByLabelText("Criar Action aqui"));
    await click(/Google Planilhas/);
    await click(/Adicionar linha/);
    const sheet = await screen.findByRole("dialog", { name: "Google Planilhas" });
    await within(sheet).findByRole("option", { name: "Gastos" });
    fireEvent.change(within(sheet).getByLabelText("Planilha"), { target: { value: "abc" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "titulo" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Adicionar ao fluxo" }));

    await waitFor(() =>
      expect(savedFlows()[0]?.diagram.nodes[1]).toMatchObject({
        type: "sheets-action",
        settings: {
          operation: "add-row",
          spreadsheet: { id: "abc", name: "Gastos" },
          columns: [{ from: "field", name: "titulo" }],
        },
      }),
    );
  });

  it("monta o Trigger do GitHub com o repositório escolhido", async () => {
    const savedFlows = keepFlows(makeFlow([], [], { id: "f", activeSince: null }));
    fakeApi.answer("GET /connections/github/repositories", 200, { repositories: ["ana/casa"] });
    openAppAt("/flows/f");

    await click("Node");
    await click(/GitHub/);
    const sheet = await screen.findByRole("dialog", { name: "GitHub" });
    await within(sheet).findByRole("option", { name: "ana/casa" });
    const choose = (label: string, value: string) =>
      fireEvent.change(within(sheet).getByLabelText(label), { target: { value } });
    choose("Quando", "issue-opened");
    choose("Repositório", "ana/casa");
    fireEvent.click(within(sheet).getByRole("button", { name: "Adicionar ao fluxo" }));

    await waitFor(() =>
      expect(savedFlows()[0]?.diagram.nodes[0]).toMatchObject({
        type: "github-trigger",
        settings: { event: "issue-opened", repository: "ana/casa" },
      }),
    );
  });

  it("monta a Action que comenta a issue que chegou, já pedindo o ok", async () => {
    const savedFlows = keepFlows(
      makeFlow(
        [makeNode("in", "github-trigger", { event: "issue-opened", repository: "ana/casa" })],
        [],
        { id: "f", activeSince: null },
      ),
    );
    fakeApi.answer("GET /connections/github/repositories", 200, { repositories: ["ana/casa"] });
    openAppAt("/flows/f");

    fireEvent.click(await screen.findByLabelText("Criar Action aqui"));
    await click(/GitHub/);
    await click(/Comentar em uma issue/);
    const sheet = await screen.findByRole("dialog", { name: "GitHub" });
    await within(sheet).findByRole("option", { name: "ana/casa" });
    const choose = (label: string, value: string) =>
      fireEvent.change(within(sheet).getByLabelText(label), { target: { value } });
    choose("Repositório", "ana/casa");
    const comment = within(sheet).getByRole("textbox", { name: "Comentário" });
    comment.textContent = "Vi aqui";
    fireEvent.input(comment);
    fireEvent.click(within(sheet).getByRole("button", { name: "Adicionar ao fluxo" }));

    await waitFor(() =>
      expect(savedFlows()[0]?.diagram.nodes[1]).toMatchObject({
        type: "github-action",
        asksFirst: true,
        settings: { operation: "comment", issue: { from: "field", name: "numero" } },
      }),
    );
  });

  it("monta a Action que cria uma tarefa, com o título já ligado e texto junto do dado", async () => {
    const savedFlows = keepFlows(
      makeFlow([makeMilestoneTrigger("in", "closed")], [], { id: "f", activeSince: null }),
    );
    openAppAt("/flows/f");

    fireEvent.click(await screen.findByLabelText("Criar Action aqui"));
    await click(/Tarefa.*criar/);
    await click(/Criar.*uma tarefa nova/);
    const sheet = await screen.findByRole("dialog", { name: "Tarefa" });
    const title = within(sheet).getByRole("textbox", { name: "Título" });
    expect(title.querySelector("[data-field]")?.getAttribute("data-field")).toBe("titulo");
    expect(within(sheet).getByRole("region", { name: "Prévia" }).textContent).toContain(
      "Criar a tarefa “titulo”, sem prazo e sem valor.",
    );

    title.prepend("Revisar: ");
    fireEvent.input(title);
    fireEvent.click(within(sheet).getByRole("button", { name: /Mais opções/ }));
    const amounts = within(sheet).getByRole("group", { name: "Valor, em reais" });
    fireEvent.click(within(amounts).getByRole("button", { name: "valor" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Adicionar ao fluxo" }));

    await waitFor(() =>
      expect(savedFlows()[0]?.diagram.nodes[1]?.settings).toMatchObject({
        operation: "create",
        title: {
          from: "template",
          parts: [{ text: "Revisar: " }, { field: "titulo", kind: "text" }],
        },
        amount: { from: "field", name: "valor" },
        dueDate: null,
      }),
    );
  });

  it("marca no campo o dado que não chega, e deixa tirar", async () => {
    keepFlows(
      makeFlow(
        [
          makeMilestoneTrigger("in", "closed"),
          makeNode("out", "task-action", {
            operation: "create",
            target: { from: "flow" },
            value: null,
            title: { from: "field", name: "autor" },
          }),
        ],
        [makeEdge("in", "out")],
        { id: "f", activeSince: null },
      ),
    );
    openAppAt("/flows/f");
    fireEvent.click(await screen.findByLabelText("Tarefa, Action"));

    const sheet = await screen.findByRole("dialog", { name: "Tarefa" });
    expect(within(sheet).getByText("“autor” não chega do Node anterior.")).not.toBeNull();
    fireEvent.click(within(sheet).getByRole("button", { name: "Tirar autor" }));

    expect(within(sheet).getByText("Falta preencher.")).not.toBeNull();
  });

  it("preenche a entrada de um Node solto quando ele é ligado", async () => {
    const savedFlows = keepFlows(
      makeFlow(
        [
          makeNode("in", "task-trigger", { taskId: "t", event: "completed" }),
          makeNode("js", "node", { inputs: [], body: "return {};", outputs: [], sampleOutput: {} }),
        ],
        [],
        { id: "f", activeSince: null },
      ),
    );
    openAppAt("/flows/f");

    fireEvent.click(await screen.findByLabelText("Ligar a saída de Tarefa"));
    fireEvent.click(await screen.findByLabelText("Node, Node"));

    await waitFor(() => {
      const node = savedFlows()[0]?.diagram.nodes[1];
      const inputs = node?.type === "node" ? node.settings.inputs : [];
      expect(inputs.map((field) => field.name)).toContain("titulo");
    });
  });

  it("a aba Sai reconhece os campos do return, e só salva depois de testar", async () => {
    const savedFlows = keepFlows(
      makeFlow(
        [makeNode("js", "node", { inputs: [], body: "return {};", outputs: [], sampleOutput: {} })],
        [],
        { id: "f", activeSince: null },
      ),
    );
    openAppAt("/flows/f");
    fireEvent.click(await screen.findByLabelText("Node, Node"));
    const sheet = await screen.findByRole("dialog", { name: "Node" });

    fireEvent.click(within(sheet).getByRole("tab", { name: "Código" }));
    fireEvent.change(within(sheet).getByLabelText("Código do Node"), {
      target: { value: "return { total: 2 };" },
    });
    const save = within(sheet).getByRole<HTMLButtonElement>("button", { name: "Salvar" });
    expect(save.disabled).toBe(true);
    await waitFor(() => expect(save.disabled).toBe(false), { timeout: 3000 });
    fireEvent.click(within(sheet).getByRole("tab", { name: "Sai" }));
    const name = within(sheet).getByLabelText<HTMLInputElement>("Nome do campo 1");
    await waitFor(() => expect(name.value).toBe("total"));
    await waitFor(() => expect(save.disabled).toBe(false), { timeout: 3000 });
    fireEvent.click(save);

    await waitFor(() =>
      expect(savedFlows()[0]?.diagram.nodes[0]?.settings).toMatchObject({
        outputs: [{ name: "total", kind: "number" }],
      }),
    );
  });

  it("diz para atualizar o app quando a API não conhece o desenho", async () => {
    keepFlows(
      makeFlow(
        [makeNode("js", "node", { inputs: [], body: "return {};", outputs: [], sampleOutput: {} })],
        [],
        { id: "f", activeSince: null },
      ),
    );
    openAppAt("/flows/f");
    fireEvent.click(await screen.findByLabelText("Node, Node"));
    const sheet = await screen.findByRole("dialog", { name: "Node" });
    fakeApi.answerWith(({ endpoint }) =>
      endpoint === "POST /flow-rehearsals"
        ? { status: 422, body: { reason: "unknown-block" } }
        : null,
    );
    fireEvent.click(within(sheet).getByRole("tab", { name: "Código" }));
    fireEvent.change(within(sheet).getByLabelText("Código do Node"), {
      target: { value: "return { a: 1 };" },
    });

    expect(await within(sheet).findByText(/Atualize o app/, {}, { timeout: 3000 })).not.toBeNull();
  });

  it("Cancelar não mexe no fluxo", async () => {
    const savedFlows = keepFlows(makeFlow([], [], { id: "f", activeSince: null }));
    openAppAt("/flows/f");

    await click("Node");
    await click(/Horário/);
    await click("Cancelar");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(savedFlows()[0]?.diagram.nodes).toEqual([]);
  });

  it("testa o fluxo mesmo sem Action, e avisa que nada foi mudado", async () => {
    keepFlows(makeFlow([makeNode("in", "schedule-trigger")], [], { id: "f", activeSince: null }));
    openAppAt("/flows/f");

    await click("Testar");

    const sheet = await screen.findByRole("dialog", { name: "Teste do fluxo" });
    expect(within(sheet).getByRole("region", { name: "Horário" })).not.toBeNull();
    expect(within(sheet).getByText(/Nada foi criado nem mudado/)).not.toBeNull();
  });

  it("roda na mão e mostra no Node o que entrou e saiu de verdade", async () => {
    const flow = makeFlow(
      [makeNode("in", "manual-trigger"), makeNotice("out", "Veja")],
      [makeEdge("in", "out")],
      { id: "f", activeSince: null },
    );
    keepFlows(flow);
    const data = { data: "2026-12-24", hora: "09:30" };
    const step = { status: "done", input: data, output: data } as const;
    const run = recordedRun(flow, "done", [
      { ...step, nodeId: "in" },
      { ...step, nodeId: "out" },
    ]);
    fakeApi.answer("GET /flow-runs", 200, {
      today: "2026-12-24",
      recentRuns: [{ ...run, run: { ...run.run, flowId: "f" } }],
      runsAwaitingApproval: [],
    });
    openAppAt("/flows/f");

    await click("Rodar");
    expect(await screen.findByText(/Rodou/)).not.toBeNull();
    fireEvent.click(await screen.findByLabelText("Aviso, Action"));

    const sheet = await screen.findByRole("dialog", { name: "Aviso" });
    expect(within(sheet).getByText("Entrou, de Rodar na mão")).not.toBeNull();
    expect(within(sheet).getByRole("button", { name: /Rodar até aqui/ })).not.toBeNull();
  });

  it("não liga um fluxo sem Action, e diz o que falta", async () => {
    const savedFlows = keepFlows(
      makeFlow([makeNode("in", "schedule-trigger")], [], { id: "f", activeSince: null }),
    );
    openAppAt("/flows/f");

    fireEvent.click(await screen.findByRole("switch", { name: "Ligar fluxo" }));

    expect(await screen.findByText("Falta uma Action: o que o fluxo faz?")).not.toBeNull();
    expect(savedFlows()[0]?.activeSince).toBeNull();
  });

  it.each([
    [
      "campo1",
      "“Node” usa o campo “campo1”, que não chega até ele. Chegam: titulo, valor, tipo, prazo, hora, prioridade, milestone, situacao.",
    ],
    ["valor", "“Node” espera “valor” como texto, mas chega como número."],
  ])("ao ligar, diz qual campo falta (%s) e abre o Node", async (name, expected) => {
    const savedFlows = keepFlows(
      makeFlow(
        [
          makeNode("in", "task-trigger", { taskId: "t", event: "completed" }),
          makeNode("js", "node", {
            inputs: [{ name, kind: "text", example: "x" }],
            body: "return null;",
            outputs: [],
            sampleOutput: {},
          }),
          makeNode("out", "notice-action", { message: { from: "fixed", value: "Oi" } }),
        ],
        [makeEdge("in", "js"), makeEdge("js", "out")],
        { id: "f", activeSince: null },
      ),
    );
    openAppAt("/flows/f");

    fireEvent.click(await screen.findByRole("switch", { name: "Ligar fluxo" }));

    const sheet = await screen.findByRole("dialog", { name: "Node" });
    expect(within(sheet).getByText(expected)).not.toBeNull();
    expect(savedFlows()[0]?.activeSince).toBeNull();
  });

  it("o Node só relê a entrada quando a pessoa pede", async () => {
    fakeApi.hasTasks([listedTask({ id: "t", title: "Aluguel" })]);
    keepFlows(
      makeFlow(
        [
          makeNode("in", "task-trigger", { taskId: "t", event: "completed" }),
          makeNode("js", "node", {
            inputs: [
              { name: "titulo", kind: "text", example: "Comprar tinta" },
              { name: "campo1", kind: "text", example: "x" },
            ],
            body: "return null;",
            outputs: [],
            sampleOutput: {},
          }),
        ],
        [makeEdge("in", "js")],
        { id: "f", activeSince: null },
      ),
    );
    openAppAt("/flows/f");
    fireEvent.click(await screen.findByLabelText("Node, Node"));
    const sheet = await screen.findByRole("dialog", { name: "Node" });

    // O que foi lido fica como está, com o aviso de que o que chega é outro.
    const input = within(sheet).getByRole("list", { name: "Entrada do Node" });
    expect(input.textContent).toContain("Comprar tinta");
    expect(within(input).getByText("Não chega do Node anterior.")).not.toBeNull();
    await within(sheet).findByText("O que chega mudou desde a última leitura.");

    fireEvent.click(within(sheet).getByRole("button", { name: "Reler entrada" }));

    await waitFor(() => expect(input.textContent).toContain("Aluguel"));
    expect(input.textContent).not.toContain("campo1");
    expect(within(sheet).queryByText("O que chega mudou desde a última leitura.")).toBeNull();
  });

  it("muda o nome e apaga o fluxo", async () => {
    const savedFlows = keepFlows(makeFlow([], [], { id: "f", name: "Antigo", activeSince: null }));
    openAppAt("/flows/f");
    await click(/Antigo/);
    fireEvent.change(await screen.findByLabelText("Nome"), { target: { value: "Novo" } });
    await click("Salvar");

    await click(/Novo/);
    await click("Apagar fluxo");
    await click("Toque de novo para apagar");

    expect(await screen.findByText("Nenhum fluxo ainda")).not.toBeNull();
    expect(savedFlows()).toEqual([]);
  });

  it("sem internet, avisa, e guarda quando ela volta", async () => {
    const savedFlows = keepFlows(makeFlow([], [], { id: "f", activeSince: null }));
    openAppAt("/flows/f");
    await click("Node");
    await click(/Horário/);
    fakeApi.goOffline();
    await click("Adicionar ao fluxo");
    expect(await screen.findByText(/Não foi possível falar com o servidor/)).not.toBeNull();
    expect(savedFlows()[0]?.diagram.nodes).toEqual([]);

    fakeApi.goOffline(false);
    await waitFor(() => expect(savedFlows()[0]?.diagram.nodes).toHaveLength(1), { timeout: 6000 });
  }, 10_000);

  it("avisa quando o fluxo não existe mais", async () => {
    openAppAt("/flows/nada");

    expect(await screen.findByText("Este fluxo não existe mais")).not.toBeNull();
  });
});
