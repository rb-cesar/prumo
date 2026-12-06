import { describe, expect, it } from "vitest";
import { envelopeSchema } from "@/schemas/envelope.schema";
import { newTaskSchema } from "@/schemas/task.schema";
import { newTransactionSchema } from "@/schemas/transaction.schema";
import { timelineView } from "./timeline";

const today = "2026-11-25";
const envelopes = [
  envelopeSchema.parse({ id: "groceries", name: "Mercado", budgetInCents: 110000, isFixed: false }),
];

const bakery = newTransactionSchema.parse({
  id: "tx-bakery",
  kind: "expense",
  amountInCents: 2390,
  date: "2026-11-24",
  description: "Padaria",
  envelopeId: "groceries",
});
const freelance = newTransactionSchema.parse({
  id: "tx-freela",
  kind: "income",
  amountInCents: 80000,
  date: "2026-11-24",
  description: "Freela",
});
const oldSaving = newTransactionSchema.parse({
  id: "tx-saving",
  kind: "saving",
  amountInCents: 30000,
  date: "2026-11-06",
  description: "Aporte: Viagem",
});

function doneTask(id: string, title: string, doneOn: string) {
  return newTaskSchema.parse({ id, title, stage: "done", doneDate: doneOn });
}

describe("timelineView (BR-H05)", () => {
  it("mistura lançamentos e tarefas concluídas, do mais novo para o mais antigo, por dia", () => {
    const { groups } = timelineView(
      [oldSaving, bakery, freelance],
      envelopes,
      [doneTask("report", "Entregar o relatório", "2026-11-25")],
      today,
      10,
    );

    expect(groups).toEqual([
      {
        dayText: "Hoje",
        rows: [
          {
            id: "report",
            kind: "task",
            title: "Entregar o relatório",
            detail: "Tarefa concluída",
            signedAmountText: null,
            isFromTask: false,
          },
        ],
      },
      {
        dayText: "Ontem",
        rows: [
          expect.objectContaining({
            title: "Padaria",
            detail: "Mercado",
            signedAmountText: "− R$ 23,90",
          }),
          expect.objectContaining({
            title: "Freela",
            detail: "Receita",
            signedAmountText: "+ R$ 800,00",
          }),
        ],
      },
      {
        dayText: "sex, 6 nov",
        rows: [expect.objectContaining({ title: "Aporte: Viagem", detail: "Aporte em meta" })],
      },
    ]);
  });

  it("a tarefa que gerou um lançamento aparece só pelo lançamento, com a marca", () => {
    const fromTask = newTransactionSchema.parse({
      id: "tx-from-task",
      kind: "expense",
      amountInCents: 6230,
      date: "2026-11-23",
      description: "Comprar remédios",
      envelopeId: "groceries",
      taskId: "medicine",
    });

    const { groups } = timelineView(
      [fromTask],
      envelopes,
      [doneTask("medicine", "Comprar remédios", "2026-11-23")],
      today,
      10,
    );

    expect(groups.flatMap((group) => group.rows)).toEqual([
      expect.objectContaining({ isFromTask: true }),
    ]);
  });

  it("ignora tarefa que não está concluída", () => {
    const open = newTaskSchema.parse({ id: "open", title: "Aberta" });

    expect(timelineView([], envelopes, [open], today, 10)).toEqual({ groups: [], hasMore: false });
  });

  it("devolve só os eventos mais recentes pedidos e diz que há mais", () => {
    const { groups, hasMore } = timelineView(
      [oldSaving, bakery, freelance],
      envelopes,
      [],
      today,
      2,
    );

    expect(groups.flatMap((group) => group.rows)).toHaveLength(2);
    expect(groups.map((group) => group.dayText)).toEqual(["Ontem"]);
    expect(hasMore).toBe(true);
  });
});
