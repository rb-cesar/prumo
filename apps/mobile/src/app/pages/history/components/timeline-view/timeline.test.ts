import { describe, expect, it } from "vitest";
import type { HistoryEvent } from "@/controllers/cycle.controller";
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

function doneTask(id: string, title: string, doneOn: string): HistoryEvent {
  const task = newTaskSchema.parse({ id, title, stage: "done", doneDate: doneOn });
  return { source: "task", date: doneOn, task };
}

const spent = (transaction: typeof bakery): HistoryEvent => ({
  source: "transaction",
  date: transaction.date,
  transaction,
});

const viewOf = (events: HistoryEvent[], hasMore = false) =>
  timelineView({ events, hasMore, envelopes }, today);

describe("timelineView (BR-H05)", () => {
  it("escreve cada evento e agrupa por dia, na ordem recebida", () => {
    const { groups } = viewOf([
      doneTask("report", "Entregar o relatório", "2026-11-25"),
      spent(bakery),
      spent(freelance),
      spent(oldSaving),
    ]);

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

  it("marca o lançamento que veio de uma tarefa", () => {
    const fromTask = newTransactionSchema.parse({
      id: "tx-from-task",
      kind: "expense",
      amountInCents: 6230,
      date: "2026-11-23",
      description: "Comprar remédios",
      envelopeId: "groceries",
      taskId: "medicine",
    });

    expect(viewOf([spent(fromTask)]).groups[0]?.rows[0]?.isFromTask).toBe(true);
  });

  it("repassa se há mais eventos", () => {
    expect(viewOf([], true)).toEqual({ groups: [], hasMore: true });
  });
});
