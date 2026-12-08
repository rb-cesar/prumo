/*
 * O que as telas pedem sobre metas (ADR 0010): o quadro já calculado e o que se faz com uma meta.
 */

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { handleError } from "../helpers/handle-error";
import { SystemClock } from "../infra/system-clock";
import type { GoalHorizon, GoalRefusal, NewGoalInput } from "../schemas/goal.schema";
import type { TransactionRefusal } from "../schemas/transaction.schema";
import { type Contribution, GoalService } from "../services/goal.service";
import { GoalListService } from "../services/goal-list.service";
import { financeSnapshotQuery, transactionKeys } from "./transaction.controller";

export type { GoalBoard, GoalSummary } from "../services/goal-list.service";
export type { PaceSuggestion } from "../services/required-pace.service";

const goalService = new GoalService();
const goalListService = new GoalListService();
const clock = new SystemClock();

export const goalKeys = { all: ["goals"] as const };

/** O aporte também pode ser recusado pelas regras do lançamento. */
export type ContributionRefusal = GoalRefusal | TransactionRefusal;

/** As metas guardadas, para a tela Hoje, que ainda passa o service. */
export function useGoalListController(service: GoalService) {
  return useQuery({ queryKey: goalKeys.all, queryFn: () => service.list() });
}

/** `chosenHorizon` é a aba escolhida; sem escolha, vale a inicial (BR-M06). */
export function useGoalController(chosenHorizon: GoalHorizon | null = null) {
  const queryClient = useQueryClient();
  const goalsQuery = useQuery({ queryKey: goalKeys.all, queryFn: () => goalService.list() });
  const financeQuery = useQuery(financeSnapshotQuery());

  const isPending = goalsQuery.isPending || financeQuery.isPending;
  const isError = goalsQuery.isError || financeQuery.isError;
  const status = isPending ? "loading" : isError ? "error" : "ready";

  /** Grava e atualiza as consultas. O pedido recusado volta como `{ ok: false, reason }`. */
  async function write<Reason extends string>(
    work: () => Promise<unknown>,
    queryKey: readonly string[],
  ) {
    const outcome = await handleError<unknown, Reason>(work);
    if (outcome.ok) await queryClient.invalidateQueries({ queryKey });
    return outcome;
  }

  return {
    status,
    /** `null` enquanto carrega ou se não carregou. */
    board:
      status === "ready" && goalsQuery.data !== undefined && financeQuery.data !== undefined
        ? goalListService.boardOf(
            goalsQuery.data,
            financeQuery.data.transactions,
            clock.today(),
            chosenHorizon,
          )
        : null,
    create: (input: NewGoalInput) =>
      write<GoalRefusal>(() => goalService.create(input), goalKeys.all),
    /** O aporte é um lançamento: quem muda é o financeiro. */
    contribute: (contribution: Contribution) =>
      write<ContributionRefusal>(() => goalService.contribute(contribution), transactionKeys.all),
    remove: (goalId: string) => write<never>(() => goalService.remove(goalId), goalKeys.all),
  };
}
