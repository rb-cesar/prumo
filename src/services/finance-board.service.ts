import { monthOf } from "../helpers/iso-date";
import type { Envelope } from "../schemas/envelope.schema";
import type { Task } from "../schemas/task.schema";
import { ServiceBase } from "./_service.base";
import { type EverydayBudget, EverydayBudgetService } from "./everyday-budget.service";
import { type EnvelopeStatus, type LedgerEntry, LedgerService } from "./ledger.service";
import { type DatedTask, TaskListService } from "./task-list.service";

/** Um envelope no mês. */
export type EnvelopeSummary = Readonly<{
  envelope: Envelope;
  spentInCents: number;
  /** Negativo quando estourou. */
  remainingInCents: number;
  status: EnvelopeStatus;
}>;

/** As finanças prontas para a tela: uma visão das tarefas que têm valor. */
export type FinanceBoard = Readonly<{
  today: string;
  /** Recebido e pago no mês de hoje. */
  incomeInCents: number;
  expenseInCents: number;
  /** BR-F05: sem saldo inicial, conta como se fosse zero. */
  accountBalanceInCents: number;
  /** A pessoa ainda não informou o saldo inicial. */
  needsOpeningBalance: boolean;
  /** BR-F06 a BR-F08: quanto dá para gastar hoje. */
  everyday: EverydayBudget;
  /** As tarefas abertas com valor: a pagar e a receber, por prazo. */
  openTasks: DatedTask[];
  envelopes: EnvelopeSummary[];
  /** Despesas do mês que não estão em envelope nenhum. */
  expenseWithoutEnvelopeInCents: number;
  /** O que foi pago e recebido, do mais novo para o mais antigo; só o do envelope escolhido, se há um. */
  entries: LedgerEntry[];
}>;

/** Onde estão os dados das finanças. */
export type FinanceRecords = {
  tasks: readonly Task[];
  envelopes: readonly Envelope[];
  openingBalanceInCents: number | null;
};

/** BR-F04, BR-F05 e BR-F09: o resumo do mês, os envelopes e o que foi pago e recebido. */
export class FinanceBoardService extends ServiceBase {
  private readonly ledgerService: LedgerService;
  private readonly everydayBudgetService: EverydayBudgetService;
  private readonly taskListService: TaskListService;

  constructor(
    ledgerService = new LedgerService(),
    everydayBudgetService = new EverydayBudgetService(),
    taskListService = new TaskListService(),
  ) {
    super();
    this.ledgerService = ledgerService;
    this.everydayBudgetService = everydayBudgetService;
    this.taskListService = taskListService;
  }

  boardOf(records: FinanceRecords, today: string, envelopeFilterId: string | null): FinanceBoard {
    const { tasks, envelopes, openingBalanceInCents } = records;
    const entries = this.ledgerService.entriesOf(tasks);
    const month = monthOf(today);
    const ofTheMonth = this.ledgerService.inMonth(entries, month);
    const shown =
      envelopeFilterId === null
        ? entries
        : this.ledgerService.ofEnvelope(entries, envelopeFilterId);
    return {
      today,
      incomeInCents: this.ledgerService.totalInCents(ofTheMonth, "income"),
      expenseInCents: this.ledgerService.totalInCents(ofTheMonth, "expense"),
      accountBalanceInCents: this.ledgerService.accountBalanceInCents(
        entries,
        openingBalanceInCents ?? 0,
      ),
      needsOpeningBalance: openingBalanceInCents === null,
      everyday: this.everydayBudgetService.of(envelopes, entries, today),
      openTasks: this.taskListService.matching(tasks, "money", today),
      envelopes: envelopes.map((envelope) => this.envelopeIn(envelope, entries, month)),
      expenseWithoutEnvelopeInCents: this.ledgerService.totalInCents(
        ofTheMonth.filter((entry) => entry.envelopeId === null),
        "expense",
      ),
      entries: [...shown].sort((first, second) => second.date.localeCompare(first.date)),
    };
  }

  private envelopeIn(
    envelope: Envelope,
    entries: readonly LedgerEntry[],
    month: string,
  ): EnvelopeSummary {
    const spentInCents = this.ledgerService.spentInEnvelope(entries, envelope.id, month);
    return {
      envelope,
      spentInCents,
      remainingInCents: this.ledgerService.remainingInEnvelope(envelope, spentInCents),
      status: this.ledgerService.envelopeStatus(envelope, spentInCents),
    };
  }
}
