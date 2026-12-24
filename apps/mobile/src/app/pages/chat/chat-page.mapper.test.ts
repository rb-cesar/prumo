import { describe, expect, it } from "vitest";
import type { OutgoingPhrase } from "@/stores/chat.store";
import { chatAnswer, expenseCard } from "@/tests/chat";
import { type BubbleSources, chatPageMapper } from "./chat-page.mapper";

const stored = (id: string, phrase: string, outcome: "confirmed" | "cancelled" | null = null) => ({
  id,
  phrase,
  sentOn: "2026-11-13",
  mode: "create" as const,
  found: [],
  changes: null,
  outcome,
  expenses: [],
});

const outgoing = (change: Partial<OutgoingPhrase> = {}): OutgoingPhrase => ({
  requestId: "new",
  phrase: "gastei 10",
  mode: "create",
  status: "sending",
  step: "acting",
  reason: null,
  stop: () => {},
  ...change,
});

const bubblesOf = (sources: Partial<BubbleSources>) =>
  chatPageMapper.toBubbles({
    requests: [],
    plan: null,
    outgoing: null,
    justSavedIds: [],
    ...sources,
  });

describe("chatPageMapper", () => {
  it("junta o guardado, o que está no plano e o que acabou de sair, sem repetir", () => {
    const { plan } = chatAnswer({ requestId: "planned", phrase: "paguei 45" });

    const bubbles = bubblesOf({
      requests: [stored("old", "oi", "cancelled"), stored("planned", "paguei 45")],
      plan,
      outgoing: outgoing(),
    });

    expect(bubbles.map((bubble) => [bubble.id, bubble.status, bubble.outcomeText])).toEqual([
      ["old", "sent", "Cancelado"],
      ["planned", "sent", null],
      ["new", "sending", null],
    ]);
  });

  it("a frase que falhou pede para tentar de novo, mesmo já guardada", () => {
    const [bubble] = bubblesOf({
      requests: [stored("new", "gastei 10")],
      outgoing: outgoing({ status: "failed", reason: "drafter-failed" }),
    });

    expect(bubble?.failureText).toBe("Não consegui montar o plano. Nada foi gravado.");
  });

  it("não repete embaixo da frase o que o aviso de gravado já mostra", () => {
    const requests = [stored("new", "gastei 10", "confirmed")];

    expect(bubblesOf({ requests })[0]?.outcomeText).toBe("Gravado");
    expect(bubblesOf({ requests, justSavedIds: ["new"] })[0]?.outcomeText).toBeNull();
  });

  it("conta os marcados e diz o que ficou de fora (BR-C03)", () => {
    const { board } = chatAnswer({
      expenses: [expenseCard(), expenseCard({ id: "b", isMarked: false })],
    });

    expect(chatPageMapper.toPlanSummary({ ...board, amountsLeftOut: [1200] })).toMatchObject({
      hasPlan: true,
      confirmText: "Confirmar 1 de 2",
      canConfirm: true,
      leftOutText: "R$ 12,00",
    });
  });

  it("sem plano, não há o que confirmar", () => {
    expect(chatPageMapper.toPlanSummary(null)).toMatchObject({
      hasPlan: false,
      canConfirm: false,
      didNotUnderstand: false,
    });
  });
});
