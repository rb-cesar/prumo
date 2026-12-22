import type { HistoryEvent } from "@prumo/shared/schemas/history.schema";
import type { Transaction } from "@prumo/shared/schemas/transaction.schema";
import { describe, expect, it } from "vitest";
import { groceries, transaction } from "@/tests/finances";
import { listedTask } from "@/tests/tasks";
import { timelineViewMapper } from "./timeline-view.mapper";

const today = "2026-11-25";

const bakery = transaction({
  id: "tx-bakery",
  amountInCents: 2390,
  date: "2026-11-24",
  description: "Padaria",
});
const freelance = transaction({
  id: "tx-freela",
  kind: "income",
  envelopeId: null,
  amountInCents: 80000,
  date: "2026-11-24",
  description: "Freela",
});
const oldSaving = transaction({
  id: "tx-saving",
  kind: "saving",
  envelopeId: null,
  amountInCents: 30000,
  date: "2026-11-06",
  description: "Aporte: Viagem",
});

function doneTask(id: string, title: string, doneOn: string): HistoryEvent {
  const task = listedTask({ id, title, stage: "done", doneDate: doneOn });
  return { source: "task", date: doneOn, task };
}

const spent = (spending: Transaction): HistoryEvent => ({
  source: "transaction",
  date: spending.date,
  transaction: spending,
});

const viewOf = (events: HistoryEvent[], hasMore = false) =>
  timelineViewMapper.toView({ events, hasMore, envelopes: [groceries] }, today);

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
    const fromTask = transaction({ id: "tx-from-task", taskId: "medicine" });

    expect(viewOf([spent(fromTask)]).groups[0]?.rows[0]?.isFromTask).toBe(true);
  });

  it("repassa se há mais eventos", () => {
    expect(viewOf([], true)).toEqual({ groups: [], hasMore: true });
  });
});
