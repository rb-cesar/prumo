import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { PlanContext } from "../../../domain/chat/card-alerts";
import type { ChatReview } from "../../../domain/chat/chat-request";
import {
  type ConfirmedExpense,
  type DraftedExpense,
  type ExpenseCardChange,
  ExpensePlan,
} from "../../../domain/chat/expense-plan";
import { Phrase } from "../../../domain/chat/phrase";
import { Money } from "../../../domain/finance/money";
import type { Clock } from "../../../infra/clock";
import {
  type PlanDraft,
  type PlanDrafter,
  type PlanDrafterEngine,
  parsePlanDraft,
} from "../../../infra/plan-drafter";
import type { ChatRequestsRepository } from "../../../repositories/chat-requests";
import { type TransactionsRepository, transactionsKeys } from "../../../repositories/transactions";
import type { AppActions } from "../../../shared/actions/app-actions";
import type { CreateExpenses } from "../../../shared/actions/finance-actions";
import { financeSnapshotQuery } from "../../../shared/finance/finance-snapshot";
import type { IdGenerator } from "../../../shared/ids";
import { ExpenseCards, type ExpenseCardView } from "../views/expense-cards";

export type ChatPageDeps = {
  actions: AppActions;
  chatRequests: ChatRequestsRepository;
  transactions: TransactionsRepository;
  planDrafter: PlanDrafter;
  clock: Clock;
  generateId: IdGenerator;
};

/** Por que o último pedido não deu certo. */
export type ChatNotice = "drafter-failed" | "cannot-change-plan" | "not-saved";

export type SavedExpensesView = { title: string; lines: string[] };

export type ChatScreenState =
  | { status: "loading" }
  | { status: "error"; reason: "data-unavailable" }
  | {
      status: "ready";
      /** O que a pessoa escreveu e que está no plano (ou ficou sem resposta). */
      phrases: string[];
      cards: ExpenseCardView[];
      envelopeOptions: Array<{ id: string; name: string }>;
      /** Trechos que o motor não sabe fazer. */
      unsupportedPieces: string[];
      /** Valores ditos que não entraram em cartão nenhum. */
      leftOutAmountTexts: string[];
      markedCount: number;
      notice: ChatNotice | null;
      saved: SavedExpensesView | null;
      engine: PlanDrafterEngine;
      /** Quanto o motor levou na última resposta, em segundos. */
      lastReplySeconds: number | null;
      /** Por que o motor falhou, quando falhou. Só ajuda no teste do modelo. */
      drafterFailureReason: string | null;
      isDrafting: boolean;
      isSaving: boolean;
    };

/** Uma frase que virou cartões: liga o registro dela no histórico aos cartões do plano. */
type PlannedRequest = { requestId: string; cardIds: string[] };

type Conversation = {
  phrases: string[];
  plannedRequests: PlannedRequest[];
  plan: ExpensePlan;
  writtenAmounts: number[];
  unsupportedPieces: string[];
  notice: ChatNotice | null;
  saved: SavedExpensesView | null;
};

const emptyConversation: Conversation = {
  phrases: [],
  plannedRequests: [],
  plan: ExpensePlan.empty(),
  writtenAmounts: [],
  unsupportedPieces: [],
  notice: null,
  saved: null,
};

/** Os valores da frase, tirando os dos trechos que o motor já disse não saber fazer. */
function amountsExpectedInCards(phrase: string, unsupportedPieces: string[]): number[] {
  const expected = new Phrase(phrase).writtenAmounts;
  for (const amount of unsupportedPieces.flatMap((piece) => new Phrase(piece).writtenAmounts)) {
    const position = expected.indexOf(amount);
    if (position !== -1) expected.splice(position, 1);
  }
  return expected;
}

function describeSaved(expenses: ConfirmedExpense[]): SavedExpensesView {
  const isSingle = expenses.length === 1;
  return {
    title: isSingle ? "1 gasto gravado." : `${expenses.length} gastos gravados.`,
    lines: expenses.map(
      (expense) =>
        `${expense.description} · ${Money.ofCents(expense.amountInCents).format()} · hoje`,
    ),
  };
}

/** O histórico serve para treinar depois: se não der para gravar nele, o chat segue. */
async function keepInHistory(write: () => Promise<void>): Promise<void> {
  try {
    await write();
  } catch (error) {
    console.error(error);
  }
}

