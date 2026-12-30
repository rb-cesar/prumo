import { describeDay } from "@prumo/shared/helpers/day-labels";
import type { TaskEvent, TaskEventKind, TaskOrigin } from "@prumo/shared/schemas/task-event.schema";

export type TaskHistoryRow = { key: number; kind: TaskEventKind; text: string; whenText: string };

const KIND_TEXTS: Record<TaskEventKind, string> = {
  created: "Criada",
  edited: "Editada",
  closed: "Fechada",
  reopened: "Reaberta",
  removed: "Excluída",
};

const ORIGIN_TEXTS: Record<TaskOrigin, string> = {
  person: "por você",
  chat: "pelo chat",
  flow: "por um fluxo",
  calendar: "pela agenda",
};

/** O dia e a hora do instante no fuso do aparelho. */
function localMomentOf(happenedAt: string): { day: string; time: string } {
  const moment = new Date(happenedAt);
  const two = (value: number) => String(value).padStart(2, "0");
  return {
    day: `${moment.getFullYear()}-${two(moment.getMonth() + 1)}-${two(moment.getDate())}`,
    time: `${two(moment.getHours())}:${two(moment.getMinutes())}`,
  };
}

function taskHistoryRows(events: readonly TaskEvent[], today: string): TaskHistoryRow[] {
  return events.map(({ sequence, kind, origin, happenedAt }) => {
    const { day, time } = localMomentOf(happenedAt);
    return {
      key: sequence,
      kind,
      text: `${KIND_TEXTS[kind]} ${ORIGIN_TEXTS[origin]}`,
      whenText: `${describeDay(day, today)}, ${time}`,
    };
  });
}

export const taskHistoryMapper = { toRows: taskHistoryRows };
