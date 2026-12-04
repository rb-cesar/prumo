import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { AppActions } from "../../../actions/app-actions";
import type { CreateExpenses } from "../../../actions/finance/finance-actions";
import type { CreateTasks } from "../../../actions/tasks/task-actions";
import type { PlanContext } from "../../../domain/chat/card-alerts";
import type { ChatReview } from "../../../domain/chat/chat-request";
import {
  type ConfirmedExpense,
  type DraftedExpense,
  type ExpenseCardChange,
  ExpensePlan,
} from "../../../domain/chat/expense-plan";
import { Phrase } from "../../../domain/chat/phrase";
import {
  type ConfirmedTask,
  type DraftedTask,
  type TaskCardChange,
  TaskPlan,
} from "../../../domain/chat/task-plan";
import type { IdGenerator } from "../../../helpers/ids";
import { Money } from "../../../helpers/money";
import {
  type PlanDraft,
  type PlanDrafter,
  type PlanDrafterEngine,
  parsePlanDraft,
} from "../../../infra/chat-engines/plan-drafter";
import type { Clock } from "../../../infra/clock";
import type { ChatRequestsRepository } from "../../../repositories/chat-requests";
import { tasksKeys } from "../../../repositories/tasks";
import { type TransactionsRepository, transactionsKeys } from "../../../repositories/transactions";
import { financeSnapshotQuery } from "../../../shared/queries/finance-snapshot";
import { ExpenseCards, type ExpenseCardView } from "../views/expense-cards";
import { TaskCards, type TaskCardView } from "../views/task-cards";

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

/** O que foi gravado, para a pessoa conferir: gastos e tarefas. */
export type SavedView = { title: string; lines: string[]; undoHint: string };

export type ChatScreenState =
  | { status: "loading" }
  | { status: "error"; reason: "data-unavailable" }
  | {
      status: "ready";
      /** O que a pessoa escreveu e que está no plano (ou ficou sem resposta). */
      phrases: string[];
      cards: ExpenseCardView[];
      taskCards: TaskCardView[];
      /** Gastos e tarefas juntos. */
      cardCount: number;
      envelopeOptions: Array<{ id: string; name: string }>;
      /** Trechos que o motor não sabe fazer. */
      unsupportedPieces: string[];
      /** Valores ditos que não entraram em cartão nenhum. */
      leftOutAmountTexts: string[];
      markedCount: number;
      notice: ChatNotice | null;
      saved: SavedView | null;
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
  tasks: TaskPlan;
  writtenAmounts: number[];
  unsupportedPieces: string[];
  notice: ChatNotice | null;
  saved: SavedView | null;
};

