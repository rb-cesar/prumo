/*
 * O que as telas pedem sobre finanças (ADR 0010): uma visão das tarefas com valor, mais os envelopes e o
 * saldo inicial. Pagar e receber é fechar a tarefa, no controller de tarefas.
 */

import { queryOptions, useQuery } from "@tanstack/react-query";
import { SystemClock } from "../infra/system-clock";
import type { Envelope } from "../schemas/envelope.schema";
import type { OpeningBalanceRefusal } from "../schemas/opening-balance.schema";
import { EnvelopeService } from "../services/envelope.service";
import { FinanceBoardService } from "../services/finance-board.service";
import { OpeningBalanceService } from "../services/opening-balance.service";
import { useWriteController } from "./_controller.base";
import { tasksQuery } from "./task.controller";

export type { EverydayBudget } from "../services/everyday-budget.service";
export type { EnvelopeSummary, FinanceBoard } from "../services/finance-board.service";
export type { EnvelopeStatus, LedgerEntry } from "../services/ledger.service";

const financeBoardService = new FinanceBoardService();
const envelopeService = new EnvelopeService();
const openingBalanceService = new OpeningBalanceService();
const clock = new SystemClock();

export const financeKeys = { all: ["finance"] as const };

/** O que as contas leem além das tarefas. */
export type FinanceSettings = {
  envelopes: Envelope[];
  /** `null` enquanto a pessoa ainda não informou o saldo inicial. */
  openingBalanceInCents: number | null;
};

export function financeSettingsQuery() {
  return queryOptions({
    queryKey: financeKeys.all,
    queryFn: async (): Promise<FinanceSettings> => {
      const [envelopes, openingBalanceInCents] = await Promise.all([
        envelopeService.list(),
        openingBalanceService.get(),
      ]);
      return { envelopes, openingBalanceInCents };
    },
  });
}

/** `envelopeFilterId` é o envelope que filtra o que foi pago e recebido. */
export function useFinanceController(envelopeFilterId: string | null = null) {
  const write = useWriteController();
  const settings = useQuery(financeSettingsQuery());
  const tasks = useQuery(tasksQuery());

  const isPending = settings.isPending || tasks.isPending;
  const isError = settings.isError || tasks.isError;

  return {
    status: isPending ? "loading" : isError ? "error" : "ready",
    envelopes: settings.data?.envelopes ?? [],
    /** `null` enquanto carrega ou se não carregou. */
    board:
      settings.data === undefined || tasks.data === undefined
        ? null
        : financeBoardService.boardOf(
            { ...settings.data, tasks: tasks.data },
            clock.today(),
            envelopeFilterId,
          ),
    saveOpeningBalance: (amountInCents: number) =>
      write<OpeningBalanceRefusal>(
        () => openingBalanceService.save(amountInCents),
        financeKeys.all,
      ),
  } as const;
}