export function useChatPage({
  actions: appActions,
  chatRequests,
  transactions: transactionsRepository,
  planDrafter,
  clock,
  generateId,
}: ChatPageDeps) {
  const queryClient = useQueryClient();
  const [conversation, setConversation] = useState<Conversation>(emptyConversation);
  const [lastReplySeconds, setLastReplySeconds] = useState<number | null>(null);
  const financeQuery = useQuery(financeSnapshotQuery(transactionsRepository));
  const today = clock.today();

  const context: PlanContext | null =
    financeQuery.data === undefined ? null : { ...financeQuery.data, today };
  const currentPlan = context === null ? conversation.plan : conversation.plan.settledWith(context);

  /** Pede o rascunho ao motor e guarda no histórico a frase com o que voltou, mesmo se falhar. */
  const draftPlan = useMutation({
    mutationFn: async (phrase: string) => {
      const envelopes = financeQuery.data?.envelopes ?? [];
      const request = { phrase, today, envelopeNames: envelopes.map((envelope) => envelope.name) };
      const requestId = generateId();
      const remember = (reply: unknown, failure: string | null) =>
        keepInHistory(() =>
          chatRequests.recordRequest({
            id: requestId,
            phrase,
            sentOn: today,
            engine: planDrafter.engine,
            envelopeNames: request.envelopeNames,
            reply,
            failure,
            review: null,
          }),
        );

      const startedAt = performance.now();
      let response: unknown;
      try {
        response = await planDrafter.draftPlan(request);
      } catch (error) {
        await remember(null, error instanceof Error ? error.message : String(error));
        throw error;
      }
      setLastReplySeconds((performance.now() - startedAt) / 1000);
      const draft: PlanDraft | null = parsePlanDraft(response);
      await remember(response, draft === null ? "resposta fora do formato" : null);
      return { requestId, draft };
    },
  });
  const saveExpenses = useMutation({
    mutationFn: (parameters: CreateExpenses["parameters"]) =>
      appActions.finance.run("createExpenses", parameters),
    onSuccess: (result) =>
      result.ok ? queryClient.invalidateQueries({ queryKey: transactionsKeys.all }) : undefined,
  });

  const showNotice = (notice: ChatNotice) => setConversation((current) => ({ ...current, notice }));

  /** Anota no histórico como os cartões de cada frase ficaram. */
  function rememberReview(outcome: ChatReview["outcome"], planContext: PlanContext): void {
    for (const { requestId, cardIds } of conversation.plannedRequests) {
      const cards = currentPlan.reviewedCards(cardIds, planContext);
      void keepInHistory(() => chatRequests.recordReview(requestId, { outcome, cards }));
    }
  }

  function receive(requestId: string, phrase: string, draft: PlanDraft, planContext: PlanContext) {
    const drafted: DraftedExpense[] = draft.items.flatMap((item) =>
      item.action === "createExpense" ? [{ ...item, id: generateId() }] : [],
    );
    const unsupportedPieces = draft.items.flatMap((item) =>
      item.action === "unsupported" ? [item.sourceText] : [],
    );

    setConversation((current) => {
      const hasPlan = current.plan.size > 0;
      if (drafted.length === 0) {
        if (hasPlan) return { ...current, notice: "cannot-change-plan" };
        return { ...emptyConversation, phrases: [phrase], unsupportedPieces: [phrase] };
      }
      const previous = hasPlan ? current : emptyConversation;
      const cardIds = drafted.map((expense) => expense.id);
      return {
        phrases: [...previous.phrases, phrase],
        plannedRequests: [...previous.plannedRequests, { requestId, cardIds }],
        plan: previous.plan.add(phrase, drafted, planContext),
        writtenAmounts: [
          ...previous.writtenAmounts,
          ...amountsExpectedInCards(phrase, unsupportedPieces),
        ],
        unsupportedPieces,
        notice: null,
        saved: null,
      };
    });
  }

  const state: ChatScreenState = (() => {
    if (financeQuery.isError) return { status: "error", reason: "data-unavailable" } as const;
    if (context === null) return { status: "loading" } as const;
    const hasPlan = currentPlan.size > 0;
    return {
      status: "ready",
      phrases: conversation.phrases,
      cards: new ExpenseCards(currentPlan).toViews(context),
      envelopeOptions: context.envelopes.map(({ id, name }) => ({ id, name })),
      unsupportedPieces: conversation.unsupportedPieces,
      leftOutAmountTexts: hasPlan
        ? currentPlan
            .amountsLeftOut(conversation.writtenAmounts)
            .map((amount) => Money.ofCents(amount).format())
        : [],
      markedCount: currentPlan.markedCount,
      notice: conversation.notice,
      saved: conversation.saved,
      engine: planDrafter.engine,
      lastReplySeconds: draftPlan.isPending ? null : lastReplySeconds,
      drafterFailureReason: draftPlan.error?.message ?? null,
      isDrafting: draftPlan.isPending,
      isSaving: saveExpenses.isPending,
    } as const;
  })();

  return {
    state,
    actions: {
      /** `true` quando o texto foi recebido e a caixa pode ser limpa. */
      async send(text: string): Promise<boolean> {
        const phrase = text.trim();
        if (phrase === "" || context === null || draftPlan.isPending) return false;
        try {
          const { requestId, draft } = await draftPlan.mutateAsync(phrase);
          if (draft === null) {
            showNotice("drafter-failed");
            return false;
          }
          receive(requestId, phrase, draft, context);
          return true;
        } catch (error) {
          console.error(error);
          showNotice("drafter-failed");
          return false;
        }
      },
      toggleCard(cardId: string): void {
        if (context === null) return;
        setConversation((current) => ({
          ...current,
          plan: current.plan.settledWith(context).toggle(cardId, context),
        }));
      },
      changeCard(cardId: string, change: ExpenseCardChange): void {
        if (context === null) return;
        setConversation((current) => ({
          ...current,
          plan: current.plan.settledWith(context).change(cardId, change, context),
        }));
      },
      /** BR-C02: grava só os marcados, todos juntos ou nenhum. */
      async confirm(): Promise<void> {
        const expenses = currentPlan.confirmedExpenses();
        if (expenses.length === 0 || saveExpenses.isPending) return;
        try {
          const result = await saveExpenses.mutateAsync({ expenses });
          if (!result.ok) return showNotice("not-saved");
          if (context !== null) rememberReview("confirmed", context);
          setConversation({ ...emptyConversation, saved: describeSaved(expenses) });
        } catch (error) {
          console.error(error);
          showNotice("not-saved");
        }
      },
      cancel(): void {
        if (context !== null) rememberReview("cancelled", context);
        setConversation(emptyConversation);
      },
    },
  };
}