const emptyConversation: Conversation = {
  phrases: [],
  plannedRequests: [],
  plan: ExpensePlan.empty(),
  tasks: TaskPlan.empty(),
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

/**
 * A frase sem os trechos que não são gasto. O aviso de "outro dia" olha só o que é gasto: o
 * "amanhã" de uma tarefa não é motivo para desconfiar do gasto da mesma frase.
 */
function withoutPieces(phrase: string, pieces: readonly string[]): string {
  return pieces.reduce((text, piece) => text.replace(piece, " "), phrase);
}

/** Tira da lista os valores já cobertos por cartões, um por um. */
function withoutCovered(amounts: readonly number[], covered: readonly number[]): number[] {
  const remaining = [...amounts];
  for (const amount of covered) {
    const position = remaining.indexOf(amount);
    if (position !== -1) remaining.splice(position, 1);
  }
  return remaining;
}

function describeSaved(expenses: ConfirmedExpense[], tasks: ConfirmedTask[]): SavedView {
  const total = expenses.length + tasks.length;
  const whatWasSaved = [
    expenses.length === 0
      ? null
      : `${expenses.length} ${expenses.length === 1 ? "gasto" : "gastos"}`,
    tasks.length === 0 ? null : `${tasks.length} ${tasks.length === 1 ? "tarefa" : "tarefas"}`,
  ]
    .filter((part) => part !== null)
    .join(" e ");
  // "tarefa" é feminina; com um gasto no meio, vale o masculino.
  const savedWord = expenses.length === 0 ? "gravada" : "gravado";
  const undoHint = (() => {
    if (tasks.length === 0) return "Errou? O gasto se exclui na tela Finanças, como os outros.";
    if (expenses.length === 0) return "Errou? A tarefa se exclui na tela Tarefas, como as outras.";
    return "Errou? O gasto se exclui na tela Finanças, e a tarefa na tela Tarefas.";
  })();
  return {
    undoHint,
    title: `${whatWasSaved} ${total === 1 ? savedWord : `${savedWord}s`}.`,
    lines: [
      ...expenses.map(
        (expense) =>
          `${expense.description} · ${Money.ofCents(expense.amountInCents).format()} · hoje`,
      ),
      ...tasks.map((task) => task.title),
    ],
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

  const saveTasks = useMutation({
    mutationFn: (parameters: CreateTasks["parameters"]) =>
      appActions.tasks.run("createTasks", parameters),
    onSuccess: (result) =>
      result.ok ? queryClient.invalidateQueries({ queryKey: tasksKeys.all }) : undefined,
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
    const draftedTasks: DraftedTask[] = draft.items.flatMap((item) =>
      item.action === "createTask" ? [{ ...item, id: generateId() }] : [],
    );
    const unsupportedPieces = draft.items.flatMap((item) =>
      item.action === "unsupported" ? [item.sourceText] : [],
    );

    setConversation((current) => {
      const hasPlan = current.plan.size + current.tasks.size > 0;
      if (drafted.length + draftedTasks.length === 0) {
        if (hasPlan) return { ...current, notice: "cannot-change-plan" };
        return { ...emptyConversation, phrases: [phrase], unsupportedPieces: [phrase] };
      }
      const previous = hasPlan ? current : emptyConversation;
      const cardIds = [...drafted, ...draftedTasks].map((card) => card.id);
      return {
        phrases: [...previous.phrases, phrase],
        plannedRequests: [...previous.plannedRequests, { requestId, cardIds }],
        plan: previous.plan.add(
          withoutPieces(phrase, [
            ...draftedTasks.map((task) => task.sourceText),
            ...unsupportedPieces,
          ]),
          drafted,
          planContext,
        ),
        tasks: previous.tasks.add(draftedTasks, planContext.today),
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
    const hasPlan = currentPlan.size + conversation.tasks.size > 0;
    const writtenAmountsNotInTasks = withoutCovered(
      conversation.writtenAmounts,
      conversation.tasks.amountsInCents(),
    );
    return {
      status: "ready",
      phrases: conversation.phrases,
      cards: new ExpenseCards(currentPlan).toViews(context),
      taskCards: new TaskCards(conversation.tasks).toViews(today),
      cardCount: currentPlan.size + conversation.tasks.size,
      envelopeOptions: context.envelopes.map(({ id, name }) => ({ id, name })),
      unsupportedPieces: conversation.unsupportedPieces,
      leftOutAmountTexts: hasPlan
        ? currentPlan
            .amountsLeftOut(writtenAmountsNotInTasks)
            .map((amount) => Money.ofCents(amount).format())
        : [],
      markedCount: currentPlan.markedCount + conversation.tasks.markedCount,
      notice: conversation.notice,
      saved: conversation.saved,
      engine: planDrafter.engine,
      lastReplySeconds: draftPlan.isPending ? null : lastReplySeconds,
      drafterFailureReason: draftPlan.error?.message ?? null,
      isDrafting: draftPlan.isPending,
      isSaving: saveExpenses.isPending || saveTasks.isPending,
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
      toggleTaskCard(cardId: string): void {
        setConversation((current) => ({ ...current, tasks: current.tasks.toggle(cardId, today) }));
      },
      changeTaskCard(cardId: string, change: TaskCardChange): void {
        setConversation((current) => ({
          ...current,
          tasks: current.tasks.change(cardId, change, today),
        }));
      },
      /**
       * BR-C02: grava só os marcados. Os gastos e as tarefas são conferidos por inteiro antes de
       * qualquer gravação; só uma falha de banco pode deixar um grupo gravado sem o outro.
       */
      async confirm(): Promise<void> {
        const expenses = currentPlan.confirmedExpenses();
        const tasks = conversation.tasks.confirmedTasks(today);
        const isSaving = saveExpenses.isPending || saveTasks.isPending;
        if (expenses.length + tasks.length === 0 || isSaving) return;
        try {
          if (expenses.length > 0) {
            const result = await saveExpenses.mutateAsync({ expenses });
            if (!result.ok) return showNotice("not-saved");
          }
          if (tasks.length > 0) {
            const result = await saveTasks.mutateAsync({ tasks });
            if (!result.ok) return showNotice("not-saved");
          }
          if (context !== null) rememberReview("confirmed", context);
          setConversation({ ...emptyConversation, saved: describeSaved(expenses, tasks) });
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
