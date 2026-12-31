import type { NoticeItem } from "@prumo/shared/schemas/chat-notice.schema";
import type { RecordedRun } from "@prumo/shared/schemas/flow.schema";
import type { RoutineItemName, RoutineReport } from "@prumo/shared/schemas/routine.schema";
import { timeNoticesOf } from "../helpers/time-notices.ts";
import type { Clock } from "../infra/clock.ts";
import type { FlowHistoryService } from "./flow-history.service.ts";
import type { FlowNoticeService } from "./flow-notice.service.ts";
import type { TaskService } from "./task.service.ts";

/** Por onde os avisos chegam à conversa. */
export type ChatInbox = { post(items: NoticeItem[]): Promise<void> };

const DAY_IN_MS = 86_400_000;

const FAILED_ITEMS: Record<RoutineItemName, string> = {
  agenda: "a agenda",
  automations: "as automações",
  emails: "os e-mails",
  tasks: "os prazos",
};

type Dependencies = {
  /** `null`: não há conversa neste lugar. */
  inbox: ChatInbox | null;
  flowNoticeService: FlowNoticeService;
  flowHistoryService: FlowHistoryService;
  taskService: TaskService;
  clock: Clock;
};

/** O que vale a pena contar na conversa. Tudo frase pronta: nenhuma chamada de IA aqui. */
export class NewsService {
  private readonly dependencies: Dependencies;

  constructor(dependencies: Dependencies) {
    this.dependencies = dependencies;
  }

  async publishRoutine(report: RoutineReport): Promise<void> {
    await this.publish(await this.routineItemsOf(report));
  }

  /** A tarefa cuja hora chegou, os avisos dos fluxos, o que espera o ok e o que falhou. */
  publishPending(): Promise<void> {
    return this.publish([]);
  }

  /** Quando chega a hora da próxima tarefa: o relógio precisa acordar para avisar. */
  async nextTimeAt(): Promise<Date | undefined> {
    return (await this.timeNotices()).next;
  }

  private async timeNotices() {
    const { taskService, clock } = this.dependencies;
    const { tasks } = await taskService.list();
    return timeNoticesOf(tasks, clock.now(), clock.timeZone);
  }

  private async publish(items: NoticeItem[]): Promise<void> {
    const { inbox, flowNoticeService, flowHistoryService, clock } = this.dependencies;
    if (inbox === null) return;
    const now = clock.now().toISOString();
    const { notices } = await flowNoticeService.listUndelivered();
    const ready = notices.filter(({ showAt }) => showAt === null || showAt <= now);
    const history = await flowHistoryService.list();
    const all: NoticeItem[] = [
      ...(await this.timeNotices()).items,
      ...items,
      ...ready.map(({ id, text }) => ({
        key: `notice:${id}`,
        subject: "automations" as const,
        text,
      })),
      ...this.awaitingItemsOf(history.runsAwaitingApproval),
      ...this.failedItemsOf(history.recentRuns),
    ];
    if (all.length === 0) return;
    await inbox.post(all.slice(0, 50));
    // Só depois de entregues: se a entrega falhar, voltam na próxima.
    if (ready.length > 0) await flowNoticeService.markDelivered(ready.map(({ id }) => id));
  }

  private awaitingItemsOf(runs: readonly RecordedRun[]): NoticeItem[] {
    return runs.map(({ run }) => ({
      key: `approval:${run.id}`,
      subject: "automations",
      text: `“${run.flowName}” espera o seu ok nas execuções.`,
    }));
  }

  private failedItemsOf(runs: readonly RecordedRun[]): NoticeItem[] {
    const since = this.dependencies.clock.now().getTime() - DAY_IN_MS;
    return runs
      .filter(({ run }) => run.status === "failed" && Date.parse(run.startedAt) >= since)
      .map(({ run }) => ({
        key: `failed:${run.id}`,
        subject: "automations",
        text: `“${run.flowName}” falhou. Veja nas execuções.`,
      }));
  }

  private async routineItemsOf(report: RoutineReport): Promise<NoticeItem[]> {
    const { ranAt, emails, changedTaskIds, dueTaskIds, failed } = report;
    const { today, tasks } = await this.dependencies.taskService.list();
    const titles = new Map(tasks.map((task) => [task.id, task.title]));
    const boxed = (subject: "due" | "agenda", ids: readonly string[], when: string): NoticeItem[] =>
      ids.flatMap((taskId) => {
        const text = titles.get(taskId);
        return text ? [{ key: `${subject}:${taskId}:${when}`, subject, text, taskId }] : [];
      });
    return [
      // Prazo e falha aparecem uma vez no dia, e não a cada hora; o que é novo, toda vez.
      ...boxed("due", dueTaskIds, today),
      ...boxed("agenda", changedTaskIds, ranAt),
      ...(emails === null
        ? []
        : [{ key: `emails:${ranAt}`, subject: "emails" as const, text: emails.summary }]),
      ...failed.map((item) => ({
        key: `routine:${item}:${today}`,
        subject: "routine" as const,
        text: `Não consegui olhar ${FAILED_ITEMS[item]}. Tento de novo na próxima rodada.`,
      })),
    ];
  }
}
